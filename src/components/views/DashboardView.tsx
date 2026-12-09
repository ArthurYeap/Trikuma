import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Plus,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppSettings, EventProject, NavSection } from '../../types/trikuma';
import {
  formatCurrency,
  formatDisplayDate,
  formatRelativeDays,
  getDaysUntil,
} from '../../utils/formatters';
import { EventThumbnail } from '../ui/EventThumbnail';
import { StatusText } from '../ui/StatusText';
import { SurfaceCard } from '../ui/SurfaceCard';

interface DashboardViewProps {
  events: EventProject[];
  settings: AppSettings;
  onOpenEventPlan: (eventId: string) => void;
  onOpenAgentWorkspace: (eventId: string) => void;
  onNavigate: (section: NavSection) => void;
}

type FilterTab = 'all' | 'Reviewed' | 'In Review' | 'Draft — Pending AI Workflow';

export const DashboardView: React.FC<DashboardViewProps> = ({
  events,
  settings,
  onOpenEventPlan,
  onOpenAgentWorkspace,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');

  const firstName = settings.plannerName.split(' ')[0] || 'Planner';

  const metrics = useMemo(() => {
    const totalEvents = events.length;
    const upcomingEvents = events.filter((evt) => {
      const days = getDaysUntil(evt.date);
      return days === null || days >= 0;
    });

    const sortedUpcoming = [...upcomingEvents].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const nextEvent = sortedUpcoming[0];

    const totalBudget = events.reduce((sum, evt) => sum + evt.budget, 0);
    const totalGuests = events.reduce((sum, evt) => sum + evt.guests, 0);
    const reviewedCount = events.filter((e) => e.status === 'Reviewed').length;
    const inReviewCount = events.filter((e) => e.status === 'In Review').length;

    return {
      totalEvents,
      upcomingCount: upcomingEvents.length,
      nextEvent,
      totalBudget,
      totalGuests,
      reviewedCount,
      inReviewCount,
    };
  }, [events]);

  const budgetChartData = useMemo(() => {
    return events.slice(0, 6).map((evt) => {
      const committed = evt.budgetItems.reduce((sum, item) => sum + item.committed, 0);
      const shortName =
        evt.name.length > 18 ? `${evt.name.slice(0, 16).trim()}…` : evt.name;
      return {
        name: shortName,
        fullName: evt.name,
        planned: evt.budget,
        committed,
      };
    });
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      const matchesStatus = statusFilter === 'all' || evt.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        evt.name.toLowerCase().includes(q) ||
        evt.location.toLowerCase().includes(q) ||
        evt.type.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [events, searchQuery, statusFilter]);

  const nextEventChecklistStats = useMemo(() => {
    if (!metrics.nextEvent || metrics.nextEvent.checklist.length === 0) {
      return { completed: 0, total: 0, pct: 0 };
    }
    const total = metrics.nextEvent.checklist.length;
    const completed = metrics.nextEvent.checklist.filter((t) => t.completed).length;
    return { completed, total, pct: Math.round((completed / total) * 100) };
  }, [metrics.nextEvent]);

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <SurfaceCard padding="lg" className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#8B5E46]">
            Trikuma · Plan smarter. Celebrate better.
          </p>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#38302B] leading-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[#6E625A] leading-relaxed">
            Review upcoming event schedules, track committed vendor budgets, and prepare
            your next celebration brief.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-sm font-medium hover:bg-[#B5654B] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Create Event</span>
          </button>
        </div>
      </SurfaceCard>

      {/* Overview KPI Cards */}
      <section aria-label="Overview metrics" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SurfaceCard padding="md">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#6E625A]">
            <span>Total Events</span>
            <Calendar className="w-4 h-4 text-[#8B5E46]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-medium text-[#38302B] tabular-nums">
            {metrics.totalEvents}
          </p>
          <p className="mt-1.5 text-xs text-[#6E625A] tabular-nums">
            {metrics.reviewedCount} reviewed · {metrics.inReviewCount} in review
          </p>
        </SurfaceCard>

        <SurfaceCard padding="md">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#6E625A]">
            <span>Upcoming Events</span>
            <Users className="w-4 h-4 text-[#8B5E46]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-medium text-[#38302B] tabular-nums">
            {metrics.upcomingCount}
          </p>
          <p className="mt-1.5 text-xs text-[#6E625A] truncate">
            {metrics.nextEvent
              ? `Next: ${formatDisplayDate(metrics.nextEvent.date)} (${metrics.nextEvent.name})`
              : 'No upcoming dates scheduled'}
          </p>
        </SurfaceCard>

        <SurfaceCard padding="md">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#6E625A]">
            <span>Planned Budget</span>
            <Wallet className="w-4 h-4 text-[#8B5E46]" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-medium text-[#38302B] tabular-nums">
            {formatCurrency(metrics.totalBudget, settings.currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#6E625A] tabular-nums">
            {settings.notifications.budgetThreshold &&
            events.some((evt) =>
              evt.budgetItems.some((item) => item.committed > item.allocated)
            )
              ? 'Over-allocation warning in 1+ category'
              : `Across ${metrics.totalGuests.toLocaleString()} expected guests`}
          </p>
        </SurfaceCard>
      </section>

      {/* Budget Comparison Chart & Next Upcoming Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <SurfaceCard padding="md" className="lg:col-span-8 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#38302B]/8">
            <div>
              <h2 className="font-display text-lg font-medium text-[#38302B]">
                Budget Allocation Overview
              </h2>
              <p className="text-xs text-[#6E625A] mt-0.5">
                Planned budget ceiling compared against committed vendor estimates
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#6E625A] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#E8D8C8] border border-[#8B5E46]/30" />
                Planned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C9785D]" />
                Committed
              </span>
            </div>
          </div>

          <div className="h-[250px] w-full pt-4">
            {budgetChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={budgetChartData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#38302B"
                    strokeOpacity={0.08}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#6E625A', fontSize: 12 }}
                    axisLine={{ stroke: '#38302B', strokeOpacity: 0.12 }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#6E625A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) =>
                      val >= 1000 ? `${Math.round(val / 1000)}k` : `${val}`
                    }
                    width={46}
                  />
                  <Tooltip
                    cursor={{ fill: '#E8D8C8', fillOpacity: 0.25 }}
                    contentStyle={{
                      backgroundColor: '#FFFDF9',
                      borderColor: 'rgba(56, 48, 43, 0.14)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#38302B',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      formatCurrency(Number(value) || 0, settings.currency),
                      name === 'planned' ? 'Planned Ceiling' : 'Committed Spend',
                    ]}
                    labelFormatter={(_label, payload) =>
                      payload?.[0]?.payload?.fullName || String(_label)
                    }
                  />
                  <Bar
                    dataKey="planned"
                    fill="#E8D8C8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="committed"
                    fill="#C9785D"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#6E625A]">
                Add an event to inspect budget allocations.
              </div>
            )}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="md" className="lg:col-span-4 flex flex-col justify-between">
          {metrics.nextEvent ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#8B5E46] font-medium">
                  <span>Next Upcoming Event</span>
                  <span className="font-mono tabular-nums">
                    {formatRelativeDays(metrics.nextEvent.date)}
                  </span>
                </div>

                <div className="mt-3">
                  <EventThumbnail
                    src={metrics.nextEvent.thumbnailUrl}
                    alt={metrics.nextEvent.name}
                    title={metrics.nextEvent.name}
                    className="w-full h-36 rounded-lg"
                  />
                </div>

                <h3 className="mt-3.5 font-display text-lg font-medium text-[#38302B] leading-snug">
                  {metrics.nextEvent.name}
                </h3>
                <p className="mt-1 text-xs text-[#6E625A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#8B5E46] shrink-0" />
                  <span className="truncate">{metrics.nextEvent.location}</span>
                </p>

                <div className="mt-4 pt-3.5 border-t border-[#38302B]/8 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#6E625A]">Preparation checklist</span>
                    <span className="font-mono tabular-nums text-[#38302B] font-medium">
                      {nextEventChecklistStats.completed}/{nextEventChecklistStats.total}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E8D8C8]/70 overflow-hidden">
                    <div
                      className="h-full bg-[#899078] transition-all duration-200"
                      style={{ width: `${nextEventChecklistStats.pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenEventPlan(metrics.nextEvent!.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E8D8C8]/65 text-[#38302B] text-xs font-medium hover:bg-[#E8D8C8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Open Plan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAgentWorkspace(metrics.nextEvent!.id)}
                  className="px-3.5 py-2 rounded-lg border border-[#38302B]/12 text-[#6E625A] text-xs font-medium hover:text-[#38302B] hover:border-[#38302B]/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Agent View
                </button>
              </div>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm font-medium text-[#38302B]">No upcoming events</p>
              <p className="text-xs text-[#6E625A] mt-1">
                Create a new event brief to start organizing schedules and budgets.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-xs font-medium hover:bg-[#B5654B] transition-colors cursor-pointer"
              >
                Create Event
              </button>
            </div>
          )}
        </SurfaceCard>
      </section>

      {/* Recent Events Table / Directory */}
      <SurfaceCard padding="none" className="overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#38302B]/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-medium text-[#38302B]">
              Recent Events
            </h2>
            <p className="text-xs text-[#6E625A] mt-0.5">
              Select any event to inspect its timeline, budget ledger, and review findings
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8B5E46] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events or venues..."
                aria-label="Search events"
                className="w-full sm:w-56 pl-9 pr-3 py-1.5 text-sm bg-[#FAF5EF] border border-[#38302B]/12 rounded-lg text-[#38302B] placeholder:text-[#8B5E46]/70 focus:outline-none focus:border-[#C9785D]"
              />
            </div>

            <div
              className="inline-flex items-center p-1 rounded-lg bg-[#FAF5EF] border border-[#38302B]/10 overflow-x-auto"
              role="tablist"
              aria-label="Filter events by status"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'Reviewed', label: 'Reviewed' },
                  { id: 'In Review', label: 'In Review' },
                  { id: 'Draft — Pending AI Workflow', label: 'Drafts' },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#FFFDF9] text-[#38302B] shadow-2xs border border-[#38302B]/8'
                      : 'text-[#6E625A] hover:text-[#38302B]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#38302B]">No matching events found</p>
            <p className="text-xs text-[#6E625A] mt-1">
              Try clearing your search filter or create a new event brief.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              {(searchQuery || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-[#38302B]/15 text-xs font-medium text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="px-3.5 py-1.5 rounded-lg bg-[#C9785D] text-xs font-medium text-[#FFFDF9] hover:bg-[#B5654B] transition-colors cursor-pointer"
              >
                Create Event
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#38302B]/10 bg-[#FAF5EF]/60 text-xs font-medium text-[#6E625A]">
                  <th className="py-3 px-5 sm:px-6">Event</th>
                  <th className="py-3 px-4">Date &amp; Guests</th>
                  <th className="py-3 px-4 text-right">Planned Budget</th>
                  <th className="py-3 px-4">Plan Status</th>
                  <th className="py-3 px-5 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#38302B]/8 text-sm">
                {filteredEvents.map((evt) => {
                  const openCriticals = evt.reviewFindings.filter(
                    (f) => f.severity === 'Critical' && !f.resolved
                  ).length;
                  const overBudgetLines = evt.budgetItems.filter(
                    (b) => b.committed > b.allocated
                  ).length;

                  return (
                    <tr
                      key={evt.id}
                      onClick={() => onOpenEventPlan(evt.id)}
                      className="hover:bg-[#E8D8C8]/20 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 sm:px-6">
                        <div className="flex items-center gap-3.5 min-w-[220px]">
                          <EventThumbnail
                            src={evt.thumbnailUrl}
                            alt={evt.name}
                            title={evt.name}
                            className="w-12 h-9 rounded-md"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[#38302B] group-hover:text-[#C9785D] transition-colors truncate">
                              {evt.name}
                            </p>
                            <p className="text-xs text-[#6E625A] truncate">
                              {evt.type} · {evt.location}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-xs font-medium text-[#38302B] font-mono tabular-nums">
                          {formatDisplayDate(evt.date)}
                        </p>
                        <p className="text-xs text-[#6E625A] tabular-nums">
                          {evt.guests} guests
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <p className="font-mono tabular-nums font-medium text-[#38302B]">
                          {formatCurrency(evt.budget, settings.currency)}
                        </p>
                        {settings.notifications.budgetThreshold && overBudgetLines > 0 && (
                          <p className="text-xs text-[#C9785D] mt-0.5 tabular-nums">
                            {overBudgetLines} line over allocation
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusText status={evt.status} />
                        {settings.notifications.riskAlerts && openCriticals > 0 && (
                          <p className="text-xs text-[#B5543A] mt-0.5 tabular-nums">
                            {openCriticals} critical risk{openCriticals > 1 ? 's' : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEventPlan(evt.id);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#8B5E46] hover:text-[#C9785D] transition-colors cursor-pointer"
                        >
                          <span>View Plan</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};
