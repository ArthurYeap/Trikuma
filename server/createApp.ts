import express, { type Express, type Request, type Response } from 'express';
import {
  GeminiWorkflowError,
  getConfiguredApiKey,
  type ContentGenerator,
} from './geminiClient.ts';
import {
  runMultiAgentWorkflow,
  validateEventBriefInput,
} from './multiAgentWorkflow.ts';
import {
  defaultPlanningAssistant,
  type PlanSnapshot,
  type PlanningAssistantService,
} from './planningAssistant.ts';
import {
  defaultSessionAuth,
  extractClientIp,
  type AuthenticatedSession,
  type SessionAuthManager,
} from './sessionAuth.ts';
import {
  AIUsageProtectionStore,
  defaultUsageProtection,
  UsageProtectionError,
} from './usageProtection.ts';

export interface CreateApiAppDeps {
  sessionAuth?: SessionAuthManager;
  usageStore?: AIUsageProtectionStore;
  planningAssistant?: PlanningAssistantService;
  generateContentFn?: ContentGenerator;
  retryDelaysMs?: readonly number[];
  sleepFn?: (ms: number) => Promise<void>;
  requireApiKey?: boolean;
}

function mapErrorToHttp(err: unknown): {
  statusCode: number;
  code: string;
  message: string;
  failedAgent?: string | null;
  retryAfterSeconds?: number;
} {
  if (err instanceof UsageProtectionError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      retryAfterSeconds: err.retryAfterSeconds,
    };
  }
  if (err instanceof GeminiWorkflowError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      failedAgent: err.failedAgent ?? null,
    };
  }
  return {
    statusCode: 500,
    code: 'SERVER_ERROR',
    message: 'An unexpected error occurred while processing your request. Please try again.',
  };
}

function isValidPlanSnapshot(raw: unknown): raw is PlanSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.trim().length > 0 &&
    typeof obj.name === 'string' &&
    typeof obj.date === 'string' &&
    typeof obj.location === 'string' &&
    typeof obj.budget === 'number' &&
    Number.isFinite(obj.budget) &&
    typeof obj.guests === 'number' &&
    Number.isFinite(obj.guests) &&
    Array.isArray(obj.schedule) &&
    Array.isArray(obj.budgetItems) &&
    Array.isArray(obj.checklist) &&
    Array.isArray(obj.teamMembers) &&
    Array.isArray(obj.staffingSuggestions) &&
    Array.isArray(obj.agentDecomposition) &&
    Array.isArray(obj.reviewFindings)
  );
}

export function createApiApp(deps?: CreateApiAppDeps): Express {
  const app = express();
  const sessionAuth = deps?.sessionAuth ?? defaultSessionAuth;
  const usageStore = deps?.usageStore ?? defaultUsageProtection;
  const assistant = deps?.planningAssistant ?? defaultPlanningAssistant;
  const checkApiKey = deps?.requireApiKey ?? !deps?.generateContentFn;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const requireSession = (req: Request, res: Response): AuthenticatedSession | null => {
    const session = sessionAuth.authenticateRequest(req);
    if (!session) {
      res.status(401).json({
        error: 'Your planning session has expired or is missing. Refreshing session and try again.',
        code: 'UNAUTHORIZED_SESSION',
      });
      return null;
    }
    return session;
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getConfiguredApiKey()),
    });
  });

  app.post('/api/session', (req, res) => {
    const existing = sessionAuth.authenticateRequest(req);
    if (existing) {
      res.json({
        token: req.headers.authorization?.replace(/^Bearer\s+/i, '').trim(),
        usage: usageStore.getPublicUserStatus(existing.userId),
      });
      return;
    }

    const issued = sessionAuth.issueSessionToken();
    res.json({
      token: issued.token,
      expiresAt: issued.expiresAt,
      usage: usageStore.getPublicUserStatus(issued.userId),
      _ipNote: extractClientIp(req) ? undefined : undefined,
    });
  });

  app.get('/api/usage', (req, res) => {
    const session = requireSession(req, res);
    if (!session) return;
    res.json({
      usage: usageStore.getPublicUserStatus(session.userId),
    });
  });

  app.post('/api/events/generate-plan', async (req, res) => {
    const session = requireSession(req, res);
    if (!session) return;

    const eventId =
      typeof req.body?.eventId === 'string' && req.body.eventId.trim()
        ? req.body.eventId.trim()
        : '';
    if (eventId) {
      const ownership = sessionAuth.bindOrVerifyEventOwner(eventId, session.userId);
      if (!ownership.allowed) {
        res.status(403).json({
          error: ownership.reason,
          code: 'FORBIDDEN',
        });
        return;
      }
    }

    let brief;
    try {
      brief = validateEventBriefInput(req.body);
    } catch (err) {
      const mapped = mapErrorToHttp(err);
      res.status(mapped.statusCode).json({
        error: mapped.message,
        code: mapped.code,
      });
      return;
    }

    if (checkApiKey && !getConfiguredApiKey()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to generate plans.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    let reservation;
    try {
      reservation = usageStore.reserve({
        userId: session.userId,
        ip: session.ip,
        estimatedTokens: 3500,
        isChatMessage: false,
        isConcurrentSlot: true,
        minimumRequiredTokens: 400,
      });
    } catch (err) {
      const mapped = mapErrorToHttp(err);
      if (mapped.retryAfterSeconds) {
        res.setHeader('Retry-After', String(mapped.retryAfterSeconds));
      }
      res.status(mapped.statusCode).json({
        error: mapped.message,
        code: mapped.code,
        usage: usageStore.getPublicUserStatus(session.userId),
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    let clientClosed = false;

    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });

    const sendSseEvent = (eventName: string, data: unknown) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const limits = usageStore.getLimits();
      await runMultiAgentWorkflow(
        brief,
        (progressEvent) => {
          const payload =
            progressEvent.type === 'complete'
              ? {
                  ...progressEvent,
                  usage: usageStore.getPublicUserStatus(session.userId),
                }
              : progressEvent;
          sendSseEvent(
            progressEvent.type === 'complete' ? 'complete' : 'progress',
            payload
          );
        },
        abortController.signal,
        {
          generateContentFn: deps?.generateContentFn,
          retryDelaysMs: deps?.retryDelaysMs,
          sleepFn: deps?.sleepFn,
          maxOutputTokens: Math.max(limits.maxOutputTokens, 3000),
          onAgentUsage: ({ requestType, modelName, usage }) => {
            reservation.recordAttempt({
              requestType,
              modelName,
              usage,
            });
          },
        }
      );
      if (!clientClosed && !res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if (clientClosed) {
        return;
      }
      const mapped = mapErrorToHttp(err);
      sendSseEvent('workflow_error', {
        error: mapped.message,
        code: mapped.code,
        statusCode: mapped.statusCode,
        failedAgent: mapped.failedAgent ?? null,
        usage: usageStore.getPublicUserStatus(session.userId),
      });
      if (!res.writableEnded) {
        res.end();
      }
    } finally {
      reservation.release();
    }
  });

  app.post('/api/assistant/propose', async (req, res) => {
    const session = requireSession(req, res);
    if (!session) return;

    const { eventSnapshot, userMessage, conversationHistory, currency } = req.body ?? {};
    if (!isValidPlanSnapshot(eventSnapshot)) {
      res.status(400).json({
        error: 'A valid event plan snapshot is required before proposing edits.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const ownership = sessionAuth.bindOrVerifyEventOwner(
      eventSnapshot.id,
      session.userId
    );
    if (!ownership.allowed) {
      res.status(403).json({
        error: ownership.reason,
        code: 'FORBIDDEN',
      });
      return;
    }

    if (checkApiKey && !getConfiguredApiKey()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to use the Planning Assistant.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    try {
      const safeHistory = Array.isArray(conversationHistory)
        ? conversationHistory
            .filter(
              (m): m is { role: 'user' | 'assistant'; content: string } =>
                Boolean(
                  m &&
                    typeof m === 'object' &&
                    (m.role === 'user' || m.role === 'assistant') &&
                    typeof m.content === 'string'
                )
            )
            .slice(-10)
        : [];

      const result = await assistant.proposeChanges({
        userId: session.userId,
        ip: session.ip,
        eventSnapshot,
        userMessage: typeof userMessage === 'string' ? userMessage : '',
        conversationHistory: safeHistory,
        currency: typeof currency === 'string' && currency.trim() ? currency.trim() : 'USD',
        usageStore,
        generateContentFn: deps?.generateContentFn,
        retryDelaysMs: deps?.retryDelaysMs,
        sleepFn: deps?.sleepFn,
      });

      res.json(result);
    } catch (err) {
      const mapped = mapErrorToHttp(err);
      if (mapped.retryAfterSeconds) {
        res.setHeader('Retry-After', String(mapped.retryAfterSeconds));
      }
      res.status(mapped.statusCode).json({
        error: mapped.message,
        code: mapped.code,
        usage: usageStore.getPublicUserStatus(session.userId),
      });
    }
  });

  app.post('/api/assistant/confirm', async (req, res) => {
    const session = requireSession(req, res);
    if (!session) return;

    const { proposalId, eventId, eventSnapshot, currency } = req.body ?? {};
    if (
      typeof proposalId !== 'string' ||
      !proposalId.trim() ||
      typeof eventId !== 'string' ||
      !eventId.trim() ||
      !isValidPlanSnapshot(eventSnapshot)
    ) {
      res.status(400).json({
        error: 'Proposal ID, event ID, and current event snapshot are required.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const ownership = sessionAuth.bindOrVerifyEventOwner(eventId, session.userId);
    if (!ownership.allowed) {
      res.status(403).json({
        error: ownership.reason,
        code: 'FORBIDDEN',
      });
      return;
    }

    try {
      const result = await assistant.confirmAndApplyProposal({
        userId: session.userId,
        ip: session.ip,
        proposalId: proposalId.trim(),
        eventId: eventId.trim(),
        eventSnapshot,
        currency: typeof currency === 'string' && currency.trim() ? currency.trim() : 'USD',
        usageStore,
        generateContentFn: deps?.generateContentFn,
        retryDelaysMs: deps?.retryDelaysMs,
        sleepFn: deps?.sleepFn,
      });

      res.json(result);
    } catch (err) {
      const mapped = mapErrorToHttp(err);
      if (mapped.retryAfterSeconds) {
        res.setHeader('Retry-After', String(mapped.retryAfterSeconds));
      }
      res.status(mapped.statusCode).json({
        error: mapped.message,
        code: mapped.code,
        usage: usageStore.getPublicUserStatus(session.userId),
      });
    }
  });

  app.post('/api/assistant/undo', (req, res) => {
    const session = requireSession(req, res);
    if (!session) return;

    const { revisionId, eventId, eventSnapshot } = req.body ?? {};
    if (
      typeof revisionId !== 'string' ||
      !revisionId.trim() ||
      typeof eventId !== 'string' ||
      !eventId.trim() ||
      !isValidPlanSnapshot(eventSnapshot)
    ) {
      res.status(400).json({
        error: 'Revision ID, event ID, and current event snapshot are required to undo.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const ownership = sessionAuth.bindOrVerifyEventOwner(eventId, session.userId);
    if (!ownership.allowed) {
      res.status(403).json({
        error: ownership.reason,
        code: 'FORBIDDEN',
      });
      return;
    }

    try {
      const result = assistant.undoRevision({
        userId: session.userId,
        eventId: eventId.trim(),
        revisionId: revisionId.trim(),
        eventSnapshot,
        usageStore,
      });
      res.json(result);
    } catch (err) {
      const mapped = mapErrorToHttp(err);
      res.status(mapped.statusCode).json({
        error: mapped.message,
        code: mapped.code,
        usage: usageStore.getPublicUserStatus(session.userId),
      });
    }
  });

  return app;
}
