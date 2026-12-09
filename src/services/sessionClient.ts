import { PublicUsageStatus } from '../types/trikuma';

// Session token lives strictly in JS memory (never localStorage/sessionStorage).
let inMemorySessionToken: string | null = null;
let pendingSessionPromise: Promise<{ token: string; usage: PublicUsageStatus }> | null = null;

export function getInMemorySessionToken(): string | null {
  return inMemorySessionToken;
}

export function clearInMemorySessionToken(): void {
  inMemorySessionToken = null;
}

export async function ensureServerSession(forceRefresh = false): Promise<{
  token: string;
  usage: PublicUsageStatus;
}> {
  if (!forceRefresh && inMemorySessionToken) {
    // Still fetch current usage cleanly or return token if caller invokes an endpoint directly
  }

  if (pendingSessionPromise && !forceRefresh) {
    return pendingSessionPromise;
  }

  pendingSessionPromise = (async () => {
    const headers: Record<string, string> = {};
    if (!forceRefresh && inMemorySessionToken) {
      headers.Authorization = `Bearer ${inMemorySessionToken}`;
    }

    const res = await fetch('/api/session', {
      method: 'POST',
      headers,
    });
    if (!res.ok) {
      throw new Error('Could not establish a planning session with the server.');
    }
    const data = (await res.json()) as {
      token: string;
      usage: PublicUsageStatus;
    };
    inMemorySessionToken = data.token;
    return data;
  })();

  try {
    return await pendingSessionPromise;
  } finally {
    pendingSessionPromise = null;
  }
}

export async function authorizedFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  if (!inMemorySessionToken) {
    await ensureServerSession();
  }

  const buildHeaders = (): Record<string, string> => {
    const base: Record<string, string> = {};
    if (init.headers) {
      const incoming = new Headers(init.headers);
      incoming.forEach((value, key) => {
        base[key] = value;
      });
    }
    if (inMemorySessionToken) {
      base.Authorization = `Bearer ${inMemorySessionToken}`;
    }
    return base;
  };

  let response = await fetch(input, {
    ...init,
    headers: buildHeaders(),
  });

  if (response.status === 401) {
    await ensureServerSession(true);
    response = await fetch(input, {
      ...init,
      headers: buildHeaders(),
    });
  }

  return response;
}

export async function fetchCurrentUsageStatus(): Promise<PublicUsageStatus> {
  const response = await authorizedFetch('/api/usage', { method: 'GET' });
  if (!response.ok) {
    throw new Error('Unable to load AI usage status.');
  }
  const data = (await response.json()) as { usage: PublicUsageStatus };
  return data.usage;
}
