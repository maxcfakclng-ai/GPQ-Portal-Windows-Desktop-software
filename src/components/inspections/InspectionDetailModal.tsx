import React from 'react';
import { CheckCircle2, Clock, Edit3, ShieldAlert, X } from 'lucide-react';
import { StandaloneInspectionRecord } from '../../types/erp';
import { formatDateShort, formatNumber } from '../../utils/calculations';

interface InspectionDetailModalProps {
  record: StandaloneInspectionRecord | null;
  allRecords: StandaloneInspectionRecord[];
  onClose: () => void;
  onEdit: (record: StandaloneInspectionRecord) => void;
}

export const InspectionDetailModal: React.FC<InspectionDetailModalProps> = ({
  record,
  allRecords,
  onClose,
  onEdit,
}) => {
  if (!record) return null;

  const lotHistory = allRecords
    .filter(
      (r) =>
        r.buyerId === record.buyerId &&
        r.orderNumber.trim().toLowerCase() ===
          record.orderNumber.trim().toLowerCase() &&
        r.lotNumber.trim().toLowerCase() ===
          record.lotNumber.trim().toLowerCase()
    )
    .sort((a, b) =>
      `${b.inspectionDate}::${b.createdAt}`.localeCompare(
        `${a.inspectionDate}::${a.createdAt}`
      )
    );

  const renderBadge = (result: StandaloneInspectionRecord['inspectionResult']) => {
    if (result === 'PASS') {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-950/30 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          PASS
        </span>
      );
    }
    if (result === 'FAIL') {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-red-500/35 bg-red-950/30 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-300">
          <ShieldAlert className="h-3 w-3" />
          FAIL
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-950/30 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
        <Clock className="h-3 w-3" />
        PENDING
      </span>
    );
  };

  const fields = [
    { label: '1. Merchandiser Name', value: record.merchandiserName },
    { label: '2. Assign GPQ Name', value: record.assignedGpqName },
    { label: '3. Buyer', value: record.buyerName },
    { label: '4. Customer', value: record.customer },
    { label: '5. Order Number', value: record.orderNumber, mono: true },
    { label: '6. Lot Number', value: record.lotNumber, mono: true },
    { label: '7. Style Code', value: record.styleCode, mono: true },
    { label: '8. Style Description', value: record.styleDescription },
    { label: '9. Season', value: record.season || '—' },
    { label: '10. Product Group', value: record.productGroup || '—' },
    { label: '11. Product Type', value: record.productType || '—' },
    {
      label: '12. Ship Date (PO)',
      value: formatDateShort(record.shipDatePO),
      mono: true,
    },
    {
      label: '13. Ship Date (Revised)',
      value: formatDateShort(record.shipDateRevised),
      mono: true,
    },
    {
      label: '14. Combo / Main Color Code',
      value: record.comboMainColorCode || '—',
      mono: true,
    },
    {
      label: '15. Total Order Qty (Pcs)',
      value: formatNumber(record.totalOrderQty),
      mono: true,
    },
    {
      label: '16. Total Shipped Qty (Pcs)',
      value: formatNumber(record.totalShippedQty),
      mono: true,
    },
    { label: '17. Inspection Type', value: record.inspectionTypeName },
    {
      label: 'Inspection Date',
      value: formatDateShort(record.inspectionDate),
      mono: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="insp-detail-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#111824] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="insp-detail-title"
              className="text-base font-bold text-slate-100"
            >
              Inspection Record · {record.orderNumber} ({record.lotNumber})
            </h2>
            {renderBadge(record.inspectionResult)}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close inspection details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((f) => (
              <div
                key={f.label}
                className="rounded-lg border border-[#1E2736] bg-[#0D131E] px-3.5 py-2.5"
              >
                <div className="text-[11px] font-medium text-slate-400">
                  {f.label}
                </div>
                <div
                  className={`mt-1 text-xs font-semibold text-slate-100 ${
                    f.mono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {f.value}
                </div>
              </div>
            ))}
          </div>

          {record.shippedOverrideReason && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
              <span className="font-semibold">Admin Shipped Qty Override Reason: </span>
              {record.shippedOverrideReason}
            </div>
          )}

          {record.failReason && (
            <div className="rounded-lg border border-[#232E40] bg-[#0D131E] px-4 py-3">
              <div className="text-[11px] font-medium text-slate-400">
                Inspection Notes / Findings
              </div>
              <div className="mt-1 text-xs text-slate-200">
                {record.failReason}
              </div>
            </div>
          )}

          {/* Complete Lot Inspection Attempt History */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
              Inspection History for {record.orderNumber} / {record.lotNumber} (
              {lotHistory.length})
            </h3>
            <div className="overflow-x-auto rounded-lg border border-[#232E40]">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="border-b border-[#232E40] bg-[#0D131E] text-slate-300">
                    <th className="border-r border-[#1E2736] px-3 py-2 font-semibold">
                      Inspection Date
                    </th>
                    <th className="border-r border-[#1E2736] px-3 py-2 font-semibold">
                      Inspection Type
                    </th>
                    <th className="border-r border-[#1E2736] px-3 py-2 font-semibold">
                      Result
                    </th>
                    <th className="border-r border-[#1E2736] px-3 py-2 font-semibold">
                      Assigned GPQ
                    </th>
                    <th className="px-3 py-2 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2736]">
                  {lotHistory.map((h) => (
                    <tr
                      key={h.id}
                      className={
                        h.id === record.id
                          ? 'bg-sky-500/10'
                          : 'hover:bg-[#161F2E]'
                      }
                    >
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatDateShort(h.inspectionDate)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-slate-200 whitespace-nowrap">
                        {h.inspectionTypeName}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 whitespace-nowrap">
                        {renderBadge(h.inspectionResult)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-slate-300 whitespace-nowrap">
                        {h.assignedGpqName}
                      </td>
                      <td className="px-3 py-2 text-slate-400">
                        {h.failReason || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#1E2736] bg-[#141C2A] px-6 py-3.5">
          <div className="font-mono text-[11px] text-slate-500">
            Last updated: {record.updatedAt.slice(0, 10)}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Record</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#2A374C] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#182235]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
