import React from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  FlaskConical,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { ActiveNavSection, GpqUser, WorkspaceMode } from '../../types/erp';

interface HeaderProps {
  activeSection: ActiveNavSection;
  activeUser: GpqUser;
  allUsers: GpqUser[];
  workspaceMode: WorkspaceMode;
  totalOrdersCount: number;
  totalBuyersCount: number;
  onSwitchUser: (userId: string) => void;
  sidebarOpen?: boolean;
  onOpenMobileMenu: () => void;
  onOpenUserProfile: () => void;
  onOpenNewOrder?: () => void;
  onOpenNewInspection?: () => void;
  onEnterDemoMode: () => void;
  onReturnToRealMode: () => void;
  onOpenDemoManager: () => void;
  demoOrderCount: number;
  liveOrderCount: number;
}

const SECTION_BREADCRUMBS: Record<ActiveNavSection, { parent: string; current: string }> = {
  'dashboard-order-tracker': { parent: 'Dashboard', current: '01. Order Tracker' },
  'dashboard-gpq-performance': {
    parent: 'Dashboard',
    current: '02. GPQ Performance Tracker',
  },
  'dashboard-monthly-card': {
    parent: 'Dashboard',
    current: '03. Monthly Performance Card',
  },
  'dashboard-production-history': {
    parent: 'Dashboard',
    current: '04. Production History',
  },
  'buyer-list': { parent: 'Operations', current: 'Buyer List & Follow-Up Sheets' },
  'inspection-entry': { parent: 'Operations', current: 'Inspection Entry & Records' },
  'readiness-rules': {
    parent: 'Admin Settings',
    current: 'Readiness Rule Configuration',
  },
  'user-profile': {
    parent: 'Administration',
    current: 'User Profiles & Data Recovery',
  },
};

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  activeUser,
  allUsers,
  workspaceMode,
  totalOrdersCount,
  totalBuyersCount,
  onSwitchUser,
  sidebarOpen = false,
  onOpenMobileMenu,
  onOpenUserProfile,
  onOpenNewOrder,
  onOpenNewInspection,
  onEnterDemoMode,
  onReturnToRealMode,
  onOpenDemoManager,
  demoOrderCount,
  liveOrderCount,
}) => {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const crumb = SECTION_BREADCRUMBS[activeSection];
  const isAdmin = activeUser.role === 'ADMIN_HEAD';
  const isDemo = workspaceMode === 'DEMO';

  return (
    <div className="sticky top-0 z-30 shrink-0">
      {/* Persistent Demo Environment Banner when in DEMO workspace */}
      {isDemo && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/40 bg-amber-950/75 px-4 py-2 text-xs text-amber-100 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <FlaskConical className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="font-bold tracking-wide text-amber-200 uppercase">
              Demo Environment Active
            </span>
            <span className="hidden text-amber-300/80 md:inline">
              · Isolated Sandbox ({totalOrdersCount} Demo Orders · {totalBuyersCount} Buyers · Real Production Data Untouched)
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenDemoManager}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-900/60 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition-colors hover:bg-amber-800/70 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Demo Data Management</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnToRealMode}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3 w-3" />
              <span>Return to Real Environment</span>
            </button>
          </div>
        </div>
      )}

      <header className="flex h-16 items-center justify-between gap-4 border-b border-[#1E2736] bg-[#0D121B]/95 px-4 backdrop-blur-sm sm:px-6">
        {/* Left: Sidebar Toggle + Breadcrumb + Record Origin Summary */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-expanded={sidebarOpen}
            aria-controls="workspace-navigation-sidebar"
            title={sidebarOpen ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
            aria-label={sidebarOpen ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              sidebarOpen
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-[#232E40] bg-[#131A26] text-slate-300 hover:border-[#324058] hover:bg-[#192232] hover:text-slate-100'
            }`}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4 shrink-0" />
            ) : (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            )}
            <span className="hidden sm:inline">Menu</span>
          </button>

          <img
            src="/assets/gpq-app-icon.png"
            alt="GPQ Portal"
            className="h-8 w-8 shrink-0 rounded-full object-contain"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">{crumb.parent}</span>
              <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-slate-100">{crumb.current}</h1>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
              {isDemo ? (
                <>
                  <span className="font-mono font-semibold text-amber-300">
                    DEMO WORKSPACE
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{totalOrdersCount} Demo Orders</span>
                </>
              ) : (
                <>
                  <span className="font-mono font-semibold text-emerald-400">
                    REAL DB
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{liveOrderCount} Live Orders</span>
                  {demoOrderCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{demoOrderCount} Seed Preview</span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Workspace Quick Toggle + User Profile Area + Primary Action */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          {!isDemo && isAdmin && (
            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                onClick={onOpenDemoManager}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#131A26] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-amber-500/40 hover:text-amber-200 whitespace-nowrap"
              >
                <FlaskConical className="h-3.5 w-3.5 text-amber-300" />
                <span>Demo Management</span>
              </button>

              <button
                type="button"
                onClick={onEnterDemoMode}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Enter Demo Environment</span>
              </button>
            </div>
          )}

          {activeSection === 'dashboard-order-tracker' && onOpenNewOrder && (
            <button
              type="button"
              onClick={onOpenNewOrder}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold tracking-wide text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>ADD NEW ORDER</span>
            </button>
          )}

          {activeSection === 'inspection-entry' && onOpenNewInspection && (
            <button
              type="button"
              onClick={onOpenNewInspection}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold tracking-wide text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>NEW INSPECTION</span>
            </button>
          )}

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex items-center gap-2.5 rounded-lg border border-[#232E40] bg-[#131A26] px-2.5 py-1.5 text-left transition-colors hover:border-[#324058] hover:bg-[#17202E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              {activeUser.avatarUrl ? (
                <img
                  src={activeUser.avatarUrl}
                  alt={activeUser.fullName}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-md object-cover border border-[#2D3B52]"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/15 text-xs font-semibold text-sky-300 border border-sky-500/30">
                  {activeUser.fullName
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)}
                </div>
              )}

              <div className="hidden text-left sm:block">
                <div className="text-xs font-semibold text-slate-100 whitespace-nowrap">
                  {activeUser.fullName}
                </div>
                <div className="text-[11px] text-slate-400 whitespace-nowrap">
                  {activeUser.role === 'ADMIN_HEAD' ? 'Department Head' : 'GPQ Member'} ·{' '}
                  {activeUser.employeeId}
                </div>
              </div>

              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#263244] bg-[#111824] p-2 shadow-2xl">
                <div className="border-b border-[#1E2736] px-3 py-2">
                  <div className="text-xs font-semibold text-slate-200">
                    Active Operator Session
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Switch account to test role-based permissions
                  </div>
                </div>

                <div className="max-h-60 space-y-0.5 overflow-y-auto py-1.5">
                  {allUsers
                    .filter((u) => u.status === 'Active')
                    .map((user) => {
                      const selected = user.id === activeUser.id;
                      return (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => {
                            onSwitchUser(user.id);
                            setMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            selected
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'text-slate-300 hover:bg-[#192334]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium">{user.fullName}</div>
                            <div className="text-[11px] text-slate-400">
                              {user.employeeId} ·{' '}
                              {user.role === 'ADMIN_HEAD' ? 'Admin / Head' : 'GPQ Member'}
                            </div>
                          </div>
                          {user.role === 'ADMIN_HEAD' ? (
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                          ) : (
                            <User className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          )}
                        </button>
                      );
                    })}
                </div>

                <div className="space-y-1 border-t border-[#1E2736] pt-1.5">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenDemoManager();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-amber-300 hover:bg-[#192334]"
                    >
                      <span>Demo Data Management →</span>
                      <FlaskConical className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenUserProfile();
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-sky-400 hover:bg-[#192334]"
                  >
                    Manage Profiles & Data Backup →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </div>
  );
};
