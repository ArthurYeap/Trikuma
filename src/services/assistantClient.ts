import {
  AssistantProposal,
  EventProject,
  PlanRevision,
  PublicUsageStatus,
} from '../types/trikuma';
import { authorizedFetch } from './sessionClient';

export class AssistantApiError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly usage?: PublicUsageStatus;

  constructor(
    message: string,
    code = 'ASSISTANT_ERROR',
    statusCode = 500,
    usage?: PublicUsageStatus
  ) {
    super(message);
    this.name = 'AssistantApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.usage = usage;
  }
}

export interface ProposeChangesResult {
  kind: 'proposal' | 'clarification' | 'refusal';
  reply: string;
  clarificationQuestion?: string;
  proposal?: AssistantProposal;
  usage: PublicUsageStatus;
}

export interface ConfirmChangesResult {
  updatedEvent: EventProject;
  revision: PlanRevision;
  usage: PublicUsageStatus;
}

export interface UndoRevisionResult {
  updatedEvent: EventProject;
  undoneRevisionId: string;
  usage: PublicUsageStatus;
}

async function parseErrorResponse(res: Response): Promise<AssistantApiError> {
  let message = `Unable to reach the Planning Assistant (${res.status}). Please try again.`;
  let code = 'SERVER_ERROR';
  let usage: PublicUsageStatus | undefined;
  try {
    const json = (await res.json()) as {
      error?: string;
      code?: string;
      usage?: PublicUsageStatus;
    };
    if (json.error) message = json.error;
    if (json.code) code = json.code;
    if (json.usage) usage = json.usage;
  } catch {
    // Use fallback message
  }
  return new AssistantApiError(message, code, res.status, usage);
}

export async function proposePlanChanges(params: {
  eventSnapshot: EventProject;
  userMessage: string;
  conversationHistory: { role: 'user' | 'assistant'; content: string }[];
  currency: string;
}): Promise<ProposeChangesResult> {
  let res: Response;
  try {
    res = await authorizedFetch('/api/assistant/propose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    throw new AssistantApiError(
      'Unable to reach the Trikuma server. Check your network connection and try again.',
      'NETWORK_ERROR',
      0
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as ProposeChangesResult;
}

export async function confirmPlanProposal(params: {
  proposalId: string;
  eventId: string;
  eventSnapshot: EventProject;
  currency: string;
}): Promise<ConfirmChangesResult> {
  let res: Response;
  try {
    res = await authorizedFetch('/api/assistant/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    throw new AssistantApiError(
      'Network error while confirming changes. Your event plan was not modified.',
      'NETWORK_ERROR',
      0
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as ConfirmChangesResult;
}

export async function undoPlanRevision(params: {
  revisionId: string;
  eventId: string;
  eventSnapshot: EventProject;
}): Promise<UndoRevisionResult> {
  let res: Response;
  try {
    res = await authorizedFetch('/api/assistant/undo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    throw new AssistantApiError(
      'Network error while restoring previous revision.',
      'NETWORK_ERROR',
      0
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as UndoRevisionResult;
}
