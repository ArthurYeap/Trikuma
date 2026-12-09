export type NavSection = 'dashboard' | 'create' | 'plan' | 'agents' | 'settings';

export type EventType =
  | 'Corporate Summit'
  | 'Private Gala'
  | 'Wedding & Reception'
  | 'Product Launch'
  | 'Executive Retreat'
  | 'Community Gathering';

export type PlanStatus = 'Reviewed' | 'In Review' | 'Draft — Pending AI Workflow';

export type CurrencyCode = 'MYR' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'JPY';

export type WorkstreamPriority = 'High' | 'Medium' | 'Low';

export type WorkstreamStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Ready'
  | 'Blocked'
  | 'Completed';

export type TeamMemberType =
  | 'Event Planner / Main Coordinator'
  | 'Team Lead'
  | 'Staff Member'
  | 'Volunteer'
  | 'External Vendor';

export interface TeamMember {
  id: string;
  name: string;
  memberType: TeamMemberType;
  role: string;
  responsibilities: string;
  contact?: string;
  availability?: string;
}

export interface StaffingSuggestion {
  id: string;
  role: string;
  memberType: TeamMemberType;
  suggestedCount: number;
  responsibilities: string;
  rationale: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'suggested' | 'accepted' | 'rejected';
}

export interface StrategicPlanSummary {
  planningThesis: string;
  sequencingRationale: string;
  milestones: string[];
  bottlenecks: string[];
}

export interface StrategicWorkstream {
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

/**
 * Alias kept for backward compatibility with existing Agent Workspace references.
 */
export type AgentDecompositionNode = StrategicWorkstream;

export interface ScheduleItem {
  id: string;
  workstreamId?: string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
  title: string;
  location: string;
  notes: string;
}

export interface BudgetItem {
  id: string;
  workstreamId?: string;
  category: string;
  allocated: number;
  committed: number;
  vendor: string;
  status: 'Confirmed' | 'Quoted' | 'Estimated';
}

export interface ChecklistTask {
  id: string;
  workstreamId?: string;
  title: string;
  phase: '60+ Days Out' | '30 Days Out' | 'Event Week' | 'Day Of';
  assignee: string;
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
  completed: boolean;
}

export interface ReviewFinding {
  id: string;
  severity: 'Critical' | 'Advisory' | 'Verified';
  area: string;
  title: string;
  detail: string;
  recommendation: string;
  resolved: boolean;
}

export type AgentRole = 'Mastermind' | 'Workhorse' | 'DevilsAdvocate';

export type AgentRunState = 'Completed (Demo)' | 'Attention Flagged (Demo)' | 'Standby';

export interface AgentActivityItem {
  id: string;
  agent: AgentRole;
  timestamp: string;
  action: string;
  outputSummary: string;
}

export type WorkflowOutcome = 'approved' | 'unresolved_warnings' | 'failed' | 'pending' | 'demo';

export interface ResumeWorkflowState {
  mastermindBrief?: Record<string, unknown>;
  strategicPlan?: StrategicPlanSummary;
  workhorsePlan?: {
    planSummary: string;
    schedule: Omit<ScheduleItem, 'id'>[];
    budgetItems: Omit<BudgetItem, 'id'>[];
    checklist: Omit<ChecklistTask, 'id' | 'completed'>[];
    staffingSuggestions?: Omit<StaffingSuggestion, 'id' | 'status'>[];
  };
  agentDecomposition?: StrategicWorkstream[];
  agentActivity?: AgentActivityItem[];
  staffingSuggestions?: StaffingSuggestion[];
}

export interface PublicUsageStatus {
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

export type EditableSectionName =
  | 'Event Details'
  | 'Strategic Workstreams'
  | 'Team & Staffing'
  | 'Event Schedule'
  | 'Budget Breakdown'
  | 'Preparation Checklist';

export interface ProposalFieldPreview {
  id: string;
  section: EditableSectionName;
  fieldLabel: string;
  originalValue: string;
  proposedValue: string;
  explanation: string;
  warning?: string;
}

export interface AssistantProposal {
  proposalId: string;
  eventId: string;
  createdAt: string;
  summary: string;
  consequences: string[];
  previews: ProposalFieldPreview[];
  downstreamTriggers: {
    recalculateBudgetCatering: boolean;
    recalculateSchedule: boolean;
    runDevilsAdvocateReview: boolean;
  };
}

export interface PlanRevision {
  revisionId: string;
  timestamp: string;
  userRequest: string;
  summary: string;
  changesApplied: string[];
  previousValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  reviewOutcome: 'approved' | 'warnings_flagged' | 'not_needed' | 'incomplete';
  reviewWarning?: string;
  undone?: boolean;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  clarificationQuestion?: string;
  proposal?: AssistantProposal;
  proposalStatus?: 'pending' | 'confirmed' | 'cancelled';
  appliedRevisionId?: string;
  error?: string;
}

export interface EventProject {
  id: string;
  name: string;
  type: EventType;
  date: string;
  location: string;
  budget: number;
  guests: number;
  requirements: string;
  status: PlanStatus;
  isDemo: boolean;
  workflowOutcome?: WorkflowOutcome;
  revisionAttempts?: number;
  workflowError?: string;
  failedAgent?: AgentRole;
  resumeState?: ResumeWorkflowState;
  thumbnailUrl?: string;
  createdAt: string;
  strategicPlan?: StrategicPlanSummary;
  teamMembers: TeamMember[];
  staffingSuggestions: StaffingSuggestion[];
  schedule: ScheduleItem[];
  budgetItems: BudgetItem[];
  checklist: ChecklistTask[];
  reviewFindings: ReviewFinding[];
  agentDecomposition: StrategicWorkstream[];
  agentActivity: AgentActivityItem[];
  revisionHistory?: PlanRevision[];
  assistantMessages?: AssistantChatMessage[];
}

export interface EventDetailsUpdate {
  name: string;
  type: EventType;
  date: string;
  location: string;
  budget: number;
  guests: number;
  requirements: string;
  thumbnailUrl?: string;
}

export interface WorkflowProgressState {
  eventId: string;
  isRunning: boolean;
  currentAgent: AgentRole | null;
  phaseLabel: string;
  revisionAttempt: number;
  maxRevisions: number;
  error: string | null;
  failedAgent?: AgentRole | null;
}

export interface AppSettings {
  plannerName: string;
  currency: CurrencyCode;
  defaultContingencyPct: number;
  defaultEventType: EventType;
  sidebarCollapsedDefault: boolean;
  notifications: {
    riskAlerts: boolean;
    budgetThreshold: boolean;
  };
}
