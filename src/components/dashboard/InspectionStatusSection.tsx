import React from 'react';
import {
  ClipboardCheck,
  Edit3,
  FilterX,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  Buyer,
  GarmentOrder,
  GpqUser,
  InspectionResult,
  InspectionStage,
  InspectionTypeOption,
  StandaloneInspectionRecord,
} from '../../types/erp';
import {
  calculateStageInspectionStatuses,
  formatDateShort,
  formatNumber,
  getLatestStandaloneInspections,
} from '../../utils/calculations';

interface InspectionStatusSectionProps {
  orders: GarmentOrder[];
  buyers: Buyer[];
  users?: GpqUser[];
  standaloneInspections?: StandaloneInspectionRecord[];
  inspectionTypes?: InspectionTypeOption[];
  canUpdateInspection: boolean;
  onQuickUpdateInspection: (
    orderId: string,
    stage: InspectionStage,
    colorLineId: string,
    result: InspectionResult,
    failReason?: string
  ) => void;
  onOpenNewInspection?: () => void;
  onEditStandaloneInspection?: (record: StandaloneInspectionRecord) => void;
}

export const InspectionStatusSection: React.FC<InspectionStatusSectionProps> = ({
  orders,
  buyers,
  users = [],
  standaloneInspections = [],
  inspectionTypes = [],
  canUpdateInspection,
  onQuickUpdateInspection,
  onOpenNewInspection,
  onEditStandaloneInspection,
}) => {
  const [selectedBuyerId, setSelectedBuyerId] = React.useState('');
  const [selectedOrderNumber, setSelectedOrderNumber] = React.useState('');
  const [selectedGpqId, setSelectedGpqId] = React.useState('');
  const [selectedTypeId, setSelectedTypeId] = React.useState('');
  const [selectedDate, setSelectedDate] = React.useState('');

  const [editingStage, setEditingStage] = React.useState<InspectionStage | null>(
    null
  );
  const [drilldownTab, setDrilldownTab] = React.useState<
    'standalone' | 'regular'
  >('standalone');

  // Modal state for logging/updating regular order stage inspection
  const [modalOrderId, setModalOrderId] = React.useState('');
  const [modalColorLineId, setModalColorLineId] = React.useState('');
  const [modalResult, setModalResult] = React.useState<InspectionResult>('PASS');
  const [modalFailReason, setModalFailReason] = React.useState('');

  const scopedOrders = React.useMemo(() => {
    if (!selectedBuyerId) return orders;
    return orders.filter((o) => o.buyerId === selectedBuyerId);
  }, [orders, selectedBuyerId]);

  const availableOrderOptions = React.useMemo(() => {
    const map = new Map<string, { orderNumber: string; label: string }>();
    for (const o of scopedOrders) {
      const key = o.orderNumber.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          orderNumber: o.orderNumber,
          label: `${o.orderNumber} · ${o.styleCode}`,
        });
      }
    }
    for (const rec of standaloneInspections) {
      if (selectedBuyerId && rec.buyerId !== selectedBuyerId) continue;
      const key = rec.orderNumber.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          orderNumber: rec.orderNumber,
          label: `${rec.orderNumber} · ${rec.styleCode} (Inspection)`,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.orderNumber.localeCompare(b.orderNumber)
    );
  }, [scopedOrders, standaloneInspections, selectedBuyerId]);

  React.useEffect(() => {
    if (
      selectedOrderNumber &&
      !availableOrderOptions.some(
        (o) => o.orderNumber.toLowerCase() === selectedOrderNumber.toLowerCase()
      )
    ) {
      setSelectedOrderNumber('');
    }
  }, [availableOrderOptions, selectedOrderNumber]);

  const sortedTypes = React.useMemo(
    () =>
      [...inspectionTypes]
        .filter((t) => t.active)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [inspectionTypes]
  );

  const stageSummaries = React.useMemo(
    () =>
      calculateStageInspectionStatuses(
        orders,
        selectedBuyerId || undefined,
        selectedOrderNumber || undefined,
        standaloneInspections,
        inspectionTypes,
        {
          gpqId: selectedGpqId || undefined,
          inspectionTypeId: selectedTypeId || undefined,
          inspectionDate: selectedDate || undefined,
        }
      ),
    [
      orders,
      selectedBuyerId,
      selectedOrderNumber,
      standaloneInspections,
      inspectionTypes,
      selectedGpqId,
      selectedTypeId,
      selectedDate,
    ]
  );

  const typeTileLookup = React.useMemo(() => {
    const map = new Map<string, InspectionStage>();
    for (const t of inspectionTypes) {
      if (t.dashboardTile) map.set(t.id, t.dashboardTile);
    }
    return map;
  }, [inspectionTypes]);

  const stageStandaloneRecords = React.useMemo(() => {
    if (!editingStage) return [];
    const latest = getLatestStandaloneInspections(standaloneInspections, {
      buyerId: selectedBuyerId || undefined,
      orderNumber: selectedOrderNumber || undefined,
      gpqId: selectedGpqId || undefined,
      inspectionTypeId: selectedTypeId || undefined,
      inspectionDate: selectedDate || undefined,
    });
    return latest
      .filter((r) => typeTileLookup.get(r.inspectionTypeId) === editingStage)
      .sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate));
  }, [
    editingStage,
    standaloneInspections,
    selectedBuyerId,
    selectedOrderNumber,
    selectedGpqId,
    selectedTypeId,
    selectedDate,
    typeTileLookup,
  ]);

  const hasFilters = Boolean(
    selectedBuyerId ||
      selectedOrderNumber ||
      selectedGpqId ||
      selectedTypeId ||
      selectedDate
  );

  const openStageModal = (stage: InspectionStage) => {
    const defaultOrder =
      scopedOrders.find(
        (o) =>
          selectedOrderNumber &&
          o.orderNumber.toLowerCase() === selectedOrderNumber.toLowerCase()
      ) || scopedOrders[0];

    setEditingStage(stage);
    setModalOrderId(defaultOrder?.id || '');
    setModalColorLineId(defaultOrder?.colorLines[0]?.id || '');
    setModalResult('PASS');
    setModalFailReason('');

    const hasStandaloneForStage = getLatestStandaloneInspections(
      standaloneInspections
    ).some((r) => typeTileLookup.get(r.inspectionTypeId) === stage);
    setDrilldownTab(hasStandaloneForStage || !defaultOrder ? 'standalone' : 'regular');
  };

  const selectedModalOrder = orders.find((o) => o.id === modalOrderId);

  const handleSaveStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStage || !modalOrderId || !modalColorLineId) return;
    onQuickUpdateInspection(
      modalOrderId,
      editingStage,
      modalColorLineId,
      modalResult,
      modalResult === 'FAIL' ? modalFailReason.trim() : undefined
    );
    setEditingStage(null);
  };

  return (
    <section className="flex flex-col justify-between rounded-xl border border-[#232E40] bg-[#131A26] p-5">
      <div className="flex flex-col gap-3 border-b border-[#1E2736] pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Buyer-Wise Inspection Status
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Live status across 5 inspection checkpoints — includes regular orders &amp; standalone Inspection Entry records
            </p>
          </div>

          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBuyerId('');
                  setSelectedOrderNumber('');
                  setSelectedGpqId('');
                  setSelectedTypeId('');
                  setSelectedDate('');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#0E141F] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
              >
                <FilterX className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
            {onOpenNewInspection && (
              <button
                type="button"
                onClick={onOpenNewInspection}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
              >
                <Plus className="h-3 w-3" />
                <span>Log Inspection</span>
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Inspection Filters: Buyer, Order, GPQ, Inspection Type, Date */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-xs text-slate-400">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
          </div>
          <select
            value={selectedBuyerId}
            onChange={(e) => setSelectedBuyerId(e.target.value)}
            aria-label="Filter inspection status by Buyer"
            className="rounded-lg border border-[#283549] bg-[#0E141F] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="">All Buyers</option>
            {buyers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.buyerName}
              </option>
            ))}
          </select>

          <select
            value={selectedOrderNumber}
            onChange={(e) => setSelectedOrderNumber(e.target.value)}
            aria-label="Filter inspection status by Order"
            className="rounded-lg border border-[#283549] bg-[#0E141F] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="">
              All Orders ({availableOrderOptions.length})
            </option>
            {availableOrderOptions.map((o) => (
              <option key={o.orderNumber} value={o.orderNumber}>
                {o.label}
              </option>
            ))}
          </select>

          {users.length > 0 && (
            <select
              value={selectedGpqId}
              onChange={(e) => setSelectedGpqId(e.target.value)}
              aria-label="Filter inspection status by GPQ"
              className="rounded-lg border border-[#283549] bg-[#0E141F] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All GPQ</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          )}

          {sortedTypes.length > 0 && (
            <select
              value={selectedTypeId}
              onChange={(e) => setSelectedTypeId(e.target.value)}
              aria-label="Filter inspection status by Inspection Type"
              className="rounded-lg border border-[#283549] bg-[#0E141F] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Types</option>
              {sortedTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Filter inspection status by Date"
            className="rounded-lg border border-[#283549] bg-[#0E141F] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          />
        </div>
      </div>

      {/* 5 Separate Floating Status Cards (Screenshot_1 layout across all 5 categories) */}
      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {stageSummaries.map((item) => {
          const total = item.totalCount;
          const passPct =
            total > 0 ? ((item.passCount / total) * 100).toFixed(1) : '0.0';
          const failPct =
            total > 0 ? ((item.failCount / total) * 100).toFixed(1) : '0.0';
          const pendingPct =
            total > 0 ? ((item.pendingCount / total) * 100).toFixed(1) : '0.0';

          return (
            <button
              key={item.stage}
              type="button"
              onClick={() => openStageModal(item.stage)}
              className="flex cursor-pointer flex-col rounded-2xl border border-[#2A374C] bg-[#0D1420] px-2.5 py-3.5 text-left transition-colors hover:border-sky-500/50 hover:bg-[#121B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              title={`Click to inspect ${item.stage} records & updates`}
            >
              <div className="border-b border-[#1E2736] pb-2 text-center text-xs font-semibold tracking-tight text-slate-100 whitespace-nowrap">
                {item.stage}
              </div>

              <div className="mt-2.5 flex flex-col gap-1.5 text-[11px]">
                <div className="flex items-baseline justify-between gap-1 whitespace-nowrap">
                  <div className="flex items-baseline gap-1">
                    <span className="font-medium text-emerald-400">Pass -</span>
                    <span
                      className={`font-mono tabular-nums ${
                        item.passCount > 0
                          ? 'font-semibold text-emerald-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.passCount}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-emerald-400/80 tabular-nums">
                    ({passPct}%)
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-1 whitespace-nowrap">
                  <div className="flex items-baseline gap-1">
                    <span className="font-medium text-red-400">Fail -</span>
                    <span
                      className={`font-mono tabular-nums ${
                        item.failCount > 0
                          ? 'font-semibold text-red-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.failCount}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-red-400/80 tabular-nums">
                    ({failPct}%)
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-1 whitespace-nowrap">
                  <div className="flex items-baseline gap-1">
                    <span className="font-medium text-amber-400">Pending -</span>
                    <span
                      className={`font-mono tabular-nums ${
                        item.pendingCount > 0
                          ? 'font-semibold text-amber-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.pendingCount}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-amber-400/80 tabular-nums">
                    ({pendingPct}%)
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-end text-[11px] text-slate-500">
        <span>Click any stage tile to view inspection records or update status</span>
      </div>

      {/* Stage Drilldown & Quick Inspection Update Modal */}
      {editingStage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#121926] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  {editingStage} — Inspection Records &amp; Updates
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Latest standalone inspection entries &amp; regular order color-line stage updates
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStage(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sub-tabs */}
            <div className="flex items-center gap-2 border-b border-[#1E2736] bg-[#0F1520] px-6 py-2.5">
              <button
                type="button"
                onClick={() => setDrilldownTab('standalone')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  drilldownTab === 'standalone'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>
                  Inspection Entry Records ({stageStandaloneRecords.length})
                </span>
              </button>
              {canUpdateInspection && scopedOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDrilldownTab('regular')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    drilldownTab === 'regular'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Regular Order Stage Update ({scopedOrders.length})
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {drilldownTab === 'standalone' ? (
                <div className="space-y-3">
                  {stageStandaloneRecords.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#263244] bg-[#0B0F17] p-6 text-center text-xs text-slate-400">
                      No standalone inspection records currently mapped to{' '}
                      <span className="font-semibold text-slate-200">
                        {editingStage}
                      </span>{' '}
                      for the active filters.
                      {onOpenNewInspection && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStage(null);
                              onOpenNewInspection();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Log Inspection Entry</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    stageStandaloneRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-3.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-sky-400">
                              {rec.orderNumber}
                            </span>
                            <span className="font-mono text-[11px] text-slate-300">
                              {rec.lotNumber}
                            </span>
                            <span className="text-xs text-slate-200">
                              {rec.buyerName}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                rec.inspectionResult === 'PASS'
                                  ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300'
                                  : rec.inspectionResult === 'FAIL'
                                  ? 'border-red-500/35 bg-red-950/30 text-red-300'
                                  : 'border-amber-500/35 bg-amber-950/30 text-amber-300'
                              }`}
                            >
                              {rec.inspectionResult}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Style: {rec.styleCode} · GPQ: {rec.assignedGpqName} · Date:{' '}
                            <span className="font-mono">
                              {formatDateShort(rec.inspectionDate)}
                            </span>{' '}
                            · Qty:{' '}
                            <span className="font-mono">
                              {formatNumber(rec.totalShippedQty)}/
                              {formatNumber(rec.totalOrderQty)}
                            </span>
                          </div>
                          {rec.failReason && (
                            <div className="text-[11px] text-slate-300">
                              Note: {rec.failReason}
                            </div>
                          )}
                        </div>

                        {onEditStandaloneInspection && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStage(null);
                              onEditStandaloneInspection(rec);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#141C2B] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveStage} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Order Number
                    </label>
                    <select
                      value={modalOrderId}
                      onChange={(e) => {
                        const nextOrder = orders.find(
                          (o) => o.id === e.target.value
                        );
                        setModalOrderId(e.target.value);
                        setModalColorLineId(
                          nextOrder?.colorLines[0]?.id || ''
                        );
                      }}
                      className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      {scopedOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.orderNumber} — {o.buyerName} ({o.styleCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Color Entry
                    </label>
                    <select
                      value={modalColorLineId}
                      onChange={(e) => setModalColorLineId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      {selectedModalOrder?.colorLines.map((line) => (
                        <option key={line.id} value={line.id}>
                          {line.colorName} ({line.pcsPerPack} pcs/pack ·{' '}
                          {line.quantity} pcs)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Inspection Outcome
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-2">
                      {(['PASS', 'FAIL', 'PENDING'] as InspectionResult[]).map(
                        (res) => (
                          <button
                            key={res}
                            type="button"
                            onClick={() => setModalResult(res)}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                              modalResult === res
                                ? res === 'PASS'
                                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                                  : res === 'FAIL'
                                  ? 'border-red-500 bg-red-500/20 text-red-300'
                                  : 'border-amber-500 bg-amber-500/20 text-amber-300'
                                : 'border-[#283549] bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {res}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {modalResult === 'FAIL' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-300">
                        Fail Reason *
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={modalFailReason}
                        onChange={(e) => setModalFailReason(e.target.value)}
                        placeholder="Describe defect type, AQL finding, or corrective action required..."
                        className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingStage(null)}
                      className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      Save Inspection
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
