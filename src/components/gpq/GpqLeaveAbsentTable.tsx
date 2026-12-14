import React from 'react';
import { ArrowUpDown, Download } from 'lucide-react';
import { GpqAttendanceRecord } from '../../types/erp';
import { formatDateShort } from '../../utils/calculations';

interface GpqLeaveAbsentTableProps {
  records: GpqAttendanceRecord[];
  dateWindowLabel: string;
}

type SortField = 'date' | 'name' | 'status';

export const GpqLeaveAbsentTable: React.FC<GpqLeaveAbsentTableProps> = ({
  records,
  dateWindowLabel,
}) => {
  const [sortField, setSortField] = React.useState<SortField>('date');
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc');

  const sorted = React.useMemo(() => {
    const copy = [...records];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.activityDate.localeCompare(b.activityDate);
      } else if (sortField === 'name') {
        cmp = a.gpqMemberName.localeCompare(b.gpqMemberName);
      } else {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [records, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'date' ? 'desc' : 'asc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'GPQ Member Name',
      'Employee ID',
      'Attendance Status',
      'Reason',
    ];
    const escapeCell = (val: string) =>
      `"${String(val || '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escapeCell).join(','),
      ...sorted.map((r) =>
        [
          r.activityDate,
          r.gpqMemberName,
          r.employeeId,
          r.status,
          r.reason || '',
        ]
          .map(escapeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gpq-leave-absent-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            GPQ Leave &amp; Absent Report ({sorted.length})
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Buyer-independent attendance log for {dateWindowLabel} (Official Outside Work is excluded from Leave/Absent)
          </p>
        </div>

        <button
          type="button"
          disabled={sorted.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0E141F] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-40 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="flex h-36 flex-col items-center justify-center text-center">
          <div className="text-xs font-medium text-slate-300">
            No Leave or Absent records in selected range
          </div>
          <p className="mt-1 max-w-md text-[11px] text-slate-500">
            Submitted Leave and Absent entries appear here automatically with member ID and reason.
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-[#1E2736]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#0E141F] text-[11px] font-semibold text-slate-300">
              <tr className="border-b border-[#1E2736]">
                <th className="px-3.5 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-sky-300"
                  >
                    <span>Date</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-sky-300"
                  >
                    <span>GPQ Member Name</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Employee ID</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-sky-300"
                  >
                    <span>Attendance Status</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3.5 py-2.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2333] bg-[#0B0F17]">
              {sorted.map((rec) => (
                <tr key={rec.id} className="hover:bg-[#121926]">
                  <td className="px-3.5 py-2.5 font-mono text-slate-200 whitespace-nowrap tabular-nums">
                    {formatDateShort(rec.activityDate)}
                  </td>
                  <td className="px-3.5 py-2.5 font-medium text-slate-100 whitespace-nowrap">
                    {rec.gpqMemberName}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-400 whitespace-nowrap">
                    {rec.employeeId}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        rec.status === 'Leave'
                          ? 'border-amber-500/35 bg-amber-950/30 text-amber-300'
                          : 'border-red-500/35 bg-red-950/30 text-red-300'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-300">
                    {rec.reason || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
