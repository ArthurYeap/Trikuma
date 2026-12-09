import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Info,
  Loader2,
  MapPin,
  Network,
  Pencil,
  Phone,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  AppSettings,
  BudgetItem,
  ChecklistTask,
  EventDetailsUpdate,
  EventProject,
  NavSection,
  PublicUsageStatus,
  ReviewFinding,
  ScheduleItem,
  StaffingSuggestion,
  StrategicWorkstream,
  TeamMember,
} from '../../types/trikuma';
import { formatCurrency, formatDisplayDate } from '../../utils/formatters';
import {
  downloadEventPlanPdf,
  isPlanReadyForPdfExport,
} from '../../utils/eventPlanPdf';
import { EventThumbnail } from '../ui/EventThumbnail';
import { StatusText } from '../ui/StatusText';
import { SurfaceCard } from '../ui/SurfaceCard';
import {
  BudgetItemEditor,
  ChecklistTaskEditor,
  EventDetailsEditor,
  ScheduleItemEditor,
  TeamMemberEditor,
  WorkstreamEditor,
} from './plan/PlanEditors';
import { PlanningAssistantPanel } from './plan/PlanningAssistantPanel';

interface EventPlanViewProps {
  event: EventProject | undefined;
  events: EventProject[];
  settings: AppSettings;
  isGenerating?: boolean;
  usageStatus: PublicUsageStatus | null;
  assistantProposing: boolean;
  confirmingProposalId: string | null;
  undoingRevisionId: string | null;
  assistantError: string | null;
  onDismissAssistantError: () => void;
  onProposeAssistantChanges: (eventId: string, message: string) => void;
  onConfirmAssistantProposal: (eventId: string, proposalId: string) => void;
  onCancelAssistantProposal: (eventId: string, proposalId: string) => void;
  onUndoAssistantRevision: (eventId: string, revisionId: string) => void;
  onSelectEvent: (eventId: string) => void;
  onUpdateEventDetails: (eventId: string, details: EventDetailsUpdate) => void;
  onSaveWorkstream: (
    eventId: string,
    workstream: Omit<StrategicWorkstream, 'id'> & { id?: string }
  ) => void;
  onDeleteWorkstream: (eventId: string, workstreamId: string) => void;
  onSaveTeamMember: (
    eventId: string,
    member: Omit<TeamMember, 'id'> & { id?: string },
    acceptSuggestionId?: string
  ) => void;
  onDeleteTeamMember: (eventId: string, memberId: string) => void;
  onUpdateSuggestionStatus: (
    eventId: string,
    suggestionId: string,
    status: StaffingSuggestion['status']
  ) => void;
  onSaveScheduleItem: (
    eventId: string,
    item: Omit<ScheduleItem, 'id'> & { id?: string }
  ) => void;
  onDeleteScheduleItem: (eventId: string, itemId: string) => void;
  onSaveBudgetItem: (
    eventId: string,
    item: Omit<BudgetItem, 'id'> & { id?: string }
  ) => void;
  onDeleteBudgetItem: (eventId: string, itemId: string) => void;
  onToggleChecklistTask: (eventId: string, taskId: string) => void;
  onAddChecklistTask: (
    eventId: string,
    title: string,
    phase: ChecklistTask['phase'],
    assignee?: string
  ) => void;
  onSaveChecklistTask: (
    eventId: string,
    task: Omit<ChecklistTask, 'id'> & { id?: string }
  ) => void;
  onDeleteChecklistTask: (eventId: string, taskId: string) => void;
  onToggleReviewResolved: (eventId: string, findingId: string) => void;
  onRunWorkflow: (eventId: string) => void;
  onNavigate: (section: NavSection) => void;
}

type PhaseFilter = 'All' | ChecklistTask['phase'];

const CHART_PALETTE = ['#C9785D', '#8B5E46', '#899078', '#D39C7E', '#A89486', '#E8D8C8'];

export const EventPlanView: React.FC<EventPlanViewProps> = ({
  event,
  events,
  settings,
  isGenerating = false,
  usageStatus,
  assistantProposing,
  confirmingProposalId,
  undoingRevisionId,
  assistantError,
  onDismissAssistantError,
  onProposeAssistantChanges,
  onConfirmAssistantProposal,
  onCancelAssistantProposal,
  onUndoAssistantRevision,
  onSelectEvent,
  onUpdateEventDetails,
  onSaveWorkstream,
  onDeleteWorkstream,
  onSaveTeamMember,
  onDeleteTeamMember,
  onUpdateSuggestionStatus,
  onSaveScheduleItem,
  onDeleteScheduleItem,
  onSaveBudgetItem,
  onDeleteBudgetItem,
  onToggleChecklistTask,
  onAddChecklistTask,
  onSaveChecklistTask,
  onDeleteChecklistTask,
  onToggleReviewResolved,
  onRunWorkflow,
  onNavigate,
}) => {
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('All');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState<ChecklistTask['phase']>('Event Week');
  const [newTaskAssignee, setNewTaskAssignee] = useState<string>('Unassigned');

  // Inline edit state per section
  const [editingOverview, setEditingOverview] = useState(false);
  const [expandedWorkstreams, setExpandedWorkstreams] = useState<Record<string, boolean>>({});
  const [editingWorkstreamId, setEditingWorkstreamId] = useState<string | null>(null);
  const [addingWorkstream, setAddingWorkstream] = useState(false);
  const [confirmDeleteWorkstreamId, setConfirmDeleteWorkstreamId] = useState<string | null>(null);

  const [addingTeamMember, setAddingTeamMember] = useState(false);
  const [editingTeamMemberId, setEditingTeamMemberId] = useState<string | null>(null);
  const [confirmDeleteTeamMemberId, setConfirmDeleteTeamMemberId] = useState<string | null>(null);
  const [acceptingSuggestion, setAcceptingSuggestion] =
    useState<StaffingSuggestion | null>(null);
  const [showDismissedSuggestions, setShowDismissedSuggestions] = useState(false);

  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [addingSchedule, setAddingSchedule] = useState(false);
  const [confirmDeleteScheduleId, setConfirmDeleteScheduleId] = useState<string | null>(null);

  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [addingBudget, setAddingBudget] = useState(false);
  const [confirmDeleteBudgetId, setConfirmDeleteBudgetId] = useState<string | null>(null);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const workstreamNameById = useMemo(() => {
    const map = new Map<string, string>();
    if (!event) return map;
    for (const ws of event.agentDecomposition) {
      map.set(ws.id, ws.workstream);
    }
    return map;
  }, [event]);

  const budgetSummary = useMemo(() => {
    if (!event) return { allocated: 0, committed: 0, remaining: 0 };
    const allocated = event.budgetItems.reduce((sum, item) => sum + item.allocated, 0);
    const committed = event.budgetItems.reduce((sum, item) => sum + item.committed, 0);
    return {
      allocated,
      committed,
      remaining: event.budget - committed,
    };
  }, [event]);

  const checklistStats = useMemo(() => {
    if (!event || event.checklist.length === 0) {
      return { completed: 0, total: 0, pct: 0 };
    }
    const total = event.checklist.length;
    const completed = event.checklist.filter((t) => t.completed).length;
    return { completed, total, pct: Math.round((completed / total) * 100) };
  }, [event]);

  const filteredChecklist = useMemo(() => {
    if (!event) return [];
    if (phaseFilter === 'All') return event.checklist;
    return event.checklist.filter((t) => t.phase === phaseFilter);
  }, [event, phaseFilter]);

  if (!event) {
    return (
      <SurfaceCard padding="lg" className="text-center py-12">
        <h1 className="font-display text-xl font-medium text-[#38302B]">
          No Event Selected
        </h1>
        <p className="text-sm text-[#6E625A] mt-1">
          Create a new event brief or choose an event from your dashboard.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="mt-4 px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-sm font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
        >
          Create Event
        </button>
      </SurfaceCard>
    );
  }

  const isUnpopulatedExecution =
    event.schedule.length === 0 &&
    event.budgetItems.length === 0 &&
    event.checklist.length === 0;

  const firstDemoEvent = events.find((e) => e.isDemo);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddChecklistTask(
      event.id,
      newTaskTitle.trim(),
      newTaskPhase,
      newTaskAssignee || 'Unassigned'
    );
    setNewTaskTitle('');
    setNewTaskAssignee('Unassigned');
  };

  const pdfReadiness = isPlanReadyForPdfExport(event);

  const handleDownloadPdf = async () => {
    if (!pdfReadiness.ready || isExportingPdf) return;
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      await downloadEventPlanPdf(event, settings);
    } catch {
      setPdfError(
        'Could not generate the event plan PDF right now. Please try again.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const toggleWorkstreamExpanded = (id: string) => {
    setExpandedWorkstreams((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const renderSeverityLabel = (finding: ReviewFinding) => {
    if (finding.severity === 'Critical') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B5543A]">
          <AlertTriangle className="w-3.5 h-3.5 text-[#C9785D] shrink-0" />
          <span>Critical Risk</span>
        </span>
      );
    }
    if (finding.severity === 'Advisory') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B5E46]">
          <Info className="w-3.5 h-3.5 text-[#8B5E46] shrink-0" />
          <span>Advisory Note</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5D664B]">
        <ShieldCheck className="w-3.5 h-3.5 text-[#899078] shrink-0" />
        <span>Verified</span>
      </span>
    );
  };

  const priorityTone = (priority: StrategicWorkstream['priority']) => {
    if (priority === 'High') return 'text-[#C9785D]';
    if (priority === 'Medium') return 'text-[#8B5E46]';
    return 'text-[#6E625A]';
  };

  const workstreamStatusTone = (status: StrategicWorkstream['status']) => {
    if (status === 'Completed' || status === 'Ready') return 'text-[#5D664B]';
    if (status === 'Blocked') return 'text-[#B5543A]';
    if (status === 'In Progress') return 'text-[#C9785D]';
    return 'text-[#6E625A]';
  };

  const unresolvedCriticalsCount = event.reviewFindings.filter(
    (f) => f.severity === 'Critical' && !f.resolved
  ).length;

  const isAllocatedOverCeiling =
    settings.notifications.budgetThreshold && budgetSummary.allocated > event.budget;

  return (
    <div className="space-y-6">
      {/* Quick-Jump Section Bar */}
      <nav
        aria-label="Event plan sections"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#E8D8C8]/45 border border-[#38302B]/10 text-xs"
      >
        {[
          { id: 'plan-overview', label: '01. Event Overview' },
          {
            id: 'plan-strategy',
            label: `02. Strategic Plan (${event.agentDecomposition.length})`,
          },
          {
            id: 'plan-team',
            label: `03. Team & Staffing (${event.teamMembers.length})`,
          },
          { id: 'plan-schedule', label: `04. Schedule (${event.schedule.length})` },
          { id: 'plan-budget', label: `05. Budget (${event.budgetItems.length})` },
          {
            id: 'plan-checklist',
            label: `06. Checklist (${checklistStats.completed}/${checklistStats.total})`,
          },
          {
            id: 'plan-review',
            label: `07. AI Review (${event.reviewFindings.length})`,
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => scrollToSection(item.id)}
            className="px-3 py-1.5 rounded-lg font-medium text-[#38302B] hover:bg-[#FFFDF9] transition-colors cursor-pointer whitespace-nowrap"
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Trikuma AI Planning Assistant Bar & Docked Workspace */}
      <PlanningAssistantPanel
        event={event}
        usageStatus={usageStatus}
        isOpen={assistantOpen}
        onOpenChange={setAssistantOpen}
        isProposing={assistantProposing}
        confirmingProposalId={confirmingProposalId}
        undoingRevisionId={undoingRevisionId}
        assistantError={assistantError}
        onDismissError={onDismissAssistantError}
        onSubmitPrompt={(msg) => onProposeAssistantChanges(event.id, msg)}
        onConfirmProposal={(proposalId) =>
          onConfirmAssistantProposal(event.id, proposalId)
        }
        onCancelProposal={(proposalId) =>
          onCancelAssistantProposal(event.id, proposalId)
        }
        onUndoRevision={(revisionId) => onUndoAssistantRevision(event.id, revisionId)}
      />

      {/* Incomplete / Risk Alert Banners */}
      {(event.workflowOutcome === 'failed' || event.workflowError) &&
        !isUnpopulatedExecution && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#C9785D]/10 border border-[#C9785D]/35 text-xs"
          >
            <div className="flex items-start gap-2.5 text-[#38302B]">
              <AlertTriangle className="w-4 h-4 text-[#C9785D] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-medium">
                  AI Review Incomplete — Draft Results Preserved
                </p>
                <p className="text-[#6E625A]">
                  {event.workflowError ||
                    'An agent error occurred before final review completed.'}
                </p>
              </div>
            </div>
            {!event.isDemo && (
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => onRunWorkflow(event.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isGenerating ? 'Resuming…' : 'Resume Review'}</span>
              </button>
            )}
          </div>
        )}

      {settings.notifications.riskAlerts && unresolvedCriticalsCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#C9785D]/10 border border-[#C9785D]/30 text-xs">
          <div className="flex items-center gap-2 text-[#38302B]">
            <AlertTriangle className="w-4 h-4 text-[#C9785D] shrink-0" />
            <span>
              <strong className="font-medium">Critical Risk Alert:</strong>{' '}
              {unresolvedCriticalsCount} unresolved critical finding
              {unresolvedCriticalsCount > 1 ? 's' : ''} flagged in AI Review.
            </span>
          </div>
          <button
            type="button"
            onClick={() => scrollToSection('plan-review')}
            className="font-medium text-[#8B5E46] hover:text-[#C9785D] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Jump to AI Review ↓
          </button>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────
          SECTION 1: EVENT OVERVIEW
      ───────────────────────────────────────────────────────────────────────── */}
      <section id="plan-overview" aria-labelledby="heading-overview">
        <SurfaceCard padding="lg" className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <EventThumbnail
                src={event.thumbnailUrl}
                alt={event.name}
                title={event.name}
                className="w-20 h-16 sm:w-24 sm:h-20 rounded-lg"
              />
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E625A]">
                  <span className="font-mono text-[#8B5E46]">01. Event Overview</span>
                  <span aria-hidden="true">·</span>
                  <span>{event.type}</span>
                  <span aria-hidden="true">·</span>
                  <StatusText status={event.status} />
                  {event.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#8B5E46]">Demonstration Plan</span>
                    </>
                  )}
                </div>
                <h1
                  id="heading-overview"
                  className="font-display text-2xl font-semibold text-[#38302B] leading-tight truncate"
                >
                  {event.name}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E625A]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#8B5E46]" />
                    <span className="font-mono tabular-nums">
                      {formatDisplayDate(event.date)}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#8B5E46]" />
                    <span>{event.location}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#8B5E46]" />
                    <span>{event.guests} guests</span>
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#38302B]">
                    {formatCurrency(event.budget, settings.currency)} budget
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-1.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={!pdfReadiness.ready || isExportingPdf || isGenerating}
                  title={!pdfReadiness.ready ? pdfReadiness.reason : 'Download PDF'}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  {isExportingPdf ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Preparing PDF…</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Event Plan</span>
                    </>
                  )}
                </button>
                {!editingOverview && (
                  <button
                    type="button"
                    onClick={() => setEditingOverview(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FFFDF9] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#8B5E46]" />
                    <span>Edit Details</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('agents')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FAF5EF] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Network className="w-3.5 h-3.5 text-[#C9785D]" />
                  <span>Agent Workspace</span>
                </button>
              </div>
              {!pdfReadiness.ready && pdfReadiness.reason && (
                <p className="text-[11px] text-[#8B5E46] max-w-xs lg:text-right">
                  {pdfReadiness.reason}
                </p>
              )}
            </div>
          </div>

          {pdfError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#C9785D]/10 border border-[#C9785D]/35 text-xs text-[#38302B]"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#C9785D] shrink-0" />
                <span>{pdfError}</span>
              </span>
              <button
                type="button"
                onClick={() => setPdfError(null)}
                className="font-medium text-[#8B5E46] hover:text-[#38302B] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {!editingOverview ? (
            <div className="pt-3.5 border-t border-[#38302B]/10 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8">
                <p className="text-xs font-medium text-[#8B5E46] mb-1">
                  Event Brief &amp; Requirements
                </p>
                <p className="text-sm text-[#38302B] leading-relaxed">
                  {event.requirements}
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-col justify-center bg-[#FAF5EF] rounded-lg px-4 py-3 border border-[#38302B]/8 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#6E625A]">Planned Budget / Guest</span>
                  <span className="font-mono tabular-nums font-medium text-[#38302B]">
                    {formatCurrency(
                      Math.round(event.budget / Math.max(1, event.guests)),
                      settings.currency
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6E625A]">Workstreams Organized</span>
                  <span className="font-mono tabular-nums text-[#38302B]">
                    {event.agentDecomposition.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6E625A]">Checklist Progress</span>
                  <span className="font-mono tabular-nums text-[#5D664B] font-medium">
                    {checklistStats.completed}/{checklistStats.total} ({checklistStats.pct}%)
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <EventDetailsEditor
              event={event}
              currency={settings.currency}
              onSave={(details) => {
                onUpdateEventDetails(event.id, details);
                setEditingOverview(false);
              }}
              onCancel={() => setEditingOverview(false)}
            />
          )}
        </SurfaceCard>
      </section>

      {/* If workflow has not populated schedule/budget/checklist yet, show status + run CTA */}
      {isUnpopulatedExecution && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard padding="lg" className="lg:col-span-7 space-y-4">
            {event.workflowOutcome === 'failed' || event.workflowError ? (
              <>
                <div className="flex items-center gap-2 text-xs font-medium text-[#B5543A]">
                  <AlertTriangle className="w-4 h-4 text-[#C9785D]" />
                  <span>Plan Generation Failed</span>
                </div>
                <h2 className="font-display text-xl font-medium text-[#38302B]">
                  Unable to Complete Event Plan
                </h2>
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-[#C9785D]/10 border border-[#C9785D]/35 text-xs text-[#38302B] leading-relaxed"
                >
                  {event.workflowError ||
                    'An unexpected error stopped the multi-agent workflow.'}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-xs font-medium text-[#8B5E46]">
                  <Clock className="w-4 h-4" />
                  <span>Awaiting Multi-Agent Generation</span>
                </div>
                <h2 className="font-display text-xl font-medium text-[#38302B]">
                  Event Brief Ready for Gemini Workflow
                </h2>
                <p className="text-sm text-[#6E625A] leading-relaxed">
                  Run Trikuma&apos;s Mastermind, Workhorse, and Devil&apos;s Advocate
                  workflow to build strategic workstreams, the event schedule, budget
                  breakdown, preparation checklist, and risk review.
                </p>
              </>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              {!event.isDemo && (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => onRunWorkflow(event.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {event.workflowOutcome === 'failed' ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isGenerating ? 'Running…' : 'Retry Generation'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>{isGenerating ? 'Running…' : 'Run Multi-Agent Workflow'}</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('agents')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors cursor-pointer"
              >
                <span>Open Agent Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              {firstDemoEvent && (
                <button
                  type="button"
                  onClick={() => onSelectEvent(firstDemoEvent.id)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#6E625A] hover:text-[#38302B] transition-colors cursor-pointer"
                >
                  Inspect Demo Plan ({firstDemoEvent.name})
                </button>
              )}
            </div>
          </SurfaceCard>

          <SurfaceCard padding="md" className="lg:col-span-5 space-y-3 bg-[#E8D8C8]/25">
            <h3 className="font-display text-base font-medium text-[#38302B]">
              Plan Sections Created by Agents
            </h3>
            <ul className="space-y-2 text-xs text-[#6E625A]">
              <li className="pb-2 border-b border-[#38302B]/8">
                <span className="font-medium text-[#38302B] block">
                  02. Strategic Plan / Workstreams (Mastermind)
                </span>
                Purpose, dependencies, sequencing, milestones, and bottlenecks.
              </li>
              <li className="pb-2 border-b border-[#38302B]/8">
                <span className="font-medium text-[#38302B] block">
                  03. Event Team &amp; Staffing (Team &amp; Role Suggestions)
                </span>
                Confirmed organizers and role suggestions matched to event scale.
              </li>
              <li className="pb-2 border-b border-[#38302B]/8">
                <span className="font-medium text-[#38302B] block">
                  04. Event Schedule (Workhorse)
                </span>
                Load-in buffers, guest arrival pacing, and run-of-show blocks.
              </li>
              <li className="pb-2 border-b border-[#38302B]/8">
                <span className="font-medium text-[#38302B] block">
                  05. Budget Breakdown (Workhorse)
                </span>
                Vendor category allocations within{' '}
                <span className="font-mono tabular-nums text-[#38302B]">
                  {formatCurrency(event.budget, settings.currency)}
                </span>
                .
              </li>
              <li className="pb-2 border-b border-[#38302B]/8">
                <span className="font-medium text-[#38302B] block">
                  06. Preparation Checklist (Workhorse)
                </span>
                Actionable tasks across 60+ days, 30 days, event week, and day-of.
              </li>
              <li>
                <span className="font-medium text-[#38302B] block">
                  07. AI Review &amp; Recommendations (Devil&apos;s Advocate)
                </span>
                Risk audit checking feasibility, staffing coverage, timing, and budget.
              </li>
            </ul>
          </SurfaceCard>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────────────────
          SECTION 2: STRATEGIC PLAN / WORKSTREAMS (MASTERMIND)
      ───────────────────────────────────────────────────────────────────────── */}
      {(!isUnpopulatedExecution || event.agentDecomposition.length > 0) && (
        <section id="plan-strategy" aria-labelledby="heading-strategy">
          <SurfaceCard padding="lg" className="space-y-5">
            <div className="pb-4 border-b border-[#38302B]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-[#8B5E46]">
                  02. Strategic Plan / Workstreams · Mastermind
                </span>
                <h2
                  id="heading-strategy"
                  className="font-display text-lg font-medium text-[#38302B] mt-0.5"
                >
                  Workstream Structure &amp; Sequencing
                </h2>
                <p className="text-xs text-[#6E625A] mt-0.5">
                  How the event is organized into workstreams, what depends on what, and
                  which milestones come first.
                </p>
              </div>
              {!addingWorkstream && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingWorkstream(true);
                    setEditingWorkstreamId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FAF5EF] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C9785D]" />
                  <span>Add Workstream</span>
                </button>
              )}
            </div>

            {event.strategicPlan && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#FAF5EF] rounded-xl p-4 border border-[#38302B]/10">
                <div className="lg:col-span-6 space-y-2.5">
                  <div>
                    <p className="text-xs font-medium text-[#8B5E46]">
                      Planning Approach
                    </p>
                    <p className="text-sm text-[#38302B] leading-relaxed mt-0.5">
                      {event.strategicPlan.planningThesis}
                    </p>
                  </div>
                  {event.strategicPlan.sequencingRationale && (
                    <div className="pt-2 border-t border-[#38302B]/8">
                      <p className="text-xs font-medium text-[#8B5E46]">
                        Why Order &amp; Timing Matter
                      </p>
                      <p className="text-xs text-[#6E625A] leading-relaxed mt-0.5">
                        {event.strategicPlan.sequencingRationale}
                      </p>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-3 space-y-1.5">
                  <p className="text-xs font-medium text-[#5D664B]">Key Milestones</p>
                  <ul className="space-y-1.5 text-xs text-[#38302B]">
                    {event.strategicPlan.milestones.map((m, idx) => (
                      <li key={`ms-${idx}`} className="leading-snug">
                        • {m}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3 space-y-1.5">
                  <p className="text-xs font-medium text-[#B5543A]">
                    Potential Bottlenecks
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#6E625A]">
                    {event.strategicPlan.bottlenecks.map((b, idx) => (
                      <li key={`bn-${idx}`} className="leading-snug">
                        • {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {addingWorkstream && (
              <WorkstreamEditor
                onSave={(ws) => {
                  onSaveWorkstream(event.id, ws);
                  setAddingWorkstream(false);
                }}
                onCancel={() => setAddingWorkstream(false)}
              />
            )}

            {event.agentDecomposition.length === 0 ? (
              <p className="py-4 text-xs text-[#6E625A] text-center">
                No strategic workstreams defined yet. Click &ldquo;Add Workstream&rdquo; to
                add one manually.
              </p>
            ) : (
              <div className="space-y-3">
                {event.agentDecomposition.map((ws, idx) => {
                  const isExpanded = expandedWorkstreams[ws.id] ?? true;
                  const isEditing = editingWorkstreamId === ws.id;
                  const isConfirmingDelete = confirmDeleteWorkstreamId === ws.id;

                  if (isEditing) {
                    return (
                      <WorkstreamEditor
                        key={ws.id}
                        initial={ws}
                        onSave={(updated) => {
                          onSaveWorkstream(event.id, updated);
                          setEditingWorkstreamId(null);
                        }}
                        onCancel={() => setEditingWorkstreamId(null)}
                      />
                    );
                  }

                  return (
                    <div
                      key={ws.id}
                      className="rounded-xl border border-[#38302B]/12 bg-[#FFFDF9] p-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => toggleWorkstreamExpanded(ws.id)}
                          className="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer group"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#8B5E46] mt-0.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#8B5E46] mt-0.5 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                              <span className="font-mono text-xs text-[#8B5E46]">
                                W{idx + 1}
                              </span>
                              <h3 className="text-sm font-semibold text-[#38302B] group-hover:text-[#C9785D] transition-colors">
                                {ws.workstream}
                              </h3>
                              <span aria-hidden="true" className="text-[#8B5E46]/40">
                                ·
                              </span>
                              <span
                                className={`text-xs font-medium ${priorityTone(ws.priority)}`}
                              >
                                {ws.priority} Priority
                              </span>
                              <span aria-hidden="true" className="text-[#8B5E46]/40">
                                ·
                              </span>
                              <span
                                className={`text-xs font-medium ${workstreamStatusTone(
                                  ws.status
                                )}`}
                              >
                                {ws.status}
                              </span>
                            </div>
                            <p className="text-xs text-[#6E625A] mt-1 leading-relaxed">
                              {ws.description}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingWorkstreamId(ws.id);
                              setAddingWorkstream(false);
                              setConfirmDeleteWorkstreamId(null);
                            }}
                            aria-label={`Edit ${ws.workstream}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#38302B]/12 text-xs text-[#6E625A] hover:text-[#38302B] hover:bg-[#FAF5EF] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWorkstreamId(ws.id)}
                              aria-label={`Delete ${ws.workstream}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[#6E625A] hover:text-[#B5543A] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteWorkstream(event.id, ws.id);
                                  setConfirmDeleteWorkstreamId(null);
                                }}
                                className="px-2 py-1 rounded bg-[#B5543A] text-[#FFFDF9] font-medium cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteWorkstreamId(null)}
                                className="px-2 py-1 rounded text-[#6E625A] hover:text-[#38302B] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3.5 pt-3.5 border-t border-[#38302B]/8 pl-6 space-y-3 text-xs">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <span className="font-medium text-[#38302B] block">
                                Objective
                              </span>
                              <p className="text-[#6E625A] mt-0.5 leading-relaxed">
                                {ws.objective}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium text-[#38302B] block">
                                Why It Matters
                              </span>
                              <p className="text-[#6E625A] mt-0.5 leading-relaxed">
                                {ws.whyItMatters}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <span className="font-medium text-[#38302B] block">
                                Actionable Activities
                              </span>
                              <ul className="mt-1 space-y-1 text-[#6E625A]">
                                {ws.activities.map((act, i) => (
                                  <li key={`${ws.id}-act-${i}`}>• {act}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <span className="font-medium text-[#38302B] block">
                                Required Deliverables
                              </span>
                              {ws.deliverables.length > 0 ? (
                                <ul className="mt-1 space-y-1 text-[#6E625A]">
                                  {ws.deliverables.map((deliv, i) => (
                                    <li key={`${ws.id}-del-${i}`}>• {deliv}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[#6E625A] mt-1">
                                  No deliverables listed.
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-[#38302B]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[#6E625A]">
                            <div>
                              <span className="font-medium text-[#38302B]">
                                Dependencies:{' '}
                              </span>
                              <span>
                                {ws.dependencies.length > 0
                                  ? ws.dependencies.join(' · ')
                                  : 'None — can start immediately'}
                              </span>
                            </div>
                            {ws.sequencingNote && (
                              <span className="text-[#8B5E46]">{ws.sequencingNote}</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </section>
      )}

      {/* ────────────────────────────────────────────────────────────────────────
          SECTION 3: EVENT TEAM & STAFFING
      ───────────────────────────────────────────────────────────────────────── */}
      {(() => {
        const activeSuggestions = event.staffingSuggestions.filter(
          (s) => s.status === 'suggested'
        );
        const handledSuggestions = event.staffingSuggestions.filter(
          (s) => s.status !== 'suggested'
        );
        return (
          <section id="plan-team" aria-labelledby="heading-team">
            <SurfaceCard padding="lg" className="space-y-5">
              <div className="pb-4 border-b border-[#38302B]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-[#8B5E46]">
                    03. Event Team &amp; Staffing
                  </span>
                  <h2
                    id="heading-team"
                    className="font-display text-lg font-medium text-[#38302B] mt-0.5"
                  >
                    Organizers, Staff &amp; Volunteer Coverage
                  </h2>
                  <p className="text-xs text-[#6E625A] mt-0.5">
                    Confirmed team members responsible for event delivery alongside
                    unconfirmed AI-suggested staffing roles.
                  </p>
                </div>
                {!addingTeamMember && !acceptingSuggestion && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingTeamMember(true);
                      setEditingTeamMemberId(null);
                      setConfirmDeleteTeamMemberId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FAF5EF] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#C9785D]" />
                    <span>Add Team Member</span>
                  </button>
                )}
              </div>

              {addingTeamMember && (
                <TeamMemberEditor
                  onSave={(member) => {
                    onSaveTeamMember(event.id, member);
                    setAddingTeamMember(false);
                  }}
                  onCancel={() => setAddingTeamMember(false)}
                />
              )}

              {acceptingSuggestion && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#8B5E46]">
                    Confirm person for suggested role: {acceptingSuggestion.role}
                  </p>
                  <TeamMemberEditor
                    initial={{
                      memberType: acceptingSuggestion.memberType,
                      role: acceptingSuggestion.role,
                      responsibilities: acceptingSuggestion.responsibilities,
                    }}
                    submitLabel="Confirm & Add to Team"
                    onSave={(member) => {
                      onSaveTeamMember(event.id, member, acceptingSuggestion.id);
                      setAcceptingSuggestion(null);
                    }}
                    onCancel={() => setAcceptingSuggestion(null)}
                  />
                </div>
              )}

              {/* Confirmed Team Members */}
              {event.teamMembers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#38302B]/20 bg-[#FAF5EF]/60 px-5 py-7 text-center space-y-2">
                  <p className="text-sm font-medium text-[#38302B]">
                    No team members confirmed yet
                  </p>
                  <p className="text-xs text-[#6E625A] max-w-md mx-auto leading-relaxed">
                    Add your coordinators, leads, staff, volunteers, or vendor points of
                    contact—or accept a suggested role below once you have someone in
                    mind.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {event.teamMembers.map((member) => {
                    const isEditing = editingTeamMemberId === member.id;
                    const isConfirmingDelete = confirmDeleteTeamMemberId === member.id;
                    const assignedTaskCount = event.checklist.filter(
                      (t) =>
                        t.assignee.trim().toLowerCase() ===
                        member.name.trim().toLowerCase()
                    ).length;

                    if (isEditing) {
                      return (
                        <div key={member.id} className="md:col-span-2">
                          <TeamMemberEditor
                            initial={member}
                            onSave={(updated) => {
                              onSaveTeamMember(event.id, updated);
                              setEditingTeamMemberId(null);
                            }}
                            onCancel={() => setEditingTeamMemberId(null)}
                          />
                        </div>
                      );
                    }

                    return (
                      <div
                        key={member.id}
                        className="rounded-xl border border-[#38302B]/12 bg-[#FFFDF9] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-[#38302B] truncate">
                                {member.name}
                              </h3>
                              <p className="text-xs text-[#8B5E46] mt-0.5">
                                {member.role} ·{' '}
                                <span className="text-[#6E625A]">{member.memberType}</span>
                              </p>
                            </div>
                            <span className="font-mono text-[11px] text-[#5D664B] shrink-0 tabular-nums">
                              {assignedTaskCount} task{assignedTaskCount === 1 ? '' : 's'}
                            </span>
                          </div>

                          <p className="text-xs text-[#6E625A] leading-relaxed">
                            {member.responsibilities}
                          </p>

                          {(member.contact || member.availability) && (
                            <div className="pt-2 border-t border-[#38302B]/8 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6E625A]">
                              {member.contact && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-[#8B5E46]" />
                                  <span>{member.contact}</span>
                                </span>
                              )}
                              {member.availability && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-[#8B5E46]" />
                                  <span>{member.availability}</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTeamMemberId(member.id);
                              setAddingTeamMember(false);
                              setAcceptingSuggestion(null);
                              setConfirmDeleteTeamMemberId(null);
                            }}
                            aria-label={`Edit ${member.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#38302B]/12 text-xs text-[#6E625A] hover:text-[#38302B] hover:bg-[#FAF5EF] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTeamMemberId(member.id)}
                              aria-label={`Remove ${member.name}`}
                              className="p-1.5 rounded-md text-[#6E625A] hover:text-[#B5543A] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTeamMember(event.id, member.id);
                                  setConfirmDeleteTeamMemberId(null);
                                }}
                                className="px-2 py-1 rounded bg-[#B5543A] text-[#FFFDF9] font-medium cursor-pointer"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTeamMemberId(null)}
                                className="px-1.5 py-1 text-[#6E625A] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* AI Suggested Staffing Roles (Pending Confirmation) */}
              {event.staffingSuggestions.length > 0 && (
                <div className="pt-4 border-t border-[#38302B]/10 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8B5E46]">
                        AI Suggested Roles · Pending Confirmation
                      </h3>
                      <p className="text-xs text-[#6E625A] mt-0.5">
                        Recommended roles derived from your {event.guests}-guest scale,
                        workstreams, and timeline. Suggestions are not confirmed staff
                        until you assign a real person.
                      </p>
                    </div>
                    {handledSuggestions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowDismissedSuggestions((v) => !v)}
                        className="text-xs font-medium text-[#8B5E46] hover:text-[#C9785D] cursor-pointer whitespace-nowrap self-start sm:self-auto"
                      >
                        {showDismissedSuggestions
                          ? 'Hide Handled Suggestions'
                          : `Show Handled (${handledSuggestions.length})`}
                      </button>
                    )}
                  </div>

                  {activeSuggestions.length === 0 ? (
                    <p className="text-xs text-[#6E625A] italic">
                      All suggested staffing roles have been accepted or dismissed.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#38302B]/8 rounded-xl border border-[#38302B]/12 bg-[#FAF5EF]/60">
                      {activeSuggestions.map((sug) => (
                        <div
                          key={sug.id}
                          className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <span className="font-semibold text-[#38302B] text-sm">
                                {sug.role}
                              </span>
                              <span className="text-[#8B5E46]">· {sug.memberType}</span>
                              <span className="font-mono tabular-nums text-[#6E625A]">
                                · Suggested count: {sug.suggestedCount}
                              </span>
                              <span className={`font-medium ${priorityTone(sug.priority)}`}>
                                · {sug.priority} Priority
                              </span>
                            </div>
                            <p className="text-xs text-[#38302B] leading-relaxed">
                              {sug.responsibilities}
                            </p>
                            <p className="text-[11px] text-[#6E625A]">
                              Why suggested: {sug.rationale}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setAcceptingSuggestion(sug);
                                setAddingTeamMember(false);
                                setEditingTeamMemberId(null);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#899078] text-[#FFFDF9] text-xs font-medium hover:bg-[#777E67] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Accept &amp; Assign</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSuggestionStatus(event.id, sug.id, 'rejected')
                              }
                              aria-label={`Dismiss ${sug.role}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#38302B]/15 text-xs text-[#6E625A] hover:text-[#B5543A] hover:bg-[#FFFDF9] transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Dismiss</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {showDismissedSuggestions && handledSuggestions.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {handledSuggestions.map((sug) => (
                        <div
                          key={sug.id}
                          className="px-3 py-2 rounded-lg bg-[#FAF5EF] border border-[#38302B]/8 flex items-center justify-between gap-2 text-xs text-[#6E625A]"
                        >
                          <span>
                            <strong className="font-medium text-[#38302B]">
                              {sug.role}
                            </strong>{' '}
                            ({sug.memberType}) —{' '}
                            {sug.status === 'accepted' ? 'Accepted' : 'Dismissed'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSuggestionStatus(event.id, sug.id, 'suggested')
                            }
                            className="text-[#8B5E46] hover:text-[#C9785D] font-medium cursor-pointer"
                          >
                            Restore Suggestion
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </SurfaceCard>
          </section>
        );
      })()}

      {/* ────────────────────────────────────────────────────────────────────────
          SECTIONS 4–7 (Execution + AI Audit)
      ───────────────────────────────────────────────────────────────────────── */}
      {!isUnpopulatedExecution && (
        <>
          {/* SECTION 4: EVENT SCHEDULE (WORKHORSE) */}
          <section id="plan-schedule" aria-labelledby="heading-schedule">
            <SurfaceCard padding="lg" className="space-y-5">
              <div className="pb-4 border-b border-[#38302B]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-[#8B5E46]">
                    04. Event Schedule · Workhorse
                  </span>
                  <h2
                    id="heading-schedule"
                    className="font-display text-lg font-medium text-[#38302B] mt-0.5"
                  >
                    Run-of-Show Timeline
                  </h2>
                  <p className="text-xs text-[#6E625A] mt-0.5">
                    Chronological sequence for {formatDisplayDate(event.date)} at{' '}
                    {event.location} ·{' '}
                    <span className="font-mono tabular-nums text-[#8B5E46]">
                      {event.schedule.length} scheduled blocks
                    </span>
                  </p>
                </div>

                {!addingSchedule && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingSchedule(true);
                      setEditingScheduleId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FAF5EF] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C9785D]" />
                    <span>Add Schedule Block</span>
                  </button>
                )}
              </div>

              {addingSchedule && (
                <ScheduleItemEditor
                  workstreams={event.agentDecomposition}
                  onSave={(item) => {
                    onSaveScheduleItem(event.id, item);
                    setAddingSchedule(false);
                  }}
                  onCancel={() => setAddingSchedule(false)}
                />
              )}

              <div className="divide-y divide-[#38302B]/8">
                {event.schedule.map((item) => {
                  const isEditing = editingScheduleId === item.id;
                  const isConfirmingDelete = confirmDeleteScheduleId === item.id;
                  const linkedWs = item.workstreamId
                    ? workstreamNameById.get(item.workstreamId)
                    : undefined;

                  if (isEditing) {
                    return (
                      <div key={item.id} className="py-3">
                        <ScheduleItemEditor
                          initial={item}
                          workstreams={event.agentDecomposition}
                          onSave={(updated) => {
                            onSaveScheduleItem(event.id, updated);
                            setEditingScheduleId(null);
                          }}
                          onCancel={() => setEditingScheduleId(null)}
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-5 items-start"
                    >
                      <div className="md:col-span-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs font-medium text-[#8B5E46] tabular-nums pt-0.5">
                        <span>
                          {item.startTime} – {item.endTime}
                        </span>
                        {typeof item.durationMinutes === 'number' &&
                          item.durationMinutes > 0 && (
                            <span className="text-[11px] font-normal text-[#6E625A]">
                              ({item.durationMinutes}m)
                            </span>
                          )}
                      </div>
                      <div className="md:col-span-7 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h3 className="text-sm font-semibold text-[#38302B]">
                            {item.title}
                          </h3>
                          <span className="text-xs text-[#6E625A]">
                            {item.location}
                          </span>
                          {linkedWs && (
                            <span className="text-xs text-[#8B5E46]">· {linkedWs}</span>
                          )}
                        </div>
                        <p className="text-xs text-[#6E625A] leading-relaxed">
                          {item.notes}
                        </p>
                      </div>
                      <div className="md:col-span-2 flex items-center md:justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingScheduleId(item.id);
                            setAddingSchedule(false);
                            setConfirmDeleteScheduleId(null);
                          }}
                          aria-label={`Edit ${item.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#38302B]/12 text-xs text-[#6E625A] hover:text-[#38302B] hover:bg-[#FAF5EF] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        {!isConfirmingDelete ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteScheduleId(item.id)}
                            aria-label={`Delete ${item.title}`}
                            className="p-1.5 rounded-md text-[#6E625A] hover:text-[#B5543A] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteScheduleItem(event.id, item.id);
                                setConfirmDeleteScheduleId(null);
                              }}
                              className="px-2 py-1 rounded bg-[#B5543A] text-[#FFFDF9] font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteScheduleId(null)}
                              className="px-1.5 py-1 text-[#6E625A] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          </section>

          {/* SECTION 5: BUDGET BREAKDOWN (WORKHORSE) */}
          <section id="plan-budget" aria-labelledby="heading-budget">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <SurfaceCard padding="md" className="lg:col-span-4">
                <span className="font-mono text-xs text-[#8B5E46]">
                  05. Budget Breakdown · Workhorse
                </span>
                <h2
                  id="heading-budget"
                  className="font-display text-lg font-medium text-[#38302B] mt-0.5"
                >
                  Category Share
                </h2>
                <p className="text-xs text-[#6E625A] mt-0.5">
                  Allocated share across {event.budgetItems.length} categories
                </p>

                <div className="h-[220px] w-full mt-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={event.budgetItems}
                        dataKey="allocated"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {event.budgetItems.map((entry, idx) => (
                          <Cell
                            key={entry.id}
                            fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFDF9',
                          borderColor: 'rgba(56, 48, 43, 0.14)',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: '#38302B',
                        }}
                        formatter={(value: unknown) =>
                          formatCurrency(Number(value) || 0, settings.currency)
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="pt-3 border-t border-[#38302B]/8 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6E625A]">Event Ceiling</span>
                    <span className="font-mono tabular-nums font-medium text-[#38302B]">
                      {formatCurrency(event.budget, settings.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6E625A]">Total Allocated</span>
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        isAllocatedOverCeiling ? 'text-[#B5543A]' : 'text-[#38302B]'
                      }`}
                    >
                      {formatCurrency(budgetSummary.allocated, settings.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6E625A]">Committed Spend</span>
                    <span className="font-mono tabular-nums font-medium text-[#C9785D]">
                      {formatCurrency(budgetSummary.committed, settings.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6E625A]">Uncommitted Headroom</span>
                    <span className="font-mono tabular-nums font-medium text-[#5D664B]">
                      {formatCurrency(budgetSummary.remaining, settings.currency)}
                    </span>
                  </div>
                </div>

                {isAllocatedOverCeiling && (
                  <p className="mt-3 pt-2.5 border-t border-[#C9785D]/25 text-xs text-[#B5543A]">
                    Allocated categories exceed ceiling by{' '}
                    <span className="font-mono tabular-nums font-medium">
                      {formatCurrency(
                        budgetSummary.allocated - event.budget,
                        settings.currency
                      )}
                    </span>
                    .
                  </p>
                )}
              </SurfaceCard>

              <SurfaceCard padding="none" className="lg:col-span-8 overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[#38302B]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-medium text-[#38302B]">
                      Vendor Budget Ledger
                    </h3>
                    <p className="text-xs text-[#6E625A] mt-0.5">
                      Line-item allocations, vendor commitments, and quote status
                    </p>
                  </div>
                  {!addingBudget && (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingBudget(true);
                        setEditingBudgetId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#38302B]/15 bg-[#FAF5EF] text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#C9785D]" />
                      <span>Add Category</span>
                    </button>
                  )}
                </div>

                {addingBudget && (
                  <div className="p-5 border-b border-[#38302B]/10">
                    <BudgetItemEditor
                      currency={settings.currency}
                      workstreams={event.agentDecomposition}
                      onSave={(item) => {
                        onSaveBudgetItem(event.id, item);
                        setAddingBudget(false);
                      }}
                      onCancel={() => setAddingBudget(false)}
                    />
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#38302B]/10 bg-[#FAF5EF]/60 text-xs font-medium text-[#6E625A]">
                        <th className="py-3 px-5">Category &amp; Vendor</th>
                        <th className="py-3 px-4 text-right">Allocated</th>
                        <th className="py-3 px-4 text-right">Committed</th>
                        <th className="py-3 px-4 text-right">Status</th>
                        <th className="py-3 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#38302B]/8 text-sm">
                      {event.budgetItems.map((item, idx) => {
                        const isOver =
                          settings.notifications.budgetThreshold &&
                          item.committed > item.allocated;
                        const isEditing = editingBudgetId === item.id;
                        const isConfirmingDelete = confirmDeleteBudgetId === item.id;
                        const linkedWs = item.workstreamId
                          ? workstreamNameById.get(item.workstreamId)
                          : undefined;

                        if (isEditing) {
                          return (
                            <tr key={item.id}>
                              <td colSpan={5} className="p-4 bg-[#FFFDF9]">
                                <BudgetItemEditor
                                  initial={item}
                                  currency={settings.currency}
                                  workstreams={event.agentDecomposition}
                                  onSave={(updated) => {
                                    onSaveBudgetItem(event.id, updated);
                                    setEditingBudgetId(null);
                                  }}
                                  onCancel={() => setEditingBudgetId(null)}
                                />
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={item.id} className="hover:bg-[#E8D8C8]/15">
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                                  style={{
                                    backgroundColor:
                                      CHART_PALETTE[idx % CHART_PALETTE.length],
                                  }}
                                />
                                <div>
                                  <p className="font-medium text-[#38302B]">
                                    {item.category}
                                  </p>
                                  <p className="text-xs text-[#6E625A]">
                                    {item.vendor}
                                    {linkedWs ? ` · ${linkedWs}` : ''}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#38302B]">
                              {formatCurrency(item.allocated, settings.currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                              <span
                                className={
                                  isOver
                                    ? 'font-medium text-[#C9785D]'
                                    : 'text-[#38302B]'
                                }
                              >
                                {formatCurrency(item.committed, settings.currency)}
                              </span>
                              {isOver && (
                                <span className="block text-[11px] text-[#C9785D] mt-0.5">
                                  Over by{' '}
                                  {formatCurrency(
                                    item.committed - item.allocated,
                                    settings.currency
                                  )}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right text-xs text-[#6E625A] whitespace-nowrap">
                              {item.status}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              {!isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingBudgetId(item.id);
                                      setAddingBudget(false);
                                      setConfirmDeleteBudgetId(null);
                                    }}
                                    aria-label={`Edit ${item.category}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#38302B]/12 text-xs text-[#6E625A] hover:text-[#38302B] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteBudgetId(item.id)}
                                    aria-label={`Delete ${item.category}`}
                                    className="p-1 text-[#6E625A] hover:text-[#B5543A] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteBudgetItem(event.id, item.id);
                                      setConfirmDeleteBudgetId(null);
                                    }}
                                    className="px-2 py-1 rounded bg-[#B5543A] text-[#FFFDF9] font-medium cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteBudgetId(null)}
                                    className="px-1.5 py-1 text-[#6E625A] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-[#38302B]/15 bg-[#FAF5EF]/80 text-sm font-medium">
                        <td className="py-3 px-5 text-[#38302B]">Total</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#38302B]">
                          {formatCurrency(budgetSummary.allocated, settings.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#C9785D]">
                          {formatCurrency(budgetSummary.committed, settings.currency)}
                        </td>
                        <td
                          colSpan={2}
                          className="py-3 px-5 text-right text-xs text-[#6E625A]"
                        >
                          {event.guests} guests
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </SurfaceCard>
            </div>
          </section>

          {/* SECTION 6: PREPARATION CHECKLIST (WORKHORSE) */}
          <section id="plan-checklist" aria-labelledby="heading-checklist">
            <SurfaceCard padding="lg" className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#38302B]/10">
                <div>
                  <span className="font-mono text-xs text-[#8B5E46]">
                    06. Preparation Checklist · Workhorse
                  </span>
                  <h2
                    id="heading-checklist"
                    className="font-display text-lg font-medium text-[#38302B] mt-0.5"
                  >
                    Preparation Checklist
                  </h2>
                  <p className="text-xs text-[#6E625A] mt-0.5 tabular-nums">
                    {checklistStats.completed} of {checklistStats.total} tasks completed (
                    {checklistStats.pct}%)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#FAF5EF] border border-[#38302B]/10">
                  {(
                    [
                      'All',
                      '60+ Days Out',
                      '30 Days Out',
                      'Event Week',
                      'Day Of',
                    ] as PhaseFilter[]
                  ).map((phase) => (
                    <button
                      key={phase}
                      type="button"
                      onClick={() => setPhaseFilter(phase)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        phaseFilter === phase
                          ? 'bg-[#FFFDF9] text-[#38302B] shadow-2xs border border-[#38302B]/8'
                          : 'text-[#6E625A] hover:text-[#38302B]'
                      }`}
                    >
                      {phase}
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-[#E8D8C8]/70 overflow-hidden">
                <div
                  className="h-full bg-[#899078] transition-all duration-200"
                  style={{ width: `${checklistStats.pct}%` }}
                />
              </div>

              <div className="divide-y divide-[#38302B]/8">
                {filteredChecklist.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6E625A]">
                    No tasks in the {phaseFilter} phase.
                  </p>
                ) : (
                  filteredChecklist.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    const isConfirmingDelete = confirmDeleteTaskId === task.id;
                    const linkedWs = task.workstreamId
                      ? workstreamNameById.get(task.workstreamId)
                      : undefined;
                    const assigneeLabel = task.assignee?.trim() || 'Unassigned';

                    if (isEditing) {
                      return (
                        <div key={task.id} className="py-3">
                          <ChecklistTaskEditor
                            initial={task}
                            workstreams={event.agentDecomposition}
                            teamMembers={event.teamMembers}
                            onSave={(updated) => {
                              onSaveChecklistTask(event.id, updated);
                              setEditingTaskId(null);
                            }}
                            onCancel={() => setEditingTaskId(null)}
                          />
                        </div>
                      );
                    }

                    return (
                      <div
                        key={task.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={task.completed}
                            onChange={() => onToggleChecklistTask(event.id, task.id)}
                            className="mt-0.5 h-4 w-4 rounded border-[#38302B]/25 text-[#899078] accent-[#899078] cursor-pointer shrink-0"
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-sm leading-snug ${
                                task.completed
                                  ? 'line-through text-[#6E625A]'
                                  : 'font-medium text-[#38302B]'
                              }`}
                            >
                              {task.title}
                            </p>
                            <p className="text-xs text-[#6E625A] mt-1">
                              {task.phase} ·{' '}
                              <span
                                className={
                                  assigneeLabel === 'Unassigned'
                                    ? 'text-[#8B5E46]'
                                    : 'text-[#38302B] font-medium'
                                }
                              >
                                {assigneeLabel}
                              </span>{' '}
                              · Due{' '}
                              <span className="font-mono tabular-nums">
                                {formatDisplayDate(task.dueDate)}
                              </span>
                              {linkedWs ? ` · ${linkedWs}` : ''}
                            </p>
                          </div>
                        </label>

                        <div className="flex items-center gap-2.5 shrink-0 pl-7 sm:pl-0">
                          <span className="text-xs font-medium text-[#8B5E46] whitespace-nowrap">
                            {task.priority}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTaskId(task.id);
                              setConfirmDeleteTaskId(null);
                            }}
                            aria-label={`Edit ${task.title}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#38302B]/12 text-xs text-[#6E625A] hover:text-[#38302B] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTaskId(task.id)}
                              aria-label={`Delete ${task.title}`}
                              className="p-1 text-[#6E625A] hover:text-[#B5543A] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteChecklistTask(event.id, task.id);
                                  setConfirmDeleteTaskId(null);
                                }}
                                className="px-2 py-1 rounded bg-[#B5543A] text-[#FFFDF9] font-medium cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTaskId(null)}
                                className="px-1.5 py-1 text-[#6E625A] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Preparation Task */}
              <form
                onSubmit={handleAddTaskSubmit}
                className="pt-4 border-t border-[#38302B]/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add preparation task..."
                  aria-label="New preparation task"
                  className="flex-1 px-3.5 py-2 text-sm bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/60 focus:outline-none focus:border-[#C9785D]"
                />
                <select
                  value={newTaskPhase}
                  onChange={(e) =>
                    setNewTaskPhase(e.target.value as ChecklistTask['phase'])
                  }
                  aria-label="Task phase"
                  className="px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
                >
                  <option value="60+ Days Out">60+ Days Out</option>
                  <option value="30 Days Out">30 Days Out</option>
                  <option value="Event Week">Event Week</option>
                  <option value="Day Of">Day Of</option>
                </select>
                <select
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                  aria-label="Task assignee"
                  className="px-3 py-2 text-xs bg-[#FAF5EF] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
                >
                  <option value="Unassigned">Unassigned</option>
                  {event.teamMembers.map((member) => (
                    <option key={member.id} value={member.name}>
                      {member.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              </form>
            </SurfaceCard>
          </section>

          {/* SECTION 7: AI REVIEW AND RECOMMENDATIONS (DEVIL'S ADVOCATE) */}
          <section id="plan-review" aria-labelledby="heading-review" className="space-y-4">
            <SurfaceCard padding="md" className="bg-[#E8D8C8]/25">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#8B5E46]">
                    07. AI Review and Recommendations · Devil&apos;s Advocate
                  </span>
                  <h2
                    id="heading-review"
                    className="font-display text-lg font-medium text-[#38302B] mt-0.5"
                  >
                    Devil&apos;s Advocate Review Results
                  </h2>
                  <p className="text-xs text-[#6E625A] mt-0.5">
                    Audit of strategic alignment, staffing coverage, timing feasibility,
                    and budget discipline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('agents')}
                  className="text-xs font-medium text-[#8B5E46] hover:text-[#C9785D] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Inspect Full Agent Trace →
                </button>
              </div>
            </SurfaceCard>

            {event.reviewFindings.map((finding) => (
              <SurfaceCard key={finding.id} padding="md">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {renderSeverityLabel(finding)}
                      <span aria-hidden="true" className="text-[#8B5E46]/50">
                        ·
                      </span>
                      <span className="text-xs text-[#6E625A]">{finding.area}</span>
                      {finding.resolved && (
                        <>
                          <span aria-hidden="true" className="text-[#8B5E46]/50">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D664B]">
                            <Check className="w-3.5 h-3.5 text-[#899078]" />
                            Resolved
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-[#38302B]">
                      {finding.title}
                    </h3>
                    <p className="text-xs text-[#6E625A] leading-relaxed">
                      {finding.detail}
                    </p>

                    <div className="pt-2 border-t border-[#38302B]/8 text-xs">
                      <span className="font-medium text-[#38302B]">
                        Recommended Action:{' '}
                      </span>
                      <span className="text-[#6E625A]">{finding.recommendation}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleReviewResolved(event.id, finding.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                      finding.resolved
                        ? 'border border-[#38302B]/15 text-[#6E625A] hover:text-[#38302B]'
                        : 'bg-[#899078] text-[#FFFDF9] hover:bg-[#777E67]'
                    }`}
                  >
                    {finding.resolved ? 'Reopen Finding' : 'Mark Resolved'}
                  </button>
                </div>
              </SurfaceCard>
            ))}
          </section>
        </>
      )}
    </div>
  );
};
