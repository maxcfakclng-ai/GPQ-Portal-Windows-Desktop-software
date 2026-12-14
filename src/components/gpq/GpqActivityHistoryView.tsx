import React from 'react';
import {
  Edit3,
  Eye,
  FileText,
  Search,
  X,
} from 'lucide-react';
import {
  GpqActivityEntry,
  GpqAttendanceRecord,
  GpqDailySubmission,
  GpqUser,
} from '../../types/erp';
import { formatDateShort } from '../../utils/calculations';
import {
  activityTypeLabel,
  GpqDashboardFilters,
  isDateWithinWindow,
  resolveDateRangePreset,
} from '../../utils/gpqPerformanceEngine';

interface GpqActivityHistoryViewProps {
  activeUser: GpqUser;
  submissions: GpqDailySubmission[];
  attendanceRecords: GpqAttendanceRecord[];
  entries: GpqActivityEntry[];
  filters: GpqDashboardFilters;
  onEditSubmission: (sub: GpqDailySubmission) => void;
}

export const GpqActivityHistoryView: React.FC<GpqActivityHistoryViewProps> = ({
  activeUser,
  submissions,
  attendanceRecords,
  entries,
  filters,
  onEditSubmission,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'SUBMITTED' | 'DRAFT'>(
    'ALL'
  );
  const [inspectingSubmission, setInspectingSubmission] =
    React.useState<GpqDailySubmission | null>(null);

  const isAdmin = activeUser.role === 'ADMIN_HEAD';
  const dateWindow = React.useMemo(
    () =>
      resolveDateRangePreset(
        filters.datePreset,
        filters.customStartDate,
        filters.customEndDate
      ),
    [filters.datePreset, filters.customStartDate, filters.customEndDate]
  );

  const attendanceMap = React.useMemo(
    () => new Map(attendanceRecords.map((a) => [a.id, a])),
    [attendanceRecords]
  );

  const entriesBySub = React.useMemo(() => {
    const map = new Map<string, GpqActivityEntry[]>();
    for (const e of entries) {
      const list = map.get(e.submissionId) || [];
      list.push(e);
      map.set(e.submissionId, list);
    }
    return map;
  }, [entries]);

  const filteredSubmissions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...submissions]
      .filter((sub) => {
        // GPQ Member sees own drafts + own or team submitted? Requirement 8: GPQ Member can view their own activity history; Admin sees all
        if (!isAdmin && sub.gpqUserId !== activeUser.id) return false;
        if (filters.gpqUserId && sub.gpqUserId !== filters.gpqUserId) return false;
        if (!isDateWithinWindow(sub.activityDate, dateWindow)) return false;
        if (statusFilter !== 'ALL' && sub.submissionStatus !== statusFilter)
          return false;

        const subEntries = entriesBySub.get(sub.id) || [];
        if (filters.buyerId) {
          const matchesBuyer =
            sub.assignedBuyerFilterId === filters.buyerId ||
            subEntries.some((e) => e.buyerId === filters.buyerId);
          if (!matchesBuyer) return false;
        }
        if (filters.activityType) {
          if (!subEntries.some((e) => e.activityType === filters.activityType))
            return false;
        }
        if (q) {
          const att = attendanceMap.get(sub.attendanceId);
          const haystack = [
            sub.gpqMemberName,
            sub.employeeId,
            sub.activityDate,
            att?.status || '',
            att?.reason || '',
            ...subEntries.map(
              (e) =>
                `${e.orderNumber || ''} ${e.buyerName || ''} ${e.colorName || ''} ${
                  e.activityDetails
                }`
            ),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.activityDate.localeCompare(a.activityDate));
  }, [
    submissions,
    isAdmin,
    activeUser.id,
    filters,
    dateWindow,
    statusFilter,
    searchQuery,
    entriesBySub,
    attendanceMap,
  ]);

  const inspectingAttendance = inspectingSubmission
    ? attendanceMap.get(inspectingSubmission.attendanceId)
    : undefined;
  const inspectingEntries = inspectingSubmission
    ? entriesBySub.get(inspectingSubmission.id) || []
    : [];

  return (
    <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            GPQ Activity History &amp; Submission Drilldown ({filteredSubmissions.length})
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Person-wise, date-wise, buyer-wise, and order-wise daily activity logs with audit metadata
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order, buyer, GPQ, note..."
              className="w-56 rounded-lg border border-[#283549] bg-[#0B0F17] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'SUBMITTED' | 'DRAFT')
            }
            className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="DRAFT">Drafts</option>
          </select>
        </div>
      </div>

      {filteredSubmissions.length === 0 ? (
        <div className="flex h-44 flex-col items-center justify-center text-center">
          <FileText className="h-8 w-8 text-slate-600" />
          <div className="mt-2 text-xs font-medium text-slate-300">
            No daily activity submissions match the current filter
          </div>
          <p className="mt-1 max-w-md text-[11px] text-slate-500">
            Click &ldquo;+ Add Daily Activity&rdquo; to submit today&rsquo;s attendance, inspections, PP meetings, and sample/test checks.
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-[#1E2736]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#0E141F] text-[11px] font-semibold text-slate-300">
              <tr className="border-b border-[#1E2736]">
                <th className="px-3.5 py-2.5 whitespace-nowrap">Date</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">GPQ Member</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Attendance</th>
                <th className="px-3.5 py-2.5">Summary of Activities</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
              {filteredSubmissions.map((sub) => {
                const att = attendanceMap.get(sub.attendanceId);
                const subEntries = entriesBySub.get(sub.id) || [];
                const canEdit = isAdmin || sub.gpqUserId === activeUser.id;
                const typeCounts = new Map<string, number>();
                for (const e of subEntries) {
                  const lbl = activityTypeLabel(e.activityType);
                  typeCounts.set(lbl, (typeCounts.get(lbl) || 0) + 1);
                }
                const summaryParts = Array.from(typeCounts.entries()).map(
                  ([lbl, cnt]) => `${lbl} (${cnt})`
                );

                return (
                  <tr key={sub.id} className="hover:bg-[#121926]">
                    <td className="px-3.5 py-2.5 font-mono text-slate-200 whitespace-nowrap tabular-nums">
                      {formatDateShort(sub.activityDate)}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-slate-100">
                        {sub.gpqMemberName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {sub.employeeId}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          att?.status === 'Leave'
                            ? 'border-amber-500/35 bg-amber-950/30 text-amber-300'
                            : att?.status === 'Absent'
                            ? 'border-red-500/35 bg-red-950/30 text-red-300'
                            : att?.status === 'Official Outside Work'
                            ? 'border-sky-500/35 bg-sky-950/30 text-sky-300'
                            : 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300'
                        }`}
                      >
                        {att?.status || 'Present'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300">
                      {summaryParts.length > 0
                        ? summaryParts.join(' · ')
                        : att?.reason || att?.outsideWorkNote || 'Attendance logged'}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          sub.submissionStatus === 'SUBMITTED'
                            ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-300'
                            : 'border-amber-500/35 bg-amber-950/25 text-amber-300'
                        }`}
                      >
                        {sub.submissionStatus}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectingSubmission(sub)}
                          className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#141C2B] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Details</span>
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditSubmission(sub)}
                            className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#141C2B] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>
                              {sub.submissionStatus === 'DRAFT' ? 'Resume' : 'Edit'}
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Drilldown Detail Modal */}
      {inspectingSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="GPQ Activity Submission Details"
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#121926] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
              <div>
                <h4 className="text-base font-semibold text-slate-100">
                  {inspectingSubmission.gpqMemberName} —{' '}
                  {formatDateShort(inspectingSubmission.activityDate)}
                </h4>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                  ID: {inspectingSubmission.employeeId} · Status:{' '}
                  {inspectingSubmission.submissionStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingSubmission(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {/* Attendance card */}
              <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                  Attendance &amp; Outside Work
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-100">
                    {inspectingAttendance?.status || 'Present'}
                  </span>
                  {inspectingAttendance?.reason && (
                    <span className="text-slate-300">
                      Reason: {inspectingAttendance.reason}
                    </span>
                  )}
                  {inspectingAttendance?.outsideWorkNote && (
                    <span className="text-slate-300">
                      Outside Work Note: {inspectingAttendance.outsideWorkNote}
                    </span>
                  )}
                </div>
              </div>

              {/* Itemized Activities */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Recorded Activities ({inspectingEntries.length})
                </div>
                {inspectingEntries.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                    No activity line items recorded on this date.
                  </div>
                ) : (
                  inspectingEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sky-300">
                            {activityTypeLabel(entry.activityType)}
                          </span>
                          {entry.buyerName && (
                            <span className="text-slate-300">
                              · {entry.buyerName}
                            </span>
                          )}
                          {entry.orderNumber && (
                            <span className="font-mono text-slate-200">
                              · {entry.orderNumber}
                            </span>
                          )}
                          {entry.colorName && (
                            <span className="text-slate-400">
                              ({entry.colorName})
                            </span>
                          )}
                        </div>
                        {entry.result && (
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              entry.result === 'PASS'
                                ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300'
                                : entry.result === 'FAIL'
                                ? 'border-red-500/35 bg-red-950/30 text-red-300'
                                : entry.result === 'MIXED'
                                ? 'border-amber-500/35 bg-amber-950/30 text-amber-300'
                                : 'border-[#283549] bg-[#141C2B] text-slate-300'
                            }`}
                          >
                            {entry.result}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 text-slate-300">
                        {entry.activityDetails}
                      </div>

                      {entry.failureReasons && entry.failureReasons.length > 0 && (
                        <div className="mt-1.5 text-[11px] text-red-300">
                          Failure Reasons: {entry.failureReasons.join('; ')}
                        </div>
                      )}
                      {entry.failureReason && (
                        <div className="mt-1.5 text-[11px] text-red-300">
                          Failure Reason: {entry.failureReason}
                        </div>
                      )}
                      {entry.inspectionNotes && (
                        <div className="mt-1 text-[11px] text-slate-400">
                          Notes: {entry.inspectionNotes}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Audit Metadata */}
              <div className="rounded-xl border border-[#1E2736] bg-[#0B0F17] p-3.5 font-mono text-[11px] text-slate-400">
                <div>
                  Created by: {inspectingSubmission.createdBy} ·{' '}
                  {new Date(inspectingSubmission.createdAt).toLocaleString()}
                </div>
                <div className="mt-0.5">
                  Last updated by: {inspectingSubmission.updatedBy} ·{' '}
                  {new Date(inspectingSubmission.updatedAt).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#1E2736] bg-[#151E2E] px-6 py-3.5">
              {(isAdmin || inspectingSubmission.gpqUserId === activeUser.id) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectingSubmission;
                    setInspectingSubmission(null);
                    onEditSubmission(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Record</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectingSubmission(null)}
                className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
