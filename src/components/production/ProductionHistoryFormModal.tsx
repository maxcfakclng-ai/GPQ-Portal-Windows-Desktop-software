import React from 'react';
import {
  AlertTriangle,
  Archive,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  History,
  Lock,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  GpqUser,
  PortalDatabase,
  ProductionHistoryManualInputs,
  ProductionHistoryRecord,
} from '../../types/erp';
import { formatDateShort, formatNumber, getOrderQuantities } from '../../utils/calculations';
import {
  calculateProductionMetrics,
  canUserManageProductionHistory,
  EffectiveOrderLot,
  formatPercentOrNA,
  resolveAllOrderLots,
  UpsertProductionHistoryPayload,
  validateProductionHistoryPayload,
} from '../../utils/productionHistoryEngine';

interface ProductionHistoryFormModalProps {
  open: boolean;
  db: PortalDatabase;
  activeUser: GpqUser;
  editingRecord: ProductionHistoryRecord | null;
  presetBuyerId?: string;
  presetOrderId?: string;
  presetLotId?: string;
  onClose: () => void;
  onSave: (payload: UpsertProductionHistoryPayload) => {
    ok: boolean;
    error?: string;
  };
  onArchive?: (
    recordId: string,
    reason: string
  ) => { ok: boolean; error?: string };
  onOpenLotManager?: (orderId: string) => void;
}

type NumericFieldKey = keyof ProductionHistoryManualInputs;

const EMPTY_INPUT_STRINGS: Record<NumericFieldKey, string> = {
  cuttingQty: '',
  cuttingRejection: '0',
  totalInput: '',
  output: '',
  sampleAndTest: '0',
  incompleteRejection: '0',
  completeGmtsRejection: '0',
  finishingReceived: '',
  packedPcs: '',
  shippedQty: '',
  finishingRejection: '0',
  othersSample: '0',
};

export const ProductionHistoryFormModal: React.FC<
  ProductionHistoryFormModalProps
> = ({
  open,
  db,
  activeUser,
  editingRecord,
  presetBuyerId,
  presetOrderId,
  presetLotId,
  onClose,
  onSave,
  onArchive,
  onOpenLotManager,
}) => {
  const [activeTab, setActiveTab] = React.useState<'form' | 'history'>('form');
  const [buyerId, setBuyerId] = React.useState('');
  const [orderId, setOrderId] = React.useState('');
  const [lotId, setLotId] = React.useState('');
  const [finalInspectionDate, setFinalInspectionDate] = React.useState('');
  const [productionClosingDate, setProductionClosingDate] = React.useState('');
  const [entryDate, setEntryDate] = React.useState('');
  const [inputs, setInputs] =
    React.useState<Record<NumericFieldKey, string>>(EMPTY_INPUT_STRINGS);
  const [overShipmentConfirmed, setOverShipmentConfirmed] =
    React.useState(false);
  const [overShipmentNote, setOverShipmentNote] = React.useState('');
  const [remarks, setRemarks] = React.useState('');
  const [correctionReason, setCorrectionReason] = React.useState('');
  const [archiveMode, setArchiveMode] = React.useState(false);
  const [archiveReason, setArchiveReason] = React.useState('');
  const [submitError, setSubmitError] = React.useState('');
  const [showErrors, setShowErrors] = React.useState(false);

  const { lotsByOrderId } = React.useMemo(() => resolveAllOrderLots(db), [db]);

  // Initialize form cleanly whenever modal opens
  React.useEffect(() => {
    if (!open) return;
    setActiveTab('form');
    setSubmitError('');
    setShowErrors(false);
    setArchiveMode(false);
    setArchiveReason('');

    const today = new Date().toISOString().slice(0, 10);

    if (editingRecord) {
      setBuyerId(editingRecord.buyerId);
      setOrderId(editingRecord.orderId);
      setLotId(editingRecord.lotId);
      setFinalInspectionDate(editingRecord.finalInspectionDate);
      setProductionClosingDate(editingRecord.productionClosingDate);
      setEntryDate(editingRecord.entryDate);
      setInputs({
        cuttingQty: String(editingRecord.inputs.cuttingQty),
        cuttingRejection: String(editingRecord.inputs.cuttingRejection),
        totalInput: String(editingRecord.inputs.totalInput),
        output: String(editingRecord.inputs.output),
        sampleAndTest: String(editingRecord.inputs.sampleAndTest),
        incompleteRejection: String(editingRecord.inputs.incompleteRejection),
        completeGmtsRejection: String(
          editingRecord.inputs.completeGmtsRejection
        ),
        finishingReceived: String(editingRecord.inputs.finishingReceived),
        packedPcs: String(editingRecord.inputs.packedPcs),
        shippedQty: String(editingRecord.inputs.shippedQty),
        finishingRejection: String(editingRecord.inputs.finishingRejection),
        othersSample: String(editingRecord.inputs.othersSample),
      });
      setOverShipmentConfirmed(Boolean(editingRecord.overShipmentConfirmed));
      setOverShipmentNote(editingRecord.overShipmentNote || '');
      setRemarks(editingRecord.remarks || '');
      setCorrectionReason('');
      return;
    }

    const initBuyerId =
      presetBuyerId ||
      (presetOrderId
        ? db.orders.find((o) => o.id === presetOrderId)?.buyerId
        : '') ||
      db.buyers[0]?.id ||
      '';
    const buyerOrders = db.orders.filter((o) => o.buyerId === initBuyerId);
    const initOrderId =
      presetOrderId || buyerOrders[0]?.id || db.orders[0]?.id || '';
    const orderLots = initOrderId ? lotsByOrderId.get(initOrderId) || [] : [];
    const targetLot =
      (presetLotId && orderLots.find((l) => l.id === presetLotId)) ||
      orderLots.find((l) => !l.activeClosingReportId && l.effectiveShippedClosed) ||
      orderLots.find((l) => !l.activeClosingReportId) ||
      orderLots[0];

    setBuyerId(initBuyerId);
    setOrderId(initOrderId);
    setLotId(targetLot?.id || '');
    setFinalInspectionDate(targetLot?.finalInspectionDate || today);
    setProductionClosingDate(today);
    setEntryDate(today);
    setInputs({
      ...EMPTY_INPUT_STRINGS,
      shippedQty:
        targetLot && targetLot.physicalShippedQty > 0
          ? String(targetLot.physicalShippedQty)
          : '',
    });
    setOverShipmentConfirmed(false);
    setOverShipmentNote('');
    setRemarks('');
    setCorrectionReason('');
  }, [
    open,
    editingRecord,
    presetBuyerId,
    presetOrderId,
    presetLotId,
    db.buyers,
    db.orders,
    lotsByOrderId,
  ]);

  const buyerOrders = React.useMemo(
    () => db.orders.filter((o) => o.buyerId === buyerId),
    [db.orders, buyerId]
  );

  const selectedBuyer = React.useMemo(
    () => db.buyers.find((b) => b.id === buyerId),
    [db.buyers, buyerId]
  );

  const selectedOrder = React.useMemo(
    () => db.orders.find((o) => o.id === orderId),
    [db.orders, orderId]
  );

  const orderLots: EffectiveOrderLot[] = React.useMemo(
    () => (selectedOrder ? lotsByOrderId.get(selectedOrder.id) || [] : []),
    [lotsByOrderId, selectedOrder]
  );

  const selectedLot: EffectiveOrderLot | undefined = React.useMemo(
    () => orderLots.find((l) => l.id === lotId) || orderLots[0],
    [orderLots, lotId]
  );

  const orderQty = React.useMemo(
    () => (selectedOrder ? getOrderQuantities(selectedOrder).totalQty : 0),
    [selectedOrder]
  );

  const referenceTargetQty = selectedLot?.lotQty || orderQty;

  const parsedNumericInputs: ProductionHistoryManualInputs = React.useMemo(
    () => ({
      cuttingQty: Math.max(0, Number(inputs.cuttingQty) || 0),
      cuttingRejection: Math.max(0, Number(inputs.cuttingRejection) || 0),
      totalInput: Math.max(0, Number(inputs.totalInput) || 0),
      output: Math.max(0, Number(inputs.output) || 0),
      sampleAndTest: Math.max(0, Number(inputs.sampleAndTest) || 0),
      incompleteRejection: Math.max(0, Number(inputs.incompleteRejection) || 0),
      completeGmtsRejection: Math.max(
        0,
        Number(inputs.completeGmtsRejection) || 0
      ),
      finishingReceived: Math.max(0, Number(inputs.finishingReceived) || 0),
      packedPcs: Math.max(0, Number(inputs.packedPcs) || 0),
      shippedQty: Math.max(0, Number(inputs.shippedQty) || 0),
      finishingRejection: Math.max(0, Number(inputs.finishingRejection) || 0),
      othersSample: Math.max(0, Number(inputs.othersSample) || 0),
    }),
    [inputs]
  );

  const liveMetrics = React.useMemo(
    () => calculateProductionMetrics(parsedNumericInputs, referenceTargetQty),
    [parsedNumericInputs, referenceTargetQty]
  );

  const validation = React.useMemo(
    () =>
      validateProductionHistoryPayload({
        buyerId,
        orderId,
        lotId: selectedLot?.id || lotId,
        lotNumber: selectedLot?.lotNumber || '',
        styleCode: selectedOrder?.styleCode || '',
        finalInspectionDate,
        productionClosingDate,
        entryDate,
        inputs,
        referenceTargetQty,
        overShipmentConfirmed,
        overShipmentNote,
        correctionReason,
        isEditing: Boolean(editingRecord),
        editingRecordId: editingRecord?.id,
        existingRecords: db.productionHistoryRecords || [],
        orders: db.orders,
      }),
    [
      buyerId,
      orderId,
      selectedLot,
      lotId,
      selectedOrder,
      finalInspectionDate,
      productionClosingDate,
      entryDate,
      inputs,
      referenceTargetQty,
      overShipmentConfirmed,
      overShipmentNote,
      correctionReason,
      editingRecord,
      db.productionHistoryRecords,
      db.orders,
    ]
  );

  const canManage = canUserManageProductionHistory(
    activeUser,
    selectedBuyer,
    selectedLot?.gpqUserId ||
      selectedOrder?.assignedGpqId ||
      selectedBuyer?.assignedGpqId
  );

  if (!open) return null;

  const handleBuyerChange = (nextBuyerId: string) => {
    setBuyerId(nextBuyerId);
    const ordersForBuyer = db.orders.filter((o) => o.buyerId === nextBuyerId);
    const nextOrder = ordersForBuyer[0];
    setOrderId(nextOrder?.id || '');
    const nextLots = nextOrder ? lotsByOrderId.get(nextOrder.id) || [] : [];
    const nextLot =
      nextLots.find((l) => !l.activeClosingReportId && l.effectiveShippedClosed) ||
      nextLots.find((l) => !l.activeClosingReportId) ||
      nextLots[0];
    setLotId(nextLot?.id || '');
    if (nextLot?.finalInspectionDate) {
      setFinalInspectionDate(nextLot.finalInspectionDate);
    }
    setInputs((prev) => ({
      ...prev,
      shippedQty:
        nextLot && nextLot.physicalShippedQty > 0
          ? String(nextLot.physicalShippedQty)
          : prev.shippedQty,
    }));
  };

  const handleOrderChange = (nextOrderId: string) => {
    setOrderId(nextOrderId);
    const nextLots = lotsByOrderId.get(nextOrderId) || [];
    const nextLot =
      nextLots.find((l) => !l.activeClosingReportId && l.effectiveShippedClosed) ||
      nextLots.find((l) => !l.activeClosingReportId) ||
      nextLots[0];
    setLotId(nextLot?.id || '');
    if (nextLot?.finalInspectionDate) {
      setFinalInspectionDate(nextLot.finalInspectionDate);
    }
    if (nextLot && nextLot.physicalShippedQty > 0) {
      setInputs((prev) => ({
        ...prev,
        shippedQty: String(nextLot.physicalShippedQty),
      }));
    }
  };

  const handleLotChange = (nextLotId: string) => {
    setLotId(nextLotId);
    const nextLot = orderLots.find((l) => l.id === nextLotId);
    if (nextLot?.finalInspectionDate) {
      setFinalInspectionDate(nextLot.finalInspectionDate);
    }
    if (nextLot && nextLot.physicalShippedQty > 0) {
      setInputs((prev) => ({
        ...prev,
        shippedQty: String(nextLot.physicalShippedQty),
      }));
    }
  };

  const updateInputField = (field: NumericFieldKey, val: string) => {
    setInputs((prev) => ({ ...prev, [field]: val }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    setSubmitError('');

    if (!canManage) {
      setSubmitError(
        'Access denied: only Administrator or the assigned GPQ owner can save this closing report.'
      );
      return;
    }
    if (!validation.valid || !selectedLot) {
      setSubmitError(
        Object.values(validation.errors)[0] ||
          'Please fix highlighted validation errors before saving.'
      );
      return;
    }

    const res = onSave({
      editingRecordId: editingRecord?.id,
      buyerId,
      orderId,
      lotId: selectedLot.id,
      lotNumber: selectedLot.lotNumber,
      lotQty: selectedLot.lotQty,
      finalInspectionDate,
      productionClosingDate,
      entryDate,
      inputs: parsedNumericInputs,
      overShipmentConfirmed,
      overShipmentNote,
      remarks,
      correctionReason: editingRecord ? correctionReason : undefined,
    });

    if (!res.ok) {
      setSubmitError(res.error || 'Failed to save closing report.');
      return;
    }
    onClose();
  };

  const handleArchiveSubmit = () => {
    if (!editingRecord || !onArchive) return;
    const res = onArchive(editingRecord.id, archiveReason);
    if (!res.ok) {
      setSubmitError(res.error || 'Archive failed.');
      return;
    }
    onClose();
  };

  const renderManualInput = (
    sl: string,
    label: string,
    field: NumericFieldKey,
    hint?: string
  ) => {
    const err = showErrors ? validation.errors[field] : undefined;
    return (
      <div>
        <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-200">
          <span>
            <span className="font-mono text-sky-400">{sl}.</span> {label} *
          </span>
          {hint && <span className="text-[10px] text-slate-500">{hint}</span>}
        </label>
        <input
          type="number"
          min={0}
          step={1}
          value={inputs[field]}
          onChange={(e) => updateInputField(field, e.target.value)}
          disabled={!canManage}
          className={`w-full rounded-lg border bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:outline-none ${
            err
              ? 'border-red-500/70 focus:border-red-400'
              : 'border-[#283549] focus:border-sky-500'
          }`}
        />
        {err && <p className="mt-1 text-[10px] text-red-400">{err}</p>}
      </div>
    );
  };

  const renderCalculatedTile = (
    sl: string,
    label: string,
    displayValue: string,
    formulaText: string,
    tone: 'neutral' | 'warn' | 'positive' | 'negative' = 'neutral'
  ) => {
    const toneClasses =
      tone === 'warn' || tone === 'negative'
        ? 'border-amber-500/45 bg-amber-950/20 text-amber-300'
        : tone === 'positive'
        ? 'border-emerald-500/35 bg-emerald-950/15 text-emerald-300'
        : 'border-[#263348] bg-[#101827] text-sky-300';

    return (
      <div className={`rounded-lg border px-3 py-2 ${toneClasses}`}>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-slate-300">
            <span className="font-mono text-slate-400">{sl}.</span> {label}
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400">
            <Calculator className="h-2.5 w-2.5" />
            Auto
          </span>
        </div>
        <div className="mt-1 font-mono text-sm font-bold tabular-nums">
          {displayValue}
        </div>
        <div className="mt-0.5 text-[10px] text-slate-500">{formulaText}</div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Production History Order Closing Report Form"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#121926] shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-100">
                  {editingRecord
                    ? `Revise Order Closing Report · ${editingRecord.orderNumber} (${editingRecord.lotNumber})`
                    : 'Production History / Order Closing Report'}
                </h3>
                {editingRecord && (
                  <span className="rounded border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                    Rev #{editingRecord.revisionNumber}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Record lot-level production reconciliation after shipment or Final Inspection completion.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {editingRecord && (
              <div className="inline-flex rounded-lg border border-[#283549] bg-[#0B0F17] p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('form')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    activeTab === 'form'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-slate-100'
                  }`}
                >
                  Closing Form
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                    activeTab === 'history'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-slate-100'
                  }`}
                >
                  <History className="h-3 w-3" />
                  <span>Revisions ({editingRecord.revisions.length})</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Revision History Tab */}
        {activeTab === 'history' && editingRecord ? (
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
              <div className="text-xs font-semibold text-slate-200">
                Current Active Version — Rev #{editingRecord.revisionNumber}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Updated by {editingRecord.updatedByName} on{' '}
                {formatDateShort(editingRecord.updatedAt.slice(0, 10))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px] sm:grid-cols-6">
                <div>Cut: {formatNumber(editingRecord.inputs.cuttingQty)}</div>
                <div>Input: {formatNumber(editingRecord.inputs.totalInput)}</div>
                <div>Output: {formatNumber(editingRecord.inputs.output)}</div>
                <div>
                  Rej: {formatNumber(editingRecord.calculated.totalRejection)} (
                  {formatPercentOrNA(editingRecord.calculated.rejectionPct)})
                </div>
                <div>Shipped: {formatNumber(editingRecord.inputs.shippedQty)}</div>
                <div>
                  Leftover: {formatNumber(editingRecord.calculated.leftoverQty)}
                </div>
              </div>
            </div>

            {editingRecord.revisions.length === 0 ? (
              <div className="rounded-xl border border-[#232E40] bg-[#0B0F17] py-10 text-center text-xs text-slate-500">
                No previous revisions yet. Any future edit will preserve the prior version here.
              </div>
            ) : (
              <div className="space-y-3">
                {editingRecord.revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-[#232E40] bg-[#0B0F17] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                          Previous Rev #{rev.revisionNumber}
                        </span>
                        <span className="text-xs font-medium text-slate-200">
                          {rev.updatedByName}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {rev.updatedAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-amber-300">
                      Correction Reason: {rev.correctionReason}
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2 font-mono text-[11px] text-slate-300 sm:grid-cols-6">
                      <div>Cut: {formatNumber(rev.previousInputs.cuttingQty)}</div>
                      <div>Input: {formatNumber(rev.previousInputs.totalInput)}</div>
                      <div>Output: {formatNumber(rev.previousInputs.output)}</div>
                      <div>
                        Rej: {formatNumber(rev.previousCalculated.totalRejection)} (
                        {formatPercentOrNA(rev.previousCalculated.rejectionPct)})
                      </div>
                      <div>
                        Shipped: {formatNumber(rev.previousInputs.shippedQty)}
                      </div>
                      <div>
                        Leftover:{' '}
                        {formatNumber(rev.previousCalculated.leftoverQty)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Entry / Revision Form */
          <form
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {!canManage && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
                  <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    Read-only mode: only Administrator or the assigned GPQ member for{' '}
                    {selectedBuyer?.buyerName || 'this buyer'} can enter or edit closing reports.
                  </span>
                </div>
              )}

              {submitError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Section 1: Order & Lot Identification */}
              <section className="space-y-3.5 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                    Order & Lot Identification
                  </h4>
                  {selectedOrder && onOpenLotManager && !editingRecord && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLotManager(selectedOrder.id);
                      }}
                      className="text-[11px] font-medium text-sky-400 hover:underline"
                    >
                      + Manage / Split Lots for {selectedOrder.orderNumber}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Buyer *
                    </label>
                    <select
                      value={buyerId}
                      disabled={Boolean(editingRecord) || !canManage}
                      onChange={(e) => handleBuyerChange(e.target.value)}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 disabled:opacity-60 focus:border-sky-500 focus:outline-none"
                    >
                      {db.buyers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.buyerName} ({b.buyerCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Order No *
                    </label>
                    <select
                      value={orderId}
                      disabled={Boolean(editingRecord) || !canManage}
                      onChange={(e) => handleOrderChange(e.target.value)}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 disabled:opacity-60 focus:border-sky-500 focus:outline-none"
                    >
                      {buyerOrders.length === 0 && (
                        <option value="">No orders for buyer</option>
                      )}
                      {buyerOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.orderNumber} · {o.styleCode}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Lot Number / ID *
                    </label>
                    <select
                      value={selectedLot?.id || ''}
                      disabled={Boolean(editingRecord) || !canManage}
                      onChange={(e) => handleLotChange(e.target.value)}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 disabled:opacity-60 focus:border-sky-500 focus:outline-none"
                    >
                      {orderLots.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.lotNumber} ({formatNumber(l.lotQty)} pcs ·{' '}
                          {l.effectiveShippedClosed ? 'Closed' : 'On-Process'}
                          {l.activeClosingReportId ? ' · Has Report' : ''})
                        </option>
                      ))}
                    </select>
                    {showErrors && validation.errors.lotId && (
                      <p className="mt-1 text-[10px] text-red-400">
                        {validation.errors.lotId}
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#1E2736] bg-[#121926] px-3 py-2">
                    <div className="text-[10px] text-slate-400">
                      Order Qty / Lot Qty
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-slate-100 tabular-nums">
                      {formatNumber(orderQty)} /{' '}
                      <span className="text-sky-300">
                        {formatNumber(referenceTargetQty)} pcs
                      </span>
                    </div>
                  </div>
                </div>

                {/* Auto-filled Style, GPQ & Lot Schedule Metadata */}
                {selectedOrder && (
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#1E2736] bg-[#0B0F17] px-3 py-2.5 text-[11px] sm:grid-cols-6">
                    <div>
                      <span className="text-slate-500">Style Code:</span>{' '}
                      <span className="font-mono text-slate-200">
                        {selectedOrder.styleCode}
                      </span>
                    </div>
                    <div className="sm:col-span-2 truncate">
                      <span className="text-slate-500">Style:</span>{' '}
                      <span className="text-slate-200">
                        {selectedOrder.styleDescription}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Assigned GPQ:</span>{' '}
                      <span className="font-medium text-sky-300">
                        {selectedLot?.assignedOrderGpqName ||
                          selectedLot?.gpqMemberName ||
                          '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Lot PO Ship:</span>{' '}
                      <span className="font-mono text-slate-200">
                        {formatDateShort(
                          selectedLot?.shipDatePO || selectedOrder.shipDatePO
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Lot Rev. Ship:</span>{' '}
                      <span className="font-mono text-slate-200">
                        {formatDateShort(
                          selectedLot?.shipDateRevised ||
                            selectedOrder.shipDateRevised
                        )}
                      </span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Final Inspection Date *
                    </label>
                    <input
                      type="date"
                      required
                      disabled={!canManage}
                      value={finalInspectionDate}
                      onChange={(e) => setFinalInspectionDate(e.target.value)}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Production Closing Date *
                    </label>
                    <input
                      type="date"
                      required
                      disabled={!canManage}
                      value={productionClosingDate}
                      onChange={(e) => setProductionClosingDate(e.target.value)}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Entry Date *
                    </label>
                    <input
                      type="date"
                      required
                      disabled={!canManage}
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Entered By
                    </label>
                    <div className="rounded-lg border border-[#1E2736] bg-[#121926] px-3 py-2 text-xs font-medium text-slate-200">
                      {editingRecord
                        ? `${editingRecord.enteredByName} (Edit: ${activeUser.fullName})`
                        : activeUser.fullName}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 2: Cutting (01 - 03) */}
              <section className="space-y-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <h4 className="border-b border-[#1E2736] pb-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Cutting Section (Fields 01 – 03)
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {renderManualInput('01', 'Cutting Qty', 'cuttingQty')}
                  {renderManualInput(
                    '02',
                    'Cutting Rejection',
                    'cuttingRejection',
                    '<= Cutting Qty'
                  )}
                  {renderCalculatedTile(
                    '03',
                    'Panel Rejection %',
                    formatPercentOrNA(liveMetrics.panelRejectionPct),
                    '(02. Cutting Rej / 01. Cutting Qty) × 100',
                    liveMetrics.panelRejectionPct !== null &&
                      liveMetrics.panelRejectionPct > 3
                      ? 'warn'
                      : 'neutral'
                  )}
                </div>
              </section>

              {/* Section 3: Production (04 - 06) */}
              <section className="space-y-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <h4 className="border-b border-[#1E2736] pb-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Production Section (Fields 04 – 06)
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {renderManualInput('04', 'Total Input', 'totalInput')}
                  {renderManualInput('05', 'Output', 'output')}
                  {renderManualInput('06', 'Sample & Test', 'sampleAndTest')}
                </div>
              </section>

              {/* Section 4: Rejection & Line WIP (07 - 11) */}
              <section className="space-y-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <h4 className="border-b border-[#1E2736] pb-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Rejection & Line WIP Section (Fields 07 – 11)
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                  {renderManualInput(
                    '07',
                    'Incomplete Rejection',
                    'incompleteRejection'
                  )}
                  {renderManualInput(
                    '08',
                    'Complete GMTS Rejection',
                    'completeGmtsRejection'
                  )}
                  {renderCalculatedTile(
                    '09',
                    'Total Rejection',
                    formatNumber(liveMetrics.totalRejection),
                    '07. Incomplete + 08. Complete GMTS'
                  )}
                  {renderCalculatedTile(
                    '10',
                    'Rejection %',
                    formatPercentOrNA(liveMetrics.rejectionPct),
                    '(09. Total Rejection / 05. Output) × 100',
                    liveMetrics.rejectionPct !== null &&
                      liveMetrics.rejectionPct > 3
                      ? 'warn'
                      : 'neutral'
                  )}
                  {renderCalculatedTile(
                    '11',
                    'Line WIP',
                    formatNumber(liveMetrics.lineWip),
                    '05 + 09 + 06 − 04',
                    liveMetrics.lineWip < 0 ? 'negative' : 'neutral'
                  )}
                </div>
                {liveMetrics.lineWip < 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-xs text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Warning: 11. Line WIP is negative ({formatNumber(liveMetrics.lineWip)} pcs). Output + Total Rejection + Sample & Test exceeds Total Input — value preserved without clamping.
                    </span>
                  </div>
                )}
              </section>

              {/* Section 5: Finishing (12 - 13) */}
              <section className="space-y-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <h4 className="border-b border-[#1E2736] pb-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Finishing Section (Fields 12 – 13)
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {renderManualInput(
                    '12',
                    'Finishing Received',
                    'finishingReceived'
                  )}
                  {renderManualInput('13', 'Packed (Pcs)', 'packedPcs')}
                </div>
              </section>

              {/* Section 6: Shipment & Closing Reconciliation (14 - 18) */}
              <section className="space-y-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <h4 className="border-b border-[#1E2736] pb-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Shipment & Closing Reconciliation (Fields 14 – 18)
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                  {renderManualInput('14', 'Shipped Qty', 'shippedQty')}
                  {renderCalculatedTile(
                    '15',
                    '+/- Shipped %',
                    formatPercentOrNA(liveMetrics.shippedVariancePct, true),
                    `((14. Shipped − ${formatNumber(referenceTargetQty)}) / 14) × 100`,
                    liveMetrics.shippedVariancePct === null
                      ? 'neutral'
                      : liveMetrics.shippedVariancePct >= 0
                      ? 'positive'
                      : 'warn'
                  )}
                  {renderManualInput(
                    '16',
                    'Finishing Rejection',
                    'finishingRejection'
                  )}
                  {renderManualInput('17', 'Others Sample', 'othersSample')}
                  {renderCalculatedTile(
                    '18',
                    'Leftover Qty',
                    formatNumber(liveMetrics.leftoverQty),
                    '12 − 14 + 17 + 16',
                    liveMetrics.leftoverQty < 0 ? 'negative' : 'positive'
                  )}
                </div>

                {liveMetrics.leftoverQty < 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-xs text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      Warning: 18. Leftover Qty is negative ({formatNumber(liveMetrics.leftoverQty)} pcs) — value preserved without clamping.
                    </span>
                  </div>
                )}

                {validation.requiresOverShipmentConfirmation && (
                  <div className="space-y-2.5 rounded-lg border border-amber-500/45 bg-amber-950/25 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Over-Shipment Detected: 14. Shipped Qty ({formatNumber(parsedNumericInputs.shippedQty)}) exceeds Target Qty ({formatNumber(referenceTargetQty)})
                      </span>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overShipmentConfirmed}
                        disabled={!canManage}
                        onChange={(e) =>
                          setOverShipmentConfirmed(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-[#283549] bg-[#0B0F17] text-amber-500"
                      />
                      <span>
                        I confirm buyer/merchandiser over-shipment tolerance authorization.
                      </span>
                    </label>
                    <input
                      type="text"
                      value={overShipmentNote}
                      disabled={!canManage}
                      onChange={(e) => setOverShipmentNote(e.target.value)}
                      placeholder="Mandatory over-shipment authorization note (e.g. +3% tolerance approved by merchandiser)..."
                      className="w-full rounded-lg border border-amber-500/40 bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    />
                    {showErrors &&
                      (validation.errors.overShipmentConfirmed ||
                        validation.errors.overShipmentNote) && (
                        <p className="text-[11px] text-red-400">
                          {validation.errors.overShipmentConfirmed ||
                            validation.errors.overShipmentNote}
                        </p>
                      )}
                  </div>
                )}
              </section>

              {/* Section 7: Remarks & Revision Reason */}
              <section className="space-y-3 rounded-xl border border-[#232E40] bg-[#0D131E] p-4">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className={editingRecord ? '' : 'sm:col-span-2'}>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Production Closing Remarks
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canManage}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Optional closing notes, balance carton reconciliation, or salvage remarks..."
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  {editingRecord && (
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-amber-300">
                        Correction / Revision Reason * (Preserves Rev #{editingRecord.revisionNumber})
                      </label>
                      <textarea
                        rows={2}
                        required
                        disabled={!canManage}
                        value={correctionReason}
                        onChange={(e) => setCorrectionReason(e.target.value)}
                        placeholder="State why these closing figures are being updated..."
                        className="w-full rounded-lg border border-amber-500/40 bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                      />
                      {showErrors && validation.errors.correctionReason && (
                        <p className="mt-1 text-[10px] text-red-400">
                          {validation.errors.correctionReason}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {editingRecord &&
                  activeUser.role === 'ADMIN_HEAD' &&
                  onArchive && (
                    <div className="border-t border-[#1E2736] pt-3">
                      {!archiveMode ? (
                        <button
                          type="button"
                          onClick={() => setArchiveMode(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-red-300"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>Archive Closing Report (Admin)</span>
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-500/35 bg-red-950/20 p-3">
                          <input
                            type="text"
                            value={archiveReason}
                            onChange={(e) => setArchiveReason(e.target.value)}
                            placeholder="Mandatory archive reason..."
                            className="flex-1 rounded border border-red-500/40 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleArchiveSubmit}
                            className="rounded bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400"
                          >
                            Confirm Archive
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveMode(false)}
                            className="rounded border border-[#283549] px-2.5 py-1.5 text-xs text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
              </section>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2736] bg-[#151E2E] px-6 py-3.5">
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  Saves against {selectedOrder?.orderNumber || 'Order'} ·{' '}
                  {selectedLot?.lotNumber || 'Lot'} & updates Shipped Order Follow-Up + Dashboard.
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
                >
                  Cancel
                </button>
                {canManage && (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {editingRecord
                        ? `Save Revision #${editingRecord.revisionNumber + 1}`
                        : 'Save Closing Report'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
