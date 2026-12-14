import React from 'react';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  Lock,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import {
  GpqUser,
  MonthlyManagerReview,
} from '../../types/erp';
import { formatDateShort, formatNumber } from '../../utils/calculations';
import {
  MonthlyBuyerContributionRow,
  MonthlyPassportResult,
} from '../../utils/monthlyPerformanceEngine';
import {
  AttendanceDetailModal,
  BuyerDrilldownModal,
  MonthlyClosingModal,
  ScoreBreakdownModal,
} from './MonthlyCardModals';
import { MonthlyTrendChart } from './MonthlyTrendChart';

interface MonthlyPassportReportProps {
  passport: MonthlyPassportResult;
  activeUser: GpqUser;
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
  onFinalizeSnapshot: (closingNotes: string) => void;
  onReviseSnapshot: (reason: string) => void;
}

function fmtPct(val: number | null): string {
  return val === null ? 'N/A' : `${val.toFixed(1)}%`;
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const MonthlyPassportReport: React.FC<MonthlyPassportReportProps> = ({
  passport,
  activeUser,
  onSaveManagerReview,
  onFinalizeSnapshot,
  onReviseSnapshot,
}) => {
  const isAdmin = activeUser.role === 'ADMIN_HEAD';
  const m = passport.metrics;
  const rev = passport.review;

  const [attendanceModalOpen, setAttendanceModalOpen] = React.useState(false);
  const [scoreModalOpen, setScoreModalOpen] = React.useState(false);
  const [closingModalOpen, setClosingModalOpen] = React.useState(false);
  const [selectedBuyerDrilldown, setSelectedBuyerDrilldown] =
    React.useState<MonthlyBuyerContributionRow | null>(null);

  // Manager review form state
  const [editingReview, setEditingReview] = React.useState(false);
  const [showReviewHistory, setShowReviewHistory] = React.useState(false);
  const [showRevisionHistory, setShowRevisionHistory] = React.useState(false);

  const [keyAchievements, setKeyAchievements] = React.useState('');
  const [areasForImprovement, setAreasForImprovement] = React.useState('');
  const [managerComments, setManagerComments] = React.useState('');
  const [nextMonthFocus, setNextMonthFocus] = React.useState('');
  const [nextMonthTarget, setNextMonthTarget] = React.useState('');
  const [recognitionNote, setRecognitionNote] = React.useState('');

  React.useEffect(() => {
    setKeyAchievements(rev?.keyAchievements || '');
    setAreasForImprovement(rev?.areasForImprovement || '');
    setManagerComments(rev?.managerComments || '');
    setNextMonthFocus(rev?.nextMonthFocus || '');
    setNextMonthTarget(rev?.nextMonthTarget || '');
    setRecognitionNote(rev?.recognitionNote || '');
    setEditingReview(false);
  }, [m.userId, m.year, m.month, rev]);

  const handleExportCsv = () => {
    const lines = [
      ['GPQ Monthly Performance Summary', m.monthLabel],
      ['Member Name', m.fullName],
      ['Employee ID', m.employeeId],
      ['Designation', m.designation],
      ['Buyer Scope', m.buyerFilterName],
      ['Status', passport.isFinalized ? 'Finalized' : 'Live / Not Finalized'],
      [
        'Monthly Performance Score',
        m.scoreEvaluation.configured && m.scoreEvaluation.totalScore !== null
          ? `${m.scoreEvaluation.totalScore} / 100`
          : 'Score Not Configured',
      ],
      [],
      ['Workload Metric', 'Value', 'Unit'],
      ['GPQ Inline Inspections Conducted', String(m.inlineConducted), 'sessions'],
      ['GPQ Inline Passed', String(m.inlinePassed), 'sessions'],
      ['GPQ Inline Failed', String(m.inlineFailed), 'sessions'],
      ['GPQ Inline Garments Checked', String(m.inlineGarmentsChecked), 'pcs'],
      ['GPQ Inline Defects Found', String(m.inlineDefectsFound), 'defects'],
      ['Pre-Final Inspections Conducted', String(m.preFinalConducted), 'attempts'],
      ['Pre-Final Passed', String(m.preFinalPass), 'attempts'],
      ['Pre-Final Failed', String(m.preFinalFail), 'attempts'],
      ['Final Inspections Conducted', String(m.finalConducted), 'attempts'],
      ['Final Passed', String(m.finalPass), 'attempts'],
      ['Final Failed', String(m.finalFail), 'attempts'],
      ['PP Meetings Conducted', String(m.ppMeetings), 'meetings'],
      ['Total Samples Checked', String(m.samplesCheckedQty), 'pcs'],
      ['Total Test Garments Checked', String(m.testGarmentsCheckedQty), 'pcs'],
      ['Total Awareness Posts', String(m.awarenessPosts), 'posts'],
      ['Distinct Orders Worked On', String(m.distinctOrdersWorkedOn), 'orders'],
      ['Distinct Buyers Worked With', String(m.distinctBuyersWorkedWith), 'buyers'],
      ['Official Outside Work Activities', String(m.outsideWorkNotesCount), 'activities'],
      [],
      ['Attendance Metric', 'Days'],
      ['Present Days', String(m.presentDays)],
      ['Leave Days', String(m.leaveDays)],
      ['Absent Days', String(m.absentDays)],
      ['Official Outside Work Days', String(m.officialOutsideWorkDays)],
      [
        'Attendance Percentage',
        m.attendancePct !== null ? `${m.attendancePct}%` : 'Calendar Not Configured',
      ],
    ];
    const csv = lines
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    downloadFile(
      `gpq-monthly-card-${m.employeeId}-${m.year}-${String(m.month).padStart(
        2,
        '0'
      )}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportJson = () => {
    downloadFile(
      `gpq-monthly-card-${m.employeeId}-${m.year}-${String(m.month).padStart(
        2,
        '0'
      )}.json`,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          status: passport.isFinalized ? 'FINALIZED' : 'LIVE',
          snapshot: passport.snapshot,
          metrics: m,
          managerReview: rev,
        },
        null,
        2
      ),
      'application/json'
    );
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const scoreDiff =
    m.scoreEvaluation.configured &&
    m.scoreEvaluation.totalScore !== null &&
    m.previousMonthScore !== null
      ? Number((m.scoreEvaluation.totalScore - m.previousMonthScore).toFixed(1))
      : null;

  return (
    <div className="passport-print-root space-y-5">
      {/* Print-Only Portal Letterhead */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-slate-800 pb-3 mb-4">
        <div>
          <div className="text-lg font-bold tracking-tight text-slate-900">
            GPQ - Portal · Garments Quality ERP
          </div>
          <div className="text-xs text-slate-600">
            GPQ Monthly Performance Passport · {m.monthLabel}
          </div>
        </div>
        <div className="text-right text-xs text-slate-600 font-mono">
          <div>Generated: {formatDateShort(m.generatedAt.slice(0, 10))}</div>
          <div>
            Status:{' '}
            {passport.isFinalized ? 'FINALIZED SNAPSHOT' : 'LIVE / NOT FINALIZED'}
          </div>
        </div>
      </div>

      {/* SECTION 4: PASSPORT HEADER */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          {/* Employee Identity */}
          <div className="flex items-start gap-4">
            {m.avatarUrl ? (
              <img
                src={m.avatarUrl}
                alt={m.fullName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 rounded-xl border border-[#D4AF37]/40 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#172133] text-lg font-bold text-[#EAB308]">
                {m.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)}
              </div>
            )}

            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-[#D4AF37]">
                GPQ MONTHLY PERFORMANCE PASSPORT
              </div>
              <h2 className="mt-0.5 text-xl font-bold tracking-tight text-slate-100 passport-print-text">
                {m.fullName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300 passport-print-muted">
                <span className="font-mono font-semibold text-slate-100 passport-print-text">
                  {m.employeeId}
                </span>
                <span aria-hidden="true">·</span>
                <span>{m.designation || 'GPQ Team Member'}</span>
                <span aria-hidden="true">·</span>
                <span>{m.monthLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Generated {formatDateShort(m.generatedAt.slice(0, 10))}</span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 passport-print-muted">
                <span className="font-medium text-slate-300 passport-print-text">
                  Assigned Buyers:
                </span>
                {m.assignedBuyers.length > 0 ? (
                  <span>
                    {m.assignedBuyers
                      .map((b) => `${b.buyerName} (${b.buyerCode})`)
                      .join(' · ')}
                  </span>
                ) : (
                  <span>No direct buyer assignment</span>
                )}
              </div>
            </div>
          </div>

          {/* Status & Action Controls */}
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="text-left lg:text-right">
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Reporting Status
              </div>
              {passport.isFinalized && passport.snapshot ? (
                <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#EAB308]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    Finalized · {formatDateShort(passport.snapshot.finalizedAt.slice(0, 10))} by{' '}
                    {passport.snapshot.finalizedByUserName}
                  </span>
                </div>
              ) : (
                <div className="mt-0.5 text-xs font-semibold text-sky-300 passport-print-text">
                  Live / Not Finalized
                  {m.buyerFilterId ? ` · Filtered: ${m.buyerFilterName}` : ''}
                </div>
              )}
              {m.scoreEvaluation.configured && m.scoreEvaluation.gradeLabel && (
                <div className="mt-0.5 text-[11px] text-slate-300 passport-print-muted">
                  Performance Band:{' '}
                  <strong className="text-slate-100 passport-print-text">
                    {m.scoreEvaluation.gradeLabel}
                  </strong>
                </div>
              )}
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#161F30] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#161F30] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Export Summary CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#161F30] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>

              {isAdmin && !m.buyerFilterId && (
                <button
                  type="button"
                  onClick={() => setClosingModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-[#E5C158] whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {passport.isFinalized ? 'Revise Snapshot' : 'Finalize Month'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Snapshot Revision Audit Trail Toggle (if revisions exist) */}
        {passport.snapshot && passport.snapshot.revisions.length > 0 && (
          <div className="mt-4 border-t border-[#1E2736] pt-3">
            <button
              type="button"
              onClick={() => setShowRevisionHistory((p) => !p)}
              className="no-print inline-flex items-center gap-1.5 text-[11px] font-medium text-[#EAB308] hover:underline"
            >
              {showRevisionHistory ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>
                {passport.snapshot.revisions.length} Authorized Snapshot Revision(s) Recorded
              </span>
            </button>
            {showRevisionHistory && (
              <div className="mt-2 space-y-1.5 text-[11px] text-slate-300">
                {passport.snapshot.revisions.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-md border border-[#1E2736] bg-[#0B0F17] px-3 py-2"
                  >
                    <span className="font-mono text-slate-400">
                      {formatDateShort(r.revisedAt.slice(0, 10))}
                    </span>{' '}
                    by <strong>{r.revisedByUserName}</strong> — {r.reason} (Previous score:{' '}
                    {r.previousScore !== null ? `${r.previousScore}/100` : 'Not Configured'})
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* SECTION 5: TWO PROMINENT MAIN PERFORMANCE SUMMARY KPI TILES */}
      <div className="passport-print-section grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Tile A: Monthly Performance Score */}
        <section className="passport-print-surface flex flex-col justify-between rounded-xl border border-[#263244] bg-[#111826] p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#D4AF37]">
                Monthly Performance Score
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 passport-print-muted">
                {m.scoreEvaluation.configured
                  ? `Formula v${m.scoreEvaluation.formulaVersion} · Weighted 100-Point Scale`
                  : 'Admin-approved scoring formula required'}
              </div>
            </div>
            {m.scoreEvaluation.configured && (
              <button
                type="button"
                onClick={() => setScoreModalOpen(true)}
                className="no-print text-[11px] font-medium text-sky-400 hover:underline whitespace-nowrap"
              >
                View Score Breakdown
              </button>
            )}
          </div>

          <div className="my-4">
            {m.scoreEvaluation.configured && m.scoreEvaluation.totalScore !== null ? (
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold tracking-tight text-[#EAB308] tabular-nums">
                  {m.scoreEvaluation.totalScore.toFixed(1)}
                </span>
                <span className="font-mono text-base text-slate-400 passport-print-muted">
                  / 100
                </span>
                {m.scoreEvaluation.gradeLabel && (
                  <span className="text-xs font-semibold text-emerald-400">
                    · {m.scoreEvaluation.gradeLabel}
                  </span>
                )}
              </div>
            ) : (
              <div>
                <div className="text-xl font-bold text-slate-200 passport-print-text">
                  Score Not Configured
                </div>
                <p className="mt-1 text-xs text-slate-400 passport-print-muted">
                  No scoring formula has been approved by Administration. All individual workload, quality, and attendance metrics remain active below.
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-[#1E2736] pt-3 text-[11px] text-slate-400 passport-print-muted">
            {m.scoreEvaluation.configured ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Previous Month ({m.previousMonthLabel}):{' '}
                  <strong className="font-mono text-slate-200 passport-print-text">
                    {m.previousMonthScore !== null
                      ? `${m.previousMonthScore.toFixed(1)} / 100`
                      : 'N/A'}
                  </strong>
                </span>
                {scoreDiff !== null && (
                  <span
                    className={`font-mono font-semibold ${
                      scoreDiff > 0
                        ? 'text-emerald-400'
                        : scoreDiff < 0
                        ? 'text-red-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {scoreDiff >= 0 ? `+${scoreDiff}` : scoreDiff} pts vs prev month
                  </span>
                )}
              </div>
            ) : (
              <span>
                Score remains inactive until active weights equal 100% and are approved by Dept Head.
              </span>
            )}
          </div>
        </section>

        {/* Tile B: Total Activity Volume (Strictly Unit-Separated) */}
        <section className="passport-print-surface flex flex-col justify-between rounded-xl border border-[#263244] bg-[#111826] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E2736] pb-3">
            <div>
              <div className="text-xs font-semibold text-sky-400 passport-print-text">
                Total Activity Volume
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 passport-print-muted">
                Completed sessions and physical garment quantities reported separately by unit
              </div>
            </div>
            <div className="text-right">
              <span className="font-mono text-2xl font-bold text-slate-100 tabular-nums passport-print-text">
                {formatNumber(m.totalActivitySessions)}
              </span>
              <span className="ml-1.5 text-xs text-slate-400 passport-print-muted">
                completed sessions/logs
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                GPQ Inline Sessions
              </div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums passport-print-text">
                {formatNumber(m.inlineConducted)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Pre-Final Inspections
              </div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums passport-print-text">
                {formatNumber(m.preFinalConducted)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Final Inspections
              </div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums passport-print-text">
                {formatNumber(m.finalConducted)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                PP Meetings
              </div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums passport-print-text">
                {formatNumber(m.ppMeetings)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Awareness Posts
              </div>
              <div className="font-mono text-base font-bold text-slate-100 tabular-nums passport-print-text">
                {formatNumber(m.awarenessPosts)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Samples Checked
              </div>
              <div className="font-mono text-base font-bold text-sky-300 tabular-nums passport-print-text">
                {formatNumber(m.samplesCheckedQty)} pcs
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Test Garments Checked
              </div>
              <div className="font-mono text-base font-bold text-sky-300 tabular-nums passport-print-text">
                {formatNumber(m.testGarmentsCheckedQty)} pcs
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 passport-print-muted">
                Inline Garments Checked
              </div>
              <div className="font-mono text-base font-bold text-emerald-400 tabular-nums passport-print-text">
                {formatNumber(m.inlineGarmentsChecked)} pcs
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* SECTION 6: MONTHLY WORKLOAD (10 METRIC CARDS) */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5">
        <div className="border-b border-[#1E2736] pb-3">
          <h3 className="text-sm font-semibold text-slate-100 passport-print-text">
            Monthly Workload Summary
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
            Submitted activity records only (drafts excluded) · Distinct Order IDs count unique orders once regardless of color lines
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            {
              label: '1. GPQ Inline Conducted',
              value: `${formatNumber(m.inlineConducted)}`,
              unit: 'sessions',
            },
            {
              label: '2. Pre-Final Conducted',
              value: `${formatNumber(m.preFinalConducted)}`,
              unit: 'attempts',
            },
            {
              label: '3. Final Conducted',
              value: `${formatNumber(m.finalConducted)}`,
              unit: 'attempts',
            },
            {
              label: '4. PP Meetings Conducted',
              value: `${formatNumber(m.ppMeetings)}`,
              unit: 'meetings',
            },
            {
              label: '5. Total Samples Checked',
              value: `${formatNumber(m.samplesCheckedQty)}`,
              unit: `pcs (${m.sampleCheckSessions} logs)`,
            },
            {
              label: '6. Test Garments Checked',
              value: `${formatNumber(m.testGarmentsCheckedQty)}`,
              unit: `pcs (${m.testGarmentSessions} logs)`,
            },
            {
              label: '7. Awareness Posts Made',
              value: `${formatNumber(m.awarenessPosts)}`,
              unit: 'posts',
            },
            {
              label: '8. Distinct Orders Worked On',
              value: `${formatNumber(m.distinctOrdersWorkedOn)}`,
              unit: 'unique orders',
            },
            {
              label: '9. Distinct Buyers Worked With',
              value: `${formatNumber(m.distinctBuyersWorkedWith)}`,
              unit: 'buyers',
            },
            {
              label: '10. Official Outside Work',
              value: `${formatNumber(m.outsideWorkNotesCount)}`,
              unit: `activities (${m.officialOutsideWorkDays} day-logs)`,
            },
          ].map((tile) => (
            <div
              key={tile.label}
              className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5"
            >
              <div className="text-[11px] font-medium text-slate-400 passport-print-muted">
                {tile.label}
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold text-slate-100 tabular-nums passport-print-text">
                {tile.value}
              </div>
              <div className="text-[10px] text-slate-500 passport-print-muted">
                {tile.unit}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 7: INSPECTION QUALITY & EFFECTIVENESS */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 passport-print-text">
              Inspection Quality &amp; Effectiveness
            </h3>
            <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
              GPQ Inline uses GPQ personal records only (Buyer QC Inline excluded) · Pre-Final &amp; Final count actual inspection attempts
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* A. GPQ Inline Inspection */}
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-sky-300 passport-print-text">
                A. GPQ Inline Inspection
              </div>
              <span className="font-mono text-[11px] text-slate-400 passport-print-muted">
                Isolated GPQ Log
              </span>
            </div>
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Total Inline Sessions
                </div>
                <div className="font-mono font-bold text-slate-100 tabular-nums passport-print-text">
                  {formatNumber(m.inlineConducted)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Garments Checked
                </div>
                <div className="font-mono font-bold text-slate-100 tabular-nums passport-print-text">
                  {formatNumber(m.inlineGarmentsChecked)} pcs
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Inline Pass Count
                </div>
                <div className="font-mono font-bold text-emerald-400 tabular-nums">
                  {formatNumber(m.inlinePassed)} ({fmtPct(m.inlinePassRate)})
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Inline Fail Count
                </div>
                <div className="font-mono font-bold text-red-400 tabular-nums">
                  {formatNumber(m.inlineFailed)} ({fmtPct(m.inlineFailRate)})
                </div>
              </div>
              <div className="col-span-2 border-t border-[#1E2736] pt-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 passport-print-muted">
                  Total Defects Found
                </span>
                <span className="font-mono font-bold text-[#EAB308] tabular-nums">
                  {formatNumber(m.inlineDefectsFound)} defects
                </span>
              </div>
            </div>
          </div>

          {/* B. Pre-Final Inspection */}
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-emerald-300 passport-print-text">
                B. Pre-Final Inspection
              </div>
              <span className="font-mono text-[11px] text-slate-400 passport-print-muted">
                Actual Attempts
              </span>
            </div>
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
              <div className="col-span-2">
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Total Pre-Final Inspections
                </div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums passport-print-text">
                  {formatNumber(m.preFinalConducted)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Pass Count / Rate
                </div>
                <div className="font-mono font-bold text-emerald-400 tabular-nums">
                  {formatNumber(m.preFinalPass)} ({fmtPct(m.preFinalPassRate)})
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Fail Count / Rate
                </div>
                <div className="font-mono font-bold text-red-400 tabular-nums">
                  {formatNumber(m.preFinalFail)} ({fmtPct(m.preFinalFailRate)})
                </div>
              </div>
            </div>
          </div>

          {/* C. Final Inspection */}
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#EAB308] passport-print-text">
                C. Final Inspection
              </div>
              <span className="font-mono text-[11px] text-slate-400 passport-print-muted">
                Actual Attempts
              </span>
            </div>
            <div className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
              <div className="col-span-2">
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Total Final Inspections
                </div>
                <div className="font-mono text-lg font-bold text-slate-100 tabular-nums passport-print-text">
                  {formatNumber(m.finalConducted)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Pass Count / Rate
                </div>
                <div className="font-mono font-bold text-emerald-400 tabular-nums">
                  {formatNumber(m.finalPass)} ({fmtPct(m.finalPassRate)})
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 passport-print-muted">
                  Fail Count / Rate
                </div>
                <div className="font-mono font-bold text-red-400 tabular-nums">
                  {formatNumber(m.finalFail)} ({fmtPct(m.finalFailRate)})
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* D. Defect Analysis */}
        <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E2736]">
            <div>
              <div className="text-xs font-semibold text-slate-100 passport-print-text">
                D. Defect Analysis &amp; Recorded Failure Reasons
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 passport-print-muted">
                Uses actual saved defect counts and saved inspection failure reasons (one failed inspection is never equated to one defect)
              </div>
            </div>
            <div className="font-mono text-sm font-bold text-[#EAB308] tabular-nums">
              {formatNumber(m.totalDefectsFound)} Total Defects Recorded
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold text-slate-300 passport-print-text">
                Buyer-Wise Defect Distribution
              </div>
              {m.buyerDefectDistribution.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500 passport-print-muted">
                  {m.totalDefectsFound > 0
                    ? `${formatNumber(m.totalDefectsFound)} defect(s) recorded under buyer-agnostic GPQ Inline personal line logs.`
                    : 'No defects recorded in this period.'}
                </p>
              ) : (
                <div className="mt-2 space-y-1.5 text-xs">
                  {m.buyerDefectDistribution.map((bd) => (
                    <div
                      key={bd.buyerId}
                      className="flex items-center justify-between border-b border-[#1A2333] pb-1"
                    >
                      <span className="text-slate-200 passport-print-text">
                        {bd.buyerName} ({bd.buyerCode})
                      </span>
                      <span className="font-mono font-semibold text-[#EAB308] tabular-nums">
                        {formatNumber(bd.defectsFound)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-300 passport-print-text">
                Common Saved Failure Reasons
              </div>
              {m.commonFailureReasons.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500 passport-print-muted">
                  No failure reasons logged in Pre-Final, Final, or Inline records for this month.
                </p>
              ) : (
                <div className="mt-2 space-y-1.5 text-xs">
                  {m.commonFailureReasons.map((fr) => (
                    <div
                      key={fr.reason}
                      className="flex items-start justify-between gap-3 border-b border-[#1A2333] pb-1.5"
                    >
                      <div>
                        <div className="text-slate-200 passport-print-text">
                          {fr.reason}
                        </div>
                        <div className="text-[10px] text-slate-400 passport-print-muted">
                          {fr.stages.join(', ')}
                          {fr.sampleOrders.length > 0
                            ? ` · Orders: ${fr.sampleOrders.join(', ')}`
                            : ''}
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-red-400 tabular-nums shrink-0">
                        {fr.count}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: ATTENDANCE & DISCIPLINE */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 passport-print-text">
              Attendance &amp; Discipline
            </h3>
            <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
              {m.attendancePolicyNote}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAttendanceModalOpen(true)}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0D131F] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/40"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>View Attendance History &amp; Reasons</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
            <div className="text-[11px] text-slate-400 passport-print-muted">
              Present Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {m.presentDays}
            </div>
          </div>
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
            <div className="text-[11px] text-slate-400 passport-print-muted">
              Leave Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
              {m.leaveDays}
            </div>
          </div>
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
            <div className="text-[11px] text-slate-400 passport-print-muted">
              Absent Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-red-400 tabular-nums">
              {m.absentDays}
            </div>
          </div>
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
            <div className="text-[11px] text-slate-400 passport-print-muted">
              Official Outside Work
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-sky-300 tabular-nums">
              {m.officialOutsideWorkDays}
            </div>
            <div className="text-[10px] text-slate-500 passport-print-muted">
              Not treated as absence
            </div>
          </div>
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
            <div className="text-[11px] text-slate-400 passport-print-muted">
              Attendance Percentage
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums passport-print-text">
              {m.attendancePct !== null ? `${m.attendancePct}%` : 'N/A'}
            </div>
            <div className="text-[10px] text-slate-500 passport-print-muted">
              {m.configuredWorkingDays !== null
                ? `of ${m.configuredWorkingDays} working days`
                : 'Calendar not configured'}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: MONTHLY GROWTH & PERFORMANCE TREND */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5 space-y-5">
        <div className="border-b border-[#1E2736] pb-3">
          <h3 className="text-sm font-semibold text-slate-100 passport-print-text">
            Monthly Growth &amp; Performance Trend
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
            Comparing {m.monthLabel} against {m.previousMonthLabel} using neutral operational indicators for management interpretation
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#1E2736]">
          <table className="passport-print-table w-full border-collapse text-left text-xs">
            <thead className="bg-[#0D131F] text-[11px] font-semibold text-slate-300 passport-print-sub">
              <tr className="border-b border-[#1E2736]">
                <th className="px-3.5 py-2.5">Metric</th>
                <th className="px-3.5 py-2.5 text-right">{m.previousMonthLabel}</th>
                <th className="px-3.5 py-2.5 text-right">{m.monthLabel}</th>
                <th className="px-3.5 py-2.5 text-right">Difference</th>
                <th className="px-3.5 py-2.5 text-right">% Change</th>
                <th className="px-3.5 py-2.5">Indicator &amp; Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17] passport-print-surface">
              {m.comparisons.map((row) => {
                const diffStr =
                  row.absoluteDiff > 0
                    ? `+${formatNumber(row.absoluteDiff)}`
                    : formatNumber(row.absoluteDiff);
                const pctStr =
                  row.pctChange === null
                    ? 'N/A'
                    : `${row.pctChange > 0 ? '+' : ''}${row.pctChange.toFixed(1)}%`;
                const indicatorLabel =
                  row.direction === 'up'
                    ? 'Increase'
                    : row.direction === 'down'
                    ? 'Decrease'
                    : 'No Change';
                const indicatorTone =
                  row.direction === 'up'
                    ? row.key === 'absentDays' || row.key === 'leaveDays'
                      ? 'text-amber-300'
                      : row.key === 'defectsFound'
                      ? 'text-sky-300'
                      : 'text-emerald-400'
                    : row.direction === 'down'
                    ? row.key === 'absentDays' || row.key === 'leaveDays'
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                    : 'text-slate-400';

                return (
                  <tr key={row.key}>
                    <td className="px-3.5 py-2.5 font-medium text-slate-200 passport-print-text whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-400 passport-print-muted">
                      {formatNumber(row.previousValue)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-100 passport-print-text">
                      {formatNumber(row.currentValue)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200 passport-print-text">
                      {diffStr}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums ${indicatorTone}`}
                    >
                      {pctStr}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className={`font-semibold ${indicatorTone}`}>
                        {indicatorLabel}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-400 passport-print-muted">
                        · {row.neutralNote}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <MonthlyTrendChart data={m.sixMonthTrend} />
      </section>

      {/* SECTION 10: BUYER CONTRIBUTION & WORK DISTRIBUTION */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5 space-y-4">
        <div className="border-b border-[#1E2736] pb-3">
          <h3 className="text-sm font-semibold text-slate-100 passport-print-text">
            Buyer Contribution &amp; Work Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
            Verified Buyer-tagged activity records for {m.monthLabel} · Click any Buyer row to inspect individual order activities
          </p>
        </div>

        {m.buyerContributions.length === 0 ? (
          <div className="rounded-lg border border-[#1E2736] bg-[#0D131F] p-5 text-xs text-slate-400 passport-print-muted">
            No Buyer-tagged Pre-Final, Final, or PP Meeting activities recorded in {m.monthLabel}.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#1E2736]">
            <table className="passport-print-table w-full border-collapse text-left text-xs">
              <thead className="bg-[#0D131F] text-[11px] font-semibold text-slate-300 passport-print-sub">
                <tr className="border-b border-[#1E2736]">
                  <th className="px-3.5 py-2.5">Buyer</th>
                  <th className="px-3.5 py-2.5 text-right">Distinct Orders</th>
                  <th className="px-3.5 py-2.5 text-right">Inline</th>
                  <th className="px-3.5 py-2.5 text-right">Pre-Final</th>
                  <th className="px-3.5 py-2.5 text-right">Final</th>
                  <th className="px-3.5 py-2.5 text-right">PP Meetings</th>
                  <th className="px-3.5 py-2.5 text-right">Garments Checked</th>
                  <th className="px-3.5 py-2.5 text-right">Defects Found</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17] passport-print-surface">
                {m.buyerContributions.map((row) => (
                  <tr
                    key={row.buyerId}
                    onClick={() => setSelectedBuyerDrilldown(row)}
                    className="cursor-pointer transition-colors hover:bg-[#162032]"
                  >
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-sky-300 passport-print-text">
                        {row.buyerName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 passport-print-muted">
                        {row.buyerCode}
                        {row.orderNumbers.length > 0
                          ? ` · ${row.orderNumbers.slice(0, 3).join(', ')}`
                          : ''}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-100 passport-print-text">
                      {formatNumber(row.distinctOrdersCount)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-300 passport-print-text">
                      {formatNumber(row.inlineConducted)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200 passport-print-text">
                      {formatNumber(row.preFinalConducted)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200 passport-print-text">
                      {formatNumber(row.finalConducted)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200 passport-print-text">
                      {formatNumber(row.ppMeetings)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200 passport-print-text">
                      {formatNumber(row.garmentsChecked)} pcs
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#EAB308]">
                      {formatNumber(row.defectsFound)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {m.unassignedActivities.entries.length > 0 && !m.buyerFilterId && (
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] px-4 py-3 text-xs text-slate-400 passport-print-muted">
            <strong className="text-slate-200 passport-print-text">
              Buyer-Agnostic Personal GPQ Activities (Excluded from Buyer Totals):
            </strong>{' '}
            {formatNumber(m.unassignedActivities.inlineConducted)} GPQ Inline sessions ({formatNumber(m.unassignedActivities.garmentsChecked)} pcs, {formatNumber(m.unassignedActivities.defectsFound)} defects) · {formatNumber(m.unassignedActivities.samplesCheckedQty)} samples · {formatNumber(m.unassignedActivities.testGarmentsCheckedQty)} test garments · {formatNumber(m.unassignedActivities.awarenessPosts)} awareness posts · {formatNumber(m.unassignedActivities.outsideWorkNotesCount)} outside work logs.
          </div>
        )}
      </section>

      {/* SECTION 11: MONTHLY ACHIEVEMENT & RECOGNITION */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-[#D4AF37]">
              Monthly Achievement &amp; Recognition
            </h3>
            <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
              Generated strictly from Admin-approved recognition rules and Department Head endorsements
            </p>
          </div>
          <Award className="h-4 w-4 text-[#D4AF37]" />
        </div>

        {m.earnedBadges.length === 0 ? (
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-4 text-xs text-slate-400 passport-print-muted">
            No recognition badges generated (no configured Admin recognition rules were enabled or met for this period).
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {m.earnedBadges.map((b) => (
              <div
                key={b.ruleId}
                className="passport-print-sub rounded-lg border border-[#D4AF37]/35 bg-[#161E2E] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#EAB308]">
                    {b.label}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-400">
                    {b.actualValueText}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400 passport-print-muted">
                  {b.description}
                </p>
              </div>
            ))}
          </div>
        )}

        {rev?.recognitionNote && (
          <div className="passport-print-sub rounded-lg border border-[#D4AF37]/30 bg-[#0D131F] p-3.5 text-xs">
            <div className="font-semibold text-[#EAB308]">
              Department Head Approved Recognition Note
            </div>
            <p className="mt-1 text-slate-200 passport-print-text">
              {rev.recognitionNote}
            </p>
          </div>
        )}
      </section>

      {/* SECTION 12: MANAGER'S MONTHLY REVIEW */}
      <section className="passport-print-surface passport-print-section rounded-xl border border-[#263244] bg-[#111826] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 passport-print-text">
              Manager&rsquo;s Monthly Review
            </h3>
            <p className="mt-0.5 text-xs text-slate-400 passport-print-muted">
              {rev
                ? `Reviewed by ${rev.reviewedByUserName} on ${formatDateShort(
                    rev.reviewDate
                  )}`
                : 'No official manager review recorded for this period yet'}
            </p>
          </div>

          <div className="no-print flex items-center gap-2">
            {rev && rev.history.length > 0 && (
              <button
                type="button"
                onClick={() => setShowReviewHistory((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0D131F] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-sky-300"
              >
                <History className="h-3.5 w-3.5" />
                <span>Review History ({rev.history.length})</span>
              </button>
            )}
            {isAdmin && !editingReview && (
              <button
                type="button"
                onClick={() => setEditingReview(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#161F30] px-3 py-1.5 text-xs font-semibold text-sky-300 hover:border-sky-500/40"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{rev ? 'Edit Review' : 'Add Manager Review'}</span>
              </button>
            )}
          </div>
        </div>

        {editingReview && isAdmin ? (
          <div className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block font-medium text-slate-300">
                  Key Achievements
                </label>
                <textarea
                  rows={3}
                  value={keyAchievements}
                  onChange={(e) => setKeyAchievements(e.target.value)}
                  placeholder="Highlight monthly inspection consistency, buyer audit milestones..."
                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] p-2.5 text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">
                  Areas for Improvement
                </label>
                <textarea
                  rows={3}
                  value={areasForImprovement}
                  onChange={(e) => setAreasForImprovement(e.target.value)}
                  placeholder="Note coaching points, defect prevention focus, reporting discipline..."
                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] p-2.5 text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-300">
                Manager&rsquo;s Comments
              </label>
              <textarea
                rows={3}
                value={managerComments}
                onChange={(e) => setManagerComments(e.target.value)}
                placeholder="Overall monthly evaluation commentary..."
                className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] p-2.5 text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div>
                <label className="block font-medium text-slate-300">
                  Next Month Focus
                </label>
                <input
                  type="text"
                  value={nextMonthFocus}
                  onChange={(e) => setNextMonthFocus(e.target.value)}
                  placeholder="e.g. Reduce sewing seam defects on denim lots"
                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">
                  Next Month Target (Optional)
                </label>
                <input
                  type="text"
                  value={nextMonthTarget}
                  onChange={(e) => setNextMonthTarget(e.target.value)}
                  placeholder="e.g. >= 95% Pre-Final First-Time Pass"
                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-[#EAB308]">
                  Approved Monthly Recognition Note
                </label>
                <input
                  type="text"
                  value={recognitionNote}
                  onChange={(e) => setRecognitionNote(e.target.value)}
                  placeholder="Optional official recognition note..."
                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#1E2736]">
              <button
                type="button"
                onClick={() => setEditingReview(false)}
                className="rounded-lg border border-[#283549] bg-[#131A26] px-3.5 py-1.5 font-medium text-slate-300 hover:bg-[#192334]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveManagerReview({
                    gpqUserId: m.userId,
                    year: m.year,
                    month: m.month,
                    keyAchievements,
                    areasForImprovement,
                    managerComments,
                    nextMonthFocus,
                    nextMonthTarget,
                    recognitionNote,
                  });
                  setEditingReview(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Save Official Review</span>
              </button>
            </div>
          </div>
        ) : rev ? (
          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
              <div className="text-[11px] font-semibold text-emerald-400">
                Key Achievements
              </div>
              <p className="mt-1 text-slate-200 whitespace-pre-line passport-print-text">
                {rev.keyAchievements || '—'}
              </p>
            </div>
            <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
              <div className="text-[11px] font-semibold text-amber-300">
                Areas for Improvement
              </div>
              <p className="mt-1 text-slate-200 whitespace-pre-line passport-print-text">
                {rev.areasForImprovement || '—'}
              </p>
            </div>
            <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5 sm:col-span-2">
              <div className="text-[11px] font-semibold text-slate-300 passport-print-muted">
                Manager&rsquo;s Comments
              </div>
              <p className="mt-1 text-slate-200 whitespace-pre-line passport-print-text">
                {rev.managerComments || '—'}
              </p>
            </div>
            <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
              <div className="text-[11px] font-semibold text-sky-300">
                Next Month Focus
              </div>
              <p className="mt-1 text-slate-200 passport-print-text">
                {rev.nextMonthFocus || '—'}
              </p>
            </div>
            <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-3.5">
              <div className="text-[11px] font-semibold text-sky-300">
                Next Month Target
              </div>
              <p className="mt-1 text-slate-200 passport-print-text">
                {rev.nextMonthTarget || '—'}
              </p>
            </div>
          </div>
        ) : (
          <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0D131F] p-4 text-xs text-slate-400 passport-print-muted">
            {isAdmin
              ? 'Click "Add Manager Review" to document monthly achievements, coaching notes, and next-month targets.'
              : 'Your Department Head has not published an official review for this month yet.'}
          </div>
        )}

        {showReviewHistory && rev && rev.history.length > 0 && (
          <div className="no-print space-y-2 border-t border-[#1E2736] pt-3">
            <div className="text-[11px] font-semibold text-slate-300">
              Previous Manager Review Revisions
            </div>
            {rev.history.map((h) => (
              <div
                key={h.id}
                className="rounded-lg border border-[#1E2736] bg-[#0B0F17] p-3 text-[11px] text-slate-400"
              >
                <div className="font-semibold text-slate-200">
                  {formatDateShort(h.editedAt.slice(0, 10))} · Edited by{' '}
                  {h.editedByUserName}
                </div>
                {h.managerComments && (
                  <div className="mt-1">Comment: {h.managerComments}</div>
                )}
                {h.keyAchievements && (
                  <div>Achievements: {h.keyAchievements}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Interactive Drilldown & Closing Modals */}
      <AttendanceDetailModal
        open={attendanceModalOpen}
        metrics={m}
        onClose={() => setAttendanceModalOpen(false)}
      />

      <BuyerDrilldownModal
        buyerRow={selectedBuyerDrilldown}
        memberName={m.fullName}
        monthLabel={m.monthLabel}
        onClose={() => setSelectedBuyerDrilldown(null)}
      />

      <ScoreBreakdownModal
        open={scoreModalOpen}
        metrics={m}
        onClose={() => setScoreModalOpen(false)}
      />

      {isAdmin && (
        <MonthlyClosingModal
          open={closingModalOpen}
          isFinalized={passport.isFinalized}
          snapshot={passport.snapshot}
          liveMetrics={passport.liveMetrics}
          onClose={() => setClosingModalOpen(false)}
          onConfirmFinalize={(notes) => {
            onFinalizeSnapshot(notes);
            setClosingModalOpen(false);
          }}
          onConfirmRevision={(reason) => {
            onReviseSnapshot(reason);
            setClosingModalOpen(false);
          }}
        />
      )}
    </div>
  );
};
