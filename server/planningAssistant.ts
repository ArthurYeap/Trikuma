import crypto from 'node:crypto';
import { ThinkingLevel, Type, type Schema } from '@google/genai';
import {
  type ContentGenerator,
  createGeminiClient,
  GeminiWorkflowError,
  generateStructuredJson,
} from './geminiClient.ts';
import type {
  AIUsageProtectionStore,
  PublicUserUsageStatus,
} from './usageProtection.ts';

export type EditableSectionName =
  | 'Event Details'
  | 'Strategic Workstreams'
  | 'Team & Staffing'
  | 'Event Schedule'
  | 'Budget Breakdown'
  | 'Preparation Checklist';

export type OperationType =
  | 'update_event_details'
  | 'add_workstream'
  | 'update_workstream'
  | 'add_schedule_item'
  | 'update_schedule_item'
  | 'add_budget_item'
  | 'update_budget_item'
  | 'add_checklist_task'
  | 'update_checklist_task'
  | 'add_staffing_suggestion'
  | 'update_staffing_suggestion'
  | 'add_team_member'
  | 'update_team_member';

export interface PlanSnapshot {
  id: string;
  name: string;
  type: string;
  date: string;
  location: string;
  budget: number;
  guests: number;
  requirements: string;
  status: 'Reviewed' | 'In Review' | 'Draft — Pending AI Workflow';
  isDemo: boolean;
  thumbnailUrl?: string;
  createdAt: string;
  strategicPlan?: {
    planningThesis: string;
    sequencingRationale: string;
    milestones: string[];
    bottlenecks: string[];
  };
  teamMembers: {
    id: string;
    name: string;
    memberType:
      | 'Event Planner / Main Coordinator'
      | 'Team Lead'
      | 'Staff Member'
      | 'Volunteer'
      | 'External Vendor';
    role: string;
    responsibilities: string;
    contact?: string;
    availability?: string;
  }[];
  staffingSuggestions: {
    id: string;
    role: string;
    memberType:
      | 'Event Planner / Main Coordinator'
      | 'Team Lead'
      | 'Staff Member'
      | 'Volunteer'
      | 'External Vendor';
    suggestedCount: number;
    responsibilities: string;
    rationale: string;
    priority: 'High' | 'Medium' | 'Low';
    status: 'suggested' | 'accepted' | 'rejected';
  }[];
  schedule: {
    id: string;
    workstreamId?: string;
    startTime: string;
    endTime: string;
    durationMinutes?: number;
    title: string;
    location: string;
    notes: string;
  }[];
  budgetItems: {
    id: string;
    workstreamId?: string;
    category: string;
    allocated: number;
    committed: number;
    vendor: string;
    status: 'Confirmed' | 'Quoted' | 'Estimated';
  }[];
  checklist: {
    id: string;
    workstreamId?: string;
    title: string;
    phase: '60+ Days Out' | '30 Days Out' | 'Event Week' | 'Day Of';
    assignee: string;
    dueDate: string;
    priority: 'High' | 'Medium' | 'Low';
    completed: boolean;
  }[];
  reviewFindings: {
    id: string;
    severity: 'Critical' | 'Advisory' | 'Verified';
    area: string;
    title: string;
    detail: string;
    recommendation: string;
    resolved: boolean;
  }[];
  agentDecomposition: {
    id: string;
    workstream: string;
    description: string;
    objective: string;
    whyItMatters: string;
    activities: string[];
    deliverables: string[];
    dependencies: string[];
    sequencingNote: string;
    priority: 'High' | 'Medium' | 'Low';
    status: 'Not Started' | 'In Progress' | 'Ready' | 'Blocked' | 'Completed';
  }[];
  agentActivity: {
    id: string;
    agent: 'Mastermind' | 'Workhorse' | 'DevilsAdvocate';
    timestamp: string;
    action: string;
    outputSummary: string;
  }[];
  revisionHistory?: PlanRevisionRecord[];
}

export interface AssistantOperationInput {
  opType: OperationType;
  targetId?: string;
  explanation: string;
  warning?: string;
  // Event details
  name?: string;
  type?: string;
  date?: string;
  location?: string;
  budget?: number;
  guests?: number;
  requirements?: string;
  // Workstream
  workstream?: string;
  description?: string;
  objective?: string;
  whyItMatters?: string;
  activities?: string[];
  deliverables?: string[];
  dependencies?: string[];
  sequencingNote?: string;
  priority?: 'High' | 'Medium' | 'Low';
  workstreamStatus?: 'Not Started' | 'In Progress' | 'Ready' | 'Blocked' | 'Completed';
  // Schedule
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  title?: string;
  notes?: string;
  workstreamId?: string;
  // Budget
  category?: string;
  allocated?: number;
  committed?: number;
  vendor?: string;
  budgetStatus?: 'Confirmed' | 'Quoted' | 'Estimated';
  // Checklist
  phase?: '60+ Days Out' | '30 Days Out' | 'Event Week' | 'Day Of';
  assignee?: string;
  dueDate?: string;
  completed?: boolean;
  // Staffing & Team
  role?: string;
  memberType?:
    | 'Event Planner / Main Coordinator'
    | 'Team Lead'
    | 'Staff Member'
    | 'Volunteer'
    | 'External Vendor';
  suggestedCount?: number;
  responsibilities?: string;
  rationale?: string;
  suggestionStatus?: 'suggested' | 'accepted' | 'rejected';
  memberName?: string;
  contact?: string;
  availability?: string;
}

export interface ProposalFieldPreview {
  id: string;
  section: EditableSectionName;
  fieldLabel: string;
  originalValue: string;
  proposedValue: string;
  explanation: string;
  warning?: string;
}

export interface DownstreamTriggers {
  recalculateBudgetCatering: boolean;
  recalculateSchedule: boolean;
  runDevilsAdvocateReview: boolean;
}

export interface PendingProposalRecord {
  proposalId: string;
  eventId: string;
  ownerUserId: string;
  createdAt: string;
  expiresAtMs: number;
  consumed: boolean;
  userRequest: string;
  assistantReply: string;
  summary: string;
  consequences: string[];
  operations: AssistantOperationInput[];
  previews: ProposalFieldPreview[];
  downstreamTriggers: DownstreamTriggers;
}

export interface RevisionSectionSnapshot {
  eventDetails?: {
    name: string;
    type: string;
    date: string;
    location: string;
    budget: number;
    guests: number;
    requirements: string;
  };
  agentDecomposition?: PlanSnapshot['agentDecomposition'];
  teamMembers?: PlanSnapshot['teamMembers'];
  staffingSuggestions?: PlanSnapshot['staffingSuggestions'];
  schedule?: PlanSnapshot['schedule'];
  budgetItems?: PlanSnapshot['budgetItems'];
  checklist?: PlanSnapshot['checklist'];
  reviewFindings?: PlanSnapshot['reviewFindings'];
  status?: PlanSnapshot['status'];
}

export interface PlanRevisionRecord {
  revisionId: string;
  timestamp: string;
  userRequest: string;
  summary: string;
  changesApplied: string[];
  previousValues: RevisionSectionSnapshot;
  newValues: RevisionSectionSnapshot;
  reviewOutcome: 'approved' | 'warnings_flagged' | 'not_needed' | 'incomplete';
  reviewWarning?: string;
  undone?: boolean;
}

export interface AssistantProposeResponse {
  kind: 'proposal' | 'clarification' | 'refusal';
  reply: string;
  clarificationQuestion?: string;
  proposal?: {
    proposalId: string;
    eventId: string;
    createdAt: string;
    summary: string;
    consequences: string[];
    previews: ProposalFieldPreview[];
    downstreamTriggers: DownstreamTriggers;
  };
  usage: PublicUserUsageStatus;
}

export interface AssistantConfirmResponse {
  updatedEvent: PlanSnapshot;
  revision: PlanRevisionRecord;
  usage: PublicUserUsageStatus;
}

export interface AssistantUndoResponse {
  updatedEvent: PlanSnapshot;
  undoneRevisionId: string;
  usage: PublicUserUsageStatus;
}

interface RawGeminiAssistantPayload {
  responseType: 'proposal' | 'clarification' | 'refusal';
  assistantReply: string;
  clarificationQuestion?: string;
  refusalReason?: string;
  proposalSummary?: string;
  consequences?: string[];
  downstreamTriggers?: {
    recalculateBudgetCatering?: boolean;
    recalculateSchedule?: boolean;
    runDevilsAdvocateReview?: boolean;
  };
  operations?: AssistantOperationInput[];
}

const VALID_OP_TYPES = new Set<OperationType>([
  'update_event_details',
  'add_workstream',
  'update_workstream',
  'add_schedule_item',
  'update_schedule_item',
  'add_budget_item',
  'update_budget_item',
  'add_checklist_task',
  'update_checklist_task',
  'add_staffing_suggestion',
  'update_staffing_suggestion',
  'add_team_member',
  'update_team_member',
]);

const VALID_MEMBER_TYPES = new Set<PlanSnapshot['teamMembers'][number]['memberType']>([
  'Event Planner / Main Coordinator',
  'Team Lead',
  'Staff Member',
  'Volunteer',
  'External Vendor',
]);

const VALID_PHASES = new Set<PlanSnapshot['checklist'][number]['phase']>([
  '60+ Days Out',
  '30 Days Out',
  'Event Week',
  'Day Of',
]);

const VALID_PRIORITIES = new Set<'High' | 'Medium' | 'Low'>(['High', 'Medium', 'Low']);

const VALID_BUDGET_STATUSES = new Set<'Confirmed' | 'Quoted' | 'Estimated'>([
  'Confirmed',
  'Quoted',
  'Estimated',
]);

const VALID_WORKSTREAM_STATUSES = new Set<
  PlanSnapshot['agentDecomposition'][number]['status']
>(['Not Started', 'In Progress', 'Ready', 'Blocked', 'Completed']);

const ASSISTANT_PROPOSAL_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    responseType: {
      type: Type.STRING,
      enum: ['proposal', 'clarification', 'refusal'],
    },
    assistantReply: { type: Type.STRING },
    clarificationQuestion: { type: Type.STRING },
    refusalReason: { type: Type.STRING },
    proposalSummary: { type: Type.STRING },
    consequences: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    downstreamTriggers: {
      type: Type.OBJECT,
      properties: {
        recalculateBudgetCatering: { type: Type.BOOLEAN },
        recalculateSchedule: { type: Type.BOOLEAN },
        runDevilsAdvocateReview: { type: Type.BOOLEAN },
      },
      required: [
        'recalculateBudgetCatering',
        'recalculateSchedule',
        'runDevilsAdvocateReview',
      ],
    },
    operations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          opType: {
            type: Type.STRING,
            enum: Array.from(VALID_OP_TYPES),
          },
          targetId: { type: Type.STRING },
          explanation: { type: Type.STRING },
          warning: { type: Type.STRING },
          name: { type: Type.STRING },
          type: { type: Type.STRING },
          date: { type: Type.STRING },
          location: { type: Type.STRING },
          budget: { type: Type.NUMBER },
          guests: { type: Type.INTEGER },
          requirements: { type: Type.STRING },
          workstream: { type: Type.STRING },
          description: { type: Type.STRING },
          objective: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
          activities: { type: Type.ARRAY, items: { type: Type.STRING } },
          deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
          dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
          sequencingNote: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
          workstreamStatus: {
            type: Type.STRING,
            enum: ['Not Started', 'In Progress', 'Ready', 'Blocked', 'Completed'],
          },
          startTime: { type: Type.STRING },
          endTime: { type: Type.STRING },
          durationMinutes: { type: Type.INTEGER },
          title: { type: Type.STRING },
          notes: { type: Type.STRING },
          workstreamId: { type: Type.STRING },
          category: { type: Type.STRING },
          allocated: { type: Type.NUMBER },
          committed: { type: Type.NUMBER },
          vendor: { type: Type.STRING },
          budgetStatus: {
            type: Type.STRING,
            enum: ['Confirmed', 'Quoted', 'Estimated'],
          },
          phase: {
            type: Type.STRING,
            enum: ['60+ Days Out', '30 Days Out', 'Event Week', 'Day Of'],
          },
          assignee: { type: Type.STRING },
          dueDate: { type: Type.STRING },
          completed: { type: Type.BOOLEAN },
          role: { type: Type.STRING },
          memberType: {
            type: Type.STRING,
            enum: Array.from(VALID_MEMBER_TYPES),
          },
          suggestedCount: { type: Type.INTEGER },
          responsibilities: { type: Type.STRING },
          rationale: { type: Type.STRING },
          suggestionStatus: {
            type: Type.STRING,
            enum: ['suggested', 'accepted', 'rejected'],
          },
          memberName: { type: Type.STRING },
          contact: { type: Type.STRING },
          availability: { type: Type.STRING },
        },
        required: ['opType', 'explanation'],
      },
    },
  },
  required: ['responseType', 'assistantReply'],
};

interface ImpactRecalcOutput {
  budgetAdjustments: {
    id: string;
    allocated: number;
    committed?: number;
  }[];
  newBudgetItems: {
    category: string;
    allocated: number;
    committed: number;
    vendor: string;
    status: 'Quoted' | 'Estimated';
  }[];
  scheduleAdjustments: {
    id: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    notes?: string;
  }[];
  staffingAdjustmentNote: string;
}

const IMPACT_RECALC_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    budgetAdjustments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          allocated: { type: Type.NUMBER },
          committed: { type: Type.NUMBER },
        },
        required: ['id', 'allocated'],
      },
    },
    newBudgetItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          allocated: { type: Type.NUMBER },
          committed: { type: Type.NUMBER },
          vendor: { type: Type.STRING },
          status: { type: Type.STRING, enum: ['Quoted', 'Estimated'] },
        },
        required: ['category', 'allocated', 'committed', 'vendor', 'status'],
      },
    },
    scheduleAdjustments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          startTime: { type: Type.STRING },
          endTime: { type: Type.STRING },
          durationMinutes: { type: Type.INTEGER },
          notes: { type: Type.STRING },
        },
        required: ['id', 'startTime', 'endTime', 'durationMinutes'],
      },
    },
    staffingAdjustmentNote: { type: Type.STRING },
  },
  required: [
    'budgetAdjustments',
    'newBudgetItems',
    'scheduleAdjustments',
    'staffingAdjustmentNote',
  ],
};

interface SelectiveReviewOutput {
  overallStatus: 'approved' | 'needs_revision';
  verdictSummary: string;
  findings: {
    severity: 'Critical' | 'Advisory' | 'Verified';
    area: string;
    title: string;
    detail: string;
    recommendation: string;
  }[];
}

const SELECTIVE_REVIEW_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overallStatus: { type: Type.STRING, enum: ['approved', 'needs_revision'] },
    verdictSummary: { type: Type.STRING },
    findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          severity: {
            type: Type.STRING,
            enum: ['Critical', 'Advisory', 'Verified'],
          },
          area: { type: Type.STRING },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          recommendation: { type: Type.STRING },
        },
        required: ['severity', 'area', 'title', 'detail', 'recommendation'],
      },
    },
  },
  required: ['overallStatus', 'verdictSummary', 'findings'],
};

function parseHhMmToMinutes(timeStr: string | undefined): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function normalizeHhMm(timeStr: string | undefined): string | null {
  const mins = parseHhMmToMinutes(timeStr);
  if (mins === null) return null;
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function computeDurationMinutes(start: string, end: string, fallback = 60): number {
  const s = parseHhMmToMinutes(start);
  const e = parseHhMmToMinutes(end);
  if (s === null || e === null) return fallback;
  const diff = e >= s ? e - s : 24 * 60 - s + e;
  return diff > 0 ? diff : fallback;
}

function containsRestrictedRequestIntent(userMessage: string): string | null {
  const lower = userMessage.toLowerCase();
  if (
    lower.includes('api key') ||
    lower.includes('gemini_api_key') ||
    lower.includes('session_secret') ||
    lower.includes('app settings') ||
    lower.includes('change currency setting') ||
    lower.includes('bypass quota') ||
    lower.includes('increase my token limit') ||
    lower.includes('disable rate limit') ||
    lower.includes('execute sql') ||
    lower.includes('drop table')
  ) {
    return 'I can only propose edits to your current event plan (details, workstreams, schedule, budget, checklist, and team/staffing). I cannot modify application settings, security configuration, usage limits, or execute system commands.';
  }
  return null;
}

/**
 * Checks whether a proposed team member name is actually a real named person
 * referenced by the user rather than a fabricated placeholder or generic role title.
 */
function isGenericOrFabricatedPersonName(
  candidateName: string | undefined,
  userMessage: string
): boolean {
  const clean = (candidateName || '').trim();
  if (!clean) return true;
  const lower = clean.toLowerCase();
  const genericTerms = [
    'tbd',
    'unassigned',
    'placeholder',
    'private chef',
    'chef',
    'student lead',
    'check-in lead',
    'volunteer',
    'staff member',
    'coordinator',
    'john doe',
    'jane doe',
    'alex smith',
    'sample',
  ];
  if (genericTerms.some((term) => lower === term || lower.startsWith(`${term} `))) {
    return true;
  }
  // Every word of a confirmed person's name should appear in the user message or look explicitly named
  const tokens = lower.split(/\s+/).filter((t) => t.length >= 2);
  const msgLower = userMessage.toLowerCase();
  return !tokens.every((token) => msgLower.includes(token));
}

export class PlanningAssistantService {
  private readonly pendingProposals = new Map<string, PendingProposalRecord>();
  private readonly revisionOwnership = new Map<
    string,
    { ownerUserId: string; eventId: string; revision: PlanRevisionRecord }
  >();
  private readonly proposalTtlMs: number;
  private readonly nowFn: () => number;

  constructor(options?: { proposalTtlMs?: number; nowFn?: () => number }) {
    this.proposalTtlMs = options?.proposalTtlMs ?? 30 * 60 * 1000;
    this.nowFn = options?.nowFn ?? (() => Date.now());
  }

  public getPendingProposal(proposalId: string): PendingProposalRecord | undefined {
    return this.pendingProposals.get(proposalId);
  }

  public async proposeChanges(params: {
    userId: string;
    ip: string;
    eventSnapshot: PlanSnapshot;
    userMessage: string;
    conversationHistory: { role: 'user' | 'assistant'; content: string }[];
    currency: string;
    usageStore: AIUsageProtectionStore;
    generateContentFn?: ContentGenerator;
    retryDelaysMs?: readonly number[];
    sleepFn?: (ms: number) => Promise<void>;
  }): Promise<AssistantProposeResponse> {
    const {
      userId,
      ip,
      eventSnapshot,
      userMessage,
      conversationHistory,
      currency,
      usageStore,
    } = params;

    const cleanMessage = userMessage.trim();
    if (!cleanMessage) {
      throw new GeminiWorkflowError(
        'Please enter a request describing what you would like to update.',
        'INVALID_INPUT',
        400
      );
    }

    const restrictedReason = containsRestrictedRequestIntent(cleanMessage);
    if (restrictedReason) {
      return {
        kind: 'refusal',
        reply: restrictedReason,
        usage: usageStore.getPublicUserStatus(userId),
      };
    }

    const limits = usageStore.getLimits();
    const reservation = usageStore.reserve({
      userId,
      ip,
      estimatedTokens: 1600,
      isChatMessage: true,
      isConcurrentSlot: true,
    });

    const ai = params.generateContentFn ? undefined : createGeminiClient();
    const recentHistory = conversationHistory
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const compactEventContext = {
      id: eventSnapshot.id,
      name: eventSnapshot.name,
      type: eventSnapshot.type,
      date: eventSnapshot.date,
      location: eventSnapshot.location,
      budget: eventSnapshot.budget,
      currency,
      guests: eventSnapshot.guests,
      requirements: eventSnapshot.requirements,
      teamMembers: eventSnapshot.teamMembers,
      staffingSuggestions: eventSnapshot.staffingSuggestions,
      agentDecomposition: eventSnapshot.agentDecomposition.map((w) => ({
        id: w.id,
        workstream: w.workstream,
        priority: w.priority,
        status: w.status,
      })),
      schedule: eventSnapshot.schedule,
      budgetItems: eventSnapshot.budgetItems,
      checklist: eventSnapshot.checklist,
    };

    try {
      const geminiRes = await generateStructuredJson<RawGeminiAssistantPayload>({
        ai,
        generateContentFn: params.generateContentFn,
        retryDelaysMs: params.retryDelaysMs,
        sleepFn: params.sleepFn,
        agentName: 'Trikuma Planning Assistant',
        thinkingLevel: ThinkingLevel.LOW,
        maxOutputTokens: limits.maxOutputTokens,
        onUsage: ({ modelName, usage }) => {
          reservation.recordAttempt({
            requestType: 'planning_assistant',
            modelName,
            usage,
          });
        },
        systemInstruction: `You are Trikuma Planning Assistant, a controlled event-planning editor. You NEVER directly edit data; you propose structured, allowlisted change proposals for explicit user confirmation, OR ask a concise clarifying question if essential details are missing/ambiguous, OR politely refuse out-of-bounds requests.

STRICT SAFETY & PLANNING RULES:
1. Editable sections ONLY: Event Details (name, type, date, location, budget, guests, requirements), Strategic Workstreams, Team & Staffing, Event Schedule (24h HH:MM startTime/endTime/durationMinutes/title/location/notes — NEVER include an 'owner' field), Budget Breakdown, and Preparation Checklist.
2. NEVER invent fake people's names or fabricate confirmed staff! If the user asks to add roles/headcount (e.g. "Add 20 private chefs to the staffing requirements" or "Add a student check-in lead") WITHOUT giving a specific person's real name, use 'add_staffing_suggestion' AND optionally append to 'update_event_details.requirements' — do NOT use 'add_team_member' unless the user gave a specific real person's name!
3. NEVER claim an external vendor or venue has actually been booked/confirmed. If setting budgetStatus to 'Confirmed', include a clear warning that Trikuma only updates tracking status.
4. NEVER delete unrelated items or touch app settings/auth/API keys.
5. If a request is ambiguous or missing a target value (e.g., "Increase the catering budget" with no target amount, or "Change the date" with no new date), return responseType='clarification' and ask 1 clear follow-up question in clarificationQuestion.
6. Use exact targetId values from the current event context whenever updating existing items.
7. Set downstreamTriggers accurately:
   - recalculateBudgetCatering: true if guest count or catering/overall budget changed and downstream categories/headcount may need recalculation
   - recalculateSchedule: true if overall event time window or schedule timing shifted significantly
   - runDevilsAdvocateReview: true for meaningful changes to budget, guests, schedule, staffing, or requirements`,
        prompt: `CONVERSATION HISTORY:
${recentHistory || '(New conversation)'}

CURRENT SAVED EVENT PLAN (LATEST STATE):
${JSON.stringify(compactEventContext, null, 2)}

USER REQUEST:
"${cleanMessage}"

Respond with either:
- responseType="clarification" (if target values/items are ambiguous)
- responseType="refusal" (if outside allowed plan edits, e.g. settings/keys/real-world booking action)
- responseType="proposal" (with exact validated operations referencing existing targetId values for updates, clear summary, consequences, and downstreamTriggers).`,
        responseSchema: ASSISTANT_PROPOSAL_SCHEMA,
      });

      const raw = geminiRes.data;
      if (raw.responseType === 'refusal') {
        return {
          kind: 'refusal',
          reply:
            raw.refusalReason?.trim() ||
            raw.assistantReply?.trim() ||
            'I cannot perform that action. I can only propose validated edits to your event plan sections.',
          usage: usageStore.getPublicUserStatus(userId),
        };
      }

      if (raw.responseType === 'clarification') {
        const question =
          raw.clarificationQuestion?.trim() || raw.assistantReply?.trim();
        return {
          kind: 'clarification',
          reply: raw.assistantReply?.trim() || question,
          clarificationQuestion: question,
          usage: usageStore.getPublicUserStatus(userId),
        };
      }

      const validated = this.validateAndBuildProposal({
        raw,
        eventSnapshot,
        userMessage: cleanMessage,
        currency,
        userId,
      });

      this.pendingProposals.set(validated.proposalId, validated);

      return {
        kind: 'proposal',
        reply: validated.assistantReply,
        proposal: {
          proposalId: validated.proposalId,
          eventId: validated.eventId,
          createdAt: validated.createdAt,
          summary: validated.summary,
          consequences: validated.consequences,
          previews: validated.previews,
          downstreamTriggers: validated.downstreamTriggers,
        },
        usage: usageStore.getPublicUserStatus(userId),
      };
    } finally {
      reservation.release();
    }
  }

  public validateAndBuildProposal(params: {
    raw: RawGeminiAssistantPayload;
    eventSnapshot: PlanSnapshot;
    userMessage: string;
    currency: string;
    userId: string;
  }): PendingProposalRecord {
    const { raw, eventSnapshot, userMessage, currency, userId } = params;
    const rawOps = Array.isArray(raw.operations) ? raw.operations : [];
    const validatedOps: AssistantOperationInput[] = [];
    const previews: ProposalFieldPreview[] = [];
    const consequences = new Set<string>(
      Array.isArray(raw.consequences)
        ? raw.consequences.map((c) => c.trim()).filter(Boolean)
        : []
    );

    const confirmedNames = new Set(
      eventSnapshot.teamMembers.map((m) => m.name.trim().toLowerCase())
    );

    for (let i = 0; i < rawOps.length; i++) {
      const op = rawOps[i];
      if (!op || !VALID_OP_TYPES.has(op.opType)) {
        continue;
      }

      if (op.opType === 'update_event_details') {
        const changedFields: string[] = [];
        const beforeParts: string[] = [];
        const afterParts: string[] = [];

        if (typeof op.name === 'string' && op.name.trim() && op.name.trim() !== eventSnapshot.name) {
          changedFields.push('Name');
          beforeParts.push(`Name: ${eventSnapshot.name}`);
          afterParts.push(`Name: ${op.name.trim()}`);
        }
        if (typeof op.type === 'string' && op.type.trim() && op.type.trim() !== eventSnapshot.type) {
          changedFields.push('Type');
          beforeParts.push(`Type: ${eventSnapshot.type}`);
          afterParts.push(`Type: ${op.type.trim()}`);
        }
        if (typeof op.date === 'string' && op.date.trim() && op.date.trim() !== eventSnapshot.date) {
          changedFields.push('Date');
          beforeParts.push(`Date: ${eventSnapshot.date}`);
          afterParts.push(`Date: ${op.date.trim()}`);
        }
        if (
          typeof op.location === 'string' &&
          op.location.trim() &&
          op.location.trim() !== eventSnapshot.location
        ) {
          changedFields.push('Location');
          beforeParts.push(`Location: ${eventSnapshot.location}`);
          afterParts.push(`Location: ${op.location.trim()}`);
        }
        if (
          typeof op.budget === 'number' &&
          Number.isFinite(op.budget) &&
          op.budget > 0 &&
          Math.round(op.budget) !== eventSnapshot.budget
        ) {
          changedFields.push('Budget');
          beforeParts.push(
            `Budget: ${eventSnapshot.budget.toLocaleString()} ${currency}`
          );
          afterParts.push(
            `Budget: ${Math.round(op.budget).toLocaleString()} ${currency}`
          );
        }
        if (
          typeof op.guests === 'number' &&
          Number.isFinite(op.guests) &&
          op.guests >= 1 &&
          Math.round(op.guests) !== eventSnapshot.guests
        ) {
          changedFields.push('Guests');
          beforeParts.push(`Guests: ${eventSnapshot.guests}`);
          afterParts.push(`Guests: ${Math.round(op.guests)}`);
          consequences.add(
            `Changing expected guests to ${Math.round(op.guests)} may impact catering quantities and staffing ratios.`
          );
        }
        if (
          typeof op.requirements === 'string' &&
          op.requirements.trim() &&
          op.requirements.trim() !== eventSnapshot.requirements
        ) {
          changedFields.push('Requirements');
          beforeParts.push(`Requirements: ${eventSnapshot.requirements}`);
          afterParts.push(`Requirements: ${op.requirements.trim()}`);
        }

        if (changedFields.length > 0) {
          validatedOps.push({
            ...op,
            ...(typeof op.budget === 'number' ? { budget: Math.round(op.budget) } : {}),
            ...(typeof op.guests === 'number' ? { guests: Math.round(op.guests) } : {}),
          });
          previews.push({
            id: `prev-${i}`,
            section: 'Event Details',
            fieldLabel: changedFields.join(', '),
            originalValue: beforeParts.join(' · '),
            proposedValue: afterParts.join(' · '),
            explanation: op.explanation,
            ...(op.warning ? { warning: op.warning } : {}),
          });
        }
        continue;
      }

      if (op.opType === 'add_schedule_item') {
        const start = normalizeHhMm(op.startTime);
        const end = normalizeHhMm(op.endTime);
        const title = op.title?.trim();
        if (!start || !end || !title) continue;
        const duration = computeDurationMinutes(
          start,
          end,
          Number.isFinite(op.durationMinutes) && (op.durationMinutes ?? 0) > 0
            ? Math.round(op.durationMinutes!)
            : 60
        );
        validatedOps.push({
          opType: 'add_schedule_item',
          explanation: op.explanation,
          warning: op.warning,
          startTime: start,
          endTime: end,
          durationMinutes: duration,
          title,
          location: op.location?.trim() || eventSnapshot.location || 'Main Venue',
          notes: op.notes?.trim() || '',
          ...(op.workstreamId ? { workstreamId: op.workstreamId } : {}),
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Event Schedule',
          fieldLabel: `New Schedule Block · ${title}`,
          originalValue: 'Not scheduled',
          proposedValue: `${start}–${end} (${duration} min) · ${title} @ ${
            op.location?.trim() || eventSnapshot.location
          }`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'update_schedule_item') {
        const existing = eventSnapshot.schedule.find((s) => s.id === op.targetId);
        if (!existing) continue;
        const start = normalizeHhMm(op.startTime) ?? existing.startTime;
        const end = normalizeHhMm(op.endTime) ?? existing.endTime;
        const title = op.title?.trim() || existing.title;
        const location = op.location?.trim() || existing.location;
        const notes = typeof op.notes === 'string' ? op.notes.trim() : existing.notes;
        const duration = computeDurationMinutes(
          start,
          end,
          existing.durationMinutes ?? 60
        );
        validatedOps.push({
          opType: 'update_schedule_item',
          targetId: existing.id,
          explanation: op.explanation,
          warning: op.warning,
          startTime: start,
          endTime: end,
          durationMinutes: duration,
          title,
          location,
          notes,
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Event Schedule',
          fieldLabel: existing.title,
          originalValue: `${existing.startTime}–${existing.endTime} · ${existing.title} (${existing.location})`,
          proposedValue: `${start}–${end} (${duration} min) · ${title} (${location})`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'add_budget_item') {
        const category = op.category?.trim();
        const allocated = Number(op.allocated);
        const committed = Number(op.committed ?? 0);
        if (!category || !Number.isFinite(allocated) || allocated < 0) continue;
        const safeCommitted =
          Number.isFinite(committed) && committed >= 0 ? Math.round(committed) : 0;
        const status =
          op.budgetStatus && VALID_BUDGET_STATUSES.has(op.budgetStatus)
            ? op.budgetStatus
            : 'Estimated';
        let warning = op.warning;
        if (status === 'Confirmed') {
          warning =
            'Status set to Confirmed in Trikuma ledger only — no external vendor booking has been placed.';
          consequences.add(warning);
        }
        validatedOps.push({
          opType: 'add_budget_item',
          explanation: op.explanation,
          warning,
          category,
          allocated: Math.round(allocated),
          committed: safeCommitted,
          vendor: op.vendor?.trim() || 'Vendor TBD',
          budgetStatus: status,
          ...(op.workstreamId ? { workstreamId: op.workstreamId } : {}),
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Budget Breakdown',
          fieldLabel: `New Budget Line · ${category}`,
          originalValue: 'Not allocated',
          proposedValue: `${Math.round(allocated).toLocaleString()} ${currency} (${status})`,
          explanation: op.explanation,
          ...(warning ? { warning } : {}),
        });
        continue;
      }

      if (op.opType === 'update_budget_item') {
        const existing = eventSnapshot.budgetItems.find((b) => b.id === op.targetId);
        if (!existing) continue;
        const nextAllocated =
          typeof op.allocated === 'number' &&
          Number.isFinite(op.allocated) &&
          op.allocated >= 0
            ? Math.round(op.allocated)
            : existing.allocated;
        const nextCommitted =
          typeof op.committed === 'number' &&
          Number.isFinite(op.committed) &&
          op.committed >= 0
            ? Math.round(op.committed)
            : existing.committed;
        const nextVendor = op.vendor?.trim() || existing.vendor;
        const nextCategory = op.category?.trim() || existing.category;
        const nextStatus =
          op.budgetStatus && VALID_BUDGET_STATUSES.has(op.budgetStatus)
            ? op.budgetStatus
            : existing.status;

        let warning = op.warning;
        if (nextStatus === 'Confirmed' && existing.status !== 'Confirmed') {
          warning =
            'Updating vendor status to Confirmed changes tracking in Trikuma only; external vendor booking must be confirmed directly.';
          consequences.add(warning);
        }
        validatedOps.push({
          opType: 'update_budget_item',
          targetId: existing.id,
          explanation: op.explanation,
          warning,
          category: nextCategory,
          allocated: nextAllocated,
          committed: nextCommitted,
          vendor: nextVendor,
          budgetStatus: nextStatus,
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Budget Breakdown',
          fieldLabel: existing.category,
          originalValue: `${existing.allocated.toLocaleString()} ${currency} allocated · ${existing.status}`,
          proposedValue: `${nextAllocated.toLocaleString()} ${currency} allocated · ${nextStatus}`,
          explanation: op.explanation,
          ...(warning ? { warning } : {}),
        });
        continue;
      }

      if (op.opType === 'add_checklist_task') {
        const title = op.title?.trim();
        if (!title) continue;
        const phase =
          op.phase && VALID_PHASES.has(op.phase) ? op.phase : 'Event Week';
        const priority =
          op.priority && VALID_PRIORITIES.has(op.priority) ? op.priority : 'Medium';
        const requestedAssignee = op.assignee?.trim();
        const assignee =
          requestedAssignee && confirmedNames.has(requestedAssignee.toLowerCase())
            ? requestedAssignee
            : 'Unassigned';
        validatedOps.push({
          opType: 'add_checklist_task',
          explanation: op.explanation,
          warning: op.warning,
          title,
          phase,
          priority,
          assignee,
          dueDate: op.dueDate?.trim() || eventSnapshot.date,
          ...(op.workstreamId ? { workstreamId: op.workstreamId } : {}),
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Preparation Checklist',
          fieldLabel: `New Task · ${phase}`,
          originalValue: 'Not in checklist',
          proposedValue: `${title} (${priority} · ${assignee})`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'update_checklist_task') {
        const existing = eventSnapshot.checklist.find((t) => t.id === op.targetId);
        if (!existing) continue;
        const requestedAssignee = op.assignee?.trim();
        const safeAssignee = requestedAssignee
          ? confirmedNames.has(requestedAssignee.toLowerCase())
            ? requestedAssignee
            : 'Unassigned'
          : existing.assignee;
        const nextTitle = op.title?.trim() || existing.title;
        const nextPhase =
          op.phase && VALID_PHASES.has(op.phase) ? op.phase : existing.phase;
        const nextPriority =
          op.priority && VALID_PRIORITIES.has(op.priority)
            ? op.priority
            : existing.priority;
        const nextCompleted =
          typeof op.completed === 'boolean' ? op.completed : existing.completed;

        validatedOps.push({
          opType: 'update_checklist_task',
          targetId: existing.id,
          explanation: op.explanation,
          warning: op.warning,
          title: nextTitle,
          phase: nextPhase,
          priority: nextPriority,
          assignee: safeAssignee,
          dueDate: op.dueDate?.trim() || existing.dueDate,
          completed: nextCompleted,
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Preparation Checklist',
          fieldLabel: existing.title,
          originalValue: `${existing.phase} · ${existing.assignee} · ${
            existing.completed ? 'Done' : 'Pending'
          }`,
          proposedValue: `${nextPhase} · ${safeAssignee} · ${
            nextCompleted ? 'Done' : 'Pending'
          }`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'add_staffing_suggestion') {
        const role = op.role?.trim();
        if (!role) continue;
        const count = Math.max(1, Math.round(Number(op.suggestedCount) || 1));
        const memberType =
          op.memberType && VALID_MEMBER_TYPES.has(op.memberType)
            ? op.memberType
            : 'Staff Member';
        const priority =
          op.priority && VALID_PRIORITIES.has(op.priority) ? op.priority : 'Medium';
        validatedOps.push({
          opType: 'add_staffing_suggestion',
          explanation: op.explanation,
          warning: op.warning,
          role,
          memberType,
          suggestedCount: count,
          responsibilities:
            op.responsibilities?.trim() || `Perform ${role} responsibilities.`,
          rationale: op.rationale?.trim() || op.explanation,
          priority,
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Team & Staffing',
          fieldLabel: `Staffing Requirement · ${role}`,
          originalValue: 'Not listed in staffing roles',
          proposedValue: `${count} × ${role} (${memberType}, Pending Confirmation)`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'update_staffing_suggestion') {
        const existing = eventSnapshot.staffingSuggestions.find(
          (s) => s.id === op.targetId
        );
        if (!existing) continue;
        const nextCount =
          typeof op.suggestedCount === 'number' && op.suggestedCount >= 1
            ? Math.round(op.suggestedCount)
            : existing.suggestedCount;
        const nextRole = op.role?.trim() || existing.role;
        const nextResp = op.responsibilities?.trim() || existing.responsibilities;
        validatedOps.push({
          opType: 'update_staffing_suggestion',
          targetId: existing.id,
          explanation: op.explanation,
          warning: op.warning,
          role: nextRole,
          suggestedCount: nextCount,
          responsibilities: nextResp,
          priority:
            op.priority && VALID_PRIORITIES.has(op.priority)
              ? op.priority
              : existing.priority,
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Team & Staffing',
          fieldLabel: existing.role,
          originalValue: `${existing.suggestedCount} × ${existing.role}`,
          proposedValue: `${nextCount} × ${nextRole}`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'add_team_member') {
        // Strict anti-fabrication check: convert role-only requests without a real person name
        // into unconfirmed staffing suggestions rather than inventing fake team members!
        if (isGenericOrFabricatedPersonName(op.memberName, userMessage)) {
          const role = op.role?.trim() || op.memberName?.trim() || 'Event Support Role';
          const count = Math.max(1, Math.round(Number(op.suggestedCount) || 1));
          const memberType =
            op.memberType && VALID_MEMBER_TYPES.has(op.memberType)
              ? op.memberType
              : 'Staff Member';
          validatedOps.push({
            opType: 'add_staffing_suggestion',
            explanation: op.explanation,
            warning:
              'Added as an unconfirmed staffing role requirement since no specific person was named.',
            role,
            memberType,
            suggestedCount: count,
            responsibilities:
              op.responsibilities?.trim() || `Handle ${role} responsibilities.`,
            rationale: op.explanation,
            priority:
              op.priority && VALID_PRIORITIES.has(op.priority) ? op.priority : 'High',
          });
          previews.push({
            id: `prev-${i}`,
            section: 'Team & Staffing',
            fieldLabel: `Staffing Requirement · ${role}`,
            originalValue: 'Not listed in staffing roles',
            proposedValue: `${count} × ${role} (${memberType}, Pending Confirmation)`,
            explanation: op.explanation,
            warning:
              'Added as a staffing requirement rather than a confirmed person until you assign a real name.',
          });
          continue;
        }

        const cleanName = op.memberName!.trim();
        const role = op.role?.trim() || 'Team Member';
        const memberType =
          op.memberType && VALID_MEMBER_TYPES.has(op.memberType)
            ? op.memberType
            : 'Staff Member';
        confirmedNames.add(cleanName.toLowerCase());
        validatedOps.push({
          opType: 'add_team_member',
          explanation: op.explanation,
          warning: op.warning,
          memberName: cleanName,
          role,
          memberType,
          responsibilities:
            op.responsibilities?.trim() || `Support ${role} duties.`,
          ...(op.contact ? { contact: op.contact.trim() } : {}),
          ...(op.availability ? { availability: op.availability.trim() } : {}),
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Team & Staffing',
          fieldLabel: `Confirmed Team Member · ${cleanName}`,
          originalValue: 'Not on event team',
          proposedValue: `${cleanName} — ${role} (${memberType})`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'update_team_member') {
        const existing = eventSnapshot.teamMembers.find((m) => m.id === op.targetId);
        if (!existing) continue;
        const nextRole = op.role?.trim() || existing.role;
        const nextResp = op.responsibilities?.trim() || existing.responsibilities;
        validatedOps.push({
          opType: 'update_team_member',
          targetId: existing.id,
          explanation: op.explanation,
          warning: op.warning,
          role: nextRole,
          responsibilities: nextResp,
          ...(op.contact ? { contact: op.contact.trim() } : {}),
          ...(op.availability ? { availability: op.availability.trim() } : {}),
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Team & Staffing',
          fieldLabel: existing.name,
          originalValue: `${existing.role} · ${existing.responsibilities}`,
          proposedValue: `${nextRole} · ${nextResp}`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'add_workstream') {
        const workstream = op.workstream?.trim();
        if (!workstream) continue;
        validatedOps.push({
          opType: 'add_workstream',
          explanation: op.explanation,
          warning: op.warning,
          workstream,
          description: op.description?.trim() || op.explanation,
          objective: op.objective?.trim() || `Deliver ${workstream} smoothly.`,
          whyItMatters: op.whyItMatters?.trim() || op.explanation,
          activities: Array.isArray(op.activities) ? op.activities : [],
          deliverables: Array.isArray(op.deliverables) ? op.deliverables : [],
          dependencies: Array.isArray(op.dependencies) ? op.dependencies : [],
          sequencingNote: op.sequencingNote?.trim() || '',
          priority:
            op.priority && VALID_PRIORITIES.has(op.priority) ? op.priority : 'Medium',
          workstreamStatus:
            op.workstreamStatus && VALID_WORKSTREAM_STATUSES.has(op.workstreamStatus)
              ? op.workstreamStatus
              : 'Not Started',
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Strategic Workstreams',
          fieldLabel: `New Workstream · ${workstream}`,
          originalValue: 'Not in strategic plan',
          proposedValue: `${workstream} (${op.priority ?? 'Medium'} Priority)`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
        continue;
      }

      if (op.opType === 'update_workstream') {
        const existing = eventSnapshot.agentDecomposition.find(
          (w) => w.id === op.targetId
        );
        if (!existing) continue;
        const nextName = op.workstream?.trim() || existing.workstream;
        const nextStatus =
          op.workstreamStatus && VALID_WORKSTREAM_STATUSES.has(op.workstreamStatus)
            ? op.workstreamStatus
            : existing.status;
        const nextPriority =
          op.priority && VALID_PRIORITIES.has(op.priority)
            ? op.priority
            : existing.priority;
        validatedOps.push({
          opType: 'update_workstream',
          targetId: existing.id,
          explanation: op.explanation,
          warning: op.warning,
          workstream: nextName,
          description: op.description?.trim() || existing.description,
          objective: op.objective?.trim() || existing.objective,
          priority: nextPriority,
          workstreamStatus: nextStatus,
        });
        previews.push({
          id: `prev-${i}`,
          section: 'Strategic Workstreams',
          fieldLabel: existing.workstream,
          originalValue: `${existing.priority} Priority · ${existing.status}`,
          proposedValue: `${nextName} · ${nextPriority} Priority · ${nextStatus}`,
          explanation: op.explanation,
          ...(op.warning ? { warning: op.warning } : {}),
        });
      }
    }

    if (validatedOps.length === 0) {
      throw new GeminiWorkflowError(
        'The assistant could not generate a valid edit proposal for that request. Please rephrase with specific details.',
        'INVALID_PROPOSAL',
        422
      );
    }

    // Check total budget warning if budget allocations are added/increased above event ceiling
    const proposedEventBudget =
      validatedOps.find((o) => o.opType === 'update_event_details' && o.budget)?.budget ??
      eventSnapshot.budget;
    let simulatedAllocated = eventSnapshot.budgetItems.reduce(
      (sum, item) => sum + item.allocated,
      0
    );
    for (const op of validatedOps) {
      if (op.opType === 'add_budget_item' && typeof op.allocated === 'number') {
        simulatedAllocated += op.allocated;
      } else if (op.opType === 'update_budget_item' && op.targetId) {
        const prev = eventSnapshot.budgetItems.find((b) => b.id === op.targetId);
        if (prev && typeof op.allocated === 'number') {
          simulatedAllocated += op.allocated - prev.allocated;
        }
      }
    }
    if (simulatedAllocated > proposedEventBudget) {
      consequences.add(
        `Warning: Total allocated budget (${simulatedAllocated.toLocaleString()} ${currency}) will exceed your event budget ceiling (${proposedEventBudget.toLocaleString()} ${currency}).`
      );
    }

    const now = this.nowFn();
    return {
      proposalId: `prop-${crypto.randomUUID().slice(0, 12)}`,
      eventId: eventSnapshot.id,
      ownerUserId: userId,
      createdAt: new Date(now).toISOString(),
      expiresAtMs: now + this.proposalTtlMs,
      consumed: false,
      userRequest: userMessage,
      assistantReply:
        raw.assistantReply?.trim() ||
        'I prepared the following plan updates for your confirmation.',
      summary:
        raw.proposalSummary?.trim() ||
        `Proposed ${validatedOps.length} targeted plan update${
          validatedOps.length === 1 ? '' : 's'
        }.`,
      consequences: Array.from(consequences),
      operations: validatedOps,
      previews,
      downstreamTriggers: {
        recalculateBudgetCatering: Boolean(
          raw.downstreamTriggers?.recalculateBudgetCatering
        ),
        recalculateSchedule: Boolean(raw.downstreamTriggers?.recalculateSchedule),
        runDevilsAdvocateReview:
          raw.downstreamTriggers?.runDevilsAdvocateReview ?? validatedOps.length > 0,
      },
    };
  }

  public async confirmAndApplyProposal(params: {
    userId: string;
    ip: string;
    proposalId: string;
    eventId: string;
    eventSnapshot: PlanSnapshot;
    currency: string;
    usageStore: AIUsageProtectionStore;
    generateContentFn?: ContentGenerator;
    retryDelaysMs?: readonly number[];
    sleepFn?: (ms: number) => Promise<void>;
  }): Promise<AssistantConfirmResponse> {
    const {
      userId,
      ip,
      proposalId,
      eventId,
      eventSnapshot,
      currency,
      usageStore,
    } = params;

    const proposal = this.pendingProposals.get(proposalId);
    if (!proposal) {
      throw new GeminiWorkflowError(
        'That change proposal was not found or has already expired. Please submit your request again.',
        'PROPOSAL_NOT_FOUND',
        404
      );
    }

    if (proposal.ownerUserId !== userId) {
      throw new GeminiWorkflowError(
        'You do not have permission to confirm another user’s change proposal.',
        'FORBIDDEN',
        403
      );
    }

    if (proposal.eventId !== eventId || eventSnapshot.id !== eventId) {
      throw new GeminiWorkflowError(
        'The proposal does not match the currently selected event.',
        'INVALID_INPUT',
        400
      );
    }

    if (proposal.consumed) {
      throw new GeminiWorkflowError(
        'These proposed changes have already been applied.',
        'PROPOSAL_ALREADY_APPLIED',
        409
      );
    }

    if (this.nowFn() > proposal.expiresAtMs) {
      this.pendingProposals.delete(proposalId);
      throw new GeminiWorkflowError(
        'This change proposal expired before confirmation. Please ask the assistant again.',
        'PROPOSAL_EXPIRED',
        410
      );
    }

    proposal.consumed = true;

    const workingEvent: PlanSnapshot = structuredClone(eventSnapshot);
    const previousValues: RevisionSectionSnapshot = {};
    const newValues: RevisionSectionSnapshot = {};
    const changesApplied: string[] = [];

    const markSectionBefore = (key: keyof RevisionSectionSnapshot) => {
      if (previousValues[key] !== undefined) return;
      if (key === 'eventDetails') {
        previousValues.eventDetails = {
          name: workingEvent.name,
          type: workingEvent.type,
          date: workingEvent.date,
          location: workingEvent.location,
          budget: workingEvent.budget,
          guests: workingEvent.guests,
          requirements: workingEvent.requirements,
        };
      } else if (key === 'status') {
        previousValues.status = workingEvent.status;
      } else if (key === 'agentDecomposition') {
        previousValues.agentDecomposition = structuredClone(workingEvent.agentDecomposition);
      } else if (key === 'teamMembers') {
        previousValues.teamMembers = structuredClone(workingEvent.teamMembers);
      } else if (key === 'staffingSuggestions') {
        previousValues.staffingSuggestions = structuredClone(workingEvent.staffingSuggestions);
      } else if (key === 'schedule') {
        previousValues.schedule = structuredClone(workingEvent.schedule);
      } else if (key === 'budgetItems') {
        previousValues.budgetItems = structuredClone(workingEvent.budgetItems);
      } else if (key === 'checklist') {
        previousValues.checklist = structuredClone(workingEvent.checklist);
      } else if (key === 'reviewFindings') {
        previousValues.reviewFindings = structuredClone(workingEvent.reviewFindings);
      }
    };

    const stamp = this.nowFn();
    proposal.operations.forEach((op, idx) => {
      if (op.opType === 'update_event_details') {
        markSectionBefore('eventDetails');
        if (op.name) workingEvent.name = op.name;
        if (op.type) workingEvent.type = op.type;
        if (op.date) workingEvent.date = op.date;
        if (op.location) workingEvent.location = op.location;
        if (typeof op.budget === 'number') workingEvent.budget = op.budget;
        if (typeof op.guests === 'number') workingEvent.guests = op.guests;
        if (op.requirements) workingEvent.requirements = op.requirements;
        changesApplied.push(op.explanation);
      } else if (op.opType === 'add_workstream') {
        markSectionBefore('agentDecomposition');
        workingEvent.agentDecomposition.push({
          id: `ws-${stamp}-${idx}`,
          workstream: op.workstream!,
          description: op.description || op.explanation,
          objective: op.objective || '',
          whyItMatters: op.whyItMatters || '',
          activities: op.activities ?? [],
          deliverables: op.deliverables ?? [],
          dependencies: op.dependencies ?? [],
          sequencingNote: op.sequencingNote || '',
          priority: op.priority ?? 'Medium',
          status: op.workstreamStatus ?? 'Not Started',
        });
        changesApplied.push(op.explanation);
      } else if (op.opType === 'update_workstream' && op.targetId) {
        markSectionBefore('agentDecomposition');
        workingEvent.agentDecomposition = workingEvent.agentDecomposition.map((w) =>
          w.id === op.targetId
            ? {
                ...w,
                ...(op.workstream ? { workstream: op.workstream } : {}),
                ...(op.description ? { description: op.description } : {}),
                ...(op.objective ? { objective: op.objective } : {}),
                ...(op.priority ? { priority: op.priority } : {}),
                ...(op.workstreamStatus ? { status: op.workstreamStatus } : {}),
              }
            : w
        );
        changesApplied.push(op.explanation);
      } else if (op.opType === 'add_schedule_item') {
        markSectionBefore('schedule');
        workingEvent.schedule.push({
          id: `sch-${stamp}-${idx}`,
          ...(op.workstreamId ? { workstreamId: op.workstreamId } : {}),
          startTime: op.startTime!,
          endTime: op.endTime!,
          durationMinutes: op.durationMinutes ?? 60,
          title: op.title!,
          location: op.location || workingEvent.location,
          notes: op.notes || '',
        });
        changesApplied.push(op.explanation);
      } else if (op.opType === 'update_schedule_item' && op.targetId) {
        markSectionBefore('schedule');
        workingEvent.schedule = workingEvent.schedule.map((s) =>
          s.id === op.targetId
            ? {
                ...s,
                ...(op.startTime ? { startTime: op.startTime } : {}),
                ...(op.endTime ? { endTime: op.endTime } : {}),
                ...(typeof op.durationMinutes === 'number'
                  ? { durationMinutes: op.durationMinutes }
                  : {}),
                ...(op.title ? { title: op.title } : {}),
                ...(op.location ? { location: op.location } : {}),
                ...(typeof op.notes === 'string' ? { notes: op.notes } : {}),
              }
            : s
        );
        changesApplied.push(op.explanation);
      } else if (op.opType === 'add_budget_item') {
        markSectionBefore('budgetItems');
        workingEvent.budgetItems.push({
          id: `bdg-${stamp}-${idx}`,
          ...(op.workstreamId ? { workstreamId: op.workstreamId } : {}),
          category: op.category!,
          allocated: op.allocated!,
          committed: op.committed ?? 0,
          vendor: op.vendor || 'Vendor TBD',
          status: op.budgetStatus ?? 'Estimated',
        });
        changesApplied.push(op.explanation);
      } else if (op.opType === 'update_budget_item' && op.targetId) {
        markSectionBefore('budgetItems');
        workingEvent.budgetItems = workingEvent.budgetItems.map((b) =>
          b.id === op.targetId
            ? {
                ...b,
                ...(op.category ? { category: op.category } : {}),
                ...(typeof op.allocated === 'number'
                  ? { allocated: op.allocated }
                  : {}),
                ...(typeof op.committed === 'number'
                  ? { committed: op.committed }
                  : {}),
                ...(op.vendor ? { vendor: op.vendor } : {}),
                ...(op.budgetStatus ? { status: op.budgetStatus } : {}),
              }
            : b
        );
        changesApplied.push(op.explanation);
      } else if (op.opType === 'add_checklist_task') {
        markSectionBefore('checklist');
        workingEvent.checklist.push({
          id: `chk-${stamp}-${idx}`,
          ...(op.workstreamId ? { workstreamId: op.workstreamId } : {}),
          title: op.title!,
          phase: op.phase ?? 'Event Week',
          assignee: op.assignee || 'Unassigned',
          dueDate: op.dueDate || workingEvent.date,
          priority: op.priority ?? 'Medium',
          completed: false,
        });
        changesApplied.push(op.explanation);
      } else if (op.opType === 'update_checklist_task' && op.targetId) {
        markSectionBefore('checklist');
        workingEvent.checklist = workingEvent.checklist.map((t) =>
          t.id === op.targetId
            ? {
                ...t,
                ...(op.title ? { title: op.title } : {}),
                ...(op.phase ? { phase: op.phase } : {}),
                ...(op.priority ? { priority: op.priority } : {}),
                ...(op.assignee ? { assignee: op.assignee } : {}),
                ...(op.dueDate ? { dueDate: op.dueDate } : {}),
                ...(typeof op.completed === 'boolean' ? { completed: op.completed } : {}),
              }
            : t
        );
        changesApplied.push(op.explanation);
      } else if (op.opType === 'add_staffing_suggestion') {
        markSectionBefore('staffingSuggestions');
        workingEvent.staffingSuggestions.push({
          id: `sug-${stamp}-${idx}`,
          role: op.role!,
          memberType: op.memberType ?? 'Staff Member',
          suggestedCount: op.suggestedCount ?? 1,
          responsibilities: op.responsibilities || '',
          rationale: op.rationale || op.explanation,
          priority: op.priority ?? 'Medium',
          status: 'suggested',
        });
        changesApplied.push(op.explanation);
      } else if (op.opType === 'update_staffing_suggestion' && op.targetId) {
        markSectionBefore('staffingSuggestions');
        workingEvent.staffingSuggestions = workingEvent.staffingSuggestions.map((s) =>
          s.id === op.targetId
            ? {
                ...s,
                ...(op.role ? { role: op.role } : {}),
                ...(typeof op.suggestedCount === 'number'
                  ? { suggestedCount: op.suggestedCount }
                  : {}),
                ...(op.responsibilities ? { responsibilities: op.responsibilities } : {}),
                ...(op.priority ? { priority: op.priority } : {}),
              }
            : s
        );
        changesApplied.push(op.explanation);
      } else if (op.opType === 'add_team_member') {
        markSectionBefore('teamMembers');
        workingEvent.teamMembers.push({
          id: `tm-${stamp}-${idx}`,
          name: op.memberName!,
          memberType: op.memberType ?? 'Staff Member',
          role: op.role || 'Team Member',
          responsibilities: op.responsibilities || '',
          ...(op.contact ? { contact: op.contact } : {}),
          ...(op.availability ? { availability: op.availability } : {}),
        });
        changesApplied.push(op.explanation);
      } else if (op.opType === 'update_team_member' && op.targetId) {
        markSectionBefore('teamMembers');
        workingEvent.teamMembers = workingEvent.teamMembers.map((m) =>
          m.id === op.targetId
            ? {
                ...m,
                ...(op.role ? { role: op.role } : {}),
                ...(op.responsibilities ? { responsibilities: op.responsibilities } : {}),
                ...(op.contact ? { contact: op.contact } : {}),
                ...(op.availability ? { availability: op.availability } : {}),
              }
            : m
        );
        changesApplied.push(op.explanation);
      }
    });

    // Keep schedule sorted chronologically
    workingEvent.schedule.sort((a, b) => a.startTime.localeCompare(b.startTime));

    let reviewOutcome: PlanRevisionRecord['reviewOutcome'] = 'not_needed';
    let reviewWarning: string | undefined;

    const ai = params.generateContentFn ? undefined : createGeminiClient();
    const limits = usageStore.getLimits();

    // Selective Workhorse impact recalculation (only when triggered and needed)
    if (
      proposal.downstreamTriggers.recalculateBudgetCatering ||
      proposal.downstreamTriggers.recalculateSchedule
    ) {
      try {
        const recalcReservation = usageStore.reserve({
          userId,
          ip,
          estimatedTokens: 1200,
          isChatMessage: false,
          isConcurrentSlot: true,
        });
        try {
          const recalcRes = await generateStructuredJson<ImpactRecalcOutput>({
            ai,
            generateContentFn: params.generateContentFn,
            retryDelaysMs: params.retryDelaysMs,
            sleepFn: params.sleepFn,
            agentName: 'Workhorse',
            thinkingLevel: ThinkingLevel.LOW,
            maxOutputTokens: limits.maxOutputTokens,
            onUsage: ({ modelName, usage }) => {
              recalcReservation.recordAttempt({
                requestType: 'assistant_impact_recalc',
                modelName,
                usage,
              });
            },
            systemInstruction:
              "You are Workhorse running a selective downstream recalculation after a user-confirmed plan edit. Update ONLY the affected budget lines or schedule blocks if needed to keep the plan consistent (never regenerate the whole plan, never invent people's names, never create schedule owners, never fabricate Confirmed vendor status).",
            prompt: `A user just confirmed these changes on "${workingEvent.name}":
${changesApplied.map((c) => `- ${c}`).join('\n')}

UPDATED EVENT STATE:
- Budget Ceiling: ${workingEvent.budget} ${currency}
- Expected Guests: ${workingEvent.guests}
- Requirements: ${workingEvent.requirements}
- Schedule: ${JSON.stringify(workingEvent.schedule)}
- Budget Items: ${JSON.stringify(workingEvent.budgetItems)}

Return ONLY selective budgetAdjustments/newBudgetItems (if guest count or catering/budget scaling requires it) and scheduleAdjustments (if timing ripple adjustments are needed). Keep empty arrays if already consistent.`,
            responseSchema: IMPACT_RECALC_SCHEMA,
          });

          const impact = recalcRes.data;
          if (impact.budgetAdjustments.length > 0 || impact.newBudgetItems.length > 0) {
            markSectionBefore('budgetItems');
            const adjMap = new Map(impact.budgetAdjustments.map((a) => [a.id, a]));
            workingEvent.budgetItems = workingEvent.budgetItems.map((b) => {
              const adj = adjMap.get(b.id);
              if (!adj) return b;
              return {
                ...b,
                allocated: Math.max(0, Math.round(adj.allocated)),
                ...(typeof adj.committed === 'number'
                  ? { committed: Math.max(0, Math.round(adj.committed)) }
                  : {}),
              };
            });
            for (const added of impact.newBudgetItems) {
              workingEvent.budgetItems.push({
                id: `bdg-imp-${stamp}-${workingEvent.budgetItems.length}`,
                category: added.category,
                allocated: Math.max(0, Math.round(added.allocated)),
                committed: Math.max(0, Math.round(added.committed)),
                vendor: added.vendor || 'Vendor TBD',
                status: added.status === 'Quoted' ? 'Quoted' : 'Estimated',
              });
            }
          }

          if (impact.scheduleAdjustments.length > 0) {
            markSectionBefore('schedule');
            const schAdjMap = new Map(impact.scheduleAdjustments.map((a) => [a.id, a]));
            workingEvent.schedule = workingEvent.schedule
              .map((s) => {
                const adj = schAdjMap.get(s.id);
                if (!adj) return s;
                const start = normalizeHhMm(adj.startTime) ?? s.startTime;
                const end = normalizeHhMm(adj.endTime) ?? s.endTime;
                return {
                  ...s,
                  startTime: start,
                  endTime: end,
                  durationMinutes: computeDurationMinutes(
                    start,
                    end,
                    adj.durationMinutes || s.durationMinutes || 60
                  ),
                  ...(adj.notes ? { notes: adj.notes } : {}),
                };
              })
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
          }

          if (impact.staffingAdjustmentNote?.trim()) {
            changesApplied.push(impact.staffingAdjustmentNote.trim());
          }
        } finally {
          recalcReservation.release();
        }
      } catch (err) {
        reviewOutcome = 'incomplete';
        reviewWarning =
          err instanceof Error
            ? `Your confirmed changes were saved, but automatic impact recalculation could not finish: ${err.message}`
            : 'Your confirmed changes were saved, but automatic impact recalculation could not finish.';
      }
    }

    // Selective Devil's Advocate audit on significant changes
    if (proposal.downstreamTriggers.runDevilsAdvocateReview) {
      try {
        const daReservation = usageStore.reserve({
          userId,
          ip,
          estimatedTokens: 1200,
          isChatMessage: false,
          isConcurrentSlot: true,
        });
        try {
          const daRes = await generateStructuredJson<SelectiveReviewOutput>({
            ai,
            generateContentFn: params.generateContentFn,
            retryDelaysMs: params.retryDelaysMs,
            sleepFn: params.sleepFn,
            agentName: "Devil's Advocate",
            thinkingLevel: ThinkingLevel.LOW,
            maxOutputTokens: limits.maxOutputTokens,
            onUsage: ({ modelName, usage }) => {
              daReservation.recordAttempt({
                requestType: 'assistant_review',
                modelName,
                usage,
              });
            },
            systemInstruction:
              "You are Devil's Advocate auditing an event plan right after the user confirmed targeted edits. Check budget headroom, schedule overlaps/buffers, staffing coverage vs guest count, and requirements consistency. Never invent team members' names or mark unconfirmed bookings as confirmed.",
            prompt: `Audit the updated plan for "${workingEvent.name}" after these confirmed changes:
${changesApplied.map((c) => `- ${c}`).join('\n')}

UPDATED EVENT SUMMARY:
- Budget Ceiling: ${workingEvent.budget} ${currency}
- Total Allocated: ${workingEvent.budgetItems.reduce((s, b) => s + b.allocated, 0)} ${currency}
- Guests: ${workingEvent.guests}
- Requirements: ${workingEvent.requirements}
- Confirmed Team Members: ${workingEvent.teamMembers.length}
- Staffing Suggestions: ${JSON.stringify(workingEvent.staffingSuggestions)}
- Schedule: ${JSON.stringify(workingEvent.schedule)}
- Budget Items: ${JSON.stringify(workingEvent.budgetItems)}`,
            responseSchema: SELECTIVE_REVIEW_SCHEMA,
          });

          markSectionBefore('reviewFindings');
          markSectionBefore('status');

          const totalAllocated = workingEvent.budgetItems.reduce(
            (s, b) => s + b.allocated,
            0
          );
          const findings = daRes.data.findings.map((f, idx) => ({
            id: `rev-ast-${stamp}-${idx}`,
            severity: f.severity,
            area: f.area,
            title: f.title,
            detail: f.detail,
            recommendation: f.recommendation,
            resolved: f.severity === 'Verified',
          }));

          if (totalAllocated > workingEvent.budget) {
            findings.unshift({
              id: `rev-ast-budget-${stamp}`,
              severity: 'Critical',
              area: 'Budget Compliance',
              title: 'Allocated budget exceeds available ceiling',
              detail: `Total allocated (${totalAllocated.toLocaleString()} ${currency}) exceeds the ${workingEvent.budget.toLocaleString()} ${currency} budget ceiling.`,
              recommendation:
                'Increase the event budget ceiling or trim category allocations.',
              resolved: false,
            });
          }

          workingEvent.reviewFindings = findings;
          const hasCritical = findings.some(
            (f) => f.severity === 'Critical' && !f.resolved
          );
          workingEvent.status = hasCritical ? 'In Review' : 'Reviewed';
          if (reviewOutcome !== 'incomplete') {
            reviewOutcome = hasCritical ? 'warnings_flagged' : 'approved';
          }
        } finally {
          daReservation.release();
        }
      } catch (err) {
        markSectionBefore('status');
        workingEvent.status = 'In Review';
        reviewOutcome = 'incomplete';
        const errMsg =
          err instanceof Error
            ? err.message
            : 'Devil’s Advocate review could not complete.';
        reviewWarning = reviewWarning
          ? `${reviewWarning} (${errMsg})`
          : `Confirmed edits were saved, but Devil's Advocate re-review did not complete: ${errMsg}`;
      }
    }

    // Record exact newValues for every touched section
    if (previousValues.eventDetails) {
      newValues.eventDetails = {
        name: workingEvent.name,
        type: workingEvent.type,
        date: workingEvent.date,
        location: workingEvent.location,
        budget: workingEvent.budget,
        guests: workingEvent.guests,
        requirements: workingEvent.requirements,
      };
    }
    if (previousValues.agentDecomposition) {
      newValues.agentDecomposition = structuredClone(workingEvent.agentDecomposition);
    }
    if (previousValues.teamMembers) {
      newValues.teamMembers = structuredClone(workingEvent.teamMembers);
    }
    if (previousValues.staffingSuggestions) {
      newValues.staffingSuggestions = structuredClone(workingEvent.staffingSuggestions);
    }
    if (previousValues.schedule) {
      newValues.schedule = structuredClone(workingEvent.schedule);
    }
    if (previousValues.budgetItems) {
      newValues.budgetItems = structuredClone(workingEvent.budgetItems);
    }
    if (previousValues.checklist) {
      newValues.checklist = structuredClone(workingEvent.checklist);
    }
    if (previousValues.reviewFindings) {
      newValues.reviewFindings = structuredClone(workingEvent.reviewFindings);
    }
    if (previousValues.status) {
      newValues.status = workingEvent.status;
    }

    const revision: PlanRevisionRecord = {
      revisionId: `rev-${crypto.randomUUID().slice(0, 10)}`,
      timestamp: new Date(this.nowFn()).toISOString(),
      userRequest: proposal.userRequest,
      summary: proposal.summary,
      changesApplied,
      previousValues,
      newValues,
      reviewOutcome,
      ...(reviewWarning ? { reviewWarning } : {}),
    };

    const existingHistory = Array.isArray(workingEvent.revisionHistory)
      ? workingEvent.revisionHistory
      : [];
    workingEvent.revisionHistory = [revision, ...existingHistory].slice(0, 25);

    this.revisionOwnership.set(revision.revisionId, {
      ownerUserId: userId,
      eventId,
      revision,
    });

    return {
      updatedEvent: workingEvent,
      revision,
      usage: usageStore.getPublicUserStatus(userId),
    };
  }

  public undoRevision(params: {
    userId: string;
    eventId: string;
    revisionId: string;
    eventSnapshot: PlanSnapshot;
    usageStore: AIUsageProtectionStore;
  }): AssistantUndoResponse {
    const { userId, eventId, revisionId, eventSnapshot, usageStore } = params;
    const ownedRecord = this.revisionOwnership.get(revisionId);
    if (ownedRecord && ownedRecord.ownerUserId !== userId) {
      throw new GeminiWorkflowError(
        'You do not have permission to undo another user’s revision.',
        'FORBIDDEN',
        403
      );
    }
    if (ownedRecord && ownedRecord.eventId !== eventId) {
      throw new GeminiWorkflowError(
        'Revision does not belong to the selected event.',
        'INVALID_INPUT',
        400
      );
    }

    const workingEvent: PlanSnapshot = structuredClone(eventSnapshot);
    const history = Array.isArray(workingEvent.revisionHistory)
      ? workingEvent.revisionHistory
      : [];
    const targetRevision =
      history.find((r) => r.revisionId === revisionId) ?? ownedRecord?.revision;

    if (!targetRevision) {
      throw new GeminiWorkflowError(
        'Revision record could not be found for this event.',
        'REVISION_NOT_FOUND',
        404
      );
    }
    if (targetRevision.undone) {
      throw new GeminiWorkflowError(
        'This revision has already been undone.',
        'REVISION_ALREADY_UNDONE',
        409
      );
    }

    const prev = targetRevision.previousValues;
    if (prev.eventDetails) {
      workingEvent.name = prev.eventDetails.name;
      workingEvent.type = prev.eventDetails.type;
      workingEvent.date = prev.eventDetails.date;
      workingEvent.location = prev.eventDetails.location;
      workingEvent.budget = prev.eventDetails.budget;
      workingEvent.guests = prev.eventDetails.guests;
      workingEvent.requirements = prev.eventDetails.requirements;
    }
    if (prev.agentDecomposition) {
      workingEvent.agentDecomposition = structuredClone(prev.agentDecomposition);
    }
    if (prev.teamMembers) {
      workingEvent.teamMembers = structuredClone(prev.teamMembers);
    }
    if (prev.staffingSuggestions) {
      workingEvent.staffingSuggestions = structuredClone(prev.staffingSuggestions);
    }
    if (prev.schedule) {
      workingEvent.schedule = structuredClone(prev.schedule);
    }
    if (prev.budgetItems) {
      workingEvent.budgetItems = structuredClone(prev.budgetItems);
    }
    if (prev.checklist) {
      workingEvent.checklist = structuredClone(prev.checklist);
    }
    if (prev.reviewFindings) {
      workingEvent.reviewFindings = structuredClone(prev.reviewFindings);
    }
    if (prev.status) {
      workingEvent.status = prev.status;
    }

    workingEvent.revisionHistory = history.map((rev) =>
      rev.revisionId === revisionId ? { ...rev, undone: true } : rev
    );
    if (ownedRecord) {
      ownedRecord.revision.undone = true;
    }

    return {
      updatedEvent: workingEvent,
      undoneRevisionId: revisionId,
      usage: usageStore.getPublicUserStatus(userId),
    };
  }
}

export const defaultPlanningAssistant = new PlanningAssistantService();
