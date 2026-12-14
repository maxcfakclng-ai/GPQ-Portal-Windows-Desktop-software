import React from 'react';
import {
  Activity,
  Calendar,
  FilterX,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  GpqActivityCategoryType,
  GpqDailySubmission,
  GpqSampleTypeCategory,
  GpqTestCategory,
  GpqUser,
  PortalDatabase,
} from '../../types/erp';
import { formatNumber } from '../../utils/calculations';
import {
  computeGpqPerformanceAnalytics,
  DateRangePreset,
  GpqDailySubmissionPayload,
  GpqDashboardFilters,
} from '../../utils/gpqPerformanceEngine';
import { GpqActivityHistoryView } from './GpqActivityHistoryView';
import { GpqCategoryManagerModal } from './GpqCategoryManagerModal';
import { GpqDailyActivityFormModal } from './GpqDailyActivityFormModal';
import { GpqLeaveAbsentTable } from './GpqLeaveAbsentTable';
import {
  PersonMetricBarChart,
  PersonPieChart,
} from './GpqPerformanceCharts';

interface GpqPerformanceDashboardProps {
  db: PortalDatabase;
  activeUser: GpqUser;
  onSubmitDailyActivity: (
    payload: GpqDailySubmissionPayload
  ) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
  onCreateCategory: (
    kind: 'sampleTypes' | 'testCategories',
    name: string
  ) => { ok: boolean; error?: string };
  onRenameCategory: (
    kind: 'sampleTypes' | 'testCategories',
    id: string,
    newName: string
  ) => { ok: boolean; error?: string };
  onMoveCategory: (
    kind: 'sampleTypes' | 'testCategories',
    id: string,
    direction: 'up' | 'down'
  ) => void;
  onToggleCategoryActive: (
    kind: 'sampleTypes' | 'testCategories',
    id: string
  ) => void;
}

const DATE_PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'previous_month', label: 'Previous Month' },
  { value: 'custom', label: 'Custom Range' },
  { value: 'all', label: 'All Time' },
];

const ACTIVITY_TYPE_OPTIONS: Array<{
  value: '' | GpqActivityCategoryType;
  label: string;
}> = [
  { value: '', label: 'All Activity Types' },
  { value: 'GPQ_INLINE', label: 'GPQ Inline Inspection' },
  { value: 'PRE_FINAL', label: 'Pre-Final Inspection' },
  { value: 'FINAL', label: 'Final Inspection' },
  { value: 'PP_MEETING', label: 'PP Meeting' },
  { value: 'SAMPLE_CHECK', label: 'Sample Checking' },
  { value: 'TEST_GARMENT_CHECK', label: 'Test Garment Checking' },
  { value: 'AWARENESS_POST', label: 'Awareness Post' },
  { value: 'OUTSIDE_WORK', label: 'Official Outside Work' },
];

type SectionFocus = 'all' | 'analytics' | 'leave' | 'history';

export const GpqPerformanceDashboard: React.FC<GpqPerformanceDashboardProps> = ({
  db,
  activeUser,
  onSubmitDailyActivity,
  onCreateCategory,
  onRenameCategory,
  onMoveCategory,
  onToggleCategoryActive,
}) => {
  const isAdmin = activeUser.role === 'ADMIN_HEAD';

  const [filters, setFilters] = React.useState<GpqDashboardFilters>({
    gpqUserId: '',
    datePreset: 'this_month',
    customStartDate: '',
    customEndDate: '',
    buyerId: '',
    activityType: '',
  });
  const [sectionFocus, setSectionFocus] = React.useState<SectionFocus>('all');

  const [formModalOpen, setFormModalOpen] = React.useState(false);
  const [editingSubmission, setEditingSubmission] =
    React.useState<GpqDailySubmission | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = React.useState(false);
  const [categoryInitialTab, setCategoryInitialTab] = React.useState<
    'sampleTypes' | 'testCategories'
  >('sampleTypes');

  const analytics = React.useMemo(
    () => computeGpqPerformanceAnalytics(db, filters),
    [db, filters]
  );

  const hasCustomFilters = Boolean(
    filters.gpqUserId ||
      filters.datePreset !== 'this_month' ||
      filters.buyerId ||
      filters.activityType
  );

  const ownDrafts = React.useMemo(
    () =>
      db.gpqDailySubmissions.filter(
        (s) => s.submissionStatus === 'DRAFT' && s.gpqUserId === activeUser.id
      ),
    [db.gpqDailySubmissions, activeUser.id]
  );

  const k = analytics.kpis;
  const rows = analytics.personRows;

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            02. GPQ Performance Tracker
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Centralized GPQ daily activity entry, attendance &amp; leave log, inspection throughput, and person-wise analytics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setCategoryInitialTab('sampleTypes');
                setCategoryModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#131A26] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Sample &amp; Test Categories</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingSubmission(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>+ Add Daily Activity</span>
          </button>
        </div>
      </div>

      {/* Draft Reminder Strip (when active user has unfinished drafts) */}
      {ownDrafts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
          <span>
            You have <strong>{ownDrafts.length}</strong> saved draft daily activity entry(s) not yet counted in completed performance reports.
          </span>
          <button
            type="button"
            onClick={() => {
              setEditingSubmission(ownDrafts[0]);
              setFormModalOpen(true);
            }}
            className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/30 whitespace-nowrap"
          >
            Resume Latest Draft ({ownDrafts[0].activityDate})
          </button>
        </div>
      )}

      {/* Combined Filter Bar */}
      <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E2736]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-sky-400" />
            <span>Combined Performance Filters</span>
            <span className="font-mono text-[11px] font-normal text-slate-400">
              ({analytics.dateWindow.label}
              {analytics.dateWindow.startDate
                ? `: ${analytics.dateWindow.startDate} → ${
                    analytics.dateWindow.endDate || '...'
                  }`
                : ''}
              )
            </span>
          </div>

          {hasCustomFilters && (
            <button
              type="button"
              onClick={() =>
                setFilters({
                  gpqUserId: '',
                  datePreset: 'this_month',
                  customStartDate: '',
                  customEndDate: '',
                  buyerId: '',
                  activityType: '',
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#0D131E] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
            >
              <FilterX className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-[11px] font-medium text-slate-400">
              GPQ Member / Person
            </label>
            <select
              value={filters.gpqUserId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, gpqUserId: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All GPQ Members ({db.users.length})</option>
              {db.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.employeeId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400">
              Date Range / Duration
            </label>
            <select
              value={filters.datePreset}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  datePreset: e.target.value as DateRangePreset,
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400">
              Buyer
            </label>
            <select
              value={filters.buyerId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, buyerId: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Buyers ({db.buyers.length})</option>
              {db.buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.buyerName} ({b.buyerCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400">
              Activity Type
            </label>
            <select
              value={filters.activityType}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  activityType: e.target.value as '' | GpqActivityCategoryType,
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              {ACTIVITY_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filters.datePreset === 'custom' && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#1E2736] pt-3 sm:grid-cols-2 lg:max-w-lg">
            <div>
              <label className="block text-[11px] font-medium text-slate-400">
                From Date
              </label>
              <input
                type="date"
                value={filters.customStartDate}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    customStartDate: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400">
                To Date
              </label>
              <input
                type="date"
                value={filters.customEndDate}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    customEndDate: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>
        )}
      </section>

      {/* Tracked Volume Floating Summary + KPI Strip */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-sky-500/30 bg-[#131A26] p-5 xl:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Tracked Volume Summary
              </span>
              <Activity className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-mono text-3xl font-bold text-slate-100 tabular-nums">
              {formatNumber(k.trackedVolumeTotal)}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Completed GPQ inspections, meetings, awareness &amp; logged tasks
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#1E2736] pt-3 text-xs">
            <div className="rounded-lg bg-[#0D131E] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Garments Checked</div>
              <div className="font-mono font-semibold text-slate-100 tabular-nums">
                {formatNumber(k.totalGarmentsChecked)} pcs
              </div>
            </div>
            <div className="rounded-lg bg-[#0D131E] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Defects Found</div>
              <div className="font-mono font-semibold text-amber-300 tabular-nums">
                {formatNumber(k.totalDefectsFound)} pcs
              </div>
            </div>
            <div className="rounded-lg bg-[#0D131E] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Samples Checked</div>
              <div className="font-mono font-semibold text-slate-100 tabular-nums">
                {formatNumber(k.totalSamplesChecked)} pcs
              </div>
            </div>
            <div className="rounded-lg bg-[#0D131E] px-2.5 py-2">
              <div className="text-[10px] text-slate-400">Test Garments</div>
              <div className="font-mono font-semibold text-slate-100 tabular-nums">
                {formatNumber(k.totalTestGarmentsChecked)} pcs
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:col-span-8">
          {[
            {
              label: 'Active GPQ Members',
              value: formatNumber(k.totalGpqMembers),
              sub: `${db.users.length} total accounts`,
              tone: 'text-slate-100',
            },
            {
              label: 'Orders Allocated',
              value: formatNumber(k.totalOrdersAllocated),
              sub: `${formatNumber(k.totalOrdersAllocatedInPeriod)} created in range`,
              tone: 'text-sky-300',
            },
            {
              label: 'GPQ Inline Conducted',
              value: formatNumber(k.totalInlineConducted),
              sub: `${formatNumber(k.totalInlinePassed)} Pass · ${formatNumber(
                k.totalInlineFailed
              )} Fail`,
              tone: 'text-sky-300',
            },
            {
              label: 'Pre-Final Conducted',
              value: formatNumber(k.totalPreFinalConducted),
              sub: 'Synced to Follow-Up',
              tone: 'text-emerald-300',
            },
            {
              label: 'Final Conducted',
              value: formatNumber(k.totalFinalConducted),
              sub: 'Synced to Follow-Up',
              tone: 'text-emerald-300',
            },
            {
              label: 'PP Meetings',
              value: formatNumber(k.totalPpMeetings),
              sub: 'Submitted sessions',
              tone: 'text-slate-100',
            },
            {
              label: 'Awareness Posts',
              value: formatNumber(k.totalAwarenessPosts),
              sub: 'Quality briefings',
              tone: 'text-slate-100',
            },
            {
              label: 'Leave / Absent Days',
              value: `${formatNumber(k.totalLeaveDays)} / ${formatNumber(
                k.totalAbsentDays
              )}`,
              sub: 'Unique person-dates',
              tone:
                k.totalAbsentDays > 0
                  ? 'text-red-300'
                  : k.totalLeaveDays > 0
                  ? 'text-amber-300'
                  : 'text-slate-100',
            },
          ].map((tile) => (
            <div
              key={tile.label}
              className="flex flex-col justify-between rounded-xl border border-[#232E40] bg-[#131A26] p-4"
            >
              <div className="text-[11px] font-medium text-slate-400">
                {tile.label}
              </div>
              <div
                className={`mt-2 font-mono text-2xl font-bold tabular-nums ${tile.tone}`}
              >
                {tile.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{tile.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section Focus Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#1E2736] pb-3">
        {(
          [
            { id: 'all', label: 'All Tracker Sections' },
            { id: 'analytics', label: 'Performance Charts (B–J)' },
            {
              id: 'leave',
              label: `Leave & Absent Report (${analytics.leaveAbsentRecords.length})`,
            },
            {
              id: 'history',
              label: `Activity History (${db.gpqDailySubmissions.length})`,
            },
          ] as Array<{ id: SectionFocus; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSectionFocus(tab.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              sectionFocus === tab.id
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-[#232E40] bg-[#131A26] text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Performance Charts B–J */}
      {(sectionFocus === 'all' || sectionFocus === 'analytics') && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {/* B. Person-Wise Orders Allocated */}
          <PersonMetricBarChart
            title="B. Person-Wise Orders Allocated"
            subtitle="Assigned buyer owner total vs created in period"
            unitLabel="orders"
            primaryColor="#38BDF8"
            secondaryColor="#10B981"
            primarySeriesLabel="Total Allocated"
            secondarySeriesLabel="In Period"
            barMode="comparison"
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.allocatedOrdersTotal,
              secondaryValue: r.allocatedOrdersInPeriod,
            }))}
          />

          {/* C. Person-Wise Inline Conducted */}
          <PersonMetricBarChart
            title="C. Person-Wise GPQ Inline Conducted"
            subtitle="Personal GPQ inline inspections only (excludes Buyer QC Inline)"
            unitLabel="checks"
            primaryColor="#38BDF8"
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.inlineConducted,
              footnote: `${r.inlinePassed}P / ${r.inlineFailed}F`,
            }))}
          />

          {/* D. Person-Wise Pre-Final Conducted */}
          <PersonMetricBarChart
            title="D. Person-Wise Pre-Final Conducted"
            subtitle="Pre-Final inspection submissions synced to Buyer Follow-Up Sheet"
            unitLabel="inspections"
            primaryColor="#10B981"
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.preFinalConducted,
              footnote:
                r.preFinalConducted > 0
                  ? `${r.preFinalPass}P / ${r.preFinalFail}F`
                  : undefined,
            }))}
          />

          {/* E. Person-Wise Final Conducted */}
          <PersonMetricBarChart
            title="E. Person-Wise Final Conducted"
            subtitle="Final inspection submissions synced to Buyer Follow-Up Sheet"
            unitLabel="inspections"
            primaryColor="#2DD4BF"
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.finalConducted,
              footnote:
                r.finalConducted > 0
                  ? `${r.finalPass}P / ${r.finalFail}F`
                  : undefined,
            }))}
          />

          {/* F. Person-Wise Inline Failed (Pie Chart) */}
          <PersonPieChart
            title="F. Person-Wise GPQ Inline Failed"
            subtitle="Distribution of GPQ Inline failures across team members"
            unitLabel="failed"
            centerLabel="INLINE FAIL"
            summaryBanner={`${formatNumber(k.totalInlinePassed)} Pass · ${formatNumber(
              k.totalInlineFailed
            )} Fail`}
            emptyMessage="No GPQ Inline failures recorded in the current filter."
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.inlineFailed,
              extraText: `of ${r.inlineConducted}`,
            }))}
          />

          {/* H. Person-Wise Defects Found Quantity (Pie Chart) */}
          <PersonPieChart
            title="H. Person-Wise Defects Found Quantity"
            subtitle="Actual defect pieces found in GPQ Inline inspections"
            unitLabel="defects"
            centerLabel="DEFECTS"
            summaryBanner={`${formatNumber(k.totalGarmentsChecked)} pcs checked`}
            emptyMessage="No defects logged in GPQ Inline inspections for the selected filter."
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.defectsFound,
            }))}
          />

          {/* G. Person-Wise Garments Checked Quantity */}
          <PersonMetricBarChart
            title="G. Person-Wise Garments Checked Quantity"
            subtitle="Total garments inspected in GPQ Inline activities"
            unitLabel="pcs"
            primaryColor="#818CF8"
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.garmentsChecked,
            }))}
          />

          {/* I. Person-Wise Awareness Posts */}
          <PersonMetricBarChart
            title="I. Person-Wise Awareness Posts"
            subtitle="Quality awareness briefings & floor posts logged"
            unitLabel="posts"
            primaryColor="#A78BFA"
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.awarenessPosts,
            }))}
          />

          {/* J. Person-Wise Leave & Absence */}
          <PersonMetricBarChart
            title="J. Person-Wise Leave & Absence"
            subtitle="Unique person-date Leave vs Absent days"
            unitLabel="days"
            primaryColor="#F59E0B"
            secondaryColor="#EF4444"
            primarySeriesLabel="Leave"
            secondarySeriesLabel="Absent"
            emptyMessage="No Leave or Absent days recorded in the selected date range."
            data={rows.map((r) => ({
              id: r.gpqUserId,
              label: r.gpqName,
              subLabel: r.employeeId,
              value: r.leaveDays,
              secondaryValue: r.absentDays,
            }))}
          />
        </div>
      )}

      {/* K. GPQ Leave / Absent Excel-Style Report */}
      {(sectionFocus === 'all' || sectionFocus === 'leave') && (
        <GpqLeaveAbsentTable
          records={analytics.leaveAbsentRecords}
          dateWindowLabel={analytics.dateWindow.label}
        />
      )}

      {/* Section 7: Activity History & Submission Drilldown */}
      {(sectionFocus === 'all' || sectionFocus === 'history') && (
        <GpqActivityHistoryView
          activeUser={activeUser}
          submissions={db.gpqDailySubmissions}
          attendanceRecords={db.gpqAttendanceRecords}
          entries={db.gpqActivityEntries}
          filters={filters}
          onEditSubmission={(sub) => {
            setEditingSubmission(sub);
            setFormModalOpen(true);
          }}
        />
      )}

      {/* Daily Activity Entry Form Modal */}
      <GpqDailyActivityFormModal
        open={formModalOpen}
        activeUser={activeUser}
        users={db.users}
        buyers={db.buyers}
        orders={db.orders}
        sampleTypes={db.gpqSampleTypes as GpqSampleTypeCategory[]}
        testCategories={db.gpqTestCategories as GpqTestCategory[]}
        existingSubmissions={db.gpqDailySubmissions}
        existingAttendance={db.gpqAttendanceRecords}
        existingEntries={db.gpqActivityEntries}
        editingSubmission={editingSubmission}
        portalDbSnapshot={db}
        onClose={() => {
          setFormModalOpen(false);
          setEditingSubmission(null);
        }}
        onOpenCategoryManager={(tab) => {
          setCategoryInitialTab(tab);
          setCategoryModalOpen(true);
        }}
        onSubmitTransaction={onSubmitDailyActivity}
      />

      {/* Admin Sample & Test Category Manager Modal */}
      <GpqCategoryManagerModal
        open={categoryModalOpen}
        isAdmin={isAdmin}
        initialTab={categoryInitialTab}
        sampleTypes={db.gpqSampleTypes}
        testCategories={db.gpqTestCategories}
        onClose={() => setCategoryModalOpen(false)}
        onCreateCategory={onCreateCategory}
        onRenameCategory={onRenameCategory}
        onMoveCategory={onMoveCategory}
        onToggleCategoryActive={onToggleCategoryActive}
      />
    </div>
  );
};
