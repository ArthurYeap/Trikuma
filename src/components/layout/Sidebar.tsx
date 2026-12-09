import React from 'react';
import {
  CalendarRange,
  LayoutDashboard,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react';
import { AppSettings, NavSection } from '../../types/trikuma';
import { TrikumaMark } from '../ui/TrikumaMark';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  settings: AppSettings;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'create', label: 'Create Event', icon: PlusCircle },
  { id: 'plan', label: 'Event Plan', icon: CalendarRange },
  { id: 'agents', label: 'Agent Workspace', icon: Network },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  settings,
}) => {

  const renderNavList = (isCollapsed: boolean) => (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectSection(item.id);
              onCloseMobile();
            }}
            title={isCollapsed ? item.label : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] whitespace-nowrap ${
              isActive
                ? 'bg-[#E8D8C8]/70 text-[#38302B]'
                : 'text-[#6E625A] hover:bg-[#E8D8C8]/35 hover:text-[#38302B]'
            } ${isCollapsed ? 'justify-center px-2' : ''}`}
          >
            <Icon
              className={`w-[18px] h-[18px] shrink-0 ${
                isActive ? 'text-[#C9785D]' : 'text-[#8B5E46]'
              }`}
            />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </button>
        );
      })}
    </nav>
  );

  const renderProfile = (isCollapsed: boolean) => {
    if (isCollapsed) return null;
    return (
      <div className="p-3 border-t border-[#38302B]/10">
        <button
          type="button"
          onClick={() => {
            onSelectSection('settings');
            onCloseMobile();
          }}
          className="w-full flex items-center px-2.5 py-2 rounded-lg text-left hover:bg-[#E8D8C8]/35 transition-colors duration-150 cursor-pointer"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#38302B] truncate">
              {settings.plannerName}
            </p>
            <p className="text-xs text-[#6E625A] truncate">Event Planner</p>
          </div>
        </button>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#FFFDF9] border-r border-[#38302B]/10 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div
          className={`h-[60px] flex items-center border-b border-[#38302B]/10 px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectSection('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9785D] rounded-md"
          >
            <TrikumaMark className="w-7 h-7 shrink-0" />
            {!collapsed && (
              <span className="font-display text-lg font-semibold tracking-tight text-[#38302B] whitespace-nowrap">
                Trikuma
              </span>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-md text-[#6E625A] hover:text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="pt-3 px-3 flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-2 rounded-lg text-[#6E625A] hover:text-[#38302B] hover:bg-[#E8D8C8]/40 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNavList(collapsed)}

        {!collapsed && (
          <div className="px-5 py-3 text-xs text-[#8B5E46] border-t border-[#38302B]/8">
            Plan smarter. Celebrate better.
          </div>
        )}

        {renderProfile(collapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#38302B]/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#FFFDF9] border-r border-[#38302B]/15 flex flex-col h-full shadow-lg">
            <div className="h-[60px] flex items-center justify-between px-4 border-b border-[#38302B]/10">
              <div className="flex items-center gap-2.5">
                <TrikumaMark className="w-7 h-7 shrink-0" />
                <span className="font-display text-lg font-semibold tracking-tight text-[#38302B]">
                  Trikuma
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#6E625A] hover:text-[#38302B] hover:bg-[#E8D8C8]/40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavList(false)}
            <div className="px-5 py-3 text-xs text-[#8B5E46] border-t border-[#38302B]/8">
              Plan smarter. Celebrate better.
            </div>
            {renderProfile(false)}
          </aside>
        </div>
      )}
    </>
  );
};
