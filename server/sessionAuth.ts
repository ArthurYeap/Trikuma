import crypto from 'node:crypto';
import type { Request } from 'express';

const STATIC_DEMO_EVENT_IDS = new Set([
  'evt-annual-tech-summit',
  'evt-midnight-gala',
  'evt-botanical-wedding',
]);

export interface AuthenticatedSession {
  userId: string;
  issuedAt: number;
  ip: string;
}

export interface SessionTokenPayload {
  uid: string;
  iat: number;
  exp: number;
}

const DEFAULT_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class SessionAuthManager {
  private readonly secret: Buffer;
  private readonly tokenTtlMs: number;
  private readonly eventOwners = new Map<string, string>();

  constructor(options?: { secret?: string; tokenTtlMs?: number }) {
    const envSecret = options?.secret ?? process.env.SESSION_SECRET?.trim();
    this.secret = envSecret
      ? Buffer.from(envSecret, 'utf8')
      : crypto.randomBytes(32);
    this.tokenTtlMs = options?.tokenTtlMs ?? DEFAULT_TOKEN_TTL_MS;
  }

  public issueSessionToken(nowMs = Date.now()): {
    token: string;
    userId: string;
    expiresAt: number;
  } {
    const userId = `anon_${crypto.randomUUID().replace(/-/g, '')}`;
    const payload: SessionTokenPayload = {
      uid: userId,
      iat: nowMs,
      exp: nowMs + this.tokenTtlMs,
    };
    return {
      token: this.signPayload(payload),
      userId,
      expiresAt: payload.exp,
    };
  }

  public verifySessionToken(
    token: string | undefined | null,
    nowMs = Date.now()
  ): SessionTokenPayload | null {
    if (!token || typeof token !== 'string') return null;
    const trimmed = token.trim();
    const parts = trimmed.split('.');
    if (parts.length !== 2) return null;

    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.secret)
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8')
      ) as Partial<SessionTokenPayload>;
      if (
        typeof parsed.uid !== 'string' ||
        !parsed.uid.startsWith('anon_') ||
        typeof parsed.iat !== 'number' ||
        typeof parsed.exp !== 'number'
      ) {
        return null;
      }
      if (parsed.exp <= nowMs) {
        return null;
      }
      return {
        uid: parsed.uid,
        iat: parsed.iat,
        exp: parsed.exp,
      };
    } catch {
      return null;
    }
  }

  public authenticateRequest(
    req: Pick<Request, 'headers' | 'ip' | 'socket'>,
    nowMs = Date.now()
  ): AuthenticatedSession | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string') return null;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) return null;

    const payload = this.verifySessionToken(match[1], nowMs);
    if (!payload) return null;

    return {
      userId: payload.uid,
      issuedAt: payload.iat,
      ip: extractClientIp(req),
    };
  }

  /**
   * Registers ownership for an event ID. Built-in demo event templates can be
   * independently copied by each anonymous session; non-demo events are bound
   * strictly to the first owning user session so cross-user modification fails with 403.
   */
  public bindOrVerifyEventOwner(
    eventId: string,
    userId: string
  ): { allowed: true } | { allowed: false; reason: string } {
    const cleanEventId = eventId.trim();
    if (!cleanEventId) {
      return { allowed: false, reason: 'Event identifier is required.' };
    }

    // Built-in starter demonstration plans live independently in each visitor's browser
    if (STATIC_DEMO_EVENT_IDS.has(cleanEventId)) {
      return { allowed: true };
    }

    const existingOwner = this.eventOwners.get(cleanEventId);
    if (!existingOwner) {
      this.eventOwners.set(cleanEventId, userId);
      return { allowed: true };
    }

    if (existingOwner !== userId) {
      return {
        allowed: false,
        reason: 'You do not have permission to access or modify another session’s event plan.',
      };
    }

    return { allowed: true };
  }

  public forceRegisterEventOwner(eventId: string, userId: string): void {
    const cleanEventId = eventId.trim();
    if (!cleanEventId || STATIC_DEMO_EVENT_IDS.has(cleanEventId)) return;
    if (!this.eventOwners.has(cleanEventId)) {
      this.eventOwners.set(cleanEventId, userId);
    }
  }

  private signPayload(payload: SessionTokenPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.secret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${sig}`;
  }
}

export function extractClientIp(
  req: Pick<Request, 'headers' | 'ip' | 'socket'>
): string {
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return normalizeIp(req.ip.trim());
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return normalizeIp(first);
  }
  const remote = req.socket?.remoteAddress;
  return remote ? normalizeIp(remote) : 'unknown';
}

function normalizeIp(ip: string): string {
  if (ip.startsWith('::ffff:')) {
    return ip.slice(7);
  }
  return ip;
}

export const defaultSessionAuth = new SessionAuthManager();
