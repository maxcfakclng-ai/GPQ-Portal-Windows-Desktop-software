import React from 'react';
import { AlertTriangle, Lock, X } from 'lucide-react';
import { formatDateShort, formatNumber } from '../../utils/calculations';
import {
  activityTypeLabel,
} from '../../utils/gpqPerformanceEngine';
import {
  MonthlyBuyerContributionRow,
  MonthlyCardComputedMetrics,
} from '../../utils/monthlyPerformanceEngine';
import { MonthlyPerformanceSnapshot } from '../../types/erp';

// 1. Attendance History & Missing Entries Modal
interface AttendanceDetailModalProps {
  open: boolean;
  metrics: MonthlyCardComputedMetrics;
  onClose: () => void;
}

export const AttendanceDetailModal: React.FC<AttendanceDetailModalProps> = ({
  open,
  metrics,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Attendance History Details"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#101622] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Attendance &amp; Leave Log — {metrics.fullName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {metrics.monthLabel} · Unique date records ({metrics.totalRecordedAttendanceDays} days logged)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {metrics.missingEntryDates.length > 0 && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-3.5 text-xs text-amber-200">
              <div className="font-semibold">
                Missing Weekday Submissions Detected ({metrics.missingEntryDates.length})
              </div>
              <div className="mt-1 font-mono text-[11px] text-amber-300/90">
                {metrics.missingEntryDates.map((d) => formatDateShort(d)).join(' · ')}
              </div>
            </div>
          )}

          {metrics.attendanceLogs.length === 0 ? (
            <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-8 text-center text-xs text-slate-400">
              No submitted attendance records found for {metrics.monthLabel}.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#1E2736]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#0E141F] text-[11px] font-semibold text-slate-300">
                  <tr className="border-b border-[#1E2736]">
                    <th className="px-3.5 py-2.5">Date</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Reason / Outside Work Note</th>
                    <th className="px-3.5 py-2.5">Logged By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
                  {metrics.attendanceLogs.map((att) => (
                    <tr key={att.id}>
                      <td className="px-3.5 py-2.5 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {formatDateShort(att.activityDate)}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 font-semibold whitespace-nowrap ${
                          att.status === 'Present'
                            ? 'text-emerald-400'
                            : att.status === 'Official Outside Work'
                            ? 'text-sky-400'
                            : att.status === 'Leave'
                            ? 'text-amber-300'
                            : 'text-red-400'
                        }`}
                      >
                        {att.status}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-300">
                        {att.reason || att.outsideWorkNote || '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-400 whitespace-nowrap">
                        {att.updatedBy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 2. Buyer Activity Drilldown Modal
interface BuyerDrilldownModalProps {
  buyerRow: MonthlyBuyerContributionRow | null;
  memberName: string;
  monthLabel: string;
  onClose: () => void;
}

export const BuyerDrilldownModal: React.FC<BuyerDrilldownModalProps> = ({
  buyerRow,
  memberName,
  monthLabel,
  onClose,
}) => {
  if (!buyerRow) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Buyer Contribution Activity Records"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#101622] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              {buyerRow.buyerName} ({buyerRow.buyerCode}) — Activity Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {memberName} · {monthLabel} · {buyerRow.distinctOrdersCount} distinct order(s) · {buyerRow.entries.length} submitted record(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="overflow-x-auto rounded-lg border border-[#1E2736]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#0E141F] text-[11px] font-semibold text-slate-300">
                <tr className="border-b border-[#1E2736]">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Order / Style / Color</th>
                  <th className="px-3 py-2.5">Outcome &amp; Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
                {buyerRow.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {formatDateShort(e.activityDate)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-sky-300 whitespace-nowrap">
                      {activityTypeLabel(e.activityType)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {e.orderNumber ? (
                        <div>
                          <span className="font-mono font-semibold">
                            {e.orderNumber}
                          </span>
                          {e.colorName && (
                            <span className="text-slate-400"> · {e.colorName}</span>
                          )}
                          {e.styleDescription && (
                            <div className="text-[11px] text-slate-400">
                              {e.styleDescription}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">
                      <div>{e.activityDetails}</div>
                      {e.inspectionNotes && (
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Note: {e.inspectionNotes}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// 3. Score Calculation Explanation Modal
interface ScoreBreakdownModalProps {
  open: boolean;
  metrics: MonthlyCardComputedMetrics;
  onClose: () => void;
}

export const ScoreBreakdownModal: React.FC<ScoreBreakdownModalProps> = ({
  open,
  metrics,
  onClose,
}) => {
  if (!open) return null;
  const evalData = metrics.scoreEvaluation;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Score Calculation Breakdown"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#101622] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Transparent Monthly Score Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {metrics.fullName} · {metrics.monthLabel} · Formula v{evalData.formulaVersion ?? 1}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex items-center justify-between rounded-lg border border-[#263244] bg-[#0D131E] px-4 py-3">
            <span className="text-xs text-slate-300">
              Final Computed Monthly Score (out of 100)
            </span>
            <span className="font-mono text-xl font-bold text-[#EAB308] tabular-nums">
              {evalData.totalScore !== null ? `${evalData.totalScore} / 100` : 'N/A'}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#1E2736]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#0E141F] text-[11px] font-semibold text-slate-300">
                <tr className="border-b border-[#1E2736]">
                  <th className="px-3 py-2.5">Criterion</th>
                  <th className="px-3 py-2.5 text-right">Config Wt</th>
                  <th className="px-3 py-2.5 text-right">Effective Wt</th>
                  <th className="px-3 py-2.5 text-right">Raw Score</th>
                  <th className="px-3 py-2.5 text-right">Weighted Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
                {evalData.breakdown.map((row) => (
                  <tr key={row.criterionId}>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-100">{row.label}</div>
                      <div className="text-[11px] text-slate-400">
                        {row.explanation}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-400">
                      {row.configuredWeight}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                      {row.applicable ? `${row.effectiveWeight}%` : 'Excluded'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-200">
                      {row.rawScore !== null ? `${row.rawScore}%` : 'N/A'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#EAB308]">
                      {row.applicable ? row.weightedPoints.toFixed(2) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-400">
            Criteria marked Excluded had zero recorded opportunities in this month and were re-normalized across applicable criteria so the member is never penalized for unavailable opportunities.
          </p>
        </div>
      </div>
    </div>
  );
};

// 4. Monthly Closing / Finalize & Authorized Revision Modal
interface MonthlyClosingModalProps {
  open: boolean;
  isFinalized: boolean;
  snapshot: MonthlyPerformanceSnapshot | null;
  liveMetrics: MonthlyCardComputedMetrics;
  onClose: () => void;
  onConfirmFinalize: (closingNotes: string) => void;
  onConfirmRevision: (reason: string) => void;
}

export const MonthlyClosingModal: React.FC<MonthlyClosingModalProps> = ({
  open,
  isFinalized,
  snapshot,
  liveMetrics,
  onClose,
  onConfirmFinalize,
  onConfirmRevision,
}) => {
  const [notes, setNotes] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setNotes('');
    setError('');
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Monthly Closing & Snapshot Workflow"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#283549] bg-[#101622] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#EAB308]" />
            <h2 className="text-base font-semibold text-slate-100">
              {isFinalized
                ? 'Authorized Snapshot Revision'
                : 'Monthly Closing & Finalize Card'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-xs">
          <div className="rounded-lg border border-[#232E40] bg-[#0D131E] p-4 space-y-1.5">
            <div className="font-semibold text-slate-100">
              {liveMetrics.fullName} ({liveMetrics.employeeId}) · {liveMetrics.monthLabel}
            </div>
            <div className="text-slate-400">
              Attendance Logged: {liveMetrics.totalRecordedAttendanceDays} days ({liveMetrics.presentDays} Present, {liveMetrics.leaveDays} Leave, {liveMetrics.absentDays} Absent, {liveMetrics.officialOutsideWorkDays} Outside Work)
            </div>
            <div className="text-slate-400">
              Live Activity Totals: {formatNumber(liveMetrics.totalActivitySessions)} sessions · {formatNumber(liveMetrics.inlineGarmentsChecked)} pcs checked · {formatNumber(liveMetrics.totalDefectsFound)} defects
            </div>
          </div>

          {liveMetrics.missingEntryDates.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-950/20 p-3.5 text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <div className="font-semibold">
                  {liveMetrics.missingEntryDates.length} weekday(s) have no submitted activity entry
                </div>
                <div className="mt-0.5 text-[11px] text-amber-300/90">
                  {liveMetrics.missingEntryDates.slice(0, 8).map((d) => formatDateShort(d)).join(', ')}
                  {liveMetrics.missingEntryDates.length > 8 ? ' ...' : ''}
                </div>
              </div>
            </div>
          )}

          {isFinalized && snapshot && (
            <div className="rounded-lg border border-[#232E40] bg-[#131A26] p-3.5 text-slate-300">
              Previously finalized on{' '}
              <span className="font-mono">{formatDateShort(snapshot.finalizedAt.slice(0, 10))}</span>{' '}
              by <strong>{snapshot.finalizedByUserName}</strong>. Recording an authorized revision preserves the previous snapshot in revision history and updates the official card with current live records.
            </div>
          )}

          <div>
            <label className="block font-medium text-slate-200">
              {isFinalized
                ? 'Mandatory Revision Reason *'
                : 'Closing Remarks (Optional)'}
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setError('');
              }}
              placeholder={
                isFinalized
                  ? 'Document why this finalized monthly report is being revised...'
                  : 'Optional closing verification summary...'
              }
              className="mt-1.5 w-full rounded-lg border border-[#283549] bg-[#0B0F17] p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
            {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#1E2736]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#283549] bg-[#131A26] px-4 py-2 font-medium text-slate-300 hover:bg-[#192334]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (isFinalized) {
                  if (!notes.trim()) {
                    setError('A revision reason is mandatory to preserve audit integrity.');
                    return;
                  }
                  onConfirmRevision(notes.trim());
                } else {
                  onConfirmFinalize(notes.trim());
                }
              }}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 font-semibold text-slate-950 hover:bg-[#E5C158]"
            >
              {isFinalized
                ? 'Commit Authorized Revision'
                : 'Finalize & Lock Monthly Snapshot'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
