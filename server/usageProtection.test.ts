import assert from 'node:assert/strict';
import test from 'node:test';
import { Type } from '@google/genai';
import { generateStructuredJson } from './geminiClient.ts';
import { SessionAuthManager } from './sessionAuth.ts';
import {
  AIUsageProtectionStore,
  UsageProtectionError,
} from './usageProtection.ts';

test('enforces daily user token limit across combined agent and assistant calls and blocks parallel race condition', async () => {
  const store = new AIUsageProtectionStore({
    limits: {
      dailyUserTokenLimit: 15000,
      maxOutputTokens: 2000,
      dailyUserChatLimit: 20,
      rateLimitPerMin: 50,
      ipRateLimitPerMin: 100,
      ipDailyTokenLimit: 50000,
      globalDailyTokenBudget: 250000,
      globalMonthlyTokenBudget: 3000000,
      maxConcurrentWorkflows: 20,
    },
  });

  // Fire 10 simultaneous reservations of 2,000 tokens each -> at most 7 (14,000 <= 15,000) can succeed
  const outcomes = await Promise.allSettled(
    Array.from({ length: 10 }).map(async (_, idx) => {
      const res = store.reserve({
        userId: 'anon_raceuser',
        ip: '10.0.0.1',
        estimatedTokens: 2000,
        minimumRequiredTokens: 2000,
        isChatMessage: idx % 2 === 0,
      });
      await new Promise((r) => setTimeout(r, 10));
      res.recordAttempt({
        requestType: idx % 2 === 0 ? 'planning_assistant' : 'mastermind',
        modelName: 'gemini-4-hydrogen',
        usage: {
          inputTokens: 1200,
          outputTokens: 600,
          thinkingTokens: 200,
          totalTokens: 2000,
        },
      });
      res.release();
      return true;
    })
  );

  const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
  const rejected = outcomes.filter((o) => o.status === 'rejected');
  assert.equal(fulfilled.length, 7);
  assert.equal(rejected.length, 3);

  const status = store.getPublicUserStatus('anon_raceuser');
  assert.equal(status.tokensUsed, 14000);
  assert.equal(status.remainingTokens, 1000);

  // One more request needing 1,200 minimum cannot exceed 15,000 ceiling
  assert.throws(
    () =>
      store.reserve({
        userId: 'anon_raceuser',
        ip: '10.0.0.1',
        estimatedTokens: 2000,
        minimumRequiredTokens: 1200,
      }),
    (err: unknown) =>
      err instanceof UsageProtectionError && err.code === 'USER_DAILY_QUOTA_EXCEEDED'
  );
});

test('enforces daily chat limit, per-user rate limit (5/min), IP protection, concurrency limit, and global budgets', () => {
  let now = Date.UTC(2027, 4, 1, 10, 0, 0);
  const store = new AIUsageProtectionStore({
    nowFn: () => now,
    limits: {
      dailyUserTokenLimit: 15000,
      maxOutputTokens: 2000,
      dailyUserChatLimit: 20,
      rateLimitPerMin: 5,
      ipRateLimitPerMin: 7,
      ipDailyTokenLimit: 30000,
      globalDailyTokenBudget: 250000,
      globalMonthlyTokenBudget: 3000000,
      maxConcurrentWorkflows: 2,
    },
  });

  // 1. Concurrency cap (max 2)
  const slot1 = store.reserve({
    userId: 'anon_u1',
    ip: '1.1.1.1',
    estimatedTokens: 500,
    isConcurrentSlot: true,
  });
  const slot2 = store.reserve({
    userId: 'anon_u2',
    ip: '1.1.1.2',
    estimatedTokens: 500,
    isConcurrentSlot: true,
  });
  assert.throws(
    () =>
      store.reserve({
        userId: 'anon_u3',
        ip: '1.1.1.3',
        estimatedTokens: 500,
        isConcurrentSlot: true,
      }),
    (err: unknown) =>
      err instanceof UsageProtectionError &&
      err.code === 'CONCURRENCY_LIMIT_EXCEEDED'
  );
  slot1.release();
  slot2.release();

  // 2. Per-user rate limit (5/min)
  for (let i = 0; i < 4; i++) {
    const r = store.reserve({
      userId: 'anon_u1',
      ip: '1.1.1.1',
      estimatedTokens: 200,
      isChatMessage: true,
    });
    r.recordAttempt({
      requestType: 'planning_assistant',
      modelName: 'gemini-4-hydrogen',
      usage: { inputTokens: 50, outputTokens: 50, thinkingTokens: 0, totalTokens: 100 },
    });
    r.release();
  }
  // 6th call within 60s for anon_u1 must be blocked (1 earlier slot + 4 loop = 5)
  assert.throws(
    () =>
      store.reserve({
        userId: 'anon_u1',
        ip: '1.1.1.1',
        estimatedTokens: 200,
        isChatMessage: true,
      }),
    (err: unknown) =>
      err instanceof UsageProtectionError && err.code === 'RATE_LIMIT_EXCEEDED'
  );

  // 3. IP rate limit across rotated anonymous tokens from the same IP (1.1.1.1 has 5 calls; 2 more allowed, 8th blocked)
  for (let i = 0; i < 2; i++) {
    const r = store.reserve({
      userId: `anon_rotated_${i}`,
      ip: '1.1.1.1',
      estimatedTokens: 200,
    });
    r.release();
  }
  assert.throws(
    () =>
      store.reserve({
        userId: 'anon_rotated_3',
        ip: '1.1.1.1',
        estimatedTokens: 200,
      }),
    (err: unknown) =>
      err instanceof UsageProtectionError && err.code === 'RATE_LIMIT_EXCEEDED'
  );

  // 4. Advance 61s -> rate window clears; verify 20 chat message daily limit
  for (let round = 0; round < 4; round++) {
    now += 61_000;
    for (let j = 0; j < 4; j++) {
      const r = store.reserve({
        userId: 'anon_u1',
        ip: '1.1.1.1',
        estimatedTokens: 150,
        isChatMessage: true,
      });
      r.recordAttempt({
        requestType: 'planning_assistant',
        modelName: 'gemini-4-hydrogen',
        usage: { inputTokens: 40, outputTokens: 40, thinkingTokens: 0, totalTokens: 80 },
      });
      r.release();
    }
  }
  // u1 now has 4 + 16 = 20 chat messages used today
  assert.equal(store.getPublicUserStatus('anon_u1').chatMessagesUsed, 20);
  now += 61_000;
  assert.throws(
    () =>
      store.reserve({
        userId: 'anon_u1',
        ip: '1.1.1.1',
        estimatedTokens: 150,
        isChatMessage: true,
      }),
    (err: unknown) =>
      err instanceof UsageProtectionError && err.code === 'USER_CHAT_LIMIT_EXCEEDED'
  );

  // 5. Midnight UTC rollover resets daily user & global counters cleanly
  now = Date.UTC(2027, 4, 2, 0, 0, 5);
  const afterReset = store.getPublicUserStatus('anon_u1');
  assert.equal(afterReset.tokensUsed, 0);
  assert.equal(afterReset.chatMessagesUsed, 0);
  assert.equal(afterReset.remainingTokens, 15000);
  assert.equal('globalDailyTokensUsed' in afterReset, false);
});

test('failed Gemini call releases unused reservation and global daily/monthly budgets block callers without leaking internal budget totals', () => {
  const store = new AIUsageProtectionStore({
    limits: {
      dailyUserTokenLimit: 15000,
      globalDailyTokenBudget: 3000,
      globalMonthlyTokenBudget: 3000,
      rateLimitPerMin: 20,
      ipRateLimitPerMin: 50,
      ipDailyTokenLimit: 20000,
    },
  });

  // Simulated failed call: reserve 2000, release without recording
  const failedRes = store.reserve({
    userId: 'anon_fail',
    ip: '2.2.2.2',
    estimatedTokens: 2000,
    isChatMessage: true,
  });
  failedRes.release();

  const statusAfterFail = store.getPublicUserStatus('anon_fail');
  assert.equal(statusAfterFail.tokensUsed, 0);
  assert.equal(statusAfterFail.chatMessagesUsed, 0);
  assert.equal(store.getGlobalSnapshot().dailyReserved, 0);

  // Consume global daily budget (3,000) across users
  const uA = store.reserve({
    userId: 'anon_a',
    ip: '3.3.3.1',
    estimatedTokens: 3000,
  });
  uA.recordAttempt({
    requestType: 'workhorse',
    modelName: 'gemini-4-hydrogen',
    usage: { inputTokens: 1800, outputTokens: 1200, thinkingTokens: 0, totalTokens: 3000 },
  });
  uA.release();

  assert.throws(
    () =>
      store.reserve({
        userId: 'anon_b',
        ip: '3.3.3.2',
        estimatedTokens: 1000,
      }),
    (err: unknown) =>
      err instanceof UsageProtectionError && err.code === 'GLOBAL_BUDGET_EXCEEDED'
  );
});

test('generateStructuredJson passes maxOutputTokens and captures cumulative usageMetadata across retries', async () => {
  const seenConfigs: Record<string, unknown>[] = [];
  let calls = 0;

  const res = await generateStructuredJson<{ ok: boolean }>({
    agentName: 'Planning Assistant',
    systemInstruction: 'test',
    prompt: 'test',
    maxOutputTokens: 2000,
    responseSchema: { type: Type.OBJECT, properties: { ok: { type: Type.BOOLEAN } } },
    retryDelaysMs: [1],
    sleepFn: async () => {},
    generateContentFn: async ({ config }) => {
      seenConfigs.push(config);
      calls += 1;
      if (calls === 1) {
        return {
          text: 'not-json',
          usageMetadata: {
            promptTokenCount: 300,
            candidatesTokenCount: 50,
            thoughtsTokenCount: 20,
            totalTokenCount: 370,
          },
        };
      }
      return {
        text: '{"ok":true}',
        usageMetadata: {
          promptTokenCount: 300,
          candidatesTokenCount: 120,
          thoughtsTokenCount: 30,
          totalTokenCount: 450,
        },
      };
    },
  });

  assert.equal(seenConfigs[0].maxOutputTokens, 2000);
  assert.equal(res.usage.inputTokens, 600);
  assert.equal(res.usage.outputTokens, 170);
  assert.equal(res.usage.thinkingTokens, 50);
  assert.equal(res.usage.totalTokens, 820);
});

test('SessionAuthManager rejects forged tokens and isolates non-demo event ownership', () => {
  const auth = new SessionAuthManager({ secret: 'unit-test-secret' });
  const u1 = auth.issueSessionToken();
  const u2 = auth.issueSessionToken();

  assert.ok(auth.verifySessionToken(u1.token));
  assert.equal(auth.verifySessionToken(`${u1.token}tampered`), null);

  assert.equal(auth.bindOrVerifyEventOwner('evt-custom-1', u1.userId).allowed, true);
  assert.equal(auth.bindOrVerifyEventOwner('evt-custom-1', u1.userId).allowed, true);
  assert.equal(auth.bindOrVerifyEventOwner('evt-custom-1', u2.userId).allowed, false);
});
