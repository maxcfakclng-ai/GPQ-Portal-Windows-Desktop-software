import React from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  GpqUser,
  MonthlyRecognitionRule,
  MonthlyScoringConfig,
  PortalDatabase,
} from '../../types/erp';
import { formatNumber } from '../../utils/calculations';
import {
  computeDepartmentMonthlyOverview,
  computeMonthlyMemberPassport,
  getMonthDateBounds,
  getNextMonth,
  getPreviousMonth,
  MONTH_NAMES,
} from '../../utils/monthlyPerformanceEngine';
import { MonthlyAdminSettingsModal } from './MonthlyAdminSettingsModal';
import { MonthlyPassportReport } from './MonthlyPassportReport';

interface MonthlyPerformanceDashboardProps {
  db: PortalDatabase;
  activeUser: GpqUser;
  onSaveScoringConfig: (nextConfig: MonthlyScoringConfig) => {
    ok: boolean;
    error?: string;
  };
  onSaveCalendarSetting: (setting: {
    year: number;
    month: number;
    workingDays: number;
    countOfficialOutsideWorkAsPresent: boolean;
    countApprovedLeaveAsExcused: boolean;
    notes: string;
  }) => void;
  onSaveRecognitionRules: (rules: MonthlyRecognitionRule[]) => void;
  onSaveManagerReview: (input: {
    gpqUserId: string;
    year: number;
    month: number;
    keyAchievements: string;
    areasForImprovement: string;
    managerComments: string;
    nextMonthFocus: string;
    nextMonthTarget: string;
    recognitionNote: string;
  }) => void;
  onFinalizeSnapshot: (params: {
    gpqUserId: string;
    year: number;
    month: number;
    closingNotes: string;
  }) => void;
  onReviseSnapshot: (params: {
    gpqUserId: string;
    year: number;
    month: number;
    reason: string;
  }) => void;
}

export const MonthlyPerformanceDashboard: React.FC<
  MonthlyPerformanceDashboardProps
> = ({
  db,
  activeUser,
  onSaveScoringConfig,
  onSaveCalendarSetting,
  onSaveRecognitionRules,
  onSaveManagerReview,
  onFinalizeSnapshot,
  onReviseSnapshot,
}) => {
  const isAdmin = activeUser.role === 'ADMIN_HEAD';
  const now = React.useMemo(() => new Date(), []);

  // Draft selectors + committed card selection (Generate / View Monthly Card button commits or updates smoothly)
  const [selectedUserId, setSelectedUserId] = React.useState<string>(
    activeUser.id
  );
  const [selectedMonth, setSelectedMonth] = React.useState<number>(
    now.getMonth() + 1
  );
  const [selectedYear, setSelectedYear] = React.useState<number>(
    now.getFullYear()
  );
  const [selectedBuyerId, setSelectedBuyerId] = React.useState<string>('');

  const [activeCardQuery, setActiveCardQuery] = React.useState<{
    gpqUserId: string;
    year: number;
    month: number;
    buyerId: string;
  }>({
    gpqUserId: activeUser.id,
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    buyerId: '',
  });

  const [viewMode, setViewMode] = React.useState<
    'passport' | 'department-overview'
  >('passport');
  const [adminModalOpen, setAdminModalOpen] = React.useState(false);
  const [adminModalTab, setAdminModalTab] = React.useState<
    'scoring' | 'calendar' | 'recognition'
  >('scoring');

  // Strict RBAC guard: GPQ_MEMBER can ONLY view their own card
  React.useEffect(() => {
    if (!isAdmin) {
      setSelectedUserId(activeUser.id);
      setActiveCardQuery((prev) => ({ ...prev, gpqUserId: activeUser.id }));
      setViewMode('passport');
    }
  }, [isAdmin, activeUser.id]);

  const selectedMemberObj =
    db.users.find((u) => u.id === selectedUserId) || activeUser;

  const yearOptions = React.useMemo(() => {
    const currY = now.getFullYear();
    const years = new Set<number>([currY - 1, currY, currY + 1]);
    for (const s of db.gpqDailySubmissions) {
      const y = Number(s.activityDate.slice(0, 4));
      if (y >= 2020 && y <= 2035) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [now, db.gpqDailySubmissions]);

  const handleGenerateViewCard = () => {
    const targetUserId = isAdmin ? selectedUserId : activeUser.id;
    setActiveCardQuery({
      gpqUserId: targetUserId,
      year: selectedYear,
      month: selectedMonth,
      buyerId: selectedBuyerId,
    });
    setViewMode('passport');
  };

  const handleStepMonth = (dir: -1 | 1) => {
    const next =
      dir === -1
        ? getPreviousMonth(selectedYear, selectedMonth)
        : getNextMonth(selectedYear, selectedMonth);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
    setActiveCardQuery((prev) => ({
      ...prev,
      year: next.year,
      month: next.month,
    }));
  };

  const activePassport = React.useMemo(
    () => computeMonthlyMemberPassport(db, activeCardQuery),
    [db, activeCardQuery]
  );

  const departmentOverview = React.useMemo(() => {
    if (!isAdmin) return null;
    return computeDepartmentMonthlyOverview(
      db,
      activeCardQuery.year,
      activeCardQuery.month,
      activeCardQuery.buyerId
    );
  }, [db, isAdmin, activeCardQuery.year, activeCardQuery.month, activeCardQuery.buyerId]);

  const showAdminRanking = Boolean(
    isAdmin &&
      db.monthlyScoringConfig.approved &&
      db.monthlyScoringConfig.enableAdminRanking
  );

  const rankedRows = React.useMemo(() => {
    if (!departmentOverview) return [];
    const rows = [...departmentOverview.memberRows];
    if (showAdminRanking) {
      rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    }
    return rows;
  }, [departmentOverview, showAdminRanking]);

  const boundsLabel = getMonthDateBounds(
    activeCardQuery.year,
    activeCardQuery.month
  ).label;

  return (
    <div className="space-y-5">
      {/* Page Title & Governance Controls */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            03. Monthly Performance Card
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            GPQ Monthly Performance Passport · Individual monthly productivity, quality, attendance, trends, and manager review
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <div className="flex items-center rounded-lg border border-[#232E40] bg-[#0D131F] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('passport')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    viewMode === 'passport'
                      ? 'bg-[#172133] text-slate-100 border border-[#2C3A52]'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Individual Passport
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('department-overview')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    viewMode === 'department-overview'
                      ? 'bg-[#172133] text-[#EAB308] border border-[#D4AF37]/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Department Overview
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAdminModalTab('scoring');
                  setAdminModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#131A26] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-[#D4AF37]/50 hover:text-[#EAB308] whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Scoring, Calendar &amp; Rules</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* SECTION 3: MONTHLY PERFORMANCE CARD SELECTION INTERFACE */}
      <section className="no-print rounded-xl border border-[#232E40] bg-[#111826] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          {/* 1. GPQ Member Selector */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-medium text-slate-400">
              GPQ Member
            </label>
            <select
              disabled={!isAdmin}
              value={selectedUserId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedUserId(nextId);
                setActiveCardQuery((prev) => ({ ...prev, gpqUserId: nextId }));
              }}
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 disabled:cursor-not-allowed disabled:opacity-75 focus:border-[#D4AF37] focus:outline-none"
            >
              {(isAdmin
                ? db.users
                : db.users.filter((u) => u.id === activeUser.id)
              ).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.status})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Employee ID */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-slate-400">
              Employee ID
            </label>
            <input
              type="text"
              readOnly
              value={selectedMemberObj.employeeId}
              className="mt-1 w-full cursor-not-allowed rounded-lg border border-[#1E2736] bg-[#0D131F] px-3 py-2 font-mono text-xs text-slate-300"
            />
          </div>

          {/* 3. Month Selector + Prev/Next */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-slate-400">
              Reporting Month
            </label>
            <div className="mt-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                title="Previous Month"
                aria-label="Previous Month"
                className="rounded-lg border border-[#283549] bg-[#0B0F17] p-2 text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <select
                value={selectedMonth}
                onChange={(e) => {
                  const nextMonth = Number(e.target.value);
                  setSelectedMonth(nextMonth);
                  setActiveCardQuery((prev) => ({ ...prev, month: nextMonth }));
                }}
                className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-[#D4AF37] focus:outline-none"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                title="Next Month"
                aria-label="Next Month"
                className="rounded-lg border border-[#283549] bg-[#0B0F17] p-2 text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 4. Year Selector */}
          <div className="lg:col-span-1">
            <label className="block text-[11px] font-medium text-slate-400">
              Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                const nextYear = Number(e.target.value);
                setSelectedYear(nextYear);
                setActiveCardQuery((prev) => ({ ...prev, year: nextYear }));
              }}
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-[#D4AF37] focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Buyer Filter */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-slate-400">
              Buyer Filter
            </label>
            <select
              value={selectedBuyerId}
              onChange={(e) => {
                const nextBuyerId = e.target.value;
                setSelectedBuyerId(nextBuyerId);
                setActiveCardQuery((prev) => ({ ...prev, buyerId: nextBuyerId }));
              }}
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="">All Buyers</option>
              {db.buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.buyerName} ({b.buyerCode})
                </option>
              ))}
            </select>
          </div>

          {/* 6. Generate / View Monthly Card */}
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={handleGenerateViewCard}
              className="w-full rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-[#E5C158] whitespace-nowrap"
            >
              Generate / View Monthly Card
            </button>
          </div>
        </div>

      </section>

      {/* MAIN VIEW: DEPARTMENT OVERVIEW OR INDIVIDUAL PASSPORT */}
      {isAdmin && viewMode === 'department-overview' && departmentOverview ? (
        <div className="space-y-5">
          <section className="rounded-xl border border-[#263244] bg-[#111826] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Department Management Overview — {boundsLabel}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Cross-team monthly activity, inspection pass quality, attendance, and MoM delta (visible strictly to Department Head / Admin)
                </p>
              </div>
              {showAdminRanking && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EAB308]">
                  <Award className="h-3.5 w-3.5" />
                  Admin Ranking Enabled
                </span>
              )}
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg border border-[#1E2736]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#0D131F] text-[11px] font-semibold text-slate-300">
                  <tr className="border-b border-[#1E2736]">
                    {showAdminRanking && <th className="px-3 py-2.5">Rank</th>}
                    <th className="px-3 py-2.5">GPQ Member</th>
                    <th className="px-3 py-2.5 text-right">Sessions</th>
                    <th className="px-3 py-2.5 text-right">Inline (P/F)</th>
                    <th className="px-3 py-2.5 text-right">Pre-Final / Final</th>
                    <th className="px-3 py-2.5 text-right">Pass Rate</th>
                    <th className="px-3 py-2.5 text-right">Garments</th>
                    <th className="px-3 py-2.5 text-right">Defects</th>
                    <th className="px-3 py-2.5 text-right">Present / Out / L / A</th>
                    <th className="px-3 py-2.5 text-right">MoM Trend</th>
                    <th className="px-3 py-2.5 text-right">Score</th>
                    <th className="px-3 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
                  {rankedRows.map((row, idx) => {
                    const m = row.passport.metrics;
                    return (
                      <tr
                        key={row.user.id}
                        onClick={() => {
                          setSelectedUserId(row.user.id);
                          setActiveCardQuery((prev) => ({
                            ...prev,
                            gpqUserId: row.user.id,
                          }));
                          setViewMode('passport');
                        }}
                        className="cursor-pointer hover:bg-[#162032]"
                      >
                        {showAdminRanking && (
                          <td className="px-3 py-2.5 font-mono font-bold text-[#EAB308]">
                            #{idx + 1}
                          </td>
                        )}
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-sky-300">
                            {row.user.fullName}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {row.user.employeeId}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-100">
                          {formatNumber(m.totalActivitySessions)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {m.inlineConducted} ({m.inlinePassed}/{m.inlineFailed})
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {m.preFinalConducted} / {m.finalConducted}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-400">
                          {row.combinedPassRate !== null
                            ? `${row.combinedPassRate}%`
                            : 'N/A'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {formatNumber(m.inlineGarmentsChecked)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#EAB308]">
                          {formatNumber(m.totalDefectsFound)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                          {m.presentDays} / {m.officialOutsideWorkDays} /{' '}
                          {m.leaveDays} / {m.absentDays}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {row.momDeltaPct !== null
                            ? `${row.momDeltaPct > 0 ? '+' : ''}${row.momDeltaPct}%`
                            : 'N/A'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#EAB308]">
                          {row.score !== null ? `${row.score.toFixed(1)}` : 'N/C'}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {row.passport.isFinalized ? (
                            <span className="font-medium text-[#EAB308]">
                              Finalized
                            </span>
                          ) : (
                            <span className="text-sky-400">Live</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Buyer-Wise Workload Distribution across Team */}
          <section className="rounded-xl border border-[#263244] bg-[#111826] p-5">
            <div className="border-b border-[#1E2736] pb-3">
              <h3 className="text-sm font-semibold text-slate-100">
                Buyer-Wise Team Workload Distribution — {boundsLabel}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Aggregated monthly inspection &amp; PP meeting workload grouped strictly by Buyer ID
              </p>
            </div>
            <div className="mt-4 overflow-x-auto rounded-lg border border-[#1E2736]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#0D131F] text-[11px] font-semibold text-slate-300">
                  <tr className="border-b border-[#1E2736]">
                    <th className="px-3.5 py-2.5">Buyer</th>
                    <th className="px-3.5 py-2.5 text-right">Distinct Order Entries</th>
                    <th className="px-3.5 py-2.5 text-right">Inspections</th>
                    <th className="px-3.5 py-2.5 text-right">PP Meetings</th>
                    <th className="px-3.5 py-2.5">Contributing GPQ Members</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
                  {departmentOverview.buyerWorkloadMatrix.map((bw) => (
                    <tr key={bw.buyer.id}>
                      <td className="px-3.5 py-2.5 font-medium text-slate-100">
                        {bw.buyer.buyerName}{' '}
                        <span className="font-mono text-[10px] text-slate-400">
                          ({bw.buyer.buyerCode})
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(bw.totalDistinctOrders)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(bw.totalInspections)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(bw.totalPpMeetings)}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-300">
                        {bw.contributors.length === 0 ? (
                          <span className="text-slate-500">No buyer-tagged entries</span>
                        ) : (
                          bw.contributors
                            .map((c) => `${c.fullName} (${c.actions})`)
                            .join(' · ')
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : activePassport ? (
        <MonthlyPassportReport
          passport={activePassport}
          activeUser={activeUser}
          onSaveManagerReview={onSaveManagerReview}
          onFinalizeSnapshot={(closingNotes) =>
            onFinalizeSnapshot({
              gpqUserId: activeCardQuery.gpqUserId,
              year: activeCardQuery.year,
              month: activeCardQuery.month,
              closingNotes,
            })
          }
          onReviseSnapshot={(reason) =>
            onReviseSnapshot({
              gpqUserId: activeCardQuery.gpqUserId,
              year: activeCardQuery.year,
              month: activeCardQuery.month,
              reason,
            })
          }
        />
      ) : (
        <div className="rounded-xl border border-[#232E40] bg-[#111826] p-8 text-center text-xs text-slate-400">
          Select a GPQ Member and Reporting Month to view the Monthly Performance Passport.
        </div>
      )}

      {/* Admin Governance Modal */}
      {isAdmin && (
        <MonthlyAdminSettingsModal
          open={adminModalOpen}
          initialTab={adminModalTab}
          selectedYear={activeCardQuery.year}
          selectedMonth={activeCardQuery.month}
          scoringConfig={db.monthlyScoringConfig}
          calendarSettings={db.monthlyCalendarSettings}
          recognitionRules={db.monthlyRecognitionRules}
          onClose={() => setAdminModalOpen(false)}
          onSaveScoringConfig={onSaveScoringConfig}
          onSaveCalendarSetting={onSaveCalendarSetting}
          onSaveRecognitionRules={onSaveRecognitionRules}
        />
      )}
    </div>
  );
};
