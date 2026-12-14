import {
  AuditLogEntry,
  Buyer,
  FollowUpRecord,
  GarmentOrder,
  GpqInspectionAttemptRecord,
  GpqUser,
  InspectionResult,
  InspectionTypeOption,
  LotFinalInspectionSource,
  OrderLot,
  OrderLotRevision,
  PortalDatabase,
  ProductionHistoryCalculatedMetrics,
  ProductionHistoryManualInputs,
  ProductionHistoryRecord,
  ProductionHistoryRevision,
  StandaloneInspectionRecord,
} from '../types/erp';
import { createBlankFollowUpRecordsForOrder } from '../data/followUpDefaults';
import {
  getLatestStandaloneInspections,
  getOrderQuantities,
  isOrderShippedStatus,
} from './calculations';

export interface EffectiveOrderLot extends OrderLot {
  isSyntheticDefault: boolean;
  isLegacyUnconfigured: boolean;
  shipDatePO: string;
  shipDateRevised: string;
  gpqMemberName?: string;
  assignedOrderGpqId?: string;
  assignedOrderGpqName?: string;
  orderQty: number;
  isShippedClosedForGpq: boolean;
  isLegacyPhysicallyShipped: boolean;
  effectiveShippedClosed: boolean;
  activeClosingReportId?: string;
  history: OrderLotRevision[];
}

export interface OrderLotClosureSummary {
  orderId: string;
  lots: EffectiveOrderLot[];
  hasConfiguredLots: boolean;
  assignedGpqId?: string;
  assignedGpqName?: string;
  totalLotsCount: number;
  closedLotsCount: number;
  onProcessLotsCount: number;
  hasAnyClosedLot: boolean;
  hasAnyOnProcessLot: boolean;
  isFullyClosedForGpq: boolean;
  isLegacyPhysicallyShipped: boolean;
}

export interface ProductionHistoryValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  warnings: string[];
  requiresOverShipmentConfirmation: boolean;
  referenceTargetQty: number;
}

export interface ProductionHistoryFilterState {
  dateFrom: string;
  dateTo: string;
  lotShipDateFrom?: string;
  lotShipDateTo?: string;
  finalInspectionDate?: string;
  month: string; // '1'..'12' or ''
  year: string; // '2026' or ''
  buyerId: string;
  orderNumber: string;
  styleCode: string;
  lotNumber: string;
  productGroup: string;
  merchandiserName: string;
  gpqUserId: string;
  closureStatus: 'ALL' | 'SHIPPED_CLOSED' | 'ON_PROCESS';
  searchQuery: string;
}

export const DEFAULT_PRODUCTION_HISTORY_FILTERS: ProductionHistoryFilterState = {
  dateFrom: '',
  dateTo: '',
  lotShipDateFrom: '',
  lotShipDateTo: '',
  finalInspectionDate: '',
  month: '',
  year: '',
  buyerId: '',
  orderNumber: '',
  styleCode: '',
  lotNumber: '',
  productGroup: '',
  merchandiserName: '',
  gpqUserId: '',
  closureStatus: 'ALL',
  searchQuery: '',
};

export interface ProductionHistorySummaryTotals {
  recordCount: number;
  uniqueOrderCount: number;
  totalOrderQty: number;
  totalLotQty: number;
  cuttingQty: number;
  cuttingRejection: number;
  panelRejectionPct: number | null;
  totalInput: number;
  output: number;
  sampleAndTest: number;
  incompleteRejection: number;
  completeGmtsRejection: number;
  totalRejection: number;
  rejectionPct: number | null;
  lineWip: number;
  finishingReceived: number;
  packedPcs: number;
  shippedQty: number;
  shippedVariancePct: number | null;
  finishingRejection: number;
  othersSample: number;
  leftoverQty: number;
  negativeWipCount: number;
  negativeLeftoverCount: number;
}

export interface BuyerProductionChartDatum {
  buyerId: string;
  buyerName: string;
  buyerCode: string;
  orderQty: number;
  cuttingQty: number;
  cuttingRejection: number;
  panelRejectionPct: number | null;
  totalInput: number;
  output: number;
  lineWip: number;
  incompleteRejection: number;
  completeGmtsRejection: number;
  totalRejection: number;
  rejectionPct: number | null;
  finishingReceived: number;
  packedPcs: number;
  shippedQty: number;
  leftoverQty: number;
}

export interface OrderProductionChartDatum {
  orderId: string;
  orderNumber: string;
  buyerName: string;
  styleCode: string;
  lotsCount: number;
  orderQty: number;
  cuttingQty: number;
  totalInput: number;
  output: number;
  totalRejection: number;
  rejectionPct: number | null;
  packedPcs: number;
  shippedQty: number;
  shippedVariancePct: number | null;
  leftoverQty: number;
}

export interface LotProductionChartDatum {
  recordId: string;
  lotId: string;
  orderNumber: string;
  lotNumber: string;
  label: string;
  buyerName: string;
  styleCode: string;
  lotQty: number;
  cuttingQty: number;
  output: number;
  totalRejection: number;
  rejectionPct: number | null;
  shippedQty: number;
  shippedVariancePct: number | null;
  leftoverQty: number;
}

export interface GpqProductionSummaryDatum {
  gpqUserId: string;
  gpqMemberName: string;
  employeeId: string;
  status: 'Active' | 'Inactive' | 'Unknown';
  uniqueOrdersCount: number;
  lotsCount: number;
  orderQty: number;
  lotQty: number;
  cuttingQty: number;
  output: number;
  totalRejection: number;
  rejectionPct: number | null;
  shippedQty: number;
  leftoverQty: number;
}

export interface ProductionHistoryAnalyticsResult {
  filteredRecords: ProductionHistoryRecord[];
  summary: ProductionHistorySummaryTotals;
  byBuyer: BuyerProductionChartDatum[];
  byOrder: OrderProductionChartDatum[];
  byLot: LotProductionChartDatum[];
  byGpq: GpqProductionSummaryDatum[];
  closedLotsWithoutReport: EffectiveOrderLot[];
}

function sanitizeNonNeg(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

export function normalizeManualInputs(
  raw: Partial<ProductionHistoryManualInputs>
): ProductionHistoryManualInputs {
  return {
    cuttingQty: sanitizeNonNeg(raw.cuttingQty),
    cuttingRejection: sanitizeNonNeg(raw.cuttingRejection),
    totalInput: sanitizeNonNeg(raw.totalInput),
    output: sanitizeNonNeg(raw.output),
    sampleAndTest: sanitizeNonNeg(raw.sampleAndTest),
    incompleteRejection: sanitizeNonNeg(raw.incompleteRejection),
    completeGmtsRejection: sanitizeNonNeg(raw.completeGmtsRejection),
    finishingReceived: sanitizeNonNeg(raw.finishingReceived),
    packedPcs: sanitizeNonNeg(raw.packedPcs),
    shippedQty: sanitizeNonNeg(raw.shippedQty),
    finishingRejection: sanitizeNonNeg(raw.finishingRejection),
    othersSample: sanitizeNonNeg(raw.othersSample),
  };
}

/**
 * Exact formula implementation for Production History / Order Closing Report:
 * 03. Panel Rejection % = (Cutting Rejection / Cutting Qty) * 100 (null if Cutting Qty <= 0)
 * 09. Total Rejection = Incomplete Rejection + Complete GMTS Rejection
 * 10. Rejection % = (Total Rejection / Output) * 100 (null if Output <= 0)
 * 11. Line WIP = Output + Total Rejection + Sample & Test - Total Input (never clamped to 0)
 * 15. +/- Shipped % = ((Shipped Qty - OrderQtyOrLotQty) / Shipped Qty) * 100 (null if Shipped Qty <= 0)
 * 18. Leftover Qty = Finishing Received - Shipped Qty + Others Sample + Finishing Rejection (never clamped to 0)
 */
export function calculateProductionMetrics(
  inputs: ProductionHistoryManualInputs,
  referenceOrderOrLotQty: number
): ProductionHistoryCalculatedMetrics {
  const cuttingQty = Number(inputs.cuttingQty) || 0;
  const cuttingRejection = Number(inputs.cuttingRejection) || 0;
  const totalInput = Number(inputs.totalInput) || 0;
  const output = Number(inputs.output) || 0;
  const sampleAndTest = Number(inputs.sampleAndTest) || 0;
  const incompleteRejection = Number(inputs.incompleteRejection) || 0;
  const completeGmtsRejection = Number(inputs.completeGmtsRejection) || 0;
  const finishingReceived = Number(inputs.finishingReceived) || 0;
  const shippedQty = Number(inputs.shippedQty) || 0;
  const finishingRejection = Number(inputs.finishingRejection) || 0;
  const othersSample = Number(inputs.othersSample) || 0;
  const refQty = Math.max(0, Number(referenceOrderOrLotQty) || 0);

  const panelRejectionPct =
    cuttingQty > 0 ? (cuttingRejection / cuttingQty) * 100 : null;

  const totalRejection = incompleteRejection + completeGmtsRejection;

  const rejectionPct = output > 0 ? (totalRejection / output) * 100 : null;

  const lineWip = output + totalRejection + sampleAndTest - totalInput;

  const shippedVariancePct =
    shippedQty > 0 ? ((shippedQty - refQty) / shippedQty) * 100 : null;

  const leftoverQty =
    finishingReceived - shippedQty + othersSample + finishingRejection;

  return {
    panelRejectionPct,
    totalRejection,
    rejectionPct,
    lineWip,
    shippedVariancePct,
    leftoverQty,
  };
}

export function formatPercentOrNA(
  value: number | null | undefined,
  signed = false
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const fixed = value.toFixed(2);
  if (signed && value > 0) return `+${fixed}%`;
  return `${fixed}%`;
}

export function normalizeLotNumber(lotNumber: string): string {
  return lotNumber.trim().toUpperCase();
}

function getFinalInspectionTypeIds(
  inspectionTypes: InspectionTypeOption[]
): Set<string> {
  const ids = new Set<string>();
  for (const t of inspectionTypes) {
    if (t.dashboardTile === 'Final') ids.add(t.id);
  }
  if (ids.size === 0) ids.add('insp-type-final');
  return ids;
}

/**
 * Resolves lot-level Shipped / Closed state across explicit OrderLots and existing
 * Final Inspection sources (Order Inspections, Follow-Up Sheet #16, Standalone Inspection Entry,
 * and GPQ Daily Activity Final records) without fabricating or altering physical shippedQty.
 */
export function resolveAllOrderLots(db: PortalDatabase): {
  lots: EffectiveOrderLot[];
  lotsByOrderId: Map<string, EffectiveOrderLot[]>;
  closureByOrderId: Map<string, OrderLotClosureSummary>;
} {
  const userMap = new Map<string, GpqUser>();
  for (const u of db.users) userMap.set(u.id, u);

  const buyerMap = new Map<string, Buyer>();
  for (const b of db.buyers) buyerMap.set(b.id, b);

  const activeReportByLotId = new Map<string, ProductionHistoryRecord>();
  for (const rec of db.productionHistoryRecords || []) {
    if (rec.status === 'ACTIVE') {
      activeReportByLotId.set(rec.lotId, rec);
    }
  }

  const finalTypeIds = getFinalInspectionTypeIds(db.inspectionTypes || []);
  const latestStandalone = getLatestStandaloneInspections(
    db.standaloneInspections || []
  ).filter((rec) => finalTypeIds.has(rec.inspectionTypeId));

  const standaloneFinalByOrderLotKey = new Map<string, StandaloneInspectionRecord>();
  const standaloneFinalByOrderId = new Map<string, StandaloneInspectionRecord[]>();

  for (const rec of latestStandalone) {
    const k = `${rec.buyerId}::${rec.orderNumber.trim().toLowerCase()}::${normalizeLotNumber(
      rec.lotNumber || 'LOT-01'
    )}`;
    standaloneFinalByOrderLotKey.set(k, rec);
    const ordKey = `${rec.buyerId}::${rec.orderNumber.trim().toLowerCase()}`;
    const arr = standaloneFinalByOrderId.get(ordKey) || [];
    arr.push(rec);
    standaloneFinalByOrderId.set(ordKey, arr);
  }

  const followUpFinalByOrderId = new Map<string, FollowUpRecord>();
  for (const fur of db.followUpRecords || []) {
    if (fur.categoryId === 'cat-16-final-inspection' && fur.comment) {
      const existing = followUpFinalByOrderId.get(fur.orderId);
      if (!existing || (fur.date || '') >= (existing.date || '')) {
        followUpFinalByOrderId.set(fur.orderId, fur);
      }
    }
  }

  const gpqFinalAttemptByOrderId = new Map<string, GpqInspectionAttemptRecord>();
  for (const att of db.gpqInspectionAttempts || []) {
    if (att.stage === 'Final') {
      const existing = gpqFinalAttemptByOrderId.get(att.orderId);
      if (!existing || att.activityDate >= existing.activityDate) {
        gpqFinalAttemptByOrderId.set(att.orderId, att);
      }
    }
  }

  const explicitLotsByOrderId = new Map<string, OrderLot[]>();
  for (const lot of db.orderLots || []) {
    if (lot.lotStatus === 'ARCHIVED') continue;
    const arr = explicitLotsByOrderId.get(lot.orderId) || [];
    arr.push(lot);
    explicitLotsByOrderId.set(lot.orderId, arr);
  }

  const allEffectiveLots: EffectiveOrderLot[] = [];
  const lotsByOrderId = new Map<string, EffectiveOrderLot[]>();
  const closureByOrderId = new Map<string, OrderLotClosureSummary>();

  for (const order of db.orders) {
    const { totalQty, shippedQty } = getOrderQuantities(order);
    const legacyShipped = isOrderShippedStatus(order);
    const buyer = buyerMap.get(order.buyerId);
    const assignedOrderGpqId =
      order.assignedGpqId || buyer?.assignedGpqId || undefined;
    const assignedOrderGpqUser = assignedOrderGpqId
      ? userMap.get(assignedOrderGpqId)
      : undefined;
    const defaultGpqId = assignedOrderGpqId || order.createdByUserId;

    const explicitLots = explicitLotsByOrderId.get(order.id) || [];
    const hasConfiguredLots = explicitLots.length > 0;
    const baseLots: Array<{ lot: OrderLot; isSynthetic: boolean }> =
      hasConfiguredLots
        ? explicitLots
            .slice()
            .sort((a, b) => a.lotNumber.localeCompare(b.lotNumber))
            .map((lot) => ({ lot, isSynthetic: false }))
        : [
            {
              lot: {
                id: `lot-default-${order.id}`,
                buyerId: order.buyerId,
                orderId: order.id,
                orderNumber: order.orderNumber,
                styleCode: order.styleCode,
                lotNumber: 'LOT-01',
                lotQty: totalQty,
                shipDatePO: order.shipDatePO,
                shipDateRevised: order.shipDateRevised,
                colorLineIds: order.colorLines.map((c) => c.id),
                finalInspectionCompleted: false,
                physicalShippedQty: shippedQty,
                gpqUserId: defaultGpqId,
                lotStatus: 'ACTIVE',
                history: [],
                isDemo: order.isDemo,
                createdByUserId: order.createdByUserId,
                createdAt: order.createdAt,
                updatedAt: order.updatedAt,
              },
              isSynthetic: true,
            },
          ];

    const isMultiLot = baseLots.length > 1;
    const ordKey = `${order.buyerId}::${order.orderNumber.trim().toLowerCase()}`;
    const furFinal = followUpFinalByOrderId.get(order.id);
    const gpqFinal = gpqFinalAttemptByOrderId.get(order.id);
    const orderFinalInspections = (order.inspections || []).filter(
      (i) => i.stage === 'Final'
    );
    const latestOrderFinal = orderFinalInspections
      .slice()
      .sort((a, b) => (b.inspectedAt || '').localeCompare(a.inspectedAt || ''))[0];

    const resolvedForOrder: EffectiveOrderLot[] = baseLots.map(({ lot, isSynthetic }) => {
      const normLot = normalizeLotNumber(lot.lotNumber);
      const standMatch = standaloneFinalByOrderLotKey.get(
        `${ordKey}::${normLot}`
      );

      let completed = Boolean(lot.finalInspectionCompleted);
      let result: InspectionResult | undefined = lot.finalInspectionResult;
      let fiDate = lot.finalInspectionDate;
      let fiSource: LotFinalInspectionSource | undefined = lot.finalInspectionSource;
      let fiRecordId = lot.finalInspectionRecordId;

      if (!completed && standMatch && standMatch.inspectionResult === 'PASS') {
        completed = true;
        result = 'PASS';
        fiDate = fiDate || standMatch.inspectionDate;
        fiSource = 'STANDALONE_INSPECTION';
        fiRecordId = standMatch.id;
      }

      // Single-lot / default lot derives Final Inspection status cleanly from order-level Final Inspection records
      if (!isMultiLot && !completed) {
        if (latestOrderFinal && latestOrderFinal.result === 'PASS') {
          completed = true;
          result = 'PASS';
          fiDate = fiDate || latestOrderFinal.inspectedAt;
          fiSource = 'ORDER_INSPECTION';
          fiRecordId = latestOrderFinal.id;
        } else if (
          furFinal &&
          furFinal.comment.trim().toLowerCase() === 'pass'
        ) {
          completed = true;
          result = 'PASS';
          fiDate = fiDate || furFinal.date || lot.shipDateRevised || order.shipDateRevised;
          fiSource = 'FOLLOW_UP';
          fiRecordId = furFinal.id;
        } else if (gpqFinal && gpqFinal.result === 'PASS') {
          completed = true;
          result = 'PASS';
          fiDate = fiDate || gpqFinal.activityDate;
          fiSource = 'GPQ_ACTIVITY';
          fiRecordId = gpqFinal.id;
        } else {
          const orderStandalone = (standaloneFinalByOrderId.get(ordKey) || []).find(
            (s) => s.inspectionResult === 'PASS'
          );
          if (orderStandalone) {
            completed = true;
            result = 'PASS';
            fiDate = fiDate || orderStandalone.inspectionDate;
            fiSource = 'STANDALONE_INSPECTION';
            fiRecordId = orderStandalone.id;
          }
        }
      }

      // Preserve FAIL / PENDING info if not completed
      if (!completed && !result) {
        if (standMatch) {
          result = standMatch.inspectionResult;
          fiDate = fiDate || standMatch.inspectionDate;
          fiSource = 'STANDALONE_INSPECTION';
          fiRecordId = standMatch.id;
        } else if (!isMultiLot && latestOrderFinal) {
          result = latestOrderFinal.result;
          fiDate = fiDate || latestOrderFinal.inspectedAt;
          fiSource = 'ORDER_INSPECTION';
          fiRecordId = latestOrderFinal.id;
        }
      }

      const activeReport = activeReportByLotId.get(lot.id);
      const gpqOwnerId = lot.gpqUserId || assignedOrderGpqId || order.createdByUserId;
      const gpqOwner = gpqOwnerId ? userMap.get(gpqOwnerId) : undefined;
      const effectiveShippedClosed =
        completed || (!isMultiLot && legacyShipped);

      const effective: EffectiveOrderLot = {
        ...lot,
        lotQty: isSynthetic ? totalQty : Math.max(0, lot.lotQty || 0),
        shipDatePO: lot.shipDatePO || order.shipDatePO || '',
        shipDateRevised: lot.shipDateRevised || order.shipDateRevised || '',
        finalInspectionCompleted: completed,
        finalInspectionResult: result,
        finalInspectionDate: fiDate || (activeReport?.finalInspectionDate ?? ''),
        finalInspectionSource: fiSource,
        finalInspectionRecordId: fiRecordId,
        // Never fabricate physicalShippedQty from Final Inspection completion!
        physicalShippedQty: isSynthetic ? shippedQty : Math.max(0, lot.physicalShippedQty || 0),
        gpqUserId: gpqOwnerId,
        gpqMemberName: gpqOwner?.fullName,
        assignedOrderGpqId,
        assignedOrderGpqName: assignedOrderGpqUser?.fullName,
        isSyntheticDefault: isSynthetic,
        isLegacyUnconfigured: isSynthetic,
        orderQty: totalQty,
        isShippedClosedForGpq: completed,
        isLegacyPhysicallyShipped: legacyShipped,
        effectiveShippedClosed,
        activeClosingReportId: activeReport?.id,
        history: Array.isArray(lot.history) ? lot.history : [],
      };

      return effective;
    });

    const closedLotsCount = resolvedForOrder.filter(
      (l) => l.effectiveShippedClosed
    ).length;
    const onProcessLotsCount = resolvedForOrder.length - closedLotsCount;

    allEffectiveLots.push(...resolvedForOrder);
    lotsByOrderId.set(order.id, resolvedForOrder);
    closureByOrderId.set(order.id, {
      orderId: order.id,
      lots: resolvedForOrder,
      hasConfiguredLots,
      assignedGpqId: assignedOrderGpqId,
      assignedGpqName: assignedOrderGpqUser?.fullName,
      totalLotsCount: resolvedForOrder.length,
      closedLotsCount,
      onProcessLotsCount,
      hasAnyClosedLot: closedLotsCount > 0,
      hasAnyOnProcessLot: onProcessLotsCount > 0,
      isFullyClosedForGpq:
        resolvedForOrder.length > 0 && onProcessLotsCount === 0,
      isLegacyPhysicallyShipped: legacyShipped,
    });
  }

  return { lots: allEffectiveLots, lotsByOrderId, closureByOrderId };
}

export function canUserManageProductionHistory(
  user: GpqUser,
  buyer: Buyer | undefined,
  lotGpqUserId?: string
): boolean {
  if (user.role === 'ADMIN_HEAD') return true;
  if (!buyer) return false;
  return (
    buyer.assignedGpqId === user.id ||
    user.assignedBuyerIds.includes(buyer.id) ||
    lotGpqUserId === user.id
  );
}

export function validateProductionHistoryPayload(params: {
  buyerId: string;
  orderId: string;
  lotId: string;
  lotNumber: string;
  styleCode: string;
  finalInspectionDate: string;
  productionClosingDate: string;
  entryDate: string;
  inputs: Record<keyof ProductionHistoryManualInputs, string | number>;
  referenceTargetQty: number;
  overShipmentConfirmed: boolean;
  overShipmentNote: string;
  correctionReason?: string;
  isEditing: boolean;
  editingRecordId?: string;
  existingRecords: ProductionHistoryRecord[];
  orders: GarmentOrder[];
}): ProductionHistoryValidationResult {
  const errors: Record<string, string> = {};
  const warnings: string[] = [];

  if (!params.buyerId) errors.buyerId = 'Buyer is required.';
  if (!params.orderId) errors.orderId = 'Order No is required.';
  if (!params.lotId || !params.lotNumber.trim()) {
    errors.lotId = 'Lot Number / ID is required.';
  }
  if (!params.styleCode.trim()) errors.styleCode = 'Style Code is required.';
  if (!params.finalInspectionDate) {
    errors.finalInspectionDate = 'Final Inspection Date is required.';
  }
  if (!params.productionClosingDate) {
    errors.productionClosingDate = 'Production Closing Date is required.';
  }
  if (!params.entryDate) {
    errors.entryDate = 'Entry Date is required.';
  }

  const matchedOrder = params.orders.find((o) => o.id === params.orderId);
  if (params.orderId && !matchedOrder) {
    errors.orderId = 'Selected Order does not exist.';
  } else if (
    matchedOrder &&
    params.buyerId &&
    matchedOrder.buyerId !== params.buyerId
  ) {
    errors.orderId = 'Selected Order does not belong to the chosen Buyer.';
  } else if (
    matchedOrder &&
    params.styleCode.trim() &&
    matchedOrder.styleCode.trim().toLowerCase() !==
      params.styleCode.trim().toLowerCase()
  ) {
    errors.styleCode = 'Style Code must match the selected Order.';
  }

  // Duplicate active closing report prevention per Lot
  if (params.lotId) {
    const duplicate = params.existingRecords.find(
      (r) =>
        r.status === 'ACTIVE' &&
        r.lotId === params.lotId &&
        r.id !== params.editingRecordId
    );
    if (duplicate) {
      errors.lotId = `An active Closing Report already exists for ${duplicate.orderNumber} (${duplicate.lotNumber}). Edit that record to create a revision instead of creating a duplicate.`;
    }
  }

  // Numeric field checks
  const numericFields: Array<[keyof ProductionHistoryManualInputs, string]> = [
    ['cuttingQty', '01. Cutting Qty'],
    ['cuttingRejection', '02. Cutting Rejection'],
    ['totalInput', '04. Total Input'],
    ['output', '05. Output'],
    ['sampleAndTest', '06. Sample & Test'],
    ['incompleteRejection', '07. Incomplete Rejection'],
    ['completeGmtsRejection', '08. Complete GMTS Rejection'],
    ['finishingReceived', '12. Finishing Received'],
    ['packedPcs', '13. Packed (Pcs)'],
    ['shippedQty', '14. Shipped Qty'],
    ['finishingRejection', '16. Finishing Rejection'],
    ['othersSample', '17. Others Sample'],
  ];

  const parsedInputs: ProductionHistoryManualInputs = {
    cuttingQty: 0,
    cuttingRejection: 0,
    totalInput: 0,
    output: 0,
    sampleAndTest: 0,
    incompleteRejection: 0,
    completeGmtsRejection: 0,
    finishingReceived: 0,
    packedPcs: 0,
    shippedQty: 0,
    finishingRejection: 0,
    othersSample: 0,
  };

  for (const [key, label] of numericFields) {
    const raw = params.inputs[key];
    const num = Number(raw);
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(num)) {
      errors[key] = `${label} must be a valid non-negative number.`;
    } else if (num < 0) {
      errors[key] = `${label} cannot be negative.`;
    } else {
      parsedInputs[key] = Math.round(num);
    }
  }

  if (
    !errors.cuttingQty &&
    !errors.cuttingRejection &&
    parsedInputs.cuttingRejection > parsedInputs.cuttingQty
  ) {
    errors.cuttingRejection =
      '02. Cutting Rejection cannot exceed 01. Cutting Qty.';
  }

  if (params.isEditing && !params.correctionReason?.trim()) {
    errors.correctionReason =
      'A correction / revision reason is required when editing a historical Closing Report.';
  }

  const refQty = Math.max(0, Number(params.referenceTargetQty) || 0);
  const requiresOverShipmentConfirmation =
    refQty > 0 && parsedInputs.shippedQty > refQty;

  if (requiresOverShipmentConfirmation) {
    warnings.push(
      `14. Shipped Qty (${parsedInputs.shippedQty.toLocaleString()}) exceeds Reference Order/Lot Qty (${refQty.toLocaleString()}). Authorization confirmation & note required.`
    );
    if (!params.overShipmentConfirmed) {
      errors.overShipmentConfirmed =
        'Confirm over-shipment tolerance authorization to save shipped qty exceeding Order/Lot Qty.';
    }
    if (!params.overShipmentNote.trim()) {
      errors.overShipmentNote =
        'Provide an authorization / variance note explaining the over-shipment.';
    }
  }

  const calc = calculateProductionMetrics(parsedInputs, refQty);
  if (calc.lineWip < 0) {
    warnings.push(
      `11. Line WIP is negative (${calc.lineWip.toLocaleString()} pcs). Check Total Input vs Output + Total Rejection + Sample & Test.`
    );
  }
  if (calc.leftoverQty < 0) {
    warnings.push(
      `18. Leftover Qty is negative (${calc.leftoverQty.toLocaleString()} pcs). Verify Finishing Received vs Shipped Qty.`
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
    requiresOverShipmentConfirmation,
    referenceTargetQty: refQty,
  };
}

export interface UpsertProductionHistoryPayload {
  editingRecordId?: string;
  buyerId: string;
  orderId: string;
  lotId: string;
  lotNumber: string;
  lotQty: number;
  finalInspectionDate: string;
  productionClosingDate: string;
  entryDate: string;
  inputs: ProductionHistoryManualInputs;
  overShipmentConfirmed: boolean;
  overShipmentNote: string;
  remarks: string;
  correctionReason?: string;
}

export function applyProductionHistoryTransaction(
  db: PortalDatabase,
  payload: UpsertProductionHistoryPayload,
  actor: GpqUser
): {
  ok: boolean;
  data?: PortalDatabase;
  record?: ProductionHistoryRecord;
  error?: string;
} {
  const buyer = db.buyers.find((b) => b.id === payload.buyerId);
  const order = db.orders.find((o) => o.id === payload.orderId);
  if (!buyer || !order) {
    return { ok: false, error: 'Invalid Buyer or Order reference.' };
  }

  const resolvedLots = resolveAllOrderLots(db);
  const orderLots = resolvedLots.lotsByOrderId.get(order.id) || [];
  const matchedLot =
    orderLots.find((l) => l.id === payload.lotId) ||
    orderLots.find(
      (l) =>
        normalizeLotNumber(l.lotNumber) ===
        normalizeLotNumber(payload.lotNumber)
    );

  const gpqId =
    matchedLot?.gpqUserId ||
    order.assignedGpqId ||
    buyer.assignedGpqId ||
    order.createdByUserId;
  if (!canUserManageProductionHistory(actor, buyer, gpqId)) {
    return {
      ok: false,
      error:
        'Access denied: only Administrator or the assigned GPQ member can enter or revise this buyer closing report.',
    };
  }

  const { totalQty: orderQty } = getOrderQuantities(order);
  const resolvedLotQty =
    payload.lotQty > 0
      ? Math.round(payload.lotQty)
      : matchedLot?.lotQty || orderQty;
  const targetRefQty = resolvedLotQty > 0 ? resolvedLotQty : orderQty;

  const isEditing = Boolean(payload.editingRecordId);
  const validation = validateProductionHistoryPayload({
    buyerId: buyer.id,
    orderId: order.id,
    lotId: payload.lotId,
    lotNumber: payload.lotNumber,
    styleCode: order.styleCode,
    finalInspectionDate: payload.finalInspectionDate,
    productionClosingDate: payload.productionClosingDate,
    entryDate: payload.entryDate,
    inputs: payload.inputs,
    referenceTargetQty: targetRefQty,
    overShipmentConfirmed: payload.overShipmentConfirmed,
    overShipmentNote: payload.overShipmentNote,
    correctionReason: payload.correctionReason,
    isEditing,
    editingRecordId: payload.editingRecordId,
    existingRecords: db.productionHistoryRecords || [],
    orders: db.orders,
  });

  if (!validation.valid) {
    const firstErr = Object.values(validation.errors)[0];
    return { ok: false, error: firstErr || 'Validation failed.' };
  }

  const normalizedInputs = normalizeManualInputs(payload.inputs);
  const calculated = calculateProductionMetrics(normalizedInputs, targetRefQty);
  const now = new Date().toISOString();
  const gpqOwner = db.users.find((u) => u.id === gpqId);

  const existing = payload.editingRecordId
    ? (db.productionHistoryRecords || []).find(
        (r) => r.id === payload.editingRecordId
      )
    : undefined;

  if (payload.editingRecordId && !existing) {
    return { ok: false, error: 'Production history record not found.' };
  }

  // Upsert OrderLot cleanly so synthetic default lots become persistent tracked lots without fabricating physical shippedQty
  let nextOrderLots = [...(db.orderLots || [])];
  const existingExplicitLotIdx = nextOrderLots.findIndex(
    (l) => l.id === payload.lotId
  );
  if (existingExplicitLotIdx >= 0) {
    const prevLot = nextOrderLots[existingExplicitLotIdx];
    nextOrderLots[existingExplicitLotIdx] = {
      ...prevLot,
      finalInspectionCompleted: true,
      finalInspectionResult: prevLot.finalInspectionResult || 'PASS',
      finalInspectionDate:
        payload.finalInspectionDate || prevLot.finalInspectionDate,
      finalInspectionSource: prevLot.finalInspectionSource || 'LOT_ENTRY',
      updatedAt: now,
    };
  } else {
    nextOrderLots.push({
      id: payload.lotId,
      buyerId: buyer.id,
      orderId: order.id,
      orderNumber: order.orderNumber,
      styleCode: order.styleCode,
      lotNumber: normalizeLotNumber(payload.lotNumber),
      lotQty: resolvedLotQty,
      colorLineIds: matchedLot?.colorLineIds || order.colorLines.map((c) => c.id),
      finalInspectionCompleted: matchedLot?.finalInspectionCompleted ?? true,
      finalInspectionResult: matchedLot?.finalInspectionResult || 'PASS',
      finalInspectionDate: payload.finalInspectionDate,
      finalInspectionSource: matchedLot?.finalInspectionSource || 'LOT_ENTRY',
      finalInspectionRecordId: matchedLot?.finalInspectionRecordId,
      physicalShippedQty: matchedLot?.physicalShippedQty ?? 0,
      gpqUserId: gpqId,
      isDemo: db.workspaceMode === 'DEMO' || order.isDemo,
      createdByUserId: actor.id,
      createdAt: now,
      updatedAt: now,
    });
  }

  let savedRecord: ProductionHistoryRecord;
  let nextRecords: ProductionHistoryRecord[];

  if (existing) {
    const prevSnapshot: ProductionHistoryRevision = {
      id: `phrev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      revisionNumber: existing.revisionNumber,
      updatedAt: existing.updatedAt,
      updatedByUserId: existing.updatedByUserId,
      updatedByName: existing.updatedByName,
      correctionReason: (payload.correctionReason || 'Authorized revision').trim(),
      previousInputs: existing.inputs,
      previousCalculated: existing.calculated,
      previousProductionClosingDate: existing.productionClosingDate,
      previousFinalInspectionDate: existing.finalInspectionDate,
      previousRemarks: existing.remarks,
    };

    savedRecord = {
      ...existing,
      lotQty: resolvedLotQty,
      orderQty,
      finalInspectionDate: payload.finalInspectionDate,
      productionClosingDate: payload.productionClosingDate,
      entryDate: payload.entryDate,
      inputs: normalizedInputs,
      calculated,
      overShipmentConfirmed: payload.overShipmentConfirmed || undefined,
      overShipmentNote: payload.overShipmentNote.trim() || undefined,
      remarks: payload.remarks.trim() || undefined,
      revisionNumber: existing.revisionNumber + 1,
      revisions: [prevSnapshot, ...(existing.revisions || [])],
      updatedByUserId: actor.id,
      updatedByName: actor.fullName,
      updatedAt: now,
    };

    nextRecords = (db.productionHistoryRecords || []).map((r) =>
      r.id === existing.id ? savedRecord : r
    );
  } else {
    savedRecord = {
      id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      buyerId: buyer.id,
      buyerName: buyer.buyerName,
      orderId: order.id,
      orderNumber: order.orderNumber,
      styleCode: order.styleCode,
      styleDescription: order.styleDescription,
      season: order.season,
      productGroup: order.productGroup,
      productType: order.productType,
      merchandiserName: order.merchandiserName,
      gpqUserId: gpqId,
      gpqMemberName: gpqOwner?.fullName || 'Unassigned',
      lotId: payload.lotId,
      lotNumber: normalizeLotNumber(payload.lotNumber),
      lotQty: resolvedLotQty,
      orderQty,
      finalInspectionDate: payload.finalInspectionDate,
      productionClosingDate: payload.productionClosingDate,
      entryDate: payload.entryDate,
      enteredByUserId: actor.id,
      enteredByName: actor.fullName,
      inputs: normalizedInputs,
      calculated,
      overShipmentConfirmed: payload.overShipmentConfirmed || undefined,
      overShipmentNote: payload.overShipmentNote.trim() || undefined,
      remarks: payload.remarks.trim() || undefined,
      status: 'ACTIVE',
      revisionNumber: 1,
      revisions: [],
      isDemo: db.workspaceMode === 'DEMO' || order.isDemo,
      createdByUserId: actor.id,
      createdByName: actor.fullName,
      createdAt: now,
      updatedByUserId: actor.id,
      updatedByName: actor.fullName,
      updatedAt: now,
    };
    nextRecords = [savedRecord, ...(db.productionHistoryRecords || [])];
  }

  const auditEntry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    actorName: actor.fullName,
    action: existing ? 'UPDATE' : 'CREATE',
    entityType: 'ProductionHistory',
    entityLabel: `${order.orderNumber} · ${savedRecord.lotNumber}`,
    details: existing
      ? `Revised Order Closing Report (Rev #${savedRecord.revisionNumber}): ${
          payload.correctionReason?.trim() || 'Updated production metrics'
        }`
      : `Created Order Closing Report for ${buyer.buyerName} · ${order.orderNumber} (${savedRecord.lotNumber})`,
  };

  return {
    ok: true,
    record: savedRecord,
    data: {
      ...db,
      orderLots: nextOrderLots,
      productionHistoryRecords: nextRecords,
      auditLogs: [auditEntry, ...db.auditLogs].slice(0, 500),
      lastSavedAt: now,
    },
  };
}

export function archiveProductionHistoryTransaction(
  db: PortalDatabase,
  recordId: string,
  reason: string,
  actor: GpqUser
): { ok: boolean; data?: PortalDatabase; error?: string } {
  if (actor.role !== 'ADMIN_HEAD') {
    return {
      ok: false,
      error: 'Only Administrator / Department Head can archive closing reports.',
    };
  }
  const target = (db.productionHistoryRecords || []).find(
    (r) => r.id === recordId
  );
  if (!target) return { ok: false, error: 'Record not found.' };
  const cleanReason = reason.trim();
  if (!cleanReason) {
    return { ok: false, error: 'Archive reason is required.' };
  }
  const now = new Date().toISOString();

  const auditEntry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    actorName: actor.fullName,
    action: 'ARCHIVE',
    entityType: 'ProductionHistory',
    entityLabel: `${target.orderNumber} · ${target.lotNumber}`,
    details: `Archived Production Closing Report: ${cleanReason}`,
  };

  return {
    ok: true,
    data: {
      ...db,
      productionHistoryRecords: (db.productionHistoryRecords || []).map((r) =>
        r.id === recordId
          ? {
              ...r,
              status: 'ARCHIVED',
              archivedAt: now,
              archivedByUserName: actor.fullName,
              archiveReason: cleanReason,
              updatedAt: now,
              updatedByUserId: actor.id,
              updatedByName: actor.fullName,
            }
          : r
      ),
      auditLogs: [auditEntry, ...db.auditLogs].slice(0, 500),
      lastSavedAt: now,
    },
  };
}

export function checkLotProtectedForDeletion(
  db: PortalDatabase,
  lot: Pick<
    OrderLot,
    | 'id'
    | 'lotNumber'
    | 'finalInspectionCompleted'
    | 'finalInspectionResult'
    | 'physicalShippedQty'
  >,
  order: Pick<GarmentOrder, 'id' | 'buyerId' | 'orderNumber'>
): { protected: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (
    lot.finalInspectionCompleted ||
    lot.finalInspectionResult === 'PASS' ||
    lot.finalInspectionResult === 'FAIL'
  ) {
    reasons.push('Final Inspection record');
  }
  if ((lot.physicalShippedQty || 0) > 0) {
    reasons.push('Shipment quantity');
  }
  const hasPh = (db.productionHistoryRecords || []).some(
    (r) => r.lotId === lot.id
  );
  if (hasPh) {
    reasons.push('Production History report');
  }
  const normLot = normalizeLotNumber(lot.lotNumber);
  const normOrd = order.orderNumber.trim().toLowerCase();
  const hasStandalone = (db.standaloneInspections || []).some(
    (s) =>
      s.buyerId === order.buyerId &&
      s.orderNumber.trim().toLowerCase() === normOrd &&
      normalizeLotNumber(s.lotNumber || '') === normLot
  );
  if (hasStandalone) {
    reasons.push('Standalone Inspection record');
  }
  return { protected: reasons.length > 0, reasons };
}

export interface OrderFormLotDraft {
  id?: string;
  lotNumber: string;
  lotQty: number;
  shipDatePO: string;
  shipDateRevised: string;
  notes?: string;
}

export function saveOrderWithLotsTransaction(
  db: PortalDatabase,
  params: {
    order: GarmentOrder;
    lotDrafts: OrderFormLotDraft[];
    configureLots: boolean;
    confirmQtyMismatch?: boolean;
    qtyMismatchNote?: string;
  },
  actor: GpqUser
): {
  ok: boolean;
  data?: PortalDatabase;
  order?: GarmentOrder;
  lots?: OrderLot[];
  requiresQtyConfirmation?: boolean;
  error?: string;
} {
  const now = new Date().toISOString();
  const prevOrder = db.orders.find((o) => o.id === params.order.id);
  const isEdit = Boolean(prevOrder);

  // 1. Validate Assigned GPQ rules
  const assignedGpqId = (params.order.assignedGpqId || '').trim();
  if (!assignedGpqId) {
    return { ok: false, error: 'Assigned GPQ Member is required.' };
  }
  const assignedGpq = db.users.find((u) => u.id === assignedGpqId);
  if (!assignedGpq) {
    return { ok: false, error: 'Selected Assigned GPQ profile was not found.' };
  }

  const prevAssignedGpqId = prevOrder?.assignedGpqId || '';
  const gpqChanged = prevAssignedGpqId !== assignedGpqId;
  if (!isEdit || gpqChanged) {
    if (assignedGpq.status !== 'Active') {
      return {
        ok: false,
        error: `Cannot assign inactive GPQ profile "${assignedGpq.fullName} (${assignedGpq.employeeId})". Select an Active GPQ member.`,
      };
    }
  }
  if (isEdit && prevAssignedGpqId && gpqChanged && actor.role !== 'ADMIN_HEAD') {
    return {
      ok: false,
      error:
        'Only Administrator / Department Head can reassign the Assigned GPQ on an existing order.',
    };
  }

  // 2. Validate Order Number uniqueness
  const normalizedOrderNo = params.order.orderNumber.trim().toLowerCase();
  const dupOrder = db.orders.find(
    (o) =>
      o.orderNumber.trim().toLowerCase() === normalizedOrderNo &&
      o.id !== params.order.id
  );
  if (dupOrder) {
    return {
      ok: false,
      error: `Order Number "${params.order.orderNumber.trim()}" already exists in the database.`,
    };
  }

  const { totalQty: totalOrderQty } = getOrderQuantities(params.order);
  const existingOrderLots = (db.orderLots || []).filter(
    (l) => l.orderId === params.order.id && l.lotStatus !== 'ARCHIVED'
  );

  let nextOrderLotsAll = [...(db.orderLots || [])];
  let savedOrderLots: OrderLot[] = [];
  let summaryShipPO = params.order.shipDatePO;
  let summaryShipRevised = params.order.shipDateRevised;
  const lotRevisionNotes: string[] = [];

  if (params.configureLots) {
    if (!Array.isArray(params.lotDrafts) || params.lotDrafts.length === 0) {
      return {
        ok: false,
        error: 'At least one lot entry is required in Lot & Shipment Information.',
      };
    }

    const seenLotNumbers = new Set<string>();
    let allocatedLotQty = 0;

    for (let idx = 0; idx < params.lotDrafts.length; idx++) {
      const draft = params.lotDrafts[idx];
      const normNo = normalizeLotNumber(draft.lotNumber || '');
      if (!normNo) {
        return {
          ok: false,
          error: `Lot #${idx + 1}: Lot Number / Lot Name is required.`,
        };
      }
      if (seenLotNumbers.has(normNo)) {
        return {
          ok: false,
          error: `Duplicate Lot Number "${normNo}" within order ${params.order.orderNumber}. Each lot must have a unique Lot Number.`,
        };
      }
      seenLotNumbers.add(normNo);

      const rawQty = Number(draft.lotQty);
      if (!Number.isFinite(rawQty) || rawQty < 0) {
        return {
          ok: false,
          error: `Lot ${normNo}: Lot Quantity must be a non-negative number.`,
        };
      }
      if (!draft.shipDatePO || !draft.shipDateRevised) {
        return {
          ok: false,
          error: `Lot ${normNo}: Both PO Shipment Date and Revised Shipment Date are required.`,
        };
      }
      allocatedLotQty += Math.round(rawQty);
    }

    if (allocatedLotQty !== totalOrderQty) {
      if (!params.confirmQtyMismatch) {
        return {
          ok: false,
          requiresQtyConfirmation: true,
          error: `Allocated Lot Quantities (${allocatedLotQty.toLocaleString()} pcs) do not match Total Order Qty (${totalOrderQty.toLocaleString()} pcs). Adjust lot quantities or confirm authorized override.`,
        };
      }
      if (!params.qtyMismatchNote?.trim()) {
        return {
          ok: false,
          requiresQtyConfirmation: true,
          error:
            'Authorization justification note is required to save an order when Lot Qty total differs from Total Order Qty.',
        };
      }
    }

    // Protected deletion check for removed lots
    const retainedIds = new Set(
      params.lotDrafts.map((d) => d.id).filter(Boolean) as string[]
    );
    for (const oldLot of existingOrderLots) {
      if (!retainedIds.has(oldLot.id)) {
        const check = checkLotProtectedForDeletion(db, oldLot, params.order);
        if (check.protected) {
          return {
            ok: false,
            error: `Cannot remove ${oldLot.lotNumber}: protected by existing ${check.reasons.join(', ')}. Use authorized archive/transfer in Lot Management.`,
          };
        }
      }
    }

    // Derive single earliest date for order-level compatibility (never comma-separated!)
    const sortedPoDates = params.lotDrafts
      .map((d) => d.shipDatePO)
      .filter(Boolean)
      .sort();
    const sortedRevDates = params.lotDrafts
      .map((d) => d.shipDateRevised)
      .filter(Boolean)
      .sort();
    if (sortedPoDates[0]) summaryShipPO = sortedPoDates[0];
    if (sortedRevDates[0]) summaryShipRevised = sortedRevDates[0];

    const existingById = new Map(existingOrderLots.map((l) => [l.id, l]));

    savedOrderLots = params.lotDrafts.map((draft, idx) => {
      const cleanNo = normalizeLotNumber(draft.lotNumber);
      const cleanQty = Math.max(0, Math.round(Number(draft.lotQty) || 0));
      const cleanNotes = (draft.notes || '').trim() || undefined;
      const existing = draft.id ? existingById.get(draft.id) : undefined;

      let nextHistory: OrderLotRevision[] = existing?.history
        ? [...existing.history]
        : [];

      if (existing) {
        const changes: string[] = [];
        if (normalizeLotNumber(existing.lotNumber) !== cleanNo) {
          changes.push(`Lot No: ${existing.lotNumber} -> ${cleanNo}`);
        }
        if (existing.lotQty !== cleanQty) {
          changes.push(`Qty: ${existing.lotQty} -> ${cleanQty}`);
        }
        if ((existing.shipDatePO || '') !== draft.shipDatePO) {
          changes.push(
            `PO Ship: ${existing.shipDatePO || '—'} -> ${draft.shipDatePO}`
          );
        }
        if ((existing.shipDateRevised || '') !== draft.shipDateRevised) {
          changes.push(
            `Rev Ship: ${existing.shipDateRevised || '—'} -> ${draft.shipDateRevised}`
          );
        }
        if ((existing.notes || '') !== (cleanNotes || '')) {
          changes.push('Remarks updated');
        }
        if (changes.length > 0) {
          const summary = changes.join('; ');
          lotRevisionNotes.push(`${cleanNo} (${summary})`);
          nextHistory = [
            {
              id: `lotrev-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
              revisedAt: now,
              revisedByUserId: actor.id,
              revisedByName: actor.fullName,
              previousLotNumber: existing.lotNumber,
              previousLotQty: existing.lotQty,
              previousShipDatePO: existing.shipDatePO,
              previousShipDateRevised: existing.shipDateRevised,
              previousNotes: existing.notes,
              changeSummary: summary,
            },
            ...nextHistory,
          ];
        }
      }

      const resolvedLotGpqId =
        !existing || !existing.gpqUserId || existing.gpqUserId === prevAssignedGpqId
          ? assignedGpqId
          : existing.gpqUserId;

      return {
        id:
          existing?.id ||
          `lot-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        buyerId: params.order.buyerId,
        orderId: params.order.id,
        orderNumber: params.order.orderNumber.trim(),
        styleCode: params.order.styleCode.trim(),
        lotNumber: cleanNo,
        lotQty: cleanQty,
        shipDatePO: draft.shipDatePO,
        shipDateRevised: draft.shipDateRevised,
        colorLineIds:
          existing?.colorLineIds || params.order.colorLines.map((c) => c.id),
        finalInspectionCompleted: existing?.finalInspectionCompleted || false,
        finalInspectionResult: existing?.finalInspectionResult || 'PENDING',
        finalInspectionDate: existing?.finalInspectionDate,
        finalInspectionSource: existing?.finalInspectionSource,
        finalInspectionRecordId: existing?.finalInspectionRecordId,
        physicalShippedQty: existing?.physicalShippedQty || 0,
        gpqUserId: resolvedLotGpqId,
        notes: cleanNotes,
        lotStatus: 'ACTIVE',
        history: nextHistory,
        isDemo: db.workspaceMode === 'DEMO' || params.order.isDemo,
        createdByUserId: existing?.createdByUserId || actor.id,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
    });

    // Replace active lots for this order atomically while keeping archived lots + other orders' lots
    const otherOrArchivedLots = (db.orderLots || []).filter(
      (l) => l.orderId !== params.order.id || l.lotStatus === 'ARCHIVED'
    );
    nextOrderLotsAll = [...otherOrArchivedLots, ...savedOrderLots];
  } else if (existingOrderLots.length > 0) {
    // Sync metadata if order edited without reconfiguring lots
    savedOrderLots = existingOrderLots.map((l) => ({
      ...l,
      buyerId: params.order.buyerId,
      orderNumber: params.order.orderNumber.trim(),
      styleCode: params.order.styleCode.trim(),
      gpqUserId:
        !l.gpqUserId || l.gpqUserId === prevAssignedGpqId
          ? assignedGpqId
          : l.gpqUserId,
      updatedAt: now,
    }));
    const mapUpdated = new Map(savedOrderLots.map((l) => [l.id, l]));
    nextOrderLotsAll = nextOrderLotsAll.map((l) => mapUpdated.get(l.id) || l);
  }

  const finalOrder: GarmentOrder = {
    ...params.order,
    assignedGpqId,
    shipDatePO: summaryShipPO,
    shipDateRevised: summaryShipRevised,
    updatedAt: now,
  };

  const nextOrders = isEdit
    ? db.orders.map((o) => (o.id === finalOrder.id ? finalOrder : o))
    : [finalOrder, ...db.orders];

  // Generate strictly BLANK follow-up records for new orders or newly added color lines
  const existingFurKeys = new Set(
    db.followUpRecords.map(
      (r) =>
        `${r.orderId}::${r.buyerId}::${r.categoryId}::${r.colorLineId || ''}`
    )
  );
  const blankFollowUpRecords = createBlankFollowUpRecordsForOrder(
    finalOrder,
    db.buyerFollowUpConfigs
  ).filter(
    (r) =>
      !existingFurKeys.has(
        `${r.orderId}::${r.buyerId}::${r.categoryId}::${r.colorLineId || ''}`
      )
  );

  // Keep denormalized ProductionHistoryRecords in sync if lotNumber, lotQty, or order metadata changed
  const lotById = new Map(savedOrderLots.map((l) => [l.id, l]));
  const nextProductionHistory = (db.productionHistoryRecords || []).map((rec) => {
    if (rec.orderId !== finalOrder.id) return rec;
    const matchedLot = lotById.get(rec.lotId);
    const nextLotQty = matchedLot ? matchedLot.lotQty : rec.lotQty;
    const nextLotNo = matchedLot ? matchedLot.lotNumber : rec.lotNumber;
    const calculated = calculateProductionMetrics(rec.inputs, nextLotQty);
    return {
      ...rec,
      orderNumber: finalOrder.orderNumber,
      styleCode: finalOrder.styleCode,
      styleDescription: finalOrder.styleDescription,
      season: finalOrder.season,
      productGroup: finalOrder.productGroup,
      productType: finalOrder.productType,
      merchandiserName: finalOrder.merchandiserName,
      gpqUserId: matchedLot?.gpqUserId || assignedGpqId,
      gpqMemberName:
        db.users.find((u) => u.id === (matchedLot?.gpqUserId || assignedGpqId))
          ?.fullName || rec.gpqMemberName,
      lotNumber: nextLotNo,
      lotQty: nextLotQty,
      orderQty: totalOrderQty,
      calculated,
      updatedAt: now,
    };
  });

  // Build audit trail entries
  const newAuditEntries: AuditLogEntry[] = [];
  const prevGpqUser = prevAssignedGpqId
    ? db.users.find((u) => u.id === prevAssignedGpqId)
    : undefined;

  if (isEdit && prevAssignedGpqId !== assignedGpqId) {
    newAuditEntries.push({
      id: `aud-${Date.now()}-gpq-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: now,
      actorName: actor.fullName,
      action: 'UPDATE',
      entityType: 'Order',
      entityLabel: finalOrder.orderNumber,
      details: prevAssignedGpqId
        ? `Reassigned Order GPQ from ${prevGpqUser?.fullName || prevAssignedGpqId} to ${assignedGpq.fullName} (${assignedGpq.employeeId})`
        : `Assigned Order GPQ: ${assignedGpq.fullName} (${assignedGpq.employeeId})`,
    });
  }

  newAuditEntries.push({
    id: `aud-${Date.now()}-ord-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: now,
    actorName: actor.fullName,
    action: isEdit ? 'UPDATE' : 'CREATE',
    entityType: 'Order',
    entityLabel: finalOrder.orderNumber,
    details: `${isEdit ? 'Updated' : 'Created'} ${finalOrder.styleCode} · GPQ: ${assignedGpq.fullName} (${assignedGpq.employeeId}) · ${
      params.configureLots
        ? `${savedOrderLots.length} lot(s)`
        : 'Legacy unconfigured lots'
    }${
      params.confirmQtyMismatch && params.qtyMismatchNote
        ? ` · Qty Mismatch Override: ${params.qtyMismatchNote.trim()}`
        : ''
    }${lotRevisionNotes.length > 0 ? ` · Revised: ${lotRevisionNotes.join(' | ')}` : ''}`,
  });

  return {
    ok: true,
    order: finalOrder,
    lots: savedOrderLots,
    data: {
      ...db,
      orders: nextOrders,
      orderLots: nextOrderLotsAll,
      followUpRecords: [...db.followUpRecords, ...blankFollowUpRecords],
      productionHistoryRecords: nextProductionHistory,
      auditLogs: [...newAuditEntries, ...db.auditLogs].slice(0, 500),
      lastSavedAt: now,
    },
  };
}

export function archiveOrderLotTransaction(
  db: PortalDatabase,
  lotId: string,
  reason: string,
  actor: GpqUser
): { ok: boolean; data?: PortalDatabase; error?: string } {
  if (actor.role !== 'ADMIN_HEAD') {
    return {
      ok: false,
      error:
        'Only Administrator / Department Head can archive or remove protected lots.',
    };
  }
  const target = (db.orderLots || []).find((l) => l.id === lotId);
  if (!target) return { ok: false, error: 'Lot record not found.' };

  const activeReport = (db.productionHistoryRecords || []).find(
    (r) => r.lotId === lotId && r.status === 'ACTIVE'
  );
  if (activeReport) {
    return {
      ok: false,
      error: `Archive the active Production History report (${target.orderNumber} · ${target.lotNumber}) first before archiving this lot.`,
    };
  }

  const cleanReason = reason.trim();
  if (!cleanReason) {
    return { ok: false, error: 'Archive reason is required.' };
  }

  const now = new Date().toISOString();
  const auditEntry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    actorName: actor.fullName,
    action: 'ARCHIVE',
    entityType: 'OrderLot',
    entityLabel: `${target.orderNumber} · ${target.lotNumber}`,
    details: `Archived Lot ${target.lotNumber}: ${cleanReason}`,
  };

  return {
    ok: true,
    data: {
      ...db,
      orderLots: (db.orderLots || []).map((l) =>
        l.id === lotId
          ? {
              ...l,
              lotStatus: 'ARCHIVED',
              archivedAt: now,
              archivedByUserName: actor.fullName,
              archiveReason: cleanReason,
              updatedAt: now,
            }
          : l
      ),
      auditLogs: [auditEntry, ...db.auditLogs].slice(0, 500),
      lastSavedAt: now,
    },
  };
}

export function saveOrderLotTransaction(
  db: PortalDatabase,
  payload: {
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
  },
  actor: GpqUser
): { ok: boolean; data?: PortalDatabase; lot?: OrderLot; error?: string } {
  const order = db.orders.find((o) => o.id === payload.orderId);
  if (!order) return { ok: false, error: 'Order not found.' };
  const buyer = db.buyers.find((b) => b.id === order.buyerId);
  if (
    !canUserManageProductionHistory(
      actor,
      buyer,
      payload.gpqUserId || order.assignedGpqId || buyer?.assignedGpqId
    )
  ) {
    return {
      ok: false,
      error: 'You are not authorized to manage lots for this buyer.',
    };
  }

  const cleanLotNo = normalizeLotNumber(payload.lotNumber);
  if (!cleanLotNo) {
    return { ok: false, error: 'Lot Number is required.' };
  }
  const rawLotQty = Number(payload.lotQty);
  if (!Number.isFinite(rawLotQty) || rawLotQty < 0) {
    return { ok: false, error: 'Lot Qty must be a non-negative number.' };
  }
  const lotQty = Math.round(rawLotQty);
  if (payload.finalInspectionCompleted && !payload.finalInspectionDate) {
    return {
      ok: false,
      error:
        'Final Inspection Date is required when marking Final Inspection Completed.',
    };
  }

  const existingLotsForOrder = (db.orderLots || []).filter(
    (l) => l.orderId === order.id && l.lotStatus !== 'ARCHIVED'
  );
  const dupLot = existingLotsForOrder.find(
    (l) =>
      l.id !== payload.editingLotId &&
      normalizeLotNumber(l.lotNumber) === cleanLotNo
  );
  if (dupLot) {
    return {
      ok: false,
      error: `Lot "${cleanLotNo}" already exists under ${order.orderNumber}.`,
    };
  }

  const now = new Date().toISOString();
  const existingLot = payload.editingLotId
    ? (db.orderLots || []).find((l) => l.id === payload.editingLotId)
    : undefined;

  const nextShipPO = payload.shipDatePO || existingLot?.shipDatePO || order.shipDatePO;
  const nextShipRev =
    payload.shipDateRevised || existingLot?.shipDateRevised || order.shipDateRevised;
  const nextNotes = payload.notes.trim() || undefined;

  let nextHistory: OrderLotRevision[] = existingLot?.history
    ? [...existingLot.history]
    : [];

  if (existingLot) {
    const changes: string[] = [];
    if (normalizeLotNumber(existingLot.lotNumber) !== cleanLotNo) {
      changes.push(`Lot No: ${existingLot.lotNumber} -> ${cleanLotNo}`);
    }
    if (existingLot.lotQty !== lotQty) {
      changes.push(`Qty: ${existingLot.lotQty} -> ${lotQty}`);
    }
    if ((existingLot.shipDatePO || '') !== (nextShipPO || '')) {
      changes.push(`PO Ship: ${existingLot.shipDatePO || '—'} -> ${nextShipPO}`);
    }
    if ((existingLot.shipDateRevised || '') !== (nextShipRev || '')) {
      changes.push(
        `Rev Ship: ${existingLot.shipDateRevised || '—'} -> ${nextShipRev}`
      );
    }
    if ((existingLot.notes || '') !== (nextNotes || '')) {
      changes.push('Notes updated');
    }
    if (changes.length > 0) {
      nextHistory = [
        {
          id: `lotrev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          revisedAt: now,
          revisedByUserId: actor.id,
          revisedByName: actor.fullName,
          previousLotNumber: existingLot.lotNumber,
          previousLotQty: existingLot.lotQty,
          previousShipDatePO: existingLot.shipDatePO,
          previousShipDateRevised: existingLot.shipDateRevised,
          previousNotes: existingLot.notes,
          changeSummary: changes.join('; '),
        },
        ...nextHistory,
      ];
    }
  }

  const savedLot: OrderLot = {
    id:
      existingLot?.id ||
      (payload.editingLotId?.startsWith('lot-default-')
        ? payload.editingLotId
        : `lot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    buyerId: order.buyerId,
    orderId: order.id,
    orderNumber: order.orderNumber,
    styleCode: order.styleCode,
    lotNumber: cleanLotNo,
    lotQty,
    shipDatePO: nextShipPO,
    shipDateRevised: nextShipRev,
    colorLineIds: existingLot?.colorLineIds || order.colorLines.map((c) => c.id),
    finalInspectionCompleted: payload.finalInspectionCompleted,
    finalInspectionResult: payload.finalInspectionCompleted
      ? 'PASS'
      : existingLot?.finalInspectionResult === 'FAIL'
      ? 'FAIL'
      : 'PENDING',
    finalInspectionDate: payload.finalInspectionCompleted
      ? payload.finalInspectionDate
      : payload.finalInspectionDate || undefined,
    finalInspectionSource:
      existingLot?.finalInspectionSource ||
      (payload.finalInspectionCompleted ? 'LOT_ENTRY' : undefined),
    finalInspectionRecordId: existingLot?.finalInspectionRecordId,
    // Physical shippedQty remains strictly independent from Final Inspection completion
    physicalShippedQty: Math.max(
      0,
      Math.round(Number(payload.physicalShippedQty) || 0)
    ),
    gpqUserId:
      payload.gpqUserId ||
      order.assignedGpqId ||
      buyer?.assignedGpqId ||
      order.createdByUserId,
    notes: nextNotes,
    lotStatus: 'ACTIVE',
    history: nextHistory,
    isDemo: db.workspaceMode === 'DEMO' || order.isDemo,
    createdByUserId: existingLot?.createdByUserId || actor.id,
    createdAt: existingLot?.createdAt || now,
    updatedAt: now,
  };

  const existsInArray = (db.orderLots || []).some((l) => l.id === savedLot.id);
  const nextLots = existsInArray
    ? (db.orderLots || []).map((l) => (l.id === savedLot.id ? savedLot : l))
    : [...(db.orderLots || []), savedLot];

  // Keep denormalized lotQty/lotNumber in sync on matching ProductionHistoryRecord if edited
  const nextHistoryRecords = (db.productionHistoryRecords || []).map((r) => {
    if (r.lotId !== savedLot.id) return r;
    const calculated = calculateProductionMetrics(r.inputs, savedLot.lotQty);
    return {
      ...r,
      lotNumber: savedLot.lotNumber,
      lotQty: savedLot.lotQty,
      calculated,
      updatedAt: now,
    };
  });

  const auditEntry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    actorName: actor.fullName,
    action: existsInArray ? 'UPDATE' : 'CREATE',
    entityType: 'OrderLot',
    entityLabel: `${order.orderNumber} · ${savedLot.lotNumber}`,
    details: `${existsInArray ? 'Updated' : 'Created'} Lot ${savedLot.lotNumber} (${savedLot.lotQty} pcs, Rev. Ship ${savedLot.shipDateRevised || '—'}${
      savedLot.finalInspectionCompleted
        ? `, Final Inspection PASS on ${savedLot.finalInspectionDate}`
        : ', On-Process'
    })`,
  };

  return {
    ok: true,
    lot: savedLot,
    data: {
      ...db,
      orderLots: nextLots,
      productionHistoryRecords: nextHistoryRecords,
      auditLogs: [auditEntry, ...db.auditLogs].slice(0, 500),
      lastSavedAt: now,
    },
  };
}

/**
 * Computes all 18 summary metrics, 10 chart series, and filtered records.
 * IMPORTANT: Never double-counts Order Qty across multiple lots of the same order,
 * and computes summary percentages strictly from aggregated numerators & denominators.
 */
export function computeProductionHistoryAnalytics(
  db: PortalDatabase,
  filters: ProductionHistoryFilterState
): ProductionHistoryAnalyticsResult {
  const { lots, closureByOrderId } = resolveAllOrderLots(db);
  const buyerMap = new Map<string, Buyer>();
  for (const b of db.buyers) buyerMap.set(b.id, b);

  const orderMap = new Map<string, GarmentOrder>();
  for (const o of db.orders) orderMap.set(o.id, o);

  const lotById = new Map<string, EffectiveOrderLot>();
  for (const l of lots) lotById.set(l.id, l);

  const activeRecords = (db.productionHistoryRecords || []).filter(
    (r) => r.status === 'ACTIVE'
  );

  const qOrder = filters.orderNumber.trim().toLowerCase();
  const qStyle = filters.styleCode.trim().toLowerCase();
  const qLot = filters.lotNumber.trim().toLowerCase();
  const qSearch = filters.searchQuery.trim().toLowerCase();

  const matchesRecord = (rec: ProductionHistoryRecord): boolean => {
    const refDate = rec.productionClosingDate || rec.finalInspectionDate || rec.entryDate;
    const lotInfo = lotById.get(rec.lotId);
    const parentOrder = orderMap.get(rec.orderId);
    const effectiveGpqId =
      parentOrder?.assignedGpqId || lotInfo?.gpqUserId || rec.gpqUserId;

    if (filters.dateFrom && refDate < filters.dateFrom) return false;
    if (filters.dateTo && refDate > filters.dateTo) return false;
    if (filters.lotShipDateFrom || filters.lotShipDateTo) {
      const lotShipRef = lotInfo?.shipDateRevised || lotInfo?.shipDatePO || '';
      if (filters.lotShipDateFrom && (!lotShipRef || lotShipRef < filters.lotShipDateFrom)) {
        return false;
      }
      if (filters.lotShipDateTo && (!lotShipRef || lotShipRef > filters.lotShipDateTo)) {
        return false;
      }
    }
    if (filters.finalInspectionDate) {
      const fiDate = rec.finalInspectionDate || lotInfo?.finalInspectionDate || '';
      if (fiDate !== filters.finalInspectionDate) return false;
    }
    if (filters.year && !refDate.startsWith(`${filters.year}-`)) return false;
    if (filters.month) {
      const paddedMonth = String(Number(filters.month)).padStart(2, '0');
      if (refDate.slice(5, 7) !== paddedMonth) return false;
    }
    if (filters.buyerId && rec.buyerId !== filters.buyerId) return false;
    if (qOrder && !rec.orderNumber.toLowerCase().includes(qOrder)) return false;
    if (qStyle && !rec.styleCode.toLowerCase().includes(qStyle)) return false;
    if (qLot && !rec.lotNumber.toLowerCase().includes(qLot)) return false;
    if (
      filters.productGroup &&
      rec.productGroup.toLowerCase() !== filters.productGroup.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.merchandiserName &&
      rec.merchandiserName.toLowerCase() !== filters.merchandiserName.toLowerCase()
    ) {
      return false;
    }
    if (filters.gpqUserId && effectiveGpqId !== filters.gpqUserId) return false;

    if (filters.closureStatus !== 'ALL') {
      const isClosed = lotInfo ? lotInfo.effectiveShippedClosed : true;
      if (filters.closureStatus === 'SHIPPED_CLOSED' && !isClosed) return false;
      if (filters.closureStatus === 'ON_PROCESS' && isClosed) return false;
    }

    if (qSearch) {
      const hay = `${rec.buyerName} ${rec.orderNumber} ${rec.styleCode} ${rec.styleDescription} ${rec.lotNumber} ${rec.merchandiserName} ${rec.gpqMemberName || ''}`.toLowerCase();
      if (!hay.includes(qSearch)) return false;
    }

    return true;
  };

  const filteredRecords = activeRecords
    .filter(matchesRecord)
    .sort((a, b) =>
      (b.productionClosingDate || b.entryDate).localeCompare(
        a.productionClosingDate || a.entryDate
      )
    );

  // Aggregated totals with strict Order Qty deduplication across multiple lots of the same order
  const seenOrderIds = new Set<string>();
  let totalOrderQty = 0;
  let totalLotQty = 0;
  let cuttingQty = 0;
  let cuttingRejection = 0;
  let totalInput = 0;
  let output = 0;
  let sampleAndTest = 0;
  let incompleteRejection = 0;
  let completeGmtsRejection = 0;
  let totalRejection = 0;
  let finishingReceived = 0;
  let packedPcs = 0;
  let shippedQty = 0;
  let finishingRejection = 0;
  let othersSample = 0;
  let negativeWipCount = 0;
  let negativeLeftoverCount = 0;

  interface BuyerAcc {
    buyerId: string;
    buyerName: string;
    buyerCode: string;
    seenOrderIds: Set<string>;
    orderQty: number;
    cuttingQty: number;
    cuttingRejection: number;
    totalInput: number;
    output: number;
    sampleAndTest: number;
    incompleteRejection: number;
    completeGmtsRejection: number;
    totalRejection: number;
    finishingReceived: number;
    packedPcs: number;
    shippedQty: number;
    finishingRejection: number;
    othersSample: number;
  }

  interface OrderAcc {
    orderId: string;
    orderNumber: string;
    buyerName: string;
    styleCode: string;
    lotsCount: number;
    orderQty: number;
    cuttingQty: number;
    totalInput: number;
    output: number;
    sampleAndTest: number;
    totalRejection: number;
    finishingReceived: number;
    packedPcs: number;
    shippedQty: number;
    finishingRejection: number;
    othersSample: number;
  }

  const buyerAccMap = new Map<string, BuyerAcc>();
  const orderAccMap = new Map<string, OrderAcc>();

  for (const rec of filteredRecords) {
    if (!seenOrderIds.has(rec.orderId)) {
      seenOrderIds.add(rec.orderId);
      totalOrderQty += rec.orderQty;
    }

    totalLotQty += rec.lotQty;
    cuttingQty += rec.inputs.cuttingQty;
    cuttingRejection += rec.inputs.cuttingRejection;
    totalInput += rec.inputs.totalInput;
    output += rec.inputs.output;
    sampleAndTest += rec.inputs.sampleAndTest;
    incompleteRejection += rec.inputs.incompleteRejection;
    completeGmtsRejection += rec.inputs.completeGmtsRejection;
    totalRejection += rec.calculated.totalRejection;
    finishingReceived += rec.inputs.finishingReceived;
    packedPcs += rec.inputs.packedPcs;
    shippedQty += rec.inputs.shippedQty;
    finishingRejection += rec.inputs.finishingRejection;
    othersSample += rec.inputs.othersSample;

    if (rec.calculated.lineWip < 0) negativeWipCount += 1;
    if (rec.calculated.leftoverQty < 0) negativeLeftoverCount += 1;

    const bInfo = buyerMap.get(rec.buyerId);
    let bAcc = buyerAccMap.get(rec.buyerId);
    if (!bAcc) {
      bAcc = {
        buyerId: rec.buyerId,
        buyerName: bInfo?.buyerName || rec.buyerName,
        buyerCode: bInfo?.buyerCode || rec.buyerName.slice(0, 4).toUpperCase(),
        seenOrderIds: new Set<string>(),
        orderQty: 0,
        cuttingQty: 0,
        cuttingRejection: 0,
        totalInput: 0,
        output: 0,
        sampleAndTest: 0,
        incompleteRejection: 0,
        completeGmtsRejection: 0,
        totalRejection: 0,
        finishingReceived: 0,
        packedPcs: 0,
        shippedQty: 0,
        finishingRejection: 0,
        othersSample: 0,
      };
      buyerAccMap.set(rec.buyerId, bAcc);
    }

    if (!bAcc.seenOrderIds.has(rec.orderId)) {
      bAcc.seenOrderIds.add(rec.orderId);
      bAcc.orderQty += rec.orderQty;
    }
    bAcc.cuttingQty += rec.inputs.cuttingQty;
    bAcc.cuttingRejection += rec.inputs.cuttingRejection;
    bAcc.totalInput += rec.inputs.totalInput;
    bAcc.output += rec.inputs.output;
    bAcc.sampleAndTest += rec.inputs.sampleAndTest;
    bAcc.incompleteRejection += rec.inputs.incompleteRejection;
    bAcc.completeGmtsRejection += rec.inputs.completeGmtsRejection;
    bAcc.totalRejection += rec.calculated.totalRejection;
    bAcc.finishingReceived += rec.inputs.finishingReceived;
    bAcc.packedPcs += rec.inputs.packedPcs;
    bAcc.shippedQty += rec.inputs.shippedQty;
    bAcc.finishingRejection += rec.inputs.finishingRejection;
    bAcc.othersSample += rec.inputs.othersSample;

    let oAcc = orderAccMap.get(rec.orderId);
    if (!oAcc) {
      oAcc = {
        orderId: rec.orderId,
        orderNumber: rec.orderNumber,
        buyerName: bAcc.buyerName,
        styleCode: rec.styleCode,
        lotsCount: 0,
        orderQty: rec.orderQty,
        cuttingQty: 0,
        totalInput: 0,
        output: 0,
        sampleAndTest: 0,
        totalRejection: 0,
        finishingReceived: 0,
        packedPcs: 0,
        shippedQty: 0,
        finishingRejection: 0,
        othersSample: 0,
      };
      orderAccMap.set(rec.orderId, oAcc);
    }
    oAcc.lotsCount += 1;
    oAcc.cuttingQty += rec.inputs.cuttingQty;
    oAcc.totalInput += rec.inputs.totalInput;
    oAcc.output += rec.inputs.output;
    oAcc.sampleAndTest += rec.inputs.sampleAndTest;
    oAcc.totalRejection += rec.calculated.totalRejection;
    oAcc.finishingReceived += rec.inputs.finishingReceived;
    oAcc.packedPcs += rec.inputs.packedPcs;
    oAcc.shippedQty += rec.inputs.shippedQty;
    oAcc.finishingRejection += rec.inputs.finishingRejection;
    oAcc.othersSample += rec.inputs.othersSample;
  }

  const lineWip = output + totalRejection + sampleAndTest - totalInput;
  const leftoverQty =
    finishingReceived - shippedQty + othersSample + finishingRejection;

  const summary: ProductionHistorySummaryTotals = {
    recordCount: filteredRecords.length,
    uniqueOrderCount: seenOrderIds.size,
    totalOrderQty,
    totalLotQty,
    cuttingQty,
    cuttingRejection,
    panelRejectionPct:
      cuttingQty > 0 ? (cuttingRejection / cuttingQty) * 100 : null,
    totalInput,
    output,
    sampleAndTest,
    incompleteRejection,
    completeGmtsRejection,
    totalRejection,
    rejectionPct: output > 0 ? (totalRejection / output) * 100 : null,
    lineWip,
    finishingReceived,
    packedPcs,
    shippedQty,
    shippedVariancePct:
      shippedQty > 0 ? ((shippedQty - totalOrderQty) / shippedQty) * 100 : null,
    finishingRejection,
    othersSample,
    leftoverQty,
    negativeWipCount,
    negativeLeftoverCount,
  };

  const byBuyer: BuyerProductionChartDatum[] = Array.from(buyerAccMap.values())
    .map((b) => ({
      buyerId: b.buyerId,
      buyerName: b.buyerName,
      buyerCode: b.buyerCode,
      orderQty: b.orderQty,
      cuttingQty: b.cuttingQty,
      cuttingRejection: b.cuttingRejection,
      panelRejectionPct:
        b.cuttingQty > 0 ? (b.cuttingRejection / b.cuttingQty) * 100 : null,
      totalInput: b.totalInput,
      output: b.output,
      lineWip: b.output + b.totalRejection + b.sampleAndTest - b.totalInput,
      incompleteRejection: b.incompleteRejection,
      completeGmtsRejection: b.completeGmtsRejection,
      totalRejection: b.totalRejection,
      rejectionPct: b.output > 0 ? (b.totalRejection / b.output) * 100 : null,
      finishingReceived: b.finishingReceived,
      packedPcs: b.packedPcs,
      shippedQty: b.shippedQty,
      leftoverQty:
        b.finishingReceived -
        b.shippedQty +
        b.othersSample +
        b.finishingRejection,
    }))
    .sort((a, b) => b.shippedQty - a.shippedQty);

  const byOrder: OrderProductionChartDatum[] = Array.from(orderAccMap.values())
    .map((o) => ({
      orderId: o.orderId,
      orderNumber: o.orderNumber,
      buyerName: o.buyerName,
      styleCode: o.styleCode,
      lotsCount: o.lotsCount,
      orderQty: o.orderQty,
      cuttingQty: o.cuttingQty,
      totalInput: o.totalInput,
      output: o.output,
      totalRejection: o.totalRejection,
      rejectionPct: o.output > 0 ? (o.totalRejection / o.output) * 100 : null,
      packedPcs: o.packedPcs,
      shippedQty: o.shippedQty,
      shippedVariancePct:
        o.shippedQty > 0
          ? ((o.shippedQty - o.orderQty) / o.shippedQty) * 100
          : null,
      leftoverQty:
        o.finishingReceived -
        o.shippedQty +
        o.othersSample +
        o.finishingRejection,
    }))
    .sort((a, b) => b.shippedQty - a.shippedQty);

  const byLot: LotProductionChartDatum[] = filteredRecords.map((rec) => ({
    recordId: rec.id,
    lotId: rec.lotId,
    orderNumber: rec.orderNumber,
    lotNumber: rec.lotNumber,
    label: `${rec.orderNumber} (${rec.lotNumber})`,
    buyerName: rec.buyerName,
    styleCode: rec.styleCode,
    lotQty: rec.lotQty,
    cuttingQty: rec.inputs.cuttingQty,
    output: rec.inputs.output,
    totalRejection: rec.calculated.totalRejection,
    rejectionPct: rec.calculated.rejectionPct,
    shippedQty: rec.inputs.shippedQty,
    shippedVariancePct: rec.calculated.shippedVariancePct,
    leftoverQty: rec.calculated.leftoverQty,
  }));

  // Shipped/Closed lots missing an active closing report (respecting main filters)
  const closedLotsWithoutReport = lots.filter((lot) => {
    if (!lot.effectiveShippedClosed || lot.activeClosingReportId) return false;
    if (filters.closureStatus === 'ON_PROCESS') return false;
    if (filters.buyerId && lot.buyerId !== filters.buyerId) return false;
    if (qOrder && !lot.orderNumber.toLowerCase().includes(qOrder)) return false;
    if (qStyle && !lot.styleCode.toLowerCase().includes(qStyle)) return false;
    if (qLot && !lot.lotNumber.toLowerCase().includes(qLot)) return false;
    const ord = orderMap.get(lot.orderId);
    const effectiveGpqId = ord?.assignedGpqId || lot.gpqUserId;
    if (filters.gpqUserId && effectiveGpqId !== filters.gpqUserId) return false;
    if (filters.lotShipDateFrom || filters.lotShipDateTo) {
      const lotShipRef = lot.shipDateRevised || lot.shipDatePO || '';
      if (filters.lotShipDateFrom && (!lotShipRef || lotShipRef < filters.lotShipDateFrom)) {
        return false;
      }
      if (filters.lotShipDateTo && (!lotShipRef || lotShipRef > filters.lotShipDateTo)) {
        return false;
      }
    }
    if (filters.finalInspectionDate && lot.finalInspectionDate !== filters.finalInspectionDate) {
      return false;
    }
    if (
      filters.productGroup &&
      ord &&
      ord.productGroup.toLowerCase() !== filters.productGroup.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.merchandiserName &&
      ord &&
      ord.merchandiserName.toLowerCase() !==
        filters.merchandiserName.toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  // Assigned GPQ-wise Order & Lot Production History summary (deduplicated Order Qty by orderId)
  const userLookup = new Map<string, GpqUser>();
  for (const u of db.users) userLookup.set(u.id, u);
  const gpqAccMap = new Map<
    string,
    {
      gpqUserId: string;
      gpqMemberName: string;
      employeeId: string;
      status: 'Active' | 'Inactive' | 'Unknown';
      seenOrderIds: Set<string>;
      lotsCount: number;
      orderQty: number;
      lotQty: number;
      cuttingQty: number;
      output: number;
      totalRejection: number;
      finishingReceived: number;
      shippedQty: number;
      finishingRejection: number;
      othersSample: number;
    }
  >();

  for (const rec of filteredRecords) {
    const ord = orderMap.get(rec.orderId);
    const lotInfo = lotById.get(rec.lotId);
    const gpqId = ord?.assignedGpqId || lotInfo?.gpqUserId || rec.gpqUserId || 'unassigned';
    const gpqUser = userLookup.get(gpqId);
    let acc = gpqAccMap.get(gpqId);
    if (!acc) {
      acc = {
        gpqUserId: gpqId,
        gpqMemberName: gpqUser?.fullName || rec.gpqMemberName || 'Unassigned',
        employeeId: gpqUser?.employeeId || '—',
        status: gpqUser?.status || 'Unknown',
        seenOrderIds: new Set<string>(),
        lotsCount: 0,
        orderQty: 0,
        lotQty: 0,
        cuttingQty: 0,
        output: 0,
        totalRejection: 0,
        finishingReceived: 0,
        shippedQty: 0,
        finishingRejection: 0,
        othersSample: 0,
      };
      gpqAccMap.set(gpqId, acc);
    }
    if (!acc.seenOrderIds.has(rec.orderId)) {
      acc.seenOrderIds.add(rec.orderId);
      acc.orderQty += rec.orderQty;
    }
    acc.lotsCount += 1;
    acc.lotQty += rec.lotQty;
    acc.cuttingQty += rec.inputs.cuttingQty;
    acc.output += rec.inputs.output;
    acc.totalRejection += rec.calculated.totalRejection;
    acc.finishingReceived += rec.inputs.finishingReceived;
    acc.shippedQty += rec.inputs.shippedQty;
    acc.finishingRejection += rec.inputs.finishingRejection;
    acc.othersSample += rec.inputs.othersSample;
  }

  const byGpq: GpqProductionSummaryDatum[] = Array.from(gpqAccMap.values())
    .map((g) => ({
      gpqUserId: g.gpqUserId,
      gpqMemberName: g.gpqMemberName,
      employeeId: g.employeeId,
      status: g.status,
      uniqueOrdersCount: g.seenOrderIds.size,
      lotsCount: g.lotsCount,
      orderQty: g.orderQty,
      lotQty: g.lotQty,
      cuttingQty: g.cuttingQty,
      output: g.output,
      totalRejection: g.totalRejection,
      rejectionPct: g.output > 0 ? (g.totalRejection / g.output) * 100 : null,
      shippedQty: g.shippedQty,
      leftoverQty:
        g.finishingReceived -
        g.shippedQty +
        g.othersSample +
        g.finishingRejection,
    }))
    .sort((a, b) => b.shippedQty - a.shippedQty);

  // Ensure closureByOrderId reference stays tree-shaken cleanly
  void closureByOrderId;

  return {
    filteredRecords,
    summary,
    byBuyer,
    byOrder,
    byLot,
    byGpq,
    closedLotsWithoutReport,
  };
}
