import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';

export const DEFAULT_RETRY_DELAYS_MS = [2000, 4000, 8000] as const;

export function getModelConfig(): {
  primaryModel: string;
  fallbackModel: string;
} {
  const primaryModel =
    process.env.GEMINI_PRIMARY_MODEL?.trim() || 'gemini-4-hydrogen';
  const fallbackModel =
    process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-3.1-flash-lite';
  return { primaryModel, fallbackModel };
}

export class GeminiWorkflowError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly retryable: boolean;
  public readonly failedAgent?: string;

  constructor(
    message: string,
    code: string,
    statusCode = 500,
    options?: { retryable?: boolean; failedAgent?: string }
  ) {
    super(message);
    this.name = 'GeminiWorkflowError';
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = options?.retryable ?? false;
    this.failedAgent = options?.failedAgent;
  }
}

export function getConfiguredApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return raw;
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    throw new GeminiWorkflowError(
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to run the multi-agent planner.',
      'MISSING_API_KEY',
      503,
      { retryable: false }
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractStatusCode(err: unknown, rawMessage: string): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>;
    const direct = Number(record.status ?? record.statusCode ?? record.code);
    if (Number.isFinite(direct) && direct >= 100 && direct < 600) {
      return direct;
    }
    if (typeof record.error === 'object' && record.error !== null) {
      const nested = Number((record.error as Record<string, unknown>).code);
      if (Number.isFinite(nested) && nested >= 100 && nested < 600) {
        return nested;
      }
    }
  }

  // Detect JSON-encoded error payloads returned as strings in SDK Error.message
  const codeMatch = rawMessage.match(/"code"\s*:\s*(\d{3})/);
  if (codeMatch) {
    return Number(codeMatch[1]);
  }
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
  if (statusMatch) {
    return Number(statusMatch[1]);
  }
  return undefined;
}

export function classifyGeminiError(err: unknown): GeminiWorkflowError {
  if (err instanceof GeminiWorkflowError) {
    return err;
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();
  const status = extractStatusCode(err, rawMessage);

  // Permanent auth / key errors (never retry)
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return new GeminiWorkflowError(
      'The Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
      'INVALID_API_KEY',
      403,
      { retryable: false }
    );
  }

  // Permanent malformed request / invalid argument (never retry)
  if (
    status === 400 ||
    lower.includes('invalid_argument') ||
    lower.includes('bad request')
  ) {
    return new GeminiWorkflowError(
      'The event request could not be processed by Gemini due to invalid input parameters.',
      'INVALID_REQUEST',
      400,
      { retryable: false }
    );
  }

  // Model not found (permanent on that model, handled via fallback check if primary)
  if (status === 404 || lower.includes('not_found')) {
    return new GeminiWorkflowError(
      'The configured Gemini model is currently unavailable.',
      'MODEL_NOT_FOUND',
      404,
      { retryable: false }
    );
  }

  // Temporary 429 rate-limit / quota
  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return new GeminiWorkflowError(
      'Gemini is temporarily busy due to high demand. Please try again in a moment.',
      'QUOTA_EXCEEDED',
      429,
      { retryable: true }
    );
  }

  // Temporary 503 UNAVAILABLE & other temporary 5xx errors
  if (
    status === 503 ||
    (typeof status === 'number' && status >= 500 && status < 600) ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('service unavailable') ||
    lower.includes('bad gateway') ||
    lower.includes('gateway timeout') ||
    lower.includes('high demand')
  ) {
    return new GeminiWorkflowError(
      'Gemini is temporarily busy. Please try again in a moment.',
      'TEMPORARY_UNAVAILABLE',
      status ?? 503,
      { retryable: true }
    );
  }

  // Temporary network / connection interruptions
  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout') ||
    lower.includes('network') ||
    lower.includes('socket')
  ) {
    return new GeminiWorkflowError(
      'A temporary network interruption occurred while contacting Gemini. Please try again in a moment.',
      'NETWORK_ERROR',
      502,
      { retryable: true }
    );
  }

  return new GeminiWorkflowError(
    'The AI planning service encountered an unexpected error. Please try again.',
    'AGENT_FAILED',
    502,
    { retryable: false }
  );
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldAllowModelFallback(err: GeminiWorkflowError): boolean {
  return (
    err.code === 'TEMPORARY_UNAVAILABLE' ||
    err.code === 'QUOTA_EXCEEDED' ||
    err.code === 'MODEL_NOT_FOUND'
  );
}

function supportsThinkingLevel(modelName: string): boolean {
  return modelName === 'gemini-4-hydrogen' || modelName === 'gemini-4-neon';
}

export interface GeminiUsageMetadataPayload {
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
}

export type ContentGenerator = (args: {
  model: string;
  contents: string;
  config: Record<string, unknown>;
}) => Promise<{
  text?: string;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
}>;

export interface GenerateStructuredOptions {
  ai?: GoogleGenAI;
  generateContentFn?: ContentGenerator;
  agentName: string;
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  thinkingLevel?: ThinkingLevel;
  maxOutputTokens?: number;
  primaryModel?: string;
  fallbackModel?: string;
  retryDelaysMs?: readonly number[];
  sleepFn?: (ms: number) => Promise<void>;
  signal?: AbortSignal;
  onStatusNotice?: (message: string) => void;
  onUsage?: (info: {
    modelName: string;
    usage: GeminiUsageMetadataPayload;
  }) => void;
}

function normalizeUsageMetadata(
  raw?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  }
): GeminiUsageMetadataPayload {
  const inputTokens = Math.max(0, Number(raw?.promptTokenCount ?? 0) || 0);
  const outputTokens = Math.max(0, Number(raw?.candidatesTokenCount ?? 0) || 0);
  const thinkingTokens = Math.max(0, Number(raw?.thoughtsTokenCount ?? 0) || 0);
  const computedSum = inputTokens + outputTokens + thinkingTokens;
  const totalTokens = Math.max(
    computedSum,
    Math.max(0, Number(raw?.totalTokenCount ?? 0) || 0)
  );
  return {
    inputTokens,
    outputTokens,
    thinkingTokens,
    totalTokens,
  };
}

export async function generateStructuredJson<T>(
  params: GenerateStructuredOptions
): Promise<{
  data: T;
  modelUsed: string;
  usedFallback: boolean;
  retriesUsed: number;
  usage: GeminiUsageMetadataPayload;
}> {
  const {
    ai,
    generateContentFn,
    agentName,
    systemInstruction,
    prompt,
    responseSchema,
    thinkingLevel,
    maxOutputTokens,
    retryDelaysMs = DEFAULT_RETRY_DELAYS_MS,
    sleepFn = defaultSleep,
    signal,
    onStatusNotice,
    onUsage,
  } = params;

  const modelConfig = getModelConfig();
  const primary = params.primaryModel ?? modelConfig.primaryModel;
  const fallback = params.fallbackModel ?? modelConfig.fallbackModel;

  const cumulativeUsage: GeminiUsageMetadataPayload = {
    inputTokens: 0,
    outputTokens: 0,
    thinkingTokens: 0,
    totalTokens: 0,
  };

  const invokeModel: ContentGenerator =
    generateContentFn ??
    (async (args) => {
      if (!ai) {
        throw new GeminiWorkflowError('Gemini client is not initialized.', 'MISSING_API_KEY', 503);
      }
      const res = await ai.models.generateContent(args as never);
      return {
        text: res.text,
        usageMetadata: res.usageMetadata as
          | {
              promptTokenCount?: number;
              candidatesTokenCount?: number;
              thoughtsTokenCount?: number;
              totalTokenCount?: number;
            }
          | undefined,
      };
    });

  const runWithRetries = async (
    modelName: string,
    isFallback: boolean
  ): Promise<{ data: T; retriesUsed: number }> => {
    const maxRetries = retryDelaysMs.length;
    let lastError: GeminiWorkflowError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (signal?.aborted) {
        throw new GeminiWorkflowError('Workflow was cancelled.', 'ABORTED', 499);
      }

      try {
        const config: Record<string, unknown> = {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        };

        if (typeof maxOutputTokens === 'number' && maxOutputTokens > 0) {
          config.maxOutputTokens = Math.round(maxOutputTokens);
        }

        if (thinkingLevel && supportsThinkingLevel(modelName)) {
          config.thinkingConfig = { thinkingLevel };
        }

        const response = await invokeModel({
          model: modelName,
          contents: prompt,
          config,
        });

        const attemptUsage = normalizeUsageMetadata(response.usageMetadata);
        cumulativeUsage.inputTokens += attemptUsage.inputTokens;
        cumulativeUsage.outputTokens += attemptUsage.outputTokens;
        cumulativeUsage.thinkingTokens += attemptUsage.thinkingTokens;
        cumulativeUsage.totalTokens += attemptUsage.totalTokens;
        onUsage?.({ modelName, usage: attemptUsage });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new GeminiWorkflowError(
            `${agentName} returned an empty response. Please try again.`,
            'INVALID_JSON',
            502,
            { retryable: true }
          );
        }

        try {
          return { data: JSON.parse(rawText) as T, retriesUsed: attempt };
        } catch {
          throw new GeminiWorkflowError(
            `${agentName} returned an unexpected response format. Please retry.`,
            'INVALID_JSON',
            502,
            { retryable: true }
          );
        }
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastError = classified;

        if (classified.retryable && attempt < maxRetries) {
          const delayMs = retryDelaysMs[attempt];
          const delaySec = Math.round(delayMs / 1000);
          onStatusNotice?.(
            `${agentName} is waiting ${delaySec}s before retry ${attempt + 1} of ${maxRetries}${
              isFallback ? ` (${modelName})` : ''
            }…`
          );
          await sleepFn(delayMs);
          continue;
        }
        throw classified;
      }
    }

    throw (
      lastError ??
      new GeminiWorkflowError(
        `${agentName} could not complete the request.`,
        'AGENT_FAILED',
        502
      )
    );
  };

  try {
    const primaryRes = await runWithRetries(primary, false);
    return {
      data: primaryRes.data,
      modelUsed: primary,
      usedFallback: false,
      retriesUsed: primaryRes.retriesUsed,
      usage: cumulativeUsage,
    };
  } catch (primaryErr) {
    const classified = classifyGeminiError(primaryErr);

    if (fallback && fallback !== primary && shouldAllowModelFallback(classified)) {
      onStatusNotice?.(
        `${agentName} is switching to fallback model (${fallback}) after temporary unavailability…`
      );
      const fallbackRes = await runWithRetries(fallback, true);
      return {
        data: fallbackRes.data,
        modelUsed: fallback,
        usedFallback: true,
        retriesUsed: fallbackRes.retriesUsed,
        usage: cumulativeUsage,
      };
    }

    throw classified;
  }
}
