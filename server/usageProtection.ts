export type AIRequestType =
  | 'mastermind'
  | 'workhorse'
  | 'devils_advocate'
  | 'planning_assistant'
  | 'assistant_impact_recalc'
  | 'assistant_review';

export interface UsageLimitsConfig {
  dailyUserTokenLimit: number;
  maxOutputTokens: number;
  dailyUserChatLimit: number;
  rateLimitPerMin: number;
  ipRateLimitPerMin: number;
  ipDailyTokenLimit: number;
  globalDailyTokenBudget: number;
  globalMonthlyTokenBudget: number;
  maxConcurrentWorkflows: number;
}

export interface TokenUsageMetadata {
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
}

export interface UsageRecord {
  id: string;
  userId: string;
  requestType: AIRequestType;
  modelName: string;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  timestamp: string;
}

export interface PublicUserUsageStatus {
  tokensUsed: number;
  dailyTokenLimit: number;
  remainingTokens: number;
  chatMessagesUsed: number;
  dailyChatLimit: number;
  remainingChatMessages: number;
  maxOutputTokens: number;
  resetsAt: string;
  warningThresholdReached: boolean;
  limitReached: boolean;
}

export class UsageProtectionError extends Error {
  public readonly code:
    | 'USER_DAILY_QUOTA_EXCEEDED'
    | 'USER_CHAT_LIMIT_EXCEEDED'
    | 'RATE_LIMIT_EXCEEDED'
    | 'GLOBAL_BUDGET_EXCEEDED'
    | 'CONCURRENCY_LIMIT_EXCEEDED';
  public readonly statusCode: number;
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    code: UsageProtectionError['code'],
    statusCode = 429,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'UsageProtectionError';
    this.code = code;
    this.statusCode = statusCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function parsePositiveIntEnv(
  value: string | undefined,
  fallback: number,
  min = 1
): number {
  const num = Number(value);
  if (Number.isFinite(num) && num >= min) {
    return Math.floor(num);
  }
  return fallback;
}

export function getUsageLimitsConfig(
  overrides?: Partial<UsageLimitsConfig>
): UsageLimitsConfig {
  return {
    dailyUserTokenLimit:
      overrides?.dailyUserTokenLimit ??
      parsePositiveIntEnv(process.env.AI_DAILY_USER_TOKEN_LIMIT, 15000),
    maxOutputTokens:
      overrides?.maxOutputTokens ??
      parsePositiveIntEnv(process.env.AI_MAX_OUTPUT_TOKENS, 2000, 128),
    dailyUserChatLimit:
      overrides?.dailyUserChatLimit ??
      parsePositiveIntEnv(process.env.AI_DAILY_USER_CHAT_LIMIT, 20),
    rateLimitPerMin:
      overrides?.rateLimitPerMin ??
      parsePositiveIntEnv(process.env.AI_RATE_LIMIT_PER_MIN, 5),
    ipRateLimitPerMin:
      overrides?.ipRateLimitPerMin ??
      parsePositiveIntEnv(process.env.AI_IP_RATE_LIMIT_PER_MIN, 12),
    ipDailyTokenLimit:
      overrides?.ipDailyTokenLimit ??
      parsePositiveIntEnv(process.env.AI_IP_DAILY_TOKEN_LIMIT, 30000),
    globalDailyTokenBudget:
      overrides?.globalDailyTokenBudget ??
      parsePositiveIntEnv(process.env.AI_GLOBAL_DAILY_TOKEN_BUDGET, 250000),
    globalMonthlyTokenBudget:
      overrides?.globalMonthlyTokenBudget ??
      parsePositiveIntEnv(process.env.AI_GLOBAL_MONTHLY_TOKEN_BUDGET, 3000000),
    maxConcurrentWorkflows:
      overrides?.maxConcurrentWorkflows ??
      parsePositiveIntEnv(process.env.AI_MAX_CONCURRENT_WORKFLOWS, 5),
  };
}

function getUtcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function getUtcMonthKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 7);
}

function getNextUtcMidnightIso(nowMs: number): string {
  const d = new Date(nowMs);
  const nextMidnight = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return new Date(nextMidnight).toISOString();
}

interface UserLedgerState {
  dayKey: string;
  tokensUsed: number;
  reservedTokens: number;
  chatMessagesUsed: number;
  reservedChatMessages: number;
  recentRequestTimestamps: number[];
}

interface IpLedgerState {
  dayKey: string;
  tokensUsed: number;
  reservedTokens: number;
  recentRequestTimestamps: number[];
}

export interface ReserveUsageParams {
  userId: string;
  ip: string;
  estimatedTokens: number;
  isChatMessage?: boolean;
  isConcurrentSlot?: boolean;
  minimumRequiredTokens?: number;
}

export interface UsageReservation {
  recordAttempt: (params: {
    requestType: AIRequestType;
    modelName: string;
    usage: TokenUsageMetadata;
  }) => UsageRecord;
  release: () => void;
}

const RATE_WINDOW_MS = 60_000;

export class AIUsageProtectionStore {
  private readonly limits: UsageLimitsConfig;
  private readonly nowFn: () => number;

  private readonly users = new Map<string, UserLedgerState>();
  private readonly ips = new Map<string, IpLedgerState>();
  private readonly ledger: UsageRecord[] = [];

  private globalDayKey: string;
  private globalDailyTokensUsed = 0;
  private globalDailyReserved = 0;

  private globalMonthKey: string;
  private globalMonthlyTokensUsed = 0;
  private globalMonthlyReserved = 0;

  private activeConcurrentCount = 0;

  constructor(options?: {
    limits?: Partial<UsageLimitsConfig>;
    nowFn?: () => number;
  }) {
    this.limits = getUsageLimitsConfig(options?.limits);
    this.nowFn = options?.nowFn ?? (() => Date.now());
    const now = this.nowFn();
    this.globalDayKey = getUtcDayKey(now);
    this.globalMonthKey = getUtcMonthKey(now);
  }

  public getLimits(): UsageLimitsConfig {
    return { ...this.limits };
  }

  public getLedger(): readonly UsageRecord[] {
    return this.ledger;
  }

  public getActiveConcurrentCount(): number {
    return this.activeConcurrentCount;
  }

  public getGlobalSnapshot(): {
    dayKey: string;
    dailyTokensUsed: number;
    dailyReserved: number;
    monthKey: string;
    monthlyTokensUsed: number;
    monthlyReserved: number;
  } {
    this.rolloverGlobalIfNeeded(this.nowFn());
    return {
      dayKey: this.globalDayKey,
      dailyTokensUsed: this.globalDailyTokensUsed,
      dailyReserved: this.globalDailyReserved,
      monthKey: this.globalMonthKey,
      monthlyTokensUsed: this.globalMonthlyTokensUsed,
      monthlyReserved: this.globalMonthlyReserved,
    };
  }

  public getPublicUserStatus(userId: string): PublicUserUsageStatus {
    const now = this.nowFn();
    this.rolloverGlobalIfNeeded(now);
    const user = this.getOrCreateUserState(userId, now);

    const committed = user.tokensUsed + user.reservedTokens;
    const remainingTokens = Math.max(0, this.limits.dailyUserTokenLimit - committed);
    const chatCommitted = user.chatMessagesUsed + user.reservedChatMessages;
    const remainingChatMessages = Math.max(
      0,
      this.limits.dailyUserChatLimit - chatCommitted
    );
    const warningThresholdReached =
      committed >= Math.floor(this.limits.dailyUserTokenLimit * 0.8) ||
      chatCommitted >= Math.floor(this.limits.dailyUserChatLimit * 0.8);

    return {
      tokensUsed: user.tokensUsed,
      dailyTokenLimit: this.limits.dailyUserTokenLimit,
      remainingTokens,
      chatMessagesUsed: user.chatMessagesUsed,
      dailyChatLimit: this.limits.dailyUserChatLimit,
      remainingChatMessages,
      maxOutputTokens: this.limits.maxOutputTokens,
      resetsAt: getNextUtcMidnightIso(now),
      warningThresholdReached,
      limitReached: remainingTokens <= 0 || remainingChatMessages <= 0,
    };
  }

  /**
   * Synchronous atomic check-and-reserve executed BEFORE awaiting any Gemini API call.
   * Because Node.js runs JS synchronously between awaits, concurrent parallel requests
   * cannot interleave inside this method and bypass limits.
   */
  public reserve(params: ReserveUsageParams): UsageReservation {
    const now = this.nowFn();
    this.rolloverGlobalIfNeeded(now);

    const user = this.getOrCreateUserState(params.userId, now);
    const ipState = this.getOrCreateIpState(params.ip, now);

    // 1. Concurrency cap
    if (
      params.isConcurrentSlot &&
      this.activeConcurrentCount >= this.limits.maxConcurrentWorkflows
    ) {
      throw new UsageProtectionError(
        'Too many AI planning tasks are running at once. Please wait a few seconds and try again.',
        'CONCURRENCY_LIMIT_EXCEEDED',
        429,
        5
      );
    }

    // 2. Per-user sliding window rate limit (req/min)
    const windowCutoff = now - RATE_WINDOW_MS;
    user.recentRequestTimestamps = user.recentRequestTimestamps.filter(
      (ts) => ts > windowCutoff
    );
    if (user.recentRequestTimestamps.length >= this.limits.rateLimitPerMin) {
      const oldestInWindow = user.recentRequestTimestamps[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldestInWindow + RATE_WINDOW_MS - now) / 1000)
      );
      throw new UsageProtectionError(
        `You have reached the rate limit of ${this.limits.rateLimitPerMin} AI requests per minute. Please wait ${retryAfterSec}s before trying again.`,
        'RATE_LIMIT_EXCEEDED',
        429,
        retryAfterSec
      );
    }

    // 3. Per-IP sliding window rate limit (mitigates anonymous session rotation)
    ipState.recentRequestTimestamps = ipState.recentRequestTimestamps.filter(
      (ts) => ts > windowCutoff
    );
    if (ipState.recentRequestTimestamps.length >= this.limits.ipRateLimitPerMin) {
      const oldestIp = ipState.recentRequestTimestamps[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldestIp + RATE_WINDOW_MS - now) / 1000)
      );
      throw new UsageProtectionError(
        `Too many AI requests from your network in the past minute. Please wait ${retryAfterSec}s before trying again.`,
        'RATE_LIMIT_EXCEEDED',
        429,
        retryAfterSec
      );
    }

    // 4. Daily chat message count limit
    const reserveChat = params.isChatMessage ? 1 : 0;
    if (
      reserveChat > 0 &&
      user.chatMessagesUsed + user.reservedChatMessages + reserveChat >
        this.limits.dailyUserChatLimit
    ) {
      throw new UsageProtectionError(
        `You have reached your daily limit of ${this.limits.dailyUserChatLimit} Planning Assistant messages. Your quota resets at 00:00 UTC.`,
        'USER_CHAT_LIMIT_EXCEEDED',
        429
      );
    }

    // 5. Global daily & monthly token budgets
    const globalDailyRemaining =
      this.limits.globalDailyTokenBudget -
      (this.globalDailyTokensUsed + this.globalDailyReserved);
    const globalMonthlyRemaining =
      this.limits.globalMonthlyTokenBudget -
      (this.globalMonthlyTokensUsed + this.globalMonthlyReserved);

    const minNeeded = Math.max(1, params.minimumRequiredTokens ?? 100);
    if (globalDailyRemaining < minNeeded || globalMonthlyRemaining < minNeeded) {
      throw new UsageProtectionError(
        'Trikuma AI planning has reached its service capacity limit for this period. You can continue editing your event plan manually or export your PDF.',
        'GLOBAL_BUDGET_EXCEEDED',
        503
      );
    }

    // 6. Per-user & per-IP daily token quota
    const userRemaining =
      this.limits.dailyUserTokenLimit - (user.tokensUsed + user.reservedTokens);
    if (userRemaining < minNeeded) {
      throw new UsageProtectionError(
        `You have reached your daily limit of ${this.limits.dailyUserTokenLimit.toLocaleString()} AI tokens. Your quota resets at 00:00 UTC.`,
        'USER_DAILY_QUOTA_EXCEEDED',
        429
      );
    }

    const ipRemaining =
      this.limits.ipDailyTokenLimit - (ipState.tokensUsed + ipState.reservedTokens);
    if (ipRemaining < minNeeded) {
      throw new UsageProtectionError(
        'Your network has reached the daily anonymous AI usage allowance. Please try again after 00:00 UTC.',
        'USER_DAILY_QUOTA_EXCEEDED',
        429
      );
    }

    // Commit atomic reservation
    const requestedEstimate = Math.max(minNeeded, Math.round(params.estimatedTokens));
    let remainingReserved = Math.min(
      requestedEstimate,
      userRemaining,
      ipRemaining,
      globalDailyRemaining,
      globalMonthlyRemaining
    );

    user.reservedTokens += remainingReserved;
    user.reservedChatMessages += reserveChat;
    user.recentRequestTimestamps.push(now);

    ipState.reservedTokens += remainingReserved;
    ipState.recentRequestTimestamps.push(now);

    this.globalDailyReserved += remainingReserved;
    this.globalMonthlyReserved += remainingReserved;

    let slotActive = Boolean(params.isConcurrentSlot);
    if (slotActive) {
      this.activeConcurrentCount += 1;
    }

    let chatSettled = false;
    let released = false;
    const reservationDayKey = this.globalDayKey;
    const reservationMonthKey = this.globalMonthKey;

    return {
      recordAttempt: ({ requestType, modelName, usage }) => {
        const callNow = this.nowFn();
        this.rolloverGlobalIfNeeded(callNow);

        const actualTotal = Math.max(
          0,
          Math.round(
            usage.totalTokens ||
              usage.inputTokens + usage.outputTokens + usage.thinkingTokens
          )
        );

        // Deduct from our remaining reservation first
        const consumedFromReserve = Math.min(remainingReserved, actualTotal);
        if (consumedFromReserve > 0) {
          remainingReserved -= consumedFromReserve;
          if (user.dayKey === reservationDayKey) {
            user.reservedTokens = Math.max(0, user.reservedTokens - consumedFromReserve);
          }
          if (ipState.dayKey === reservationDayKey) {
            ipState.reservedTokens = Math.max(
              0,
              ipState.reservedTokens - consumedFromReserve
            );
          }
          if (this.globalDayKey === reservationDayKey) {
            this.globalDailyReserved = Math.max(
              0,
              this.globalDailyReserved - consumedFromReserve
            );
          }
          if (this.globalMonthKey === reservationMonthKey) {
            this.globalMonthlyReserved = Math.max(
              0,
              this.globalMonthlyReserved - consumedFromReserve
            );
          }
        }

        // Record actual token usage against current day/month buckets
        const currentUser = this.getOrCreateUserState(params.userId, callNow);
        const currentIp = this.getOrCreateIpState(params.ip, callNow);

        currentUser.tokensUsed += actualTotal;
        currentIp.tokensUsed += actualTotal;
        this.globalDailyTokensUsed += actualTotal;
        this.globalMonthlyTokensUsed += actualTotal;

        if (reserveChat > 0 && !chatSettled) {
          chatSettled = true;
          if (user.dayKey === reservationDayKey) {
            user.reservedChatMessages = Math.max(
              0,
              user.reservedChatMessages - reserveChat
            );
          }
          currentUser.chatMessagesUsed += reserveChat;
        }

        const record: UsageRecord = {
          id: `usg-${callNow}-${Math.random().toString(36).slice(2, 8)}`,
          userId: params.userId,
          requestType,
          modelName,
          inputTokens: Math.max(0, Math.round(usage.inputTokens)),
          outputTokens: Math.max(0, Math.round(usage.outputTokens)),
          thinkingTokens: Math.max(0, Math.round(usage.thinkingTokens)),
          totalTokens: actualTotal,
          timestamp: new Date(callNow).toISOString(),
        };
        this.ledger.push(record);
        return record;
      },

      release: () => {
        if (released) return;
        released = true;

        if (remainingReserved > 0) {
          if (user.dayKey === reservationDayKey) {
            user.reservedTokens = Math.max(0, user.reservedTokens - remainingReserved);
          }
          if (ipState.dayKey === reservationDayKey) {
            ipState.reservedTokens = Math.max(
              0,
              ipState.reservedTokens - remainingReserved
            );
          }
          if (this.globalDayKey === reservationDayKey) {
            this.globalDailyReserved = Math.max(
              0,
              this.globalDailyReserved - remainingReserved
            );
          }
          if (this.globalMonthKey === reservationMonthKey) {
            this.globalMonthlyReserved = Math.max(
              0,
              this.globalMonthlyReserved - remainingReserved
            );
          }
          remainingReserved = 0;
        }

        if (reserveChat > 0 && !chatSettled) {
          chatSettled = true;
          if (user.dayKey === reservationDayKey) {
            user.reservedChatMessages = Math.max(
              0,
              user.reservedChatMessages - reserveChat
            );
          }
        }

        if (slotActive) {
          slotActive = false;
          this.activeConcurrentCount = Math.max(0, this.activeConcurrentCount - 1);
        }
      },
    };
  }

  private rolloverGlobalIfNeeded(nowMs: number): void {
    const dayKey = getUtcDayKey(nowMs);
    if (dayKey !== this.globalDayKey) {
      this.globalDayKey = dayKey;
      this.globalDailyTokensUsed = 0;
      this.globalDailyReserved = 0;
    }
    const monthKey = getUtcMonthKey(nowMs);
    if (monthKey !== this.globalMonthKey) {
      this.globalMonthKey = monthKey;
      this.globalMonthlyTokensUsed = 0;
      this.globalMonthlyReserved = 0;
    }
  }

  private getOrCreateUserState(userId: string, nowMs: number): UserLedgerState {
    const dayKey = getUtcDayKey(nowMs);
    const existing = this.users.get(userId);
    if (!existing || existing.dayKey !== dayKey) {
      const fresh: UserLedgerState = {
        dayKey,
        tokensUsed: 0,
        reservedTokens: 0,
        chatMessagesUsed: 0,
        reservedChatMessages: 0,
        recentRequestTimestamps: existing
          ? existing.recentRequestTimestamps.filter((ts) => ts > nowMs - RATE_WINDOW_MS)
          : [],
      };
      this.users.set(userId, fresh);
      return fresh;
    }
    return existing;
  }

  private getOrCreateIpState(ip: string, nowMs: number): IpLedgerState {
    const dayKey = getUtcDayKey(nowMs);
    const existing = this.ips.get(ip);
    if (!existing || existing.dayKey !== dayKey) {
      const fresh: IpLedgerState = {
        dayKey,
        tokensUsed: 0,
        reservedTokens: 0,
        recentRequestTimestamps: existing
          ? existing.recentRequestTimestamps.filter((ts) => ts > nowMs - RATE_WINDOW_MS)
          : [],
      };
      this.ips.set(ip, fresh);
      return fresh;
    }
    return existing;
  }
}

export const defaultUsageProtection = new AIUsageProtectionStore();
