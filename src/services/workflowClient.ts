import {
  AgentActivityItem,
  AgentDecompositionNode,
  AgentRole,
  BudgetItem,
  ChecklistTask,
  PublicUsageStatus,
  ResumeWorkflowState,
  ReviewFinding,
  ScheduleItem,
  StaffingSuggestion,
  StrategicPlanSummary,
  TeamMember,
} from '../types/trikuma';
import { authorizedFetch } from './sessionClient';

export interface GeneratePlanRequest {
  eventId?: string;
  name: string;
  type: string;
  date: string;
  location: string;
  budget: number;
  currency: string;
  guests: number;
  requirements: string;
  contingencyPct: number;
  plannerName: string;
  teamMembers?: TeamMember[];
  resumeState?: ResumeWorkflowState;
}

export interface WorkflowStreamPayload {
  type: 'progress' | 'complete';
  currentAgent: AgentRole | null;
  phaseLabel: string;
  revisionAttempt: number;
  maxRevisions: number;
  strategicPlan?: StrategicPlanSummary;
  agentDecomposition?: AgentDecompositionNode[];
  agentActivity?: AgentActivityItem[];
  reviewFindings?: ReviewFinding[];
  schedule?: ScheduleItem[];
  budgetItems?: BudgetItem[];
  checklist?: ChecklistTask[];
  staffingSuggestions?: StaffingSuggestion[];
  resumeState?: ResumeWorkflowState;
  finalStatus?: 'Reviewed' | 'In Review';
  workflowOutcome?: 'approved' | 'unresolved_warnings';
  usage?: PublicUsageStatus;
}

export class WorkflowApiError extends Error {
  public readonly code: string;
  public readonly failedAgent?: AgentRole | null;
  public readonly usage?: PublicUsageStatus;

  constructor(
    message: string,
    code = 'WORKFLOW_ERROR',
    failedAgent?: AgentRole | null,
    usage?: PublicUsageStatus
  ) {
    super(message);
    this.name = 'WorkflowApiError';
    this.code = code;
    this.failedAgent = failedAgent;
    this.usage = usage;
  }
}

export async function generateEventPlanStream(
  payload: GeneratePlanRequest,
  onProgress: (event: WorkflowStreamPayload) => void,
  signal?: AbortSignal
): Promise<WorkflowStreamPayload> {
  let response: Response;
  try {
    response = await authorizedFetch('/api/events/generate-plan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new WorkflowApiError('Plan generation was cancelled.', 'ABORTED');
    }
    throw new WorkflowApiError(
      'Unable to reach the Trikuma backend server. Check your connection and retry.',
      'NETWORK_ERROR'
    );
  }

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok || !contentType.includes('text/event-stream')) {
    let message = `Gemini is temporarily unavailable (${response.status}). Please try again in a moment.`;
    let code = 'SERVER_ERROR';
    let usage: PublicUsageStatus | undefined;
    try {
      const errorJson = (await response.json()) as {
        error?: string;
        code?: string;
        usage?: PublicUsageStatus;
      };
      if (errorJson.error) message = errorJson.error;
      if (errorJson.code) code = errorJson.code;
      if (errorJson.usage) usage = errorJson.usage;
    } catch {
      // Fall back to friendly status message
    }
    throw new WorkflowApiError(message, code, undefined, usage);
  }

  if (!response.body) {
    throw new WorkflowApiError(
      'Streaming response body was unavailable from the server.',
      'NETWORK_ERROR'
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completedPayload: WorkflowStreamPayload | null = null;

  const processBlock = (rawBlock: string) => {
    const lines = rawBlock.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      throw new WorkflowApiError(
        'Received an unexpected response format from the agent workflow stream. Please retry.',
        'INVALID_JSON'
      );
    }

    if (eventName === 'workflow_error') {
      const errObj = parsed as {
        error?: string;
        code?: string;
        failedAgent?: AgentRole | null;
        usage?: PublicUsageStatus;
      };
      throw new WorkflowApiError(
        errObj.error || 'Agent workflow failed. Please try again.',
        errObj.code || 'AGENT_FAILED',
        errObj.failedAgent ?? null,
        errObj.usage
      );
    }

    if (eventName === 'progress') {
      onProgress(parsed as WorkflowStreamPayload);
    } else if (eventName === 'complete') {
      completedPayload = parsed as WorkflowStreamPayload;
      onProgress(completedPayload);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const block = buffer.slice(0, separatorIndex).trim();
      buffer = buffer.slice(separatorIndex + 2);
      if (block) {
        processBlock(block);
      }
      separatorIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }

  if (!completedPayload) {
    throw new WorkflowApiError(
      'The workflow stream ended before completion. Any generated results were preserved—click Retry to continue.',
      'STREAM_INCOMPLETE'
    );
  }

  return completedPayload;
}
