import React from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Factory,
  PanelLeftClose,
  SlidersHorizontal,
  UserCog,
} from 'lucide-react';
import { ActiveNavSection } from '../../types/erp';

interface SidebarProps {
  activeSection: ActiveNavSection;
  onSelectSection: (section: ActiveNavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    orders: number;
    buyers: number;
    inspections: number;
    gpqSubmissions?: number;
    monthlySnapshots?: number;
    productionHistory?: number;
    users: number;
    readinessRules?: number;
  };
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  counts,
}) => {
  const [dashboardExpanded, setDashboardExpanded] = React.useState(true);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const isDashboardActive = activeSection.startsWith('dashboard-');

  const handleNav = (section: ActiveNavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        id="workspace-navigation-sidebar"
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#1E2736] bg-[#0D121B] shadow-2xl transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        {/* Brand Lockup */}
        <div className="flex h-16 items-center justify-between border-b border-[#1E2736] px-5">
          <button
            type="button"
            onClick={() => handleNav('dashboard-order-tracker')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md"
          >
            <img
              src="/assets/gpq-app-icon.png"
              alt="GPQ Portal"
              className="h-9 w-9 shrink-0 rounded-full object-contain"
            />
            <div>
              <div className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap">
                GPQ - Portal
              </div>
              <div className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Garments Quality ERP
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            title="Collapse navigation sidebar"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            aria-label="Collapse navigation sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Main Navigation">
          <div className="px-2.5 pb-2 text-[11px] font-semibold tracking-wider text-slate-500">
            Workspace Modules
          </div>

          {/* 1. Dashboard Group */}
          <div>
            <button
              type="button"
              onClick={() => setDashboardExpanded((prev) => !prev)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isDashboardActive
                  ? 'bg-[#161F30] text-slate-100'
                  : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <BarChart3 className="h-4 w-4 shrink-0 text-sky-400" />
                <span>Dashboard</span>
              </span>
              {dashboardExpanded ? (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-500" />
              )}
            </button>

            {dashboardExpanded && (
              <div className="mt-1 space-y-0.5 pl-4">
                <button
                  type="button"
                  onClick={() => handleNav('dashboard-order-tracker')}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    activeSection === 'dashboard-order-tracker'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                      : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">01. Order Tracker</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {counts.orders}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNav('dashboard-gpq-performance')}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    activeSection === 'dashboard-gpq-performance'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                      : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Activity className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">02. GPQ Performance</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {counts.gpqSubmissions ?? 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNav('dashboard-monthly-card')}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    activeSection === 'dashboard-monthly-card'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                      : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">03. Monthly Card</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {counts.monthlySnapshots ?? counts.users}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNav('dashboard-production-history')}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    activeSection === 'dashboard-production-history'
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                      : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Factory className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">04. Production History</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {counts.productionHistory ?? 0}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* 2. Buyer List */}
          <button
            type="button"
            onClick={() => handleNav('buyer-list')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              activeSection === 'buyer-list'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Building2 className="h-4 w-4 shrink-0" />
              <span>Buyer List</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {counts.buyers}
            </span>
          </button>

          {/* 3. Inspection Entry */}
          <button
            type="button"
            onClick={() => handleNav('inspection-entry')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              activeSection === 'inspection-entry'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <ClipboardCheck className="h-4 w-4 shrink-0" />
              <span>Inspection Entry</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {counts.inspections}
            </span>
          </button>

          {/* 4. Admin Settings: Readiness Rule Configuration */}
          <button
            type="button"
            onClick={() => handleNav('readiness-rules')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              activeSection === 'readiness-rules'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>Readiness Rules</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {counts.readinessRules ?? 0}
            </span>
          </button>

          {/* 6. User Profile & Data Storage */}
          <button
            type="button"
            onClick={() => handleNav('user-profile')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              activeSection === 'user-profile'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
                : 'text-slate-400 hover:bg-[#141C2A] hover:text-slate-200 border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <UserCog className="h-4 w-4 shrink-0" />
              <span>User Profile</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-400">
              {counts.users}
            </span>
          </button>
        </nav>

        {/* Bottom Storage Architecture Summary */}
        <div className="border-t border-[#1E2736] px-4 py-3.5 text-xs text-slate-400">
          <div className="font-medium text-slate-300">Local Auto-Save Active</div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Portable schema · Backup ready
          </div>
        </div>
      </aside>
    </>
  );
};
