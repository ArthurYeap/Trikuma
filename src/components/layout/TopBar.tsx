import React from 'react';
import { ChevronRight, Menu, Plus } from 'lucide-react';
import { EventProject, NavSection } from '../../types/trikuma';

interface TopBarProps {
  activeSection: NavSection;
  activeEvent: EventProject | undefined;
  events: EventProject[];
  onSelectEvent: (eventId: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  create: 'Create Event',
  plan: 'Event Plan',
  agents: 'Agent Workspace',
  settings: 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  activeEvent,
  events,
  onSelectEvent,
  onNavigate,
  onOpenMobileMenu,
}) => {
  const showEventContext = activeSection === 'plan' || activeSection === 'agents';

  return (
    <header className="h-[60px] shrink-0 bg-[#FAF5EF]/95 border-b border-[#38302B]/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-[#38302B] hover:bg-[#E8D8C8]/50 transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-[#6E625A] hover:text-[#38302B] transition-colors whitespace-nowrap shrink-0 hidden sm:inline"
          >
            Trikuma
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-[#8B5E46]/60 shrink-0 hidden sm:inline" />
          <span
            className={`whitespace-nowrap shrink-0 ${
              showEventContext && activeEvent
                ? 'text-[#6E625A]'
                : 'font-medium text-[#38302B]'
            }`}
          >
            {SECTION_LABELS[activeSection]}
          </span>
          {showEventContext && activeEvent && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-[#8B5E46]/60 shrink-0" />
              <label htmlFor="topbar-event-select" className="sr-only">
                Select event
              </label>
              <select
                id="topbar-event-select"
                value={activeEvent.id}
                onChange={(e) => onSelectEvent(e.target.value)}
                className="bg-transparent font-medium text-[#38302B] truncate max-w-[180px] sm:max-w-[260px] pr-2 py-1 rounded-md hover:bg-[#E8D8C8]/40 focus-visible:outline-2 focus-visible:outline-[#C9785D] cursor-pointer"
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {activeSection !== 'create' && (
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9785D] text-[#FFFDF9] text-sm font-medium hover:bg-[#B5654B] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Event</span>
          </button>
        )}
      </div>
    </header>
  );
};
