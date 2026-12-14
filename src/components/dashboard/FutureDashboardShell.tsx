import React from 'react';
import { ArrowLeft, CalendarRange, TrendingUp } from 'lucide-react';
import { GarmentOrder, GpqUser } from '../../types/erp';
import { formatNumber, getOrderQuantities } from '../../utils/calculations';

interface FutureDashboardShellProps {
  mode: 'gpq-performance' | 'monthly-card';
  orders: GarmentOrder[];
  users: GpqUser[];
  onBackToOrderTracker: () => void;
}

export const FutureDashboardShell: React.FC<FutureDashboardShellProps> = ({
  mode,
  orders,
  users,
  onBackToOrderTracker,
}) => {
  const isGpq = mode === 'gpq-performance';

  const totalUnits = orders.reduce(
    (sum, o) => sum + getOrderQuantities(o).totalQty,
    0
  );
  const activeGpqCount = users.filter((u) => u.status === 'Active').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            {isGpq
              ? 'Dashboard 02: GPQ Performance Tracker'
              : 'Dashboard 03: Monthly Performance Card'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Architectural slot reserved for Stage 2 analytics expansion
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToOrderTracker}
          className="inline-flex items-center gap-2 rounded-lg border border-[#283549] bg-[#131A26] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#192232]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Order Tracker</span>
        </button>
      </div>

      <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-8">
        <div className="flex max-w-2xl items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-400">
            {isGpq ? (
              <TrendingUp className="h-5 w-5" />
            ) : (
              <CalendarRange className="h-5 w-5" />
            )}
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              {isGpq
                ? 'Individual & Team GPQ KPI Module — Ready for Stage 2'
                : 'Monthly GPQ Scorecard & Export — Ready for Stage 2'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {isGpq
                ? 'This module is pre-wired to the shared Order, Inspection, and Daily Activity database collections. Once your scoring criteria are finalized in Stage 2, individual pass-rate percentages, defect-per-hundred-units (DHU), and buyer turnaround times will compute live here.'
                : 'This module will aggregate monthly inspection throughput, on-time shipment accuracy, and monthly GPQ evaluation cards with Excel/PDF export once finalized in Stage 2.'}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[#1E2736] bg-[#0D121B] p-3.5">
                <div className="text-[11px] text-slate-400">Indexed Orders</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                  {orders.length}
                </div>
              </div>
              <div className="rounded-lg border border-[#1E2736] bg-[#0D121B] p-3.5">
                <div className="text-[11px] text-slate-400">Active GPQ Staff</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                  {activeGpqCount}
                </div>
              </div>
              <div className="rounded-lg border border-[#1E2736] bg-[#0D121B] p-3.5">
                <div className="text-[11px] text-slate-400">Tracked Volume</div>
                <div className="mt-1 font-mono text-lg font-bold text-sky-400 tabular-nums">
                  {formatNumber(totalUnits)} pcs
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
