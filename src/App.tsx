import { useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { AgentWorkspaceView } from './components/views/AgentWorkspaceView';
import { CreateEventView } from './components/views/CreateEventView';
import { DashboardView } from './components/views/DashboardView';
import { EventPlanView } from './components/views/EventPlanView';
import { SettingsView } from './components/views/SettingsView';
import { DEFAULT_SETTINGS, DEMO_EVENTS } from './data/demoEvents';
import { ensureServerSession } from './services/sessionClient';
import {
  AssistantApiError,
  confirmPlanProposal,
  proposePlanChanges,
  undoPlanRevision,
} from './services/assistantClient';
import {
  generateEventPlanStream,
  WorkflowApiError,
} from './services/workflowClient';
import {
  AppSettings,
  AssistantChatMessage,
  BudgetItem,
  ChecklistTask,
  EventDetailsUpdate,
  EventProject,
  NavSection,
  PublicUsageStatus,
  ScheduleItem,
  StaffingSuggestion,
  StrategicWorkstream,
  TeamMember,
  WorkflowProgressState,
} from './types/trikuma';
import { syncStaffingFindingOnEvent } from './utils/staffingReview';

const EVENTS_STORAGE_KEY = 'trikuma_events_v1';
const SETTINGS_STORAGE_KEY = 'trikuma_settings_v1';

/**
 * Safely hydrates persisted events from older localStorage snapshots so rich
 * workstream fields always exist even on pre-existing user data.
 */
function normalizeEventRecord(rawEvent: EventProject): EventProject {
  const demoMatch = rawEvent.isDemo
    ? DEMO_EVENTS.find((d) => d.id === rawEvent.id)
    : undefined;

  const rawNodes = Array.isArray(rawEvent.agentDecomposition)
    ? rawEvent.agentDecomposition
    : [];

  const normalizedWorkstreams: StrategicWorkstream[] = rawNodes.map((node, idx) => {
    const legacy = node as unknown as {
      id?: string;
      workstream?: string;
      description?: string;
      objective?: string;
      whyItMatters?: string;
      activities?: string[];
      subtasks?: string[];
      deliverables?: string[];
      dependencies?: string[];
      dependency?: string;
      sequencingNote?: string;
      priority?: StrategicWorkstream['priority'];
      status?: StrategicWorkstream['status'];
    };

    const demoNode = demoMatch?.agentDecomposition.find((d) => d.id === legacy.id);
    if (demoNode && (!legacy.whyItMatters || !legacy.activities)) {
      return demoNode;
    }

    const activities = Array.isArray(legacy.activities)
      ? legacy.activities
      : Array.isArray(legacy.subtasks)
      ? legacy.subtasks
      : [];

    const dependencies = Array.isArray(legacy.dependencies)
      ? legacy.dependencies
      : legacy.dependency
      ? [legacy.dependency]
      : [];

    return {
      id: legacy.id || `ws-migrated-${idx}`,
      workstream: legacy.workstream || `Workstream ${idx + 1}`,
      description:
        legacy.description ||
        `Coordinate planning activities and vendor readiness for ${legacy.workstream || 'this area'}.`,
      objective:
        legacy.objective ||
        `Deliver seamless execution across ${legacy.workstream || 'assigned scope'}.`,
      whyItMatters:
        legacy.whyItMatters ||
        'Keeps upstream vendor confirmations and guest logistics aligned ahead of event day.',
      activities,
      deliverables: Array.isArray(legacy.deliverables) ? legacy.deliverables : [],
      dependencies,
      sequencingNote:
        legacy.sequencingNote ||
        (dependencies.length > 0
          ? `Requires ${dependencies.join(', ')} to be settled before locking final commitments.`
          : 'Can be initiated immediately during early planning.'),
      priority: legacy.priority || 'Medium',
      status: legacy.status || 'Not Started',
    };
  });

  const strategicPlan = rawEvent.strategicPlan ?? demoMatch?.strategicPlan;

  const normalizedSchedule: ScheduleItem[] = Array.isArray(rawEvent.schedule)
    ? rawEvent.schedule.map((item) => {
        const legacy = item as ScheduleItem & { owner?: string };
        return {
          id: legacy.id,
          ...(legacy.workstreamId ? { workstreamId: legacy.workstreamId } : {}),
          startTime: legacy.startTime,
          endTime: legacy.endTime,
          ...(typeof legacy.durationMinutes === 'number'
            ? { durationMinutes: legacy.durationMinutes }
            : {}),
          title: legacy.title,
          location: legacy.location,
          notes: legacy.notes,
        };
      })
    : [];

  const normalizedChecklist: ChecklistTask[] = Array.isArray(rawEvent.checklist)
    ? rawEvent.checklist.map((task) => ({
        ...task,
        assignee:
          task.assignee && task.assignee.trim() ? task.assignee.trim() : 'Unassigned',
      }))
    : [];

  const teamMembers: TeamMember[] = Array.isArray(rawEvent.teamMembers)
    ? rawEvent.teamMembers
    : demoMatch?.teamMembers ?? [];

  const staffingSuggestions: StaffingSuggestion[] = Array.isArray(
    rawEvent.staffingSuggestions
  )
    ? rawEvent.staffingSuggestions
    : demoMatch?.staffingSuggestions ?? [];

  return {
    ...rawEvent,
    strategicPlan,
    teamMembers,
    staffingSuggestions,
    schedule: normalizedSchedule,
    checklist: normalizedChecklist,
    agentDecomposition: normalizedWorkstreams,
    revisionHistory: Array.isArray(rawEvent.revisionHistory)
      ? rawEvent.revisionHistory
      : [],
    assistantMessages: Array.isArray(rawEvent.assistantMessages)
      ? rawEvent.assistantMessages
      : [],
  };
}

function loadInitialEvents(): EventProject[] {
  try {
    const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
    if (!raw) return DEMO_EVENTS;
    const parsed = JSON.parse(raw) as EventProject[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.map(normalizeEventRecord)
      : DEMO_EVENTS;
  } catch {
    return DEMO_EVENTS;
  }
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      plannerName: parsed.plannerName ?? DEFAULT_SETTINGS.plannerName,
      currency: parsed.currency ?? DEFAULT_SETTINGS.currency,
      defaultContingencyPct:
        parsed.defaultContingencyPct ?? DEFAULT_SETTINGS.defaultContingencyPct,
      defaultEventType: parsed.defaultEventType ?? DEFAULT_SETTINGS.defaultEventType,
      sidebarCollapsedDefault:
        parsed.sidebarCollapsedDefault ?? DEFAULT_SETTINGS.sidebarCollapsedDefault,
      notifications: {
        riskAlerts:
          parsed.notifications?.riskAlerts ?? DEFAULT_SETTINGS.notifications.riskAlerts,
        budgetThreshold:
          parsed.notifications?.budgetThreshold ??
          DEFAULT_SETTINGS.notifications.budgetThreshold,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [events, setEvents] = useState<EventProject[]>(loadInitialEvents);
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => loadInitialEvents()[0]?.id ?? DEMO_EVENTS[0].id
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => loadInitialSettings().sidebarCollapsedDefault
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [workflowProgress, setWorkflowProgress] =
    useState<WorkflowProgressState | null>(null);
  const [usageStatus, setUsageStatus] = useState<PublicUsageStatus | null>(null);
  const [assistantProposing, setAssistantProposing] = useState(false);
  const [confirmingProposalId, setConfirmingProposalId] = useState<string | null>(null);
  const [undoingRevisionId, setUndoingRevisionId] = useState<string | null>(null);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let mounted = true;
    ensureServerSession()
      .then(({ usage }) => {
        if (mounted) {
          setUsageStatus(usage);
        }
      })
      .catch(() => {
        // Session will be established on first API interaction if backend was warming up
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [events]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [settings]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? events[0],
    [events, selectedEventId]
  );

  const runWorkflowForEvent = async (targetEvent: EventProject) => {
    if (workflowProgress?.isRunning) return;

    activeAbortRef.current?.abort();
    const abortController = new AbortController();
    activeAbortRef.current = abortController;

    const resumeAgent = targetEvent.resumeState?.workhorsePlan
      ? 'DevilsAdvocate'
      : targetEvent.resumeState?.mastermindBrief
      ? 'Workhorse'
      : 'Mastermind';

    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === targetEvent.id
          ? {
              ...evt,
              status:
                evt.schedule.length > 0 ? 'In Review' : 'Draft — Pending AI Workflow',
              workflowOutcome: 'pending',
              workflowError: undefined,
              failedAgent: undefined,
            }
          : evt
      )
    );

    setWorkflowProgress({
      eventId: targetEvent.id,
      isRunning: true,
      currentAgent: resumeAgent,
      phaseLabel:
        resumeAgent === 'DevilsAdvocate'
          ? "Resuming with Devil's Advocate review…"
          : resumeAgent === 'Workhorse'
          ? 'Resuming with Workhorse plan generation…'
          : 'Connecting to Mastermind planning agent…',
      revisionAttempt: 0,
      maxRevisions: 2,
      error: null,
      failedAgent: null,
    });

    try {
      const completed = await generateEventPlanStream(
        {
          eventId: targetEvent.id,
          name: targetEvent.name,
          type: targetEvent.type,
          date: targetEvent.date,
          location: targetEvent.location,
          budget: targetEvent.budget,
          currency: settings.currency,
          guests: targetEvent.guests,
          requirements: targetEvent.requirements,
          contingencyPct: settings.defaultContingencyPct,
          plannerName: settings.plannerName,
          teamMembers: targetEvent.teamMembers,
          resumeState: targetEvent.resumeState,
        },
        (progressEvent) => {
          setWorkflowProgress({
            eventId: targetEvent.id,
            isRunning: progressEvent.type !== 'complete',
            currentAgent: progressEvent.currentAgent,
            phaseLabel: progressEvent.phaseLabel,
            revisionAttempt: progressEvent.revisionAttempt,
            maxRevisions: progressEvent.maxRevisions,
            error: null,
            failedAgent: null,
          });

          setEvents((prev) =>
            prev.map((evt) => {
              if (evt.id !== targetEvent.id) return evt;
              const nextEvent: EventProject = {
                ...evt,
                ...(progressEvent.strategicPlan
                  ? { strategicPlan: progressEvent.strategicPlan }
                  : {}),
                ...(progressEvent.agentDecomposition
                  ? { agentDecomposition: progressEvent.agentDecomposition }
                  : {}),
                ...(progressEvent.agentActivity
                  ? { agentActivity: progressEvent.agentActivity }
                  : {}),
                ...(progressEvent.reviewFindings
                  ? { reviewFindings: progressEvent.reviewFindings }
                  : {}),
                ...(progressEvent.schedule
                  ? { schedule: progressEvent.schedule }
                  : {}),
                ...(progressEvent.budgetItems
                  ? { budgetItems: progressEvent.budgetItems }
                  : {}),
                ...(progressEvent.checklist
                  ? { checklist: progressEvent.checklist }
                  : {}),
                ...(progressEvent.staffingSuggestions
                  ? { staffingSuggestions: progressEvent.staffingSuggestions }
                  : {}),
                ...(progressEvent.resumeState
                  ? { resumeState: progressEvent.resumeState }
                  : {}),
                ...(progressEvent.type === 'complete'
                  ? { resumeState: undefined, failedAgent: undefined }
                  : {}),
                ...(progressEvent.finalStatus
                  ? { status: progressEvent.finalStatus }
                  : {}),
                ...(progressEvent.workflowOutcome
                  ? { workflowOutcome: progressEvent.workflowOutcome }
                  : {}),
                revisionAttempts: progressEvent.revisionAttempt,
                workflowError: undefined,
              };
              return progressEvent.type === 'complete'
                ? syncStaffingFindingOnEvent(nextEvent)
                : nextEvent;
            })
          );
        },
        abortController.signal
      );

      if (completed.usage) {
        setUsageStatus(completed.usage);
      }

      setWorkflowProgress({
        eventId: targetEvent.id,
        isRunning: false,
        currentAgent: null,
        phaseLabel: completed.phaseLabel,
        revisionAttempt: completed.revisionAttempt,
        maxRevisions: completed.maxRevisions,
        error: null,
        failedAgent: null,
      });
    } catch (err) {
      if (err instanceof WorkflowApiError && err.code === 'ABORTED') {
        setWorkflowProgress(null);
        return;
      }
      if (err instanceof WorkflowApiError && err.usage) {
        setUsageStatus(err.usage);
      }

      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Gemini is temporarily busy. Please try again in a moment.';
      const failedAgent =
        err instanceof WorkflowApiError ? err.failedAgent ?? undefined : undefined;

      setEvents((prev) =>
        prev.map((evt) =>
          evt.id === targetEvent.id
            ? {
                ...evt,
                status:
                  evt.schedule.length > 0 ? 'In Review' : 'Draft — Pending AI Workflow',
                workflowOutcome: 'failed',
                workflowError: errorMessage,
                failedAgent,
              }
            : evt
        )
      );

      setWorkflowProgress({
        eventId: targetEvent.id,
        isRunning: false,
        currentAgent: null,
        phaseLabel: 'Workflow paused due to an error.',
        revisionAttempt: 0,
        maxRevisions: 2,
        error: errorMessage,
        failedAgent: failedAgent ?? null,
      });
    }
  };

  const handleOpenEventPlan = (eventId: string) => {
    setSelectedEventId(eventId);
    setActiveSection('plan');
  };

  const handleOpenAgentWorkspace = (eventId: string) => {
    setSelectedEventId(eventId);
    setActiveSection('agents');
  };

  const handleCreateEvent = (newEvent: EventProject) => {
    setEvents((prev) => [newEvent, ...prev]);
    setSelectedEventId(newEvent.id);
    setActiveSection('agents');
    void runWorkflowForEvent(newEvent);
  };

  const handleRunWorkflowById = (eventId: string) => {
    const target = events.find((e) => e.id === eventId);
    if (!target || target.isDemo) return;
    setSelectedEventId(target.id);
    setActiveSection('agents');
    void runWorkflowForEvent(target);
  };

  // ── Surgical / Atomic Section Update Handlers (also AI-edit ready by ID) ─────

  const handleUpdateEventDetails = (eventId: string, details: EventDetailsUpdate) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        return syncStaffingFindingOnEvent({
          ...evt,
          name: details.name,
          type: details.type,
          date: details.date,
          location: details.location,
          budget: details.budget,
          guests: details.guests,
          requirements: details.requirements,
          thumbnailUrl: details.thumbnailUrl,
        });
      })
    );
  };

  const handleSaveTeamMember = (
    eventId: string,
    member: Omit<TeamMember, 'id'> & { id?: string },
    acceptSuggestionId?: string
  ) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        const nextMembers =
          member.id && evt.teamMembers.some((m) => m.id === member.id)
            ? evt.teamMembers.map((m) =>
                m.id === member.id ? { ...m, ...member, id: m.id } : m
              )
            : [
                ...evt.teamMembers,
                {
                  ...member,
                  id: member.id || `tm-${Date.now()}`,
                },
              ];

        const nextSuggestions = acceptSuggestionId
          ? evt.staffingSuggestions.map((s) =>
              s.id === acceptSuggestionId ? { ...s, status: 'accepted' as const } : s
            )
          : evt.staffingSuggestions;

        return syncStaffingFindingOnEvent({
          ...evt,
          teamMembers: nextMembers,
          staffingSuggestions: nextSuggestions,
        });
      })
    );
  };

  const handleDeleteTeamMember = (eventId: string, memberId: string) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        const removed = evt.teamMembers.find((m) => m.id === memberId);
        const nextMembers = evt.teamMembers.filter((m) => m.id !== memberId);
        const nextChecklist = removed
          ? evt.checklist.map((task) =>
              task.assignee.trim().toLowerCase() === removed.name.trim().toLowerCase()
                ? { ...task, assignee: 'Unassigned' }
                : task
            )
          : evt.checklist;

        return syncStaffingFindingOnEvent({
          ...evt,
          teamMembers: nextMembers,
          checklist: nextChecklist,
        });
      })
    );
  };

  const handleUpdateSuggestionStatus = (
    eventId: string,
    suggestionId: string,
    status: StaffingSuggestion['status']
  ) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        return syncStaffingFindingOnEvent({
          ...evt,
          staffingSuggestions: evt.staffingSuggestions.map((s) =>
            s.id === suggestionId ? { ...s, status } : s
          ),
        });
      })
    );
  };

  const handleSaveWorkstream = (
    eventId: string,
    workstream: Omit<StrategicWorkstream, 'id'> & { id?: string }
  ) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        if (workstream.id) {
          const exists = evt.agentDecomposition.some((w) => w.id === workstream.id);
          if (exists) {
            return {
              ...evt,
              agentDecomposition: evt.agentDecomposition.map((w) =>
                w.id === workstream.id ? { ...w, ...workstream, id: w.id } : w
              ),
            };
          }
        }
        const created: StrategicWorkstream = {
          ...workstream,
          id: workstream.id || `ws-${Date.now()}`,
        };
        return {
          ...evt,
          agentDecomposition: [...evt.agentDecomposition, created],
        };
      })
    );
  };

  const handleDeleteWorkstream = (eventId: string, workstreamId: string) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        return {
          ...evt,
          agentDecomposition: evt.agentDecomposition.filter((w) => w.id !== workstreamId),
        };
      })
    );
  };

  const handleSaveScheduleItem = (
    eventId: string,
    item: Omit<ScheduleItem, 'id'> & { id?: string }
  ) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        if (item.id && evt.schedule.some((s) => s.id === item.id)) {
          return {
            ...evt,
            schedule: evt.schedule
              .map((s) => (s.id === item.id ? { ...s, ...item, id: s.id } : s))
              .sort((a, b) => a.startTime.localeCompare(b.startTime)),
          };
        }
        const created: ScheduleItem = {
          ...item,
          id: item.id || `sch-${Date.now()}`,
        };
        return {
          ...evt,
          schedule: [...evt.schedule, created].sort((a, b) =>
            a.startTime.localeCompare(b.startTime)
          ),
        };
      })
    );
  };

  const handleDeleteScheduleItem = (eventId: string, itemId: string) => {
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId
          ? { ...evt, schedule: evt.schedule.filter((s) => s.id !== itemId) }
          : evt
      )
    );
  };

  const handleSaveBudgetItem = (
    eventId: string,
    item: Omit<BudgetItem, 'id'> & { id?: string }
  ) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        if (item.id && evt.budgetItems.some((b) => b.id === item.id)) {
          return {
            ...evt,
            budgetItems: evt.budgetItems.map((b) =>
              b.id === item.id ? { ...b, ...item, id: b.id } : b
            ),
          };
        }
        const created: BudgetItem = {
          ...item,
          id: item.id || `bdg-${Date.now()}`,
        };
        return {
          ...evt,
          budgetItems: [...evt.budgetItems, created],
        };
      })
    );
  };

  const handleDeleteBudgetItem = (eventId: string, itemId: string) => {
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId
          ? { ...evt, budgetItems: evt.budgetItems.filter((b) => b.id !== itemId) }
          : evt
      )
    );
  };

  const handleToggleChecklistTask = (eventId: string, taskId: string) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        return {
          ...evt,
          checklist: evt.checklist.map((task) =>
            task.id === taskId ? { ...task, completed: !task.completed } : task
          ),
        };
      })
    );
  };

  const handleSaveChecklistTask = (
    eventId: string,
    task: Omit<ChecklistTask, 'id'> & { id?: string }
  ) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        const normalizedTask = {
          ...task,
          assignee: task.assignee?.trim() || 'Unassigned',
        };
        const nextChecklist =
          normalizedTask.id && evt.checklist.some((t) => t.id === normalizedTask.id)
            ? evt.checklist.map((t) =>
                t.id === normalizedTask.id
                  ? { ...t, ...normalizedTask, id: t.id }
                  : t
              )
            : [
                ...evt.checklist,
                {
                  ...normalizedTask,
                  id: normalizedTask.id || `chk-${Date.now()}`,
                },
              ];
        return syncStaffingFindingOnEvent({
          ...evt,
          checklist: nextChecklist,
        });
      })
    );
  };

  const handleDeleteChecklistTask = (eventId: string, taskId: string) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        return syncStaffingFindingOnEvent({
          ...evt,
          checklist: evt.checklist.filter((t) => t.id !== taskId),
        });
      })
    );
  };

  const handleAddChecklistTask = (
    eventId: string,
    title: string,
    phase: ChecklistTask['phase'],
    assignee = 'Unassigned'
  ) => {
    const targetEvt = events.find((e) => e.id === eventId);
    handleSaveChecklistTask(eventId, {
      title,
      phase,
      assignee: assignee || 'Unassigned',
      dueDate: targetEvt?.date ?? new Date().toISOString().slice(0, 10),
      priority: 'Medium',
      completed: false,
    });
  };

  const handleToggleReviewResolved = (eventId: string, findingId: string) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        const updatedFindings = evt.reviewFindings.map((finding) =>
          finding.id === findingId
            ? { ...finding, resolved: !finding.resolved }
            : finding
        );
        const hasOpenCritical = updatedFindings.some(
          (f) => f.severity === 'Critical' && !f.resolved
        );
        const hasPlanData = evt.schedule.length > 0;
        return {
          ...evt,
          status:
            evt.isDemo || hasPlanData
              ? hasOpenCritical
                ? 'In Review'
                : 'Reviewed'
              : evt.status,
          reviewFindings: updatedFindings,
        };
      })
    );
  };

  const handleProposeAssistantChanges = async (eventId: string, userMessage: string) => {
    const targetEvent = events.find((e) => e.id === eventId);
    if (!targetEvent || assistantProposing) return;

    setAssistantError(null);
    setAssistantProposing(true);

    const userMsg: AssistantChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date().toISOString(),
    };

    const existingMessages = targetEvent.assistantMessages ?? [];
    const updatedWithUser = [...existingMessages, userMsg];

    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId ? { ...evt, assistantMessages: updatedWithUser } : evt
      )
    );

    try {
      const res = await proposePlanChanges({
        eventSnapshot: targetEvent,
        userMessage,
        conversationHistory: existingMessages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        currency: settings.currency,
      });

      setUsageStatus(res.usage);

      const assistantMsg: AssistantChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
        ...(res.clarificationQuestion
          ? { clarificationQuestion: res.clarificationQuestion }
          : {}),
        ...(res.proposal
          ? { proposal: res.proposal, proposalStatus: 'pending' as const }
          : {}),
      };

      setEvents((prev) =>
        prev.map((evt) =>
          evt.id === eventId
            ? {
                ...evt,
                assistantMessages: [...(evt.assistantMessages ?? []), assistantMsg],
              }
            : evt
        )
      );
    } catch (err) {
      if (err instanceof AssistantApiError && err.usage) {
        setUsageStatus(err.usage);
      }
      setAssistantError(
        err instanceof Error
          ? err.message
          : 'Unable to prepare a proposal right now. Please try again.'
      );
    } finally {
      setAssistantProposing(false);
    }
  };

  const handleConfirmAssistantProposal = async (eventId: string, proposalId: string) => {
    const targetEvent = events.find((e) => e.id === eventId);
    if (!targetEvent || confirmingProposalId) return;

    setAssistantError(null);
    setConfirmingProposalId(proposalId);

    try {
      const res = await confirmPlanProposal({
        proposalId,
        eventId,
        eventSnapshot: targetEvent,
        currency: settings.currency,
      });

      setUsageStatus(res.usage);

      setEvents((prev) =>
        prev.map((evt) => {
          if (evt.id !== eventId) return evt;
          const nextMessages = (evt.assistantMessages ?? []).map((m) =>
            m.proposal?.proposalId === proposalId
              ? {
                  ...m,
                  proposalStatus: 'confirmed' as const,
                  appliedRevisionId: res.revision.revisionId,
                }
              : m
          );
          const confirmNote: AssistantChatMessage = {
            id: `msg-conf-${Date.now()}`,
            role: 'assistant',
            content: res.revision.reviewWarning
              ? `Changes applied (${res.revision.summary}). ${res.revision.reviewWarning}`
              : `Confirmed and applied: ${res.revision.summary}`,
            timestamp: new Date().toISOString(),
            appliedRevisionId: res.revision.revisionId,
          };

          const merged: EventProject = {
            ...res.updatedEvent,
            assistantMessages: [...nextMessages, confirmNote],
          };

          return res.revision.reviewOutcome === 'incomplete'
            ? merged
            : syncStaffingFindingOnEvent(merged);
        })
      );
    } catch (err) {
      if (err instanceof AssistantApiError && err.usage) {
        setUsageStatus(err.usage);
      }
      setAssistantError(
        err instanceof Error
          ? err.message
          : 'Could not apply changes. Your event plan was left unchanged.'
      );
    } finally {
      setConfirmingProposalId(null);
    }
  };

  const handleCancelAssistantProposal = (eventId: string, proposalId: string) => {
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt;
        const nextMessages = (evt.assistantMessages ?? []).map((m) =>
          m.proposal?.proposalId === proposalId
            ? { ...m, proposalStatus: 'cancelled' as const }
            : m
        );
        return {
          ...evt,
          assistantMessages: nextMessages,
        };
      })
    );
  };

  const handleUndoAssistantRevision = async (eventId: string, revisionId: string) => {
    const targetEvent = events.find((e) => e.id === eventId);
    if (!targetEvent || undoingRevisionId) return;

    setAssistantError(null);
    setUndoingRevisionId(revisionId);

    try {
      const res = await undoPlanRevision({
        revisionId,
        eventId,
        eventSnapshot: targetEvent,
      });

      setUsageStatus(res.usage);

      setEvents((prev) =>
        prev.map((evt) => {
          if (evt.id !== eventId) return evt;
          const undoNote: AssistantChatMessage = {
            id: `msg-undo-${Date.now()}`,
            role: 'assistant',
            content: `Restored plan sections from before revision ${revisionId}.`,
            timestamp: new Date().toISOString(),
          };
          return {
            ...res.updatedEvent,
            assistantMessages: [...(evt.assistantMessages ?? []), undoNote],
          };
        })
      );
    } catch (err) {
      if (err instanceof AssistantApiError && err.usage) {
        setUsageStatus(err.usage);
      }
      setAssistantError(
        err instanceof Error ? err.message : 'Unable to undo that revision.'
      );
    } finally {
      setUndoingRevisionId(null);
    }
  };

  const handleResetDemoData = () => {
    activeAbortRef.current?.abort();
    setWorkflowProgress(null);
    setEvents(DEMO_EVENTS);
    setSettings(DEFAULT_SETTINGS);
    setSelectedEventId(DEMO_EVENTS[0].id);
    window.localStorage.removeItem(EVENTS_STORAGE_KEY);
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
  };

  return (
    <div className="min-h-screen flex bg-[#FAF5EF] text-[#38302B]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        settings={settings}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopBar
          activeSection={activeSection}
          activeEvent={activeEvent}
          events={events}
          onSelectEvent={setSelectedEventId}
          onNavigate={setActiveSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-7 max-w-[1280px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              events={events}
              settings={settings}
              onOpenEventPlan={handleOpenEventPlan}
              onOpenAgentWorkspace={handleOpenAgentWorkspace}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'create' && (
            <CreateEventView
              settings={settings}
              isGenerating={Boolean(workflowProgress?.isRunning)}
              onCreateEvent={handleCreateEvent}
            />
          )}

          {activeSection === 'plan' && (
            <EventPlanView
              event={activeEvent}
              events={events}
              settings={settings}
              isGenerating={Boolean(workflowProgress?.isRunning)}
              usageStatus={usageStatus}
              assistantProposing={assistantProposing}
              confirmingProposalId={confirmingProposalId}
              undoingRevisionId={undoingRevisionId}
              assistantError={assistantError}
              onDismissAssistantError={() => setAssistantError(null)}
              onProposeAssistantChanges={handleProposeAssistantChanges}
              onConfirmAssistantProposal={handleConfirmAssistantProposal}
              onCancelAssistantProposal={handleCancelAssistantProposal}
              onUndoAssistantRevision={handleUndoAssistantRevision}
              onSelectEvent={setSelectedEventId}
              onUpdateEventDetails={handleUpdateEventDetails}
              onSaveWorkstream={handleSaveWorkstream}
              onDeleteWorkstream={handleDeleteWorkstream}
              onSaveTeamMember={handleSaveTeamMember}
              onDeleteTeamMember={handleDeleteTeamMember}
              onUpdateSuggestionStatus={handleUpdateSuggestionStatus}
              onSaveScheduleItem={handleSaveScheduleItem}
              onDeleteScheduleItem={handleDeleteScheduleItem}
              onSaveBudgetItem={handleSaveBudgetItem}
              onDeleteBudgetItem={handleDeleteBudgetItem}
              onToggleChecklistTask={handleToggleChecklistTask}
              onAddChecklistTask={handleAddChecklistTask}
              onSaveChecklistTask={handleSaveChecklistTask}
              onDeleteChecklistTask={handleDeleteChecklistTask}
              onToggleReviewResolved={handleToggleReviewResolved}
              onRunWorkflow={handleRunWorkflowById}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'agents' && (
            <AgentWorkspaceView
              event={activeEvent}
              events={events}
              workflowProgress={workflowProgress}
              onSelectEvent={setSelectedEventId}
              onRunWorkflow={handleRunWorkflowById}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={setSettings}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
