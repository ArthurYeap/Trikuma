import { ThinkingLevel, Type, type Schema } from '@google/genai';
import {
  classifyGeminiError,
  type ContentGenerator,
  createGeminiClient,
  GeminiWorkflowError,
  generateStructuredJson,
} from './geminiClient.ts';

export type WorkstreamPriority = 'High' | 'Medium' | 'Low';
export type WorkstreamStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Ready'
  | 'Blocked'
  | 'Completed';

export interface StrategicWorkstreamNode {
  id: string;
  workstream: string;
  description: string;
  objective: string;
  whyItMatters: string;
  activities: string[];
  deliverables: string[];
  dependencies: string[];
  sequencingNote: string;
  priority: WorkstreamPriority;
  status: WorkstreamStatus;
}

export interface StrategicPlanSummaryPayload {
  planningThesis: string;
  sequencingRationale: string;
  milestones: string[];
  bottlenecks: string[];
}

export type TeamMemberType =
  | 'Event Planner / Main Coordinator'
  | 'Team Lead'
  | 'Staff Member'
  | 'Volunteer'
  | 'External Vendor';

export interface TeamMemberInput {
  id?: string;
  name: string;
  memberType: TeamMemberType;
  role: string;
  responsibilities: string;
  contact?: string;
  availability?: string;
}

export interface WorkhorseStaffingSuggestion {
  role: string;
  memberType: TeamMemberType;
  suggestedCount: number;
  responsibilities: string;
  rationale: string;
  priority: 'High' | 'Medium' | 'Low';
}

export interface EventBriefInput {
  name: string;
  type: string;
  date: string;
  location: string;
  budget: number;
  currency: string;
  guests: number;
  requirements: string;
  contingencyPct: number;
  plannerName?: string;
  teamMembers?: TeamMemberInput[];
  resumeState?: {
    mastermindBrief?: MastermindOutput;
    strategicPlan?: StrategicPlanSummaryPayload;
    workhorsePlan?: WorkhorseOutput;
    agentDecomposition?: StrategicWorkstreamNode[];
    agentActivity?: {
      id: string;
      agent: 'Mastermind' | 'Workhorse' | 'DevilsAdvocate';
      timestamp: string;
      action: string;
      outputSummary: string;
    }[];
  };
}

export interface MastermindWorkstreamOutput {
  workstream: string;
  description: string;
  objective: string;
  whyItMatters: string;
  activities: string[];
  deliverables: string[];
  dependencies: string[];
  sequencingNote: string;
  priority: WorkstreamPriority;
  status: WorkstreamStatus;
}

export interface MastermindOutput {
  planningThesis: string;
  sequencingRationale: string;
  milestones: string[];
  bottlenecks: string[];
  schedulingConstraints: string[];
  budgetGuidance: string;
  targetSpendableBudget: number;
  workstreams: MastermindWorkstreamOutput[];
  workhorseDirectives: string[];
}

export interface WorkhorseScheduleBlock {
  workstreamName?: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  title: string;
  location: string;
  notes: string;
}

export interface WorkhorseBudgetLine {
  workstreamName?: string;
  category: string;
  allocated: number;
  committed: number;
  vendor: string;
  status: 'Confirmed' | 'Quoted' | 'Estimated';
}

export interface WorkhorseChecklistItem {
  workstreamName?: string;
  title: string;
  phase: '60+ Days Out' | '30 Days Out' | 'Event Week' | 'Day Of';
  assignee: string;
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
}

export interface WorkhorseOutput {
  planSummary: string;
  schedule: WorkhorseScheduleBlock[];
  budgetItems: WorkhorseBudgetLine[];
  checklist: WorkhorseChecklistItem[];
  staffingSuggestions?: WorkhorseStaffingSuggestion[];
}

interface DevilsAdvocateIssue {
  severity: 'Critical' | 'Advisory' | 'Verified';
  area: string;
  title: string;
  detail: string;
  recommendation: string;
}

interface DevilsAdvocateOutput {
  overallStatus: 'approved' | 'needs_revision';
  verdictSummary: string;
  issues: DevilsAdvocateIssue[];
}

export interface WorkflowStreamEvent {
  type: 'progress' | 'complete';
  currentAgent: 'Mastermind' | 'Workhorse' | 'DevilsAdvocate' | null;
  phaseLabel: string;
  revisionAttempt: number;
  maxRevisions: number;
  strategicPlan?: StrategicPlanSummaryPayload;
  agentDecomposition?: StrategicWorkstreamNode[];
  agentActivity?: {
    id: string;
    agent: 'Mastermind' | 'Workhorse' | 'DevilsAdvocate';
    timestamp: string;
    action: string;
    outputSummary: string;
  }[];
  reviewFindings?: {
    id: string;
    severity: 'Critical' | 'Advisory' | 'Verified';
    area: string;
    title: string;
    detail: string;
    recommendation: string;
    resolved: boolean;
  }[];
  schedule?: {
    id: string;
    workstreamId?: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    title: string;
    location: string;
    notes: string;
  }[];
  budgetItems?: {
    id: string;
    workstreamId?: string;
    category: string;
    allocated: number;
    committed: number;
    vendor: string;
    status: 'Confirmed' | 'Quoted' | 'Estimated';
  }[];
  checklist?: {
    id: string;
    workstreamId?: string;
    title: string;
    phase: '60+ Days Out' | '30 Days Out' | 'Event Week' | 'Day Of';
    assignee: string;
    dueDate: string;
    priority: 'High' | 'Medium' | 'Low';
    completed: boolean;
  }[];
  staffingSuggestions?: {
    id: string;
    role: string;
    memberType: TeamMemberType;
    suggestedCount: number;
    responsibilities: string;
    rationale: string;
    priority: 'High' | 'Medium' | 'Low';
    status: 'suggested' | 'accepted' | 'rejected';
  }[];
  resumeState?: {
    mastermindBrief?: MastermindOutput;
    strategicPlan?: StrategicPlanSummaryPayload;
    workhorsePlan?: WorkhorseOutput;
    agentDecomposition?: StrategicWorkstreamNode[];
    agentActivity?: {
      id: string;
      agent: 'Mastermind' | 'Workhorse' | 'DevilsAdvocate';
      timestamp: string;
      action: string;
      outputSummary: string;
    }[];
  };
  finalStatus?: 'Reviewed' | 'In Review';
  workflowOutcome?: 'approved' | 'unresolved_warnings';
}

const VALID_MEMBER_TYPES = new Set<TeamMemberType>([
  'Event Planner / Main Coordinator',
  'Team Lead',
  'Staff Member',
  'Volunteer',
  'External Vendor',
]);

export function validateEventBriefInput(raw: unknown): EventBriefInput {
  if (!raw || typeof raw !== 'object') {
    throw new GeminiWorkflowError('Invalid request body.', 'INVALID_INPUT', 400);
  }
  const body = raw as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const type = typeof body.type === 'string' ? body.type.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const budget = Number(body.budget);
  const guests = Number(body.guests);
  const currency = typeof body.currency === 'string' ? body.currency.trim() : 'USD';
  const requirements =
    typeof body.requirements === 'string' ? body.requirements.trim() : '';
  const contingencyPct = Number.isFinite(Number(body.contingencyPct))
    ? Math.min(30, Math.max(0, Number(body.contingencyPct)))
    : 10;
  const plannerName =
    typeof body.plannerName === 'string' && body.plannerName.trim()
      ? body.plannerName.trim()
      : 'Event Director';

  if (!name || !type || !date || !location) {
    throw new GeminiWorkflowError(
      'Event name, type, date, and location are all required.',
      'INVALID_INPUT',
      400
    );
  }
  if (!Number.isFinite(budget) || budget <= 0) {
    throw new GeminiWorkflowError(
      'Available budget must be a positive number.',
      'INVALID_INPUT',
      400
    );
  }
  if (!Number.isFinite(guests) || guests < 1) {
    throw new GeminiWorkflowError(
      'Expected guests must be at least 1.',
      'INVALID_INPUT',
      400
    );
  }

  const teamMembers: TeamMemberInput[] = Array.isArray(body.teamMembers)
    ? body.teamMembers
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => {
          const memberName = typeof item.name === 'string' ? item.name.trim() : '';
          const role = typeof item.role === 'string' ? item.role.trim() : '';
          const responsibilities =
            typeof item.responsibilities === 'string' ? item.responsibilities.trim() : '';
          const rawType = typeof item.memberType === 'string' ? item.memberType : '';
          const memberType: TeamMemberType = VALID_MEMBER_TYPES.has(rawType as TeamMemberType)
            ? (rawType as TeamMemberType)
            : 'Staff Member';
          return {
            ...(typeof item.id === 'string' ? { id: item.id } : {}),
            name: memberName,
            memberType,
            role: role || memberType,
            responsibilities: responsibilities || `Support ${role || memberType} duties.`,
            ...(typeof item.contact === 'string' && item.contact.trim()
              ? { contact: item.contact.trim() }
              : {}),
            ...(typeof item.availability === 'string' && item.availability.trim()
              ? { availability: item.availability.trim() }
              : {}),
          };
        })
        .filter((item) => Boolean(item.name))
    : [];

  const resumeState =
    body.resumeState && typeof body.resumeState === 'object'
      ? (body.resumeState as EventBriefInput['resumeState'])
      : undefined;

  return {
    name,
    type,
    date,
    location,
    budget,
    currency: currency || 'USD',
    guests: Math.round(guests),
    requirements: requirements || 'Standard production and hospitality best practices.',
    contingencyPct,
    plannerName,
    teamMembers,
    resumeState,
  };
}

const MASTERMIND_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    planningThesis: { type: Type.STRING },
    sequencingRationale: { type: Type.STRING },
    milestones: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    bottlenecks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    schedulingConstraints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    budgetGuidance: { type: Type.STRING },
    targetSpendableBudget: { type: Type.NUMBER },
    workstreams: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          workstream: { type: Type.STRING },
          description: { type: Type.STRING },
          objective: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
          activities: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          deliverables: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          dependencies: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          sequencingNote: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ['High', 'Medium', 'Low'],
          },
          status: {
            type: Type.STRING,
            enum: ['Not Started', 'In Progress', 'Ready', 'Blocked', 'Completed'],
          },
        },
        required: [
          'workstream',
          'description',
          'objective',
          'whyItMatters',
          'activities',
          'deliverables',
          'dependencies',
          'sequencingNote',
          'priority',
          'status',
        ],
      },
    },
    workhorseDirectives: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'planningThesis',
    'sequencingRationale',
    'milestones',
    'bottlenecks',
    'schedulingConstraints',
    'budgetGuidance',
    'targetSpendableBudget',
    'workstreams',
    'workhorseDirectives',
  ],
};

const WORKHORSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    planSummary: { type: Type.STRING },
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          workstreamName: { type: Type.STRING },
          startTime: { type: Type.STRING },
          endTime: { type: Type.STRING },
          durationMinutes: { type: Type.INTEGER },
          title: { type: Type.STRING },
          location: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: [
          'startTime',
          'endTime',
          'durationMinutes',
          'title',
          'location',
          'notes',
        ],
      },
    },
    budgetItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          workstreamName: { type: Type.STRING },
          category: { type: Type.STRING },
          allocated: { type: Type.NUMBER },
          committed: { type: Type.NUMBER },
          vendor: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['Confirmed', 'Quoted', 'Estimated'],
          },
        },
        required: ['category', 'allocated', 'committed', 'vendor', 'status'],
      },
    },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          workstreamName: { type: Type.STRING },
          title: { type: Type.STRING },
          phase: {
            type: Type.STRING,
            enum: ['60+ Days Out', '30 Days Out', 'Event Week', 'Day Of'],
          },
          assignee: { type: Type.STRING },
          dueDate: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ['High', 'Medium', 'Low'],
          },
        },
        required: ['title', 'phase', 'assignee', 'dueDate', 'priority'],
      },
    },
    staffingSuggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          role: { type: Type.STRING },
          memberType: {
            type: Type.STRING,
            enum: [
              'Event Planner / Main Coordinator',
              'Team Lead',
              'Staff Member',
              'Volunteer',
              'External Vendor',
            ],
          },
          suggestedCount: { type: Type.INTEGER },
          responsibilities: { type: Type.STRING },
          rationale: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ['High', 'Medium', 'Low'],
          },
        },
        required: [
          'role',
          'memberType',
          'suggestedCount',
          'responsibilities',
          'rationale',
          'priority',
        ],
      },
    },
  },
  required: [
    'planSummary',
    'schedule',
    'budgetItems',
    'checklist',
    'staffingSuggestions',
  ],
};

const DEVILS_ADVOCATE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overallStatus: {
      type: Type.STRING,
      enum: ['approved', 'needs_revision'],
    },
    verdictSummary: { type: Type.STRING },
    issues: {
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
  required: ['overallStatus', 'verdictSummary', 'issues'],
};

function formatClockLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function validateMastermindOutput(output: MastermindOutput): void {
  if (!Array.isArray(output.workstreams) || output.workstreams.length === 0) {
    throw new GeminiWorkflowError(
      'Mastermind did not return any strategic workstreams.',
      'INVALID_JSON',
      502,
      { retryable: true }
    );
  }
}

function validateWorkhorseOutput(output: WorkhorseOutput): {
  totalAllocated: number;
  totalCommitted: number;
} {
  if (!Array.isArray(output.schedule) || output.schedule.length === 0) {
    throw new GeminiWorkflowError(
      'Workhorse did not return any schedule blocks.',
      'INVALID_JSON',
      502,
      { retryable: true }
    );
  }
  if (!Array.isArray(output.budgetItems) || output.budgetItems.length === 0) {
    throw new GeminiWorkflowError(
      'Workhorse did not return any budget items.',
      'INVALID_JSON',
      502,
      { retryable: true }
    );
  }
  if (!Array.isArray(output.checklist) || output.checklist.length === 0) {
    throw new GeminiWorkflowError(
      'Workhorse did not return any checklist tasks.',
      'INVALID_JSON',
      502,
      { retryable: true }
    );
  }

  let totalAllocated = 0;
  let totalCommitted = 0;
  for (const item of output.budgetItems) {
    const alloc = Number(item.allocated);
    const comm = Number(item.committed);
    if (!Number.isFinite(alloc) || alloc < 0 || !Number.isFinite(comm) || comm < 0) {
      throw new GeminiWorkflowError(
        'Workhorse returned invalid numeric values in the budget ledger.',
        'INVALID_JSON',
        502,
        { retryable: true }
      );
    }
    totalAllocated += alloc;
    totalCommitted += comm;
  }

  return { totalAllocated, totalCommitted };
}

function resolveWorkstreamId(
  workstreamName: string | undefined,
  workstreams: StrategicWorkstreamNode[]
): string | undefined {
  if (!workstreamName || workstreams.length === 0) return undefined;
  const target = workstreamName.trim().toLowerCase();
  if (!target) return undefined;
  const exact = workstreams.find((w) => w.workstream.trim().toLowerCase() === target);
  if (exact) return exact.id;
  const partial = workstreams.find(
    (w) =>
      w.workstream.toLowerCase().includes(target) ||
      target.includes(w.workstream.toLowerCase())
  );
  return partial?.id;
}

function mapMastermindToFrontend(mastermind: MastermindOutput): {
  strategicPlan: StrategicPlanSummaryPayload;
  workstreams: StrategicWorkstreamNode[];
} {
  const stamp = Date.now();
  const workstreams: StrategicWorkstreamNode[] = mastermind.workstreams.map((ws, idx) => ({
    id: `ws-${stamp}-${idx}`,
    workstream: ws.workstream,
    description: ws.description,
    objective: ws.objective,
    whyItMatters: ws.whyItMatters,
    activities: Array.isArray(ws.activities) ? ws.activities : [],
    deliverables: Array.isArray(ws.deliverables) ? ws.deliverables : [],
    dependencies: Array.isArray(ws.dependencies) ? ws.dependencies : [],
    sequencingNote: ws.sequencingNote || '',
    priority: ws.priority || 'Medium',
    status: ws.status || 'Not Started',
  }));

  const strategicPlan: StrategicPlanSummaryPayload = {
    planningThesis: mastermind.planningThesis,
    sequencingRationale: mastermind.sequencingRationale,
    milestones: Array.isArray(mastermind.milestones) ? mastermind.milestones : [],
    bottlenecks: Array.isArray(mastermind.bottlenecks) ? mastermind.bottlenecks : [],
  };

  return { strategicPlan, workstreams };
}

function sanitizeChecklistAssignee(
  rawAssignee: string | undefined,
  confirmedMembers: TeamMemberInput[]
): string {
  const cleaned = (rawAssignee || '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'unassigned') return 'Unassigned';
  const match = confirmedMembers.find(
    (m) => m.name.trim().toLowerCase() === cleaned.toLowerCase()
  );
  // Never invent fake people or auto-assign unassigned work to an unconfirmed name
  return match ? match.name : 'Unassigned';
}

function mapWorkhorseToFrontend(
  plan: WorkhorseOutput,
  workstreams: StrategicWorkstreamNode[],
  confirmedMembers: TeamMemberInput[] = []
) {
  const stamp = Date.now();
  return {
    schedule: plan.schedule.map((blk, idx) => ({
      id: `sch-${stamp}-${idx}`,
      workstreamId: resolveWorkstreamId(blk.workstreamName, workstreams),
      startTime: blk.startTime,
      endTime: blk.endTime,
      durationMinutes: blk.durationMinutes,
      title: blk.title,
      location: blk.location,
      notes: blk.notes,
    })),
    budgetItems: plan.budgetItems.map((line, idx) => ({
      id: `bdg-${stamp}-${idx}`,
      workstreamId: resolveWorkstreamId(line.workstreamName, workstreams),
      category: line.category,
      allocated: Math.round(line.allocated),
      committed: Math.round(line.committed),
      vendor: line.vendor,
      status: line.status,
    })),
    checklist: plan.checklist.map((task, idx) => ({
      id: `chk-${stamp}-${idx}`,
      workstreamId: resolveWorkstreamId(task.workstreamName, workstreams),
      title: task.title,
      phase: task.phase,
      assignee: sanitizeChecklistAssignee(task.assignee, confirmedMembers),
      dueDate: task.dueDate,
      priority: task.priority,
      completed: false,
    })),
    staffingSuggestions: Array.isArray(plan.staffingSuggestions)
      ? plan.staffingSuggestions.map((sug, idx) => ({
          id: `sug-${stamp}-${idx}`,
          role: sug.role,
          memberType: VALID_MEMBER_TYPES.has(sug.memberType)
            ? sug.memberType
            : 'Staff Member',
          suggestedCount: Math.max(1, Math.round(Number(sug.suggestedCount) || 1)),
          responsibilities: sug.responsibilities,
          rationale: sug.rationale,
          priority: sug.priority || 'Medium',
          status: 'suggested' as const,
        }))
      : [],
  };
}

function wrapAgentFailure(
  agentRole: 'Mastermind' | 'Workhorse' | 'DevilsAdvocate',
  err: unknown
): GeminiWorkflowError {
  const classified = classifyGeminiError(err);
  if (classified.code === 'ABORTED') {
    return classified;
  }
  const agentLabel =
    agentRole === 'DevilsAdvocate' ? "Devil's Advocate" : agentRole;
  const cleanMsg = classified.message.startsWith(`${agentLabel} `)
    ? classified.message
    : `${agentLabel} failed: ${classified.message}`;

  return new GeminiWorkflowError(cleanMsg, classified.code, classified.statusCode, {
    retryable: classified.retryable,
    failedAgent: agentRole,
  });
}

export interface WorkflowRuntimeOptions {
  generateContentFn?: ContentGenerator;
  retryDelaysMs?: readonly number[];
  sleepFn?: (ms: number) => Promise<void>;
  primaryModel?: string;
  fallbackModel?: string;
  maxOutputTokens?: number;
  onAgentUsage?: (info: {
    requestType: 'mastermind' | 'workhorse' | 'devils_advocate';
    modelName: string;
    usage: {
      inputTokens: number;
      outputTokens: number;
      thinkingTokens: number;
      totalTokens: number;
    };
  }) => void;
}

export async function runMultiAgentWorkflow(
  brief: EventBriefInput,
  onProgress: (event: WorkflowStreamEvent) => void,
  signal?: AbortSignal,
  runtimeOptions?: WorkflowRuntimeOptions
): Promise<WorkflowStreamEvent> {
  const ai = runtimeOptions?.generateContentFn ? undefined : createGeminiClient();
  const maxRevisions = 2;
  const activityLog: NonNullable<WorkflowStreamEvent['agentActivity']> = Array.isArray(
    brief.resumeState?.agentActivity
  )
    ? [...brief.resumeState.agentActivity]
    : [];

  const checkAborted = () => {
    if (signal?.aborted) {
      throw new GeminiWorkflowError('Workflow was cancelled.', 'ABORTED', 499);
    }
  };

  // ── 1. MASTERMIND AGENT (Strategic Project Planner) ─────────────────────────
  let mastermindOutput: MastermindOutput;
  let strategicPlan: StrategicPlanSummaryPayload;
  let decompositionNodes: StrategicWorkstreamNode[];

  if (
    brief.resumeState?.mastermindBrief &&
    Array.isArray(brief.resumeState.mastermindBrief.workstreams) &&
    Array.isArray(brief.resumeState.agentDecomposition)
  ) {
    mastermindOutput = brief.resumeState.mastermindBrief;
    decompositionNodes = brief.resumeState.agentDecomposition;
    strategicPlan = brief.resumeState.strategicPlan ?? {
      planningThesis: mastermindOutput.planningThesis,
      sequencingRationale: mastermindOutput.sequencingRationale || '',
      milestones: mastermindOutput.milestones || [],
      bottlenecks: mastermindOutput.bottlenecks || [],
    };
  } else {
    checkAborted();
    onProgress({
      type: 'progress',
      currentAgent: 'Mastermind',
      phaseLabel:
        'Mastermind is structuring strategic workstreams, dependencies, and milestones…',
      revisionAttempt: 0,
      maxRevisions,
      agentActivity: [...activityLog],
    });

    try {
      const mastermindResult = await generateStructuredJson<MastermindOutput>({
        ai,
        generateContentFn: runtimeOptions?.generateContentFn,
        retryDelaysMs: runtimeOptions?.retryDelaysMs,
        sleepFn: runtimeOptions?.sleepFn,
        primaryModel: runtimeOptions?.primaryModel,
        fallbackModel: runtimeOptions?.fallbackModel,
        maxOutputTokens: runtimeOptions?.maxOutputTokens,
        signal,
        agentName: 'Mastermind',
        thinkingLevel: ThinkingLevel.LOW,
        onUsage: (info) =>
          runtimeOptions?.onAgentUsage?.({
            requestType: 'mastermind',
            modelName: info.modelName,
            usage: info.usage,
          }),
        onStatusNotice: (msg) => {
          onProgress({
            type: 'progress',
            currentAgent: 'Mastermind',
            phaseLabel: msg,
            revisionAttempt: 0,
            maxRevisions,
            agentActivity: [...activityLog],
          });
        },
        systemInstruction:
          'You are Mastermind, the strategic project planner in Trikuma. Your job is to structure the overall event into meaningful workstreams, explain why each workstream matters, identify dependencies between workstreams, explain why certain activities must happen before others, and surface key milestones and bottlenecks. Write in clear, simple, practical language that helps an organizer understand what needs to be organized and why. Do NOT create a detailed task checklist, hourly run-of-show timestamps, or line-item vendor invoices—Workhorse creates those downstream.',
        prompt: `Analyze this event brief and create the strategic project structure (workstreams, sequencing, milestones, and bottlenecks):
- Event Name: ${brief.name}
- Event Type: ${brief.type}
- Event Date: ${brief.date}
- Location / Venue: ${brief.location}
- Available Budget: ${brief.budget} ${brief.currency}
- Target Contingency Reserve: ${brief.contingencyPct}%
- Expected Guests: ${brief.guests}
- Additional Requirements: ${brief.requirements}

Requirements for your strategic output:
1. Create 4 to 6 meaningful workstreams (e.g., Venue & Guest Flow, Catering & Dietary Experience, Program & AV Production, Guest Communications & Staffing, Risk & Weather Readiness — tailored specifically to this event).
2. For each workstream provide:
   - workstream: clear workstream name
   - description: short description of what this workstream covers
   - objective: clear outcome this workstream achieves
   - whyItMatters: plain-English explanation of why this matters for guest experience or safety
   - activities: 2 to 4 high-level actionable planning activities (NOT granular due-date checklist items)
   - deliverables: 2 to 3 concrete deliverables needed from this workstream
   - dependencies: names of prerequisite workstreams or external approvals this depends on
   - sequencingNote: clear explanation of why certain activities here must happen before others
   - priority: 'High' | 'Medium' | 'Low'
   - status: 'Not Started' | 'In Progress' | 'Ready' | 'Blocked' | 'Completed' (default 'Not Started' or 'Ready' realistically)
3. Provide overall milestones, potential bottlenecks, sequencingRationale, schedulingConstraints, budgetGuidance, targetSpendableBudget, and workhorseDirectives so Workhorse can translate each workstream into a concrete schedule, budget ledger, and preparation checklist.`,
        responseSchema: MASTERMIND_SCHEMA,
      });

      mastermindOutput = mastermindResult.data;
      validateMastermindOutput(mastermindOutput);
      const mappedMastermind = mapMastermindToFrontend(mastermindOutput);
      strategicPlan = mappedMastermind.strategicPlan;
      decompositionNodes = mappedMastermind.workstreams;

      activityLog.push({
        id: `act-mastermind-${Date.now()}`,
        agent: 'Mastermind',
        timestamp: formatClockLabel(),
        action: `Structured "${brief.name}" into ${decompositionNodes.length} strategic workstreams${
          mastermindResult.usedFallback ? ` (fallback: ${mastermindResult.modelUsed})` : ''
        }`,
        outputSummary: `${strategicPlan.planningThesis} Identified ${strategicPlan.milestones.length} milestones and ${strategicPlan.bottlenecks.length} potential bottlenecks.`,
      });
    } catch (err) {
      throw wrapAgentFailure('Mastermind', err);
    }
  }

  onProgress({
    type: 'progress',
    currentAgent: 'Workhorse',
    phaseLabel:
      "Workhorse is converting Mastermind's workstreams into schedule, budget, and checklist tasks…",
    revisionAttempt: 0,
    maxRevisions,
    strategicPlan,
    agentDecomposition: decompositionNodes,
    agentActivity: [...activityLog],
    resumeState: {
      mastermindBrief: mastermindOutput,
      strategicPlan,
      agentDecomposition: decompositionNodes,
      agentActivity: [...activityLog],
    },
  });

  // ── 2. WORKHORSE AGENT (Execution Planner) ──────────────────────────────────
  let workhorsePlan: WorkhorseOutput;
  let budgetTotals: { totalAllocated: number; totalCommitted: number };

  if (
    brief.resumeState?.workhorsePlan &&
    Array.isArray(brief.resumeState.workhorsePlan.schedule) &&
    brief.resumeState.workhorsePlan.schedule.length > 0 &&
    Array.isArray(brief.resumeState.workhorsePlan.budgetItems) &&
    brief.resumeState.workhorsePlan.budgetItems.length > 0 &&
    Array.isArray(brief.resumeState.workhorsePlan.checklist) &&
    brief.resumeState.workhorsePlan.checklist.length > 0
  ) {
    workhorsePlan = brief.resumeState.workhorsePlan;
    budgetTotals = validateWorkhorseOutput(workhorsePlan);
  } else {
    checkAborted();
    try {
      const workhorseResult = await generateStructuredJson<WorkhorseOutput>({
        ai,
        generateContentFn: runtimeOptions?.generateContentFn,
        retryDelaysMs: runtimeOptions?.retryDelaysMs,
        sleepFn: runtimeOptions?.sleepFn,
        primaryModel: runtimeOptions?.primaryModel,
        fallbackModel: runtimeOptions?.fallbackModel,
        maxOutputTokens: runtimeOptions?.maxOutputTokens,
        signal,
        agentName: 'Workhorse',
        thinkingLevel: ThinkingLevel.LOW,
        onUsage: (info) =>
          runtimeOptions?.onAgentUsage?.({
            requestType: 'workhorse',
            modelName: info.modelName,
            usage: info.usage,
          }),
        onStatusNotice: (msg) => {
          onProgress({
            type: 'progress',
            currentAgent: 'Workhorse',
            phaseLabel: msg,
            revisionAttempt: 0,
            maxRevisions,
            strategicPlan,
            agentDecomposition: decompositionNodes,
            agentActivity: [...activityLog],
          });
        },
        systemInstruction:
          "You are Workhorse, the execution planner in Trikuma. Convert Mastermind's strategic workstreams into four execution outputs: (1) a realistic, non-overlapping 24-hour HH:MM chronological schedule with exact startTime, endTime, durationMinutes, title, location, and notes (do NOT assign a person/owner to schedule blocks); (2) a category budget breakdown whose total allocated sum does NOT exceed the available budget (including a contingency reserve line); (3) concise, single-action preparation checklist tasks with YYYY-MM-DD due dates on or before the event date; and (4) staffingSuggestions recommending roles needed based on event type, guest count, workstreams, and schedule. CRITICAL STAFFING RULES: Never invent fake people's names and never claim anyone has accepted a role. For checklist assignee, ONLY use an exact confirmed person's name from CONFIRMED TEAM MEMBERS if provided and appropriate—otherwise ALWAYS set assignee to 'Unassigned'. Never assign every task to one planner.",
        prompt: `Convert the original brief and Mastermind's strategic workstreams into detailed execution outputs.

ORIGINAL BRIEF:
- Event Name: ${brief.name}
- Event Type: ${brief.type}
- Event Date: ${brief.date}
- Location: ${brief.location}
- Hard Maximum Budget: ${brief.budget} ${brief.currency} (Total allocated across ALL budget categories MUST be <= ${brief.budget})
- Expected Guests: ${brief.guests}
- Requirements: ${brief.requirements}

CONFIRMED TEAM MEMBERS PROVIDED BY USER:
${
  brief.teamMembers && brief.teamMembers.length > 0
    ? JSON.stringify(brief.teamMembers, null, 2)
    : 'None provided yet — set checklist task assignees to "Unassigned" and propose role-only staffingSuggestions without inventing names.'
}

MASTERMIND STRATEGIC WORKSTREAMS & CONSTRAINTS:
${JSON.stringify(mastermindOutput, null, 2)}

Generate:
- 5-8 chronological schedule blocks (24h HH:MM times, realistic durations, setup/teardown buffers, optional workstreamName; do NOT add an owner)
- 5-7 budget categories (summing <= ${brief.budget} ${brief.currency}, with a Contingency Reserve line around ${brief.contingencyPct}% and committed <= allocated)
- 7-12 concise preparation checklist tasks spanning '60+ Days Out', '30 Days Out', 'Event Week', and 'Day Of' (set assignee to 'Unassigned' unless matching a confirmed person above)
- 3-6 staffingSuggestions specifying role title, memberType ('Event Planner / Main Coordinator' | 'Team Lead' | 'Staff Member' | 'Volunteer' | 'External Vendor'), suggestedCount, clear responsibilities, rationale tied to guest count/schedule/workstreams, and priority ('High' | 'Medium' | 'Low'). Do NOT invent people's names.`,
        responseSchema: WORKHORSE_SCHEMA,
      });

      workhorsePlan = workhorseResult.data;
      budgetTotals = validateWorkhorseOutput(workhorsePlan);

      activityLog.push({
        id: `act-workhorse-0-${Date.now()}`,
        agent: 'Workhorse',
        timestamp: formatClockLabel(),
        action: `Converted ${decompositionNodes.length} workstreams into ${workhorsePlan.schedule.length} schedule blocks, ${workhorsePlan.budgetItems.length} budget lines, ${workhorsePlan.checklist.length} tasks, and ${workhorsePlan.staffingSuggestions?.length ?? 0} staffing role suggestions${
          workhorseResult.usedFallback ? ` (fallback: ${workhorseResult.modelUsed})` : ''
        }`,
        outputSummary: `Total allocated: ${Math.round(
          budgetTotals.totalAllocated
        ).toLocaleString()} ${brief.currency} (ceiling: ${brief.budget.toLocaleString()} ${
          brief.currency
        }).`,
      });
    } catch (err) {
      throw wrapAgentFailure('Workhorse', err);
    }
  }

  const confirmedTeam = brief.teamMembers ?? [];
  const mappedInitial = mapWorkhorseToFrontend(
    workhorsePlan,
    decompositionNodes,
    confirmedTeam
  );

  // ── 3. DEVIL'S ADVOCATE + REVISION LOOP (MAX 2 ATTEMPTS) ────────────────────
  let revisionAttempt = 0;
  let reviewResult: DevilsAdvocateOutput;

  while (true) {
    checkAborted();
    const mappedCurrent =
      revisionAttempt === 0
        ? mappedInitial
        : mapWorkhorseToFrontend(workhorsePlan, decompositionNodes, confirmedTeam);

    onProgress({
      type: 'progress',
      currentAgent: 'DevilsAdvocate',
      phaseLabel:
        revisionAttempt === 0
          ? "Devil's Advocate is auditing the strategic and execution plan for risks, conflicts, and overspending…"
          : `Devil's Advocate is re-reviewing revised plan (Attempt ${revisionAttempt} of ${maxRevisions})…`,
      revisionAttempt,
      maxRevisions,
      strategicPlan,
      agentDecomposition: decompositionNodes,
      agentActivity: [...activityLog],
      schedule: mappedCurrent.schedule,
      budgetItems: mappedCurrent.budgetItems,
      checklist: mappedCurrent.checklist,
      staffingSuggestions: mappedCurrent.staffingSuggestions,
      resumeState: {
        mastermindBrief: mastermindOutput,
        strategicPlan,
        workhorsePlan,
        agentDecomposition: decompositionNodes,
        agentActivity: [...activityLog],
      },
    });

    try {
      const reviewRes = await generateStructuredJson<DevilsAdvocateOutput>({
        ai,
        generateContentFn: runtimeOptions?.generateContentFn,
        retryDelaysMs: runtimeOptions?.retryDelaysMs,
        sleepFn: runtimeOptions?.sleepFn,
        primaryModel: runtimeOptions?.primaryModel,
        fallbackModel: runtimeOptions?.fallbackModel,
        maxOutputTokens: runtimeOptions?.maxOutputTokens,
        signal,
        agentName: "Devil's Advocate",
        thinkingLevel: ThinkingLevel.LOW,
        onUsage: (info) =>
          runtimeOptions?.onAgentUsage?.({
            requestType: 'devils_advocate',
            modelName: info.modelName,
            usage: info.usage,
          }),
        onStatusNotice: (msg) => {
          onProgress({
            type: 'progress',
            currentAgent: 'DevilsAdvocate',
            phaseLabel: msg,
            revisionAttempt,
            maxRevisions,
            strategicPlan,
            agentDecomposition: decompositionNodes,
            agentActivity: [...activityLog],
          });
        },
        systemInstruction:
          "You are Devil's Advocate, the rigorous audit agent in Trikuma. Review BOTH Mastermind's strategic workstreams/dependencies/bottlenecks AND Workhorse's schedule/budget/checklist/staffing against the user's requirements. Be strict and practical: mark overallStatus as 'needs_revision' whenever there is budget overspending, schedule overlaps, unrealistic buffers/durations, unaddressed bottlenecks from Mastermind, missing preparation tasks, or conflicts with requirements. STAFFING AUDIT RULES: Never invent names or claim unconfirmed roles are staffed. If no confirmed team members were provided, state honestly as an Advisory that staffing assignments need confirmation rather than assuming understaffing; if team members were provided, check for unassigned critical/day-of tasks, one person overloaded across simultaneous tasks, uncovered high-priority roles, and whether staff/volunteer capacity matches the guest count. Return 2-5 concrete findings.",
        prompt: `Audit the complete event plan (Mastermind strategic workstreams + Workhorse execution plan) against the user's original brief.

ORIGINAL USER BRIEF:
- Event Name: ${brief.name}
- Event Type: ${brief.type}
- Event Date: ${brief.date}
- Location: ${brief.location}
- Available Budget Ceiling: ${brief.budget} ${brief.currency}
- Expected Guests: ${brief.guests}
- Requirements: ${brief.requirements}

CONFIRMED TEAM MEMBERS PROVIDED BY USER:
${
  confirmedTeam.length > 0
    ? JSON.stringify(confirmedTeam, null, 2)
    : 'None provided yet — report honestly that staffing assignments need confirmation rather than assuming understaffing.'
}

COMPUTED BUDGET TOTALS (SERVER-VERIFIED):
- Sum of Allocated Budget Lines: ${budgetTotals.totalAllocated} ${brief.currency}
- Sum of Committed Amounts: ${budgetTotals.totalCommitted} ${brief.currency}
- Budget Ceiling: ${brief.budget} ${brief.currency}

MASTERMIND STRATEGIC WORKSTREAMS & BOTTLENECKS:
${JSON.stringify(
  {
    planningThesis: mastermindOutput.planningThesis,
    milestones: mastermindOutput.milestones,
    bottlenecks: mastermindOutput.bottlenecks,
    workstreams: mastermindOutput.workstreams,
  },
  null,
  2
)}

WORKHORSE EXECUTION PLAN TO AUDIT:
${JSON.stringify(workhorsePlan, null, 2)}

Check for:
1) Budget overspending (allocated > ${brief.budget} or committed > allocated)
2) Schedule overlaps, missing load-in/soundcheck buffers, or unrealistic durations
3) Unaddressed Mastermind bottlenecks, missing dependencies, or missing preparation tasks
4) Conflicts with user requirements or venue/guest practicality
5) Staffing risks: unassigned key responsibilities, single-person overload, uncovered high-priority roles, or volunteer/staff capacity vs ${brief.guests} guests (if no team members provided, note that staffing assignments need confirmation)`,
        responseSchema: DEVILS_ADVOCATE_SCHEMA,
      });
      reviewResult = reviewRes.data;

      activityLog.push({
        id: `act-da-${revisionAttempt}-${Date.now()}`,
        agent: 'DevilsAdvocate',
        timestamp: formatClockLabel(),
        action:
          revisionAttempt === 0
            ? `Audited complete plan (${reviewResult.issues.length} findings)${
                reviewRes.usedFallback ? ` (fallback: ${reviewRes.modelUsed})` : ''
              }`
            : `Re-audited revision #${revisionAttempt} (${reviewResult.issues.length} findings)${
                reviewRes.usedFallback ? ` (fallback: ${reviewRes.modelUsed})` : ''
              }`,
        outputSummary: reviewResult.verdictSummary,
      });
    } catch (err) {
      throw wrapAgentFailure('DevilsAdvocate', err);
    }

    // Deterministic server-side budget overspend enforcement
    const hasBudgetOverspend =
      budgetTotals.totalAllocated > brief.budget ||
      budgetTotals.totalCommitted > brief.budget;

    if (hasBudgetOverspend) {
      reviewResult.overallStatus = 'needs_revision';
      const alreadyHasBudgetCritical = reviewResult.issues.some(
        (i) =>
          i.severity === 'Critical' &&
          (i.area.toLowerCase().includes('budget') ||
            i.title.toLowerCase().includes('budget'))
      );
      if (!alreadyHasBudgetCritical) {
        reviewResult.issues.unshift({
          severity: 'Critical',
          area: 'Budget Compliance',
          title: 'Total allocated budget exceeds available budget ceiling',
          detail: `Allocated lines sum to ${Math.round(
            budgetTotals.totalAllocated
          ).toLocaleString()} ${brief.currency}, exceeding the ${brief.budget.toLocaleString()} ${
            brief.currency
          } ceiling.`,
          recommendation: `Reduce non-essential allocations so total allocated spend is <= ${brief.budget.toLocaleString()} ${
            brief.currency
          }.`,
        });
      }
    }

    const criticalCount = reviewResult.issues.filter(
      (i) => i.severity === 'Critical'
    ).length;
    const needsRevision =
      reviewResult.overallStatus === 'needs_revision' || criticalCount > 0;

    const currentFindings = reviewResult.issues.map((issue, idx) => ({
      id: `rev-${Date.now()}-${revisionAttempt}-${idx}`,
      severity: issue.severity,
      area: issue.area,
      title: issue.title,
      detail: issue.detail,
      recommendation: issue.recommendation,
      resolved: issue.severity === 'Verified',
    }));

    if (!needsRevision || revisionAttempt >= maxRevisions) {
      const finalOutcome: 'approved' | 'unresolved_warnings' = needsRevision
        ? 'unresolved_warnings'
        : 'approved';
      const finalStatus: 'Reviewed' | 'In Review' = needsRevision
        ? 'In Review'
        : 'Reviewed';

      const completePayload: WorkflowStreamEvent = {
        type: 'complete',
        currentAgent: null,
        phaseLabel: needsRevision
          ? `Completed with ${criticalCount} unresolved critical warning(s) after ${revisionAttempt} revision(s).`
          : revisionAttempt > 0
          ? `Plan approved after ${revisionAttempt} revision(s).`
          : 'Plan approved on initial review.',
        revisionAttempt,
        maxRevisions,
        strategicPlan,
        agentDecomposition: decompositionNodes,
        agentActivity: [...activityLog],
        reviewFindings: currentFindings,
        schedule: mappedCurrent.schedule,
        budgetItems: mappedCurrent.budgetItems,
        checklist: mappedCurrent.checklist,
        staffingSuggestions: mappedCurrent.staffingSuggestions,
        finalStatus,
        workflowOutcome: finalOutcome,
      };

      onProgress(completePayload);
      return completePayload;
    }

    // Trigger revision attempt (1 or 2)
    revisionAttempt += 1;

    checkAborted();
    onProgress({
      type: 'progress',
      currentAgent: 'Workhorse',
      phaseLabel: `Workhorse is revising the plan from Devil's Advocate feedback (Revision ${revisionAttempt} of ${maxRevisions})…`,
      revisionAttempt,
      maxRevisions,
      strategicPlan,
      agentDecomposition: decompositionNodes,
      agentActivity: [...activityLog],
      reviewFindings: currentFindings,
      resumeState: {
        mastermindBrief: mastermindOutput,
        strategicPlan,
        workhorsePlan,
        agentDecomposition: decompositionNodes,
        agentActivity: [...activityLog],
      },
    });

    try {
      const revisionResult = await generateStructuredJson<WorkhorseOutput>({
        ai,
        generateContentFn: runtimeOptions?.generateContentFn,
        retryDelaysMs: runtimeOptions?.retryDelaysMs,
        sleepFn: runtimeOptions?.sleepFn,
        primaryModel: runtimeOptions?.primaryModel,
        fallbackModel: runtimeOptions?.fallbackModel,
        maxOutputTokens: runtimeOptions?.maxOutputTokens,
        signal,
        agentName: 'Workhorse',
        thinkingLevel: ThinkingLevel.LOW,
        onUsage: (info) =>
          runtimeOptions?.onAgentUsage?.({
            requestType: 'workhorse',
            modelName: info.modelName,
            usage: info.usage,
          }),
        onStatusNotice: (msg) => {
          onProgress({
            type: 'progress',
            currentAgent: 'Workhorse',
            phaseLabel: msg,
            revisionAttempt,
            maxRevisions,
            strategicPlan,
            agentDecomposition: decompositionNodes,
            agentActivity: [...activityLog],
          });
        },
        systemInstruction:
          "You are Workhorse, the execution planner in Trikuma. Revise the event plan to resolve ALL critical and advisory issues raised by Devil's Advocate while keeping total allocated budget <= the available budget and maintaining non-overlapping chronological 24h HH:MM schedule blocks without assigning schedule owners or inventing people's names.",
        prompt: `Revise your previous event plan to fix the issues identified by Devil's Advocate (Revision Attempt ${revisionAttempt} of ${maxRevisions}).

ORIGINAL BRIEF:
- Event Name: ${brief.name}
- Event Type: ${brief.type}
- Event Date: ${brief.date}
- Location: ${brief.location}
- Hard Maximum Budget: ${brief.budget} ${brief.currency}
- Expected Guests: ${brief.guests}
- Requirements: ${brief.requirements}

CONFIRMED TEAM MEMBERS PROVIDED BY USER:
${
  confirmedTeam.length > 0
    ? JSON.stringify(confirmedTeam, null, 2)
    : 'None provided yet — keep checklist assignees as "Unassigned" and propose role-only staffingSuggestions.'
}

MASTERMIND WORKSTREAMS & BOTTLENECKS:
${JSON.stringify(mastermindOutput.workstreams, null, 2)}

PREVIOUS WORKHORSE PLAN:
${JSON.stringify(workhorsePlan, null, 2)}

DEVIL'S ADVOCATE FEEDBACK TO RESOLVE:
${JSON.stringify(reviewResult, null, 2)}

Produce the corrected full schedule (without owner), budget ledger (total allocated <= ${brief.budget} ${brief.currency}), concise preparation checklist, and staffingSuggestions.`,
        responseSchema: WORKHORSE_SCHEMA,
      });

      workhorsePlan = revisionResult.data;
      budgetTotals = validateWorkhorseOutput(workhorsePlan);

      activityLog.push({
        id: `act-workhorse-rev-${revisionAttempt}-${Date.now()}`,
        agent: 'Workhorse',
        timestamp: formatClockLabel(),
        action: `Submitted revised plan (Attempt ${revisionAttempt} of ${maxRevisions})${
          revisionResult.usedFallback ? ` (fallback: ${revisionResult.modelUsed})` : ''
        }`,
        outputSummary: `Updated total allocated: ${Math.round(
          budgetTotals.totalAllocated
        ).toLocaleString()} ${brief.currency} across ${
          workhorsePlan.budgetItems.length
        } categories.`,
      });
    } catch (err) {
      throw wrapAgentFailure('Workhorse', err);
    }
  }
}
