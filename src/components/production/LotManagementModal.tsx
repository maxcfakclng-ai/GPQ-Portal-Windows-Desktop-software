import React from 'react';
import {
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  History,
  Layers,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  Buyer,
  GarmentOrder,
  GpqUser,
  PortalDatabase,
  ProductionHistoryRecord,
} from '../../types/erp';
import { formatDateShort, formatNumber, getOrderQuantities } from '../../utils/calculations';
import {
  canUserManageProductionHistory,
  EffectiveOrderLot,
  resolveAllOrderLots,
} from '../../utils/productionHistoryEngine';

interface LotManagementModalProps {
  open: boolean;
  db: PortalDatabase;
  activeUser: GpqUser;
  initialOrderId?: string;
  onClose: () => void;
  onSaveLot: (payload: {
    editingLotId?: string;
    orderId: string;
    lotNumber: string;
    lotQty: number;
    shipDatePO?: string;
    shipDateRevised?: string;
    finalInspectionCompleted: boolean;
    finalInspectionDate: string;
    physicalShippedQty: number;
    gpqUserId: string;
    notes: string;
  }) => { ok: boolean; error?: string };
  onArchiveLot?: (
    lotId: string,
    reason: string
  ) => { ok: boolean; error?: string };
  onOpenClosingReportForLot: (
    lot: EffectiveOrderLot,
    existingRecord?: ProductionHistoryRecord
  ) => void;
}

export const LotManagementModal: React.FC<LotManagementModalProps> = ({
  open,
  db,
  activeUser,
  initialOrderId,
  onClose,
  onSaveLot,
  onArchiveLot,
  onOpenClosingReportForLot,
}) => {
  const [selectedOrderId, setSelectedOrderId] = React.useState(
    initialOrderId || db.orders[0]?.id || ''
  );
  const [editingLotId, setEditingLotId] = React.useState<string | undefined>(
    undefined
  );
  const [lotNumber, setLotNumber] = React.useState('LOT-01');
  const [lotQty, setLotQty] = React.useState('');
  const [shipDatePO, setShipDatePO] = React.useState('');
  const [shipDateRevised, setShipDateRevised] = React.useState('');
  const [finalCompleted, setFinalCompleted] = React.useState(false);
  const [finalDate, setFinalDate] = React.useState('');
  const [physicalShippedQty, setPhysicalShippedQty] = React.useState('0');
  const [gpqUserId, setGpqUserId] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [error, setError] = React.useState('');
  const [archiveTargetLot, setArchiveTargetLot] =
    React.useState<EffectiveOrderLot | null>(null);
  const [archiveReason, setArchiveReason] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    const ordId = initialOrderId || db.orders[0]?.id || '';
    setSelectedOrderId(ordId);
    setEditingLotId(undefined);
    setError('');
    setArchiveTargetLot(null);
    setArchiveReason('');
  }, [open, initialOrderId, db.orders]);

  const { lotsByOrderId } = React.useMemo(() => resolveAllOrderLots(db), [db]);

  const activeOrder: GarmentOrder | undefined = React.useMemo(
    () => db.orders.find((o) => o.id === selectedOrderId),
    [db.orders, selectedOrderId]
  );

  const activeBuyer: Buyer | undefined = React.useMemo(
    () =>
      activeOrder
        ? db.buyers.find((b) => b.id === activeOrder.buyerId)
        : undefined,
    [db.buyers, activeOrder]
  );

  const orderLots = React.useMemo(
    () => (activeOrder ? lotsByOrderId.get(activeOrder.id) || [] : []),
    [lotsByOrderId, activeOrder]
  );

  const orderQtySummary = React.useMemo(
    () =>
      activeOrder
        ? getOrderQuantities(activeOrder)
        : { totalQty: 0, shippedQty: 0, onProcessQty: 0, isFullyShipped: false },
    [activeOrder]
  );

  const allocatedQty = React.useMemo(
    () => orderLots.reduce((sum, l) => sum + (l.lotQty || 0), 0),
    [orderLots]
  );

  const canManage = activeOrder
    ? canUserManageProductionHistory(
        activeUser,
        activeBuyer,
        activeOrder.assignedGpqId || activeBuyer?.assignedGpqId
      )
    : false;

  const activeGpqUsers = React.useMemo(
    () => db.users.filter((u) => u.status === 'Active'),
    [db.users]
  );

  const currentEditingLot = React.useMemo(
    () =>
      editingLotId ? orderLots.find((l) => l.id === editingLotId) : undefined,
    [editingLotId, orderLots]
  );

  const prepareNewLot = () => {
    if (!activeOrder) return;
    const nextIdx = orderLots.length + 1;
    const allocatedExplicit = orderLots
      .filter((l) => !l.isSyntheticDefault)
      .reduce((s, l) => s + l.lotQty, 0);
    const remaining = Math.max(0, orderQtySummary.totalQty - allocatedExplicit);
    setEditingLotId(undefined);
    setLotNumber(`LOT-${String(nextIdx).padStart(2, '0')}`);
    setLotQty(String(remaining > 0 ? remaining : orderQtySummary.totalQty));
    setShipDatePO(activeOrder.shipDatePO || '');
    setShipDateRevised(activeOrder.shipDateRevised || '');
    setFinalCompleted(false);
    setFinalDate(new Date().toISOString().slice(0, 10));
    setPhysicalShippedQty('0');
    const candidateGpq =
      activeOrder.assignedGpqId || activeBuyer?.assignedGpqId || activeUser.id;
    const candidateActive = db.users.find(
      (u) => u.id === candidateGpq && u.status === 'Active'
    );
    setGpqUserId(candidateActive?.id || activeGpqUsers[0]?.id || '');
    setNotes('');
    setError('');
  };

  React.useEffect(() => {
    if (!open || !activeOrder) return;
    if (orderLots.length > 0 && !editingLotId) {
      const nextIdx = orderLots.length + 1;
      const allocatedExplicit = orderLots
        .filter((l) => !l.isSyntheticDefault)
        .reduce((s, l) => s + l.lotQty, 0);
      const remaining = Math.max(0, orderQtySummary.totalQty - allocatedExplicit);
      setLotNumber(
        orderLots.some((l) => l.isSyntheticDefault)
          ? 'LOT-01'
          : `LOT-${String(nextIdx).padStart(2, '0')}`
      );
      setLotQty(String(remaining > 0 ? remaining : orderQtySummary.totalQty));
      setShipDatePO(activeOrder.shipDatePO || '');
      setShipDateRevised(activeOrder.shipDateRevised || '');
      setFinalCompleted(false);
      setFinalDate(new Date().toISOString().slice(0, 10));
      setPhysicalShippedQty('0');
      const candidateGpq =
        activeOrder.assignedGpqId || activeBuyer?.assignedGpqId || activeUser.id;
      const candidateActive = db.users.find(
        (u) => u.id === candidateGpq && u.status === 'Active'
      );
      setGpqUserId(candidateActive?.id || activeGpqUsers[0]?.id || '');
      setNotes('');
    }
  }, [
    open,
    activeOrder,
    orderLots,
    editingLotId,
    orderQtySummary.totalQty,
    activeBuyer?.assignedGpqId,
    activeUser.id,
    db.users,
    activeGpqUsers,
  ]);

  if (!open) return null;

  const startEditLot = (lot: EffectiveOrderLot) => {
    setEditingLotId(lot.id);
    setLotNumber(lot.lotNumber);
    setLotQty(String(lot.lotQty));
    setShipDatePO(lot.shipDatePO || activeOrder?.shipDatePO || '');
    setShipDateRevised(
      lot.shipDateRevised || activeOrder?.shipDateRevised || ''
    );
    setFinalCompleted(lot.finalInspectionCompleted);
    setFinalDate(
      lot.finalInspectionDate || new Date().toISOString().slice(0, 10)
    );
    setPhysicalShippedQty(String(lot.physicalShippedQty || 0));
    setGpqUserId(
      lot.gpqUserId ||
        activeOrder?.assignedGpqId ||
        activeBuyer?.assignedGpqId ||
        ''
    );
    setNotes(lot.notes || '');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    const res = onSaveLot({
      editingLotId,
      orderId: activeOrder.id,
      lotNumber,
      lotQty: Number(lotQty) || 0,
      shipDatePO,
      shipDateRevised,
      finalInspectionCompleted: finalCompleted,
      finalInspectionDate: finalDate,
      physicalShippedQty: Number(physicalShippedQty) || 0,
      gpqUserId,
      notes,
    });
    if (!res.ok) {
      setError(res.error || 'Failed to save lot.');
      return;
    }
    setEditingLotId(undefined);
    setError('');
  };

  const handleConfirmArchiveLot = () => {
    if (!archiveTargetLot || !onArchiveLot) return;
    const res = onArchiveLot(archiveTargetLot.id, archiveReason);
    if (!res.ok) {
      setError(res.error || 'Could not archive lot.');
      return;
    }
    setArchiveTargetLot(null);
    setArchiveReason('');
    setEditingLotId(undefined);
    setError('');
  };

  const reportByLotId = new Map<string, ProductionHistoryRecord>();
  for (const r of db.productionHistoryRecords || []) {
    if (r.status === 'ACTIVE') reportByLotId.set(r.lotId, r);
  }

  const orderAssignedGpqUser = activeOrder?.assignedGpqId
    ? db.users.find((u) => u.id === activeOrder.assignedGpqId)
    : activeBuyer?.assignedGpqId
    ? db.users.find((u) => u.id === activeBuyer.assignedGpqId)
    : undefined;

  const retainedInactiveOption =
    gpqUserId &&
    !activeGpqUsers.some((u) => u.id === gpqUserId) &&
    db.users.find((u) => u.id === gpqUserId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Order Lot & Final Inspection Closure Manager"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#121926] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">
                Production Lot Management & Closure Status
              </h3>
              <p className="text-xs text-slate-400">
                Manage per-lot quantities, PO & Revised shipment schedules, and independent Final Inspection closure.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Order Selector + Summary */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#232E40] bg-[#0D131E] p-4 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Select Order
              </label>
              <select
                value={selectedOrderId}
                onChange={(e) => {
                  setSelectedOrderId(e.target.value);
                  setEditingLotId(undefined);
                  setArchiveTargetLot(null);
                  setError('');
                }}
                className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                {db.orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} · {o.buyerName} ({o.styleCode})
                  </option>
                ))}
              </select>
              {activeOrder && (
                <div className="mt-1.5 text-[11px] text-slate-400">
                  Order GPQ:{' '}
                  <span className="font-medium text-sky-300">
                    {orderAssignedGpqUser
                      ? `${orderAssignedGpqUser.fullName} (${orderAssignedGpqUser.employeeId})`
                      : 'Unassigned'}
                  </span>
                </div>
              )}
            </div>

            {activeOrder && (
              <div className="grid grid-cols-3 gap-3 md:col-span-7">
                <div className="rounded-lg border border-[#1E2736] bg-[#121926] px-3 py-2">
                  <div className="text-[10px] text-slate-400">
                    Total Order Qty
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-slate-100 tabular-nums">
                    {formatNumber(orderQtySummary.totalQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1E2736] bg-[#121926] px-3 py-2">
                  <div className="text-[10px] text-slate-400">
                    Allocated Lots Qty
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                      allocatedQty === orderQtySummary.totalQty
                        ? 'text-sky-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {formatNumber(allocatedQty)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1E2736] bg-[#121926] px-3 py-2">
                  <div className="text-[10px] text-slate-400">
                    Order Shipped Qty
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                    {formatNumber(orderQtySummary.shippedQty)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Existing Lots Table */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Production Lots for {activeOrder?.orderNumber || 'Order'} (
                {orderLots.length})
              </h4>
              {canManage && (
                <button
                  type="button"
                  onClick={prepareNewLot}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add / Split New Lot</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#232E40] bg-[#0B0F17]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#232E40] bg-[#131A26] text-[11px] font-semibold text-slate-300">
                  <tr>
                    <th className="px-3.5 py-2.5">Lot Number</th>
                    <th className="px-3.5 py-2.5 text-right">Lot Qty</th>
                    <th className="px-3.5 py-2.5">PO Ship</th>
                    <th className="px-3.5 py-2.5">Rev. Ship</th>
                    <th className="px-3.5 py-2.5">Final Inspection</th>
                    <th className="px-3.5 py-2.5">GPQ Status</th>
                    <th className="px-3.5 py-2.5 text-right">Physical Shipped</th>
                    <th className="px-3.5 py-2.5">Closing Report</th>
                    <th className="px-3.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2736]">
                  {orderLots.map((lot) => {
                    const closingReport = reportByLotId.get(lot.id);
                    return (
                      <tr key={lot.id} className="hover:bg-[#111826]">
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-100">
                          {lot.lotNumber}
                          {lot.isLegacyUnconfigured && (
                            <span className="ml-2 text-[10px] font-normal text-amber-400">
                              (Unconfigured)
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {formatNumber(lot.lotQty)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-300">
                          {formatDateShort(lot.shipDatePO)}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-200">
                          {formatDateShort(lot.shipDateRevised)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {lot.finalInspectionCompleted ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>
                                PASS · {formatDateShort(lot.finalInspectionDate || '')}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-300">
                              <Clock className="h-3.5 w-3.5" />
                              <span>
                                {lot.finalInspectionResult || 'PENDING'}
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`font-medium ${
                              lot.effectiveShippedClosed
                                ? 'text-emerald-300'
                                : 'text-sky-300'
                            }`}
                          >
                            {lot.effectiveShippedClosed
                              ? 'Shipped / Closed'
                              : 'On-Process'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {formatNumber(lot.physicalShippedQty)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {closingReport ? (
                            <span className="font-mono text-[11px] text-emerald-300">
                              Rev #{closingReport.revisionNumber} ·{' '}
                              {formatDateShort(closingReport.productionClosingDate)}
                            </span>
                          ) : (
                            <span className="text-slate-500">Not Entered</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => startEditLot(lot)}
                                className="rounded border border-[#283549] bg-[#131A26] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                              >
                                Edit Lot
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenClosingReportForLot(lot, closingReport);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <FilePlus2 className="h-3 w-3" />
                              <span>
                                {closingReport ? 'Revise Report' : 'Closing Report'}
                              </span>
                            </button>
                            {activeUser.role === 'ADMIN_HEAD' &&
                              !lot.isSyntheticDefault &&
                              onArchiveLot && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setArchiveTargetLot(lot);
                                    setArchiveReason('');
                                    setError('');
                                  }}
                                  className="rounded border border-[#283549] bg-[#131A26] p-1 text-slate-400 hover:border-red-500/40 hover:text-red-300"
                                  title={`Archive ${lot.lotNumber}`}
                                >
                                  <Archive className="h-3.5 w-3.5" />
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
          </div>

          {archiveTargetLot && activeUser.role === 'ADMIN_HEAD' && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-red-200">
                  Archive Lot {archiveTargetLot.lotNumber} (Admin Authorization)
                </div>
                <button
                  type="button"
                  onClick={() => setArchiveTargetLot(null)}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={archiveReason}
                  onChange={(e) => setArchiveReason(e.target.value)}
                  placeholder="Mandatory archive reason (e.g. merged lot or buyer cancelled split)..."
                  className="min-w-[260px] flex-1 rounded-lg border border-red-500/40 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleConfirmArchiveLot}
                  className="rounded-lg bg-red-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-400"
                >
                  Confirm Archive
                </button>
              </div>
            </div>
          )}

          {/* Add / Edit Lot Form */}
          {canManage && activeOrder && (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-xl border border-[#232E40] bg-[#0E1522] p-4"
            >
              <div className="flex items-center justify-between border-b border-[#1E2736] pb-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <ClipboardCheck className="h-4 w-4 text-sky-400" />
                  <span>
                    {editingLotId
                      ? `Edit Lot · ${lotNumber}`
                      : `Create / Split Lot under ${activeOrder.orderNumber}`}
                  </span>
                </div>
                {editingLotId && (
                  <button
                    type="button"
                    onClick={prepareNewLot}
                    className="text-[11px] text-slate-400 hover:text-sky-300"
                  >
                    Switch to New Lot
                  </button>
                )}
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-6">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Lot Number / ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={lotNumber}
                    onChange={(e) => setLotNumber(e.target.value)}
                    placeholder="e.g. LOT-01"
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Lot Quantity (Pcs) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={lotQty}
                    onChange={(e) => setLotQty(e.target.value)}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    PO Shipment Date
                  </label>
                  <input
                    type="date"
                    value={shipDatePO}
                    onChange={(e) => setShipDatePO(e.target.value)}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Revised Ship Date
                  </label>
                  <input
                    type="date"
                    value={shipDateRevised}
                    onChange={(e) => setShipDateRevised(e.target.value)}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Physical Shipped Qty
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={physicalShippedQty}
                    onChange={(e) => setPhysicalShippedQty(e.target.value)}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Assigned GPQ Owner
                  </label>
                  <select
                    value={gpqUserId}
                    onChange={(e) => setGpqUserId(e.target.value)}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {retainedInactiveOption && (
                      <option value={retainedInactiveOption.id}>
                        {retainedInactiveOption.fullName} (
                        {retainedInactiveOption.employeeId}) · Inactive (Retained)
                      </option>
                    )}
                    {activeGpqUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.employeeId})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <div className="flex items-center gap-2.5 rounded-lg border border-[#232E40] bg-[#0B0F17] px-3 py-2 sm:col-span-5">
                  <input
                    id="lot-fi-completed"
                    type="checkbox"
                    checked={finalCompleted}
                    onChange={(e) => setFinalCompleted(e.target.checked)}
                    className="h-4 w-4 rounded border-[#283549] bg-[#0B0F17] text-emerald-500 focus:ring-emerald-500"
                  />
                  <label
                    htmlFor="lot-fi-completed"
                    className="cursor-pointer text-xs font-medium text-slate-200"
                  >
                    Lot Final Inspection Completed (PASS)
                  </label>
                </div>

                <div className="sm:col-span-3">
                  <input
                    type="date"
                    value={finalDate}
                    disabled={!finalCompleted}
                    onChange={(e) => setFinalDate(e.target.value)}
                    aria-label="Final Inspection Date"
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-40"
                  />
                </div>

                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Lot notes (optional)"
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {currentEditingLot && currentEditingLot.history.length > 0 && (
                <div className="rounded-lg border border-[#1E2736] bg-[#0B0F17] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                    <History className="h-3.5 w-3.5 text-sky-400" />
                    <span>
                      Lot Schedule & Qty Revision History (
                      {currentEditingLot.history.length})
                    </span>
                  </div>
                  <div className="max-h-28 space-y-1 overflow-y-auto">
                    {currentEditingLot.history.map((rev) => (
                      <div
                        key={rev.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300"
                      >
                        <span>{rev.changeSummary}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {rev.revisedByName} ·{' '}
                          {rev.revisedAt.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-slate-400">
                  Note: Completing Final Inspection closes only this lot for GPQ tracking without altering Physical Shipped Qty. Date or qty changes are preserved in Lot Revision History.
                </p>
                <button
                  type="submit"
                  className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  {editingLotId ? 'Update Lot Record' : 'Save Lot'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
