import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Hammer,
  Info,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  AgentRole,
  EventProject,
  NavSection,
  WorkflowProgressState,
} from '../../types/trikuma';
import { formatDisplayDate } from '../../utils/formatters';
import { StatusText } from '../ui/StatusText';
import { SurfaceCard } from '../ui/SurfaceCard';

interface AgentWorkspaceViewProps {
  event: EventProject | undefined;
  events: EventProject[];
  workflowProgress: WorkflowProgressState | null;
  onSelectEvent: (eventId: string) => void;
  onRunWorkflow: (eventId: string) => void;
  onNavigate: (section: NavSection) => void;
}

interface AgentMeta {
  role: AgentRole;
  name: string;
  subtitle: string;
  responsibility: string;
  icon: React.ComponentType<{ className?: string }>;
}

const AGENTS: AgentMeta[] = [
  {
    role: 'Mastermind',
    name: 'Mastermind',
    subtitle: 'Strategic Planning & Workstreams',
    responsibility:
      'Structures the event into purposeful workstreams, explains why each matters, maps dependencies and sequencing, and highlights milestones and bottlenecks.',
    icon: Compass,
  },
  {
    role: 'Workhorse',
    name: 'Workhorse',
    subtitle: 'Execution & Schedule Generation',
    responsibility:
      'Converts Mastermind workstreams into chronological run-of-show blocks, category budget lines within ceiling, and actionable preparation tasks.',
    icon: Hammer,
  },
  {
    role: 'DevilsAdvocate',
    name: "Devil's Advocate",
    subtitle: 'Mistake & Risk Review',
    responsibility:
      'Audits strategic assumptions and execution details for overspending, schedule overlaps, missing prep tasks, and conflicts—triggering up to 2 revisions.',
    icon: ShieldAlert,
  },
];

export const AgentWorkspaceView: React.FC<AgentWorkspaceViewProps> = ({
  event,
  events,
  workflowProgress,
  onSelectEvent,
  onRunWorkflow,
  onNavigate,
}) => {
  if (!event) {
    return (
      <SurfaceCard padding="lg" className="text-center py-12">
        <h1 className="font-display text-xl font-medium text-[#38302B]">
          No Event Selected
        </h1>
        <p className="text-sm text-[#6E625A] mt-1">
          Create or select an event to inspect the multi-agent planning workspace.
        </p>
      </SurfaceCard>
    );
  }

  const isRunningForThisEvent =
    Boolean(workflowProgress?.isRunning) && workflowProgress?.eventId === event.id;
  const activeError =
    workflowProgress?.eventId === event.id
      ? workflowProgress.error
      : event.workflowError ?? null;
  const failedAgent =
    workflowProgress?.eventId === event.id
      ? workflowProgress.failedAgent ?? event.failedAgent
      : event.failedAgent;

  const unresolvedCriticals = event.reviewFindings.filter(
    (f) => f.severity === 'Critical' && !f.resolved
  ).length;

  const hasCompletedAgent = (role: AgentRole) =>
    event.agentActivity.some((a) => a.agent === role);

  const getAgentStatus = (role: AgentRole) => {
    if (isRunningForThisEvent && workflowProgress) {
      if (workflowProgress.currentAgent === role) {
        const revLabel =
          workflowProgress.revisionAttempt > 0
            ? ` · Revision ${workflowProgress.revisionAttempt}/${workflowProgress.maxRevisions}`
            : '';
        return {
          label: `Processing${revLabel}`,
          icon: Loader2,
          spin: true,
          tone: 'text-[#C9785D]',
          iconTone: 'text-[#C9785D]',
          isActive: true,
        };
      }
      if (hasCompletedAgent(role)) {
        return {
          label: 'Completed Step',
          icon: CheckCircle2,
          spin: false,
          tone: 'text-[#5D664B]',
          iconTone: 'text-[#899078]',
          isActive: false,
        };
      }
      return {
        label: 'Queued',
        icon: Clock,
        spin: false,
        tone: 'text-[#6E625A]',
        iconTone: 'text-[#8B5E46]',
        isActive: false,
      };
    }

    if (event.workflowOutcome === 'failed' || activeError) {
      if (failedAgent === role) {
        return {
          label: 'Failed — Ready to Retry',
          icon: AlertTriangle,
          spin: false,
          tone: 'text-[#B5543A]',
          iconTone: 'text-[#C9785D]',
          isActive: false,
        };
      }
      if (hasCompletedAgent(role)) {
        return {
          label: 'Preserved (Completed)',
          icon: CheckCircle2,
          spin: false,
          tone: 'text-[#5D664B]',
          iconTone: 'text-[#899078]',
          isActive: false,
        };
      }
      return {
        label: 'Not Reached',
        icon: Clock,
        spin: false,
        tone: 'text-[#6E625A]',
        iconTone: 'text-[#8B5E46]',
        isActive: false,
      };
    }

    if (!event.isDemo && event.agentActivity.length === 0) {
      return {
        label: 'Standby · Ready to Run',
        icon: Clock,
        spin: false,
        tone: 'text-[#6E625A]',
        iconTone: 'text-[#8B5E46]',
        isActive: false,
      };
    }

    if (role === 'DevilsAdvocate' && unresolvedCriticals > 0) {
      return {
        label: `Flagged ${unresolvedCriticals} Critical Item${
          unresolvedCriticals > 1 ? 's' : ''
        }${event.isDemo ? ' (Demo)' : ''}`,
        icon: AlertTriangle,
        spin: false,
        tone: 'text-[#B5543A]',
        iconTone: 'text-[#C9785D]',
        isActive: false,
      };
    }

    return {
      label: event.isDemo ? 'Preview Ready (Demo)' : 'Completed',
      icon: CheckCircle2,
      spin: false,
      tone: 'text-[#5D664B]',
      iconTone: 'text-[#899078]',
      isActive: false,
    };
  };

  const canRunWorkflow = !workflowProgress?.isRunning && !event.isDemo;
  const hasPreservedSteps = Boolean(
    event.resumeState?.mastermindBrief || event.resumeState?.workhorsePlan
  );

  return (
    <div className="space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#38302B] leading-tight">
            Agent Workspace
          </h1>
          <p className="text-sm text-[#6E625A] mt-1 leading-relaxed">
            Three Gemini-powered agents collaborate sequentially to decompose, draft, and
            stress-test each event plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label htmlFor="agent-evt-picker" className="text-xs text-[#6E625A]">
            Inspecting:
          </label>
          <select
            id="agent-evt-picker"
            value={event.id}
            onChange={(e) => onSelectEvent(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-[#FFFDF9] border border-[#38302B]/15 rounded-lg text-[#38302B] focus:outline-none focus:border-[#C9785D]"
          >
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>

          {canRunWorkflow && (
            <button
              type="button"
              onClick={() => onRunWorkflow(event.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer whitespace-nowrap"
            >
              {event.agentActivity.length > 0 || activeError ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{hasPreservedSteps ? 'Resume Workflow' : 'Re-run Agents'}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Workflow</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Live Workflow Progress / Status / Error Banner */}
      {activeError && !isRunningForThisEvent && (
        <div
          role="alert"
          className="rounded-xl border border-[#C9785D]/40 bg-[#C9785D]/10 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[#C9785D] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-[#38302B]">
                {failedAgent
                  ? `${
                      failedAgent === 'DevilsAdvocate'
                        ? "Devil's Advocate"
                        : failedAgent
                    } Agent Paused`
                  : 'Multi-Agent Workflow Error'}
              </p>
              <p className="text-[#6E625A] leading-relaxed">{activeError}</p>
              {hasPreservedSteps && (
                <p className="text-[#5D664B] font-medium">
                  Completed results from earlier agents were preserved and will be
                  reused when you retry.
                </p>
              )}
            </div>
          </div>
          {canRunWorkflow && (
            <button
              type="button"
              onClick={() => onRunWorkflow(event.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{hasPreservedSteps ? 'Resume & Retry' : 'Retry'}</span>
            </button>
          )}
        </div>
      )}

      <SurfaceCard padding="md" className="bg-[#E8D8C8]/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {isRunningForThisEvent ? (
              <Loader2 className="w-4 h-4 text-[#C9785D] shrink-0 mt-0.5 animate-spin" />
            ) : (
              <Info className="w-4 h-4 text-[#8B5E46] shrink-0 mt-0.5" />
            )}
            <div className="text-xs text-[#38302B] leading-relaxed">
              {isRunningForThisEvent && workflowProgress ? (
                <p>
                  <span className="font-medium">{workflowProgress.phaseLabel}</span>{' '}
                  <span className="text-[#6E625A] font-mono tabular-nums">
                    (Revision {workflowProgress.revisionAttempt} of{' '}
                    {workflowProgress.maxRevisions})
                  </span>
                </p>
              ) : event.isDemo ? (
                <p>
                  <span className="font-medium">Demonstration Event:</span> Showing
                  pre-populated sample traces for{' '}
                  <span className="font-medium">{event.name}</span> (
                  {formatDisplayDate(event.date)}). Create a new event brief to run the
                  live Gemini multi-agent pipeline.
                </p>
              ) : event.workflowOutcome === 'unresolved_warnings' ? (
                <p>
                  <span className="font-medium text-[#B5543A]">
                    Unresolved Warnings After {event.revisionAttempts ?? 2} Revision(s):
                  </span>{' '}
                  Devil&apos;s Advocate still identified critical issues that require your
                  review before approval.
                </p>
              ) : event.workflowOutcome === 'approved' ? (
                <p>
                  <span className="font-medium text-[#5D664B]">
                    Plan Approved by Devil&apos;s Advocate:
                  </span>{' '}
                  Completed with {event.revisionAttempts ?? 0} revision pass(es) for{' '}
                  <span className="font-medium">{event.name}</span>.
                </p>
              ) : (
                <p>
                  <span className="font-medium">Ready to Generate:</span>{' '}
                  <span className="font-medium">{event.name}</span> is staged. Click{' '}
                  <span className="font-medium">Run Workflow</span> to execute Mastermind,
                  Workhorse, and Devil&apos;s Advocate.
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <StatusText status={event.status} />
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C9785D] hover:text-[#8B5E46] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Open Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </SurfaceCard>

      {/* 3-Agent Architecture Cards */}
      <section
        aria-label="Multi-agent roles"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {AGENTS.map((agent, index) => {
          const Icon = agent.icon;
          const status = getAgentStatus(agent.role);
          const StatusIcon = status.icon;

          return (
            <SurfaceCard
              key={agent.role}
              padding="md"
              className={`flex flex-col justify-between transition-colors ${
                status.isActive ? 'border-[#C9785D] bg-[#FFFDF9]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#8B5E46]">
                    0{index + 1}. Agent
                  </span>
                  <div
                    className={`p-2 rounded-lg ${
                      status.isActive
                        ? 'bg-[#C9785D]/15 text-[#C9785D]'
                        : 'bg-[#E8D8C8]/45 text-[#8B5E46]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <h2 className="mt-3 font-display text-lg font-medium text-[#38302B]">
                  {agent.name}
                </h2>
                <p className="text-xs font-medium text-[#C9785D] mt-0.5">
                  {agent.subtitle}
                </p>
                <p className="mt-2.5 text-xs text-[#6E625A] leading-relaxed">
                  {agent.responsibility}
                </p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-[#38302B]/8 flex items-center gap-1.5 text-xs font-medium">
                <StatusIcon
                  className={`w-3.5 h-3.5 shrink-0 ${status.iconTone} ${
                    status.spin ? 'animate-spin' : ''
                  }`}
                />
                <span className={status.tone}>{status.label}</span>
              </div>
            </SurfaceCard>
          );
        })}
      </section>

      {/* Agent Activity & Review Log */}
      <SurfaceCard padding="md">
        <div className="pb-4 border-b border-[#38302B]/10 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium text-[#38302B]">
              Agent Activity &amp; Review Log
            </h2>
            <p className="text-xs text-[#6E625A] mt-0.5">
              Sequential handoff record across Mastermind, Workhorse, and Devil&apos;s
              Advocate
            </p>
          </div>
          {typeof event.revisionAttempts === 'number' && !event.isDemo && (
            <span className="font-mono text-xs text-[#8B5E46] tabular-nums shrink-0">
              Revisions: {event.revisionAttempts}/2
            </span>
          )}
        </div>

        {event.agentActivity.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#6E625A]">
            {isRunningForThisEvent
              ? 'Starting Mastermind planning brief…'
              : 'No execution activity recorded yet for this event.'}
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#38302B]/8">
            {event.agentActivity.map((act) => (
              <div key={act.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#C9785D]">
                    {act.agent === 'DevilsAdvocate' ? "Devil's Advocate" : act.agent}
                  </span>
                  <span className="font-mono text-[#6E625A]">{act.timestamp}</span>
                </div>
                <p className="text-sm font-medium text-[#38302B]">{act.action}</p>
                <p className="text-xs text-[#6E625A] leading-relaxed">
                  {act.outputSummary}
                </p>
              </div>
            ))}
          </div>
        )}

        {event.reviewFindings.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#38302B]/10 flex items-center justify-between gap-3 text-xs">
            <span className="text-[#6E625A] tabular-nums">
              {event.reviewFindings.filter((r) => !r.resolved).length} open review{' '}
              {event.reviewFindings.filter((r) => !r.resolved).length === 1
                ? 'item'
                : 'items'}{' '}
              remaining
            </span>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="font-medium text-[#8B5E46] hover:text-[#C9785D] transition-colors cursor-pointer"
            >
              Inspect Full Plan &amp; Workstreams →
            </button>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};
