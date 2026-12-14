import {
  Buyer,
  GarmentOrder,
  InspectionResult,
  InspectionStage,
  InspectionTypeOption,
  OrderColorLine,
  OrderFilters,
  StandaloneInspectionRecord,
} from '../types/erp';

export const INSPECTION_STAGES: InspectionStage[] = [
  'Sewing Inline',
  'Packing Inline',
  'Pre-Final',
  'Final',
  'Port / DC',
];

export interface OrderQuantities {
  totalQty: number;
  shippedQty: number;
  onProcessQty: number;
  isFullyShipped: boolean;
}

export function getOrderQuantities(
  order: GarmentOrder,
  colorFilter?: string
): OrderQuantities {
  const seenLineIds = new Set<string>();
  let totalQty = 0;
  let shippedQty = 0;

  const normalizedColorFilter = colorFilter?.trim().toLowerCase() || '';

  for (const line of order.colorLines) {
    if (seenLineIds.has(line.id)) continue;
    seenLineIds.add(line.id);

    if (
      normalizedColorFilter &&
      line.colorName.toLowerCase() !== normalizedColorFilter
    ) {
      continue;
    }

    const lineQty = Math.max(0, Math.round(Number(line.quantity) || 0));
    const lineShipped = Math.min(
      lineQty,
      Math.max(0, Math.round(Number(line.shippedQty) || 0))
    );

    totalQty += lineQty;
    shippedQty += lineShipped;
  }

  const onProcessQty = Math.max(0, totalQty - shippedQty);
  const isFullyShipped = totalQty > 0 && shippedQty >= totalQty;

  return {
    totalQty,
    shippedQty,
    onProcessQty,
    isFullyShipped,
  };
}

/**
 * Classifies an order as Shipped strictly when its Total Shipped Qty
 * is equal to or greater than its Total Order Qty (and Total Order Qty > 0).
 * Orders with any remaining unshipped quantity remain On-Process regardless of dates.
 */
export function isOrderShippedStatus(order: GarmentOrder): boolean {
  const seenLineIds = new Set<string>();
  let totalOrderQty = 0;
  let totalShippedQty = 0;

  for (const line of order.colorLines) {
    if (seenLineIds.has(line.id)) continue;
    seenLineIds.add(line.id);
    totalOrderQty += Math.max(0, Math.round(Number(line.quantity) || 0));
    totalShippedQty += Math.max(0, Math.round(Number(line.shippedQty) || 0));
  }

  return totalOrderQty > 0 && totalShippedQty >= totalOrderQty;
}

export function filterOrders(
  orders: GarmentOrder[],
  filters: OrderFilters
): GarmentOrder[] {
  const fOrderNo = filters.orderNumber.trim().toLowerCase();
  const fColor = filters.color.trim().toLowerCase();
  const fStyleCode = filters.styleCode.trim().toLowerCase();
  const fStyleDetails = filters.styleDetails.trim().toLowerCase();
  const fProductGroup = filters.productGroup.trim().toLowerCase();
  const fMerch = filters.merchandiserName.trim().toLowerCase();

  return orders.filter((order) => {
    if (filters.buyerId && order.buyerId !== filters.buyerId) return false;
    if (fOrderNo && !order.orderNumber.toLowerCase().includes(fOrderNo))
      return false;
    if (fStyleCode && !order.styleCode.toLowerCase().includes(fStyleCode))
      return false;
    if (
      fStyleDetails &&
      !order.styleDescription.toLowerCase().includes(fStyleDetails)
    )
      return false;
    if (
      fProductGroup &&
      order.productGroup.toLowerCase() !== fProductGroup
    )
      return false;
    if (
      fMerch &&
      order.merchandiserName.toLowerCase() !== fMerch
    )
      return false;
    if (fColor) {
      const hasColor = order.colorLines.some(
        (c) => c.colorName.toLowerCase() === fColor
      );
      if (!hasColor) return false;
    }
    return true;
  });
}

export interface OverviewStats {
  activeOrders: number;
  shippedOrders: number;
  onProcessOrders: number;
  totalOrderQty: number;
  shippedQty: number;
  onProcessQty: number;
}

export function calculateOverviewStats(
  orders: GarmentOrder[],
  colorFilter?: string
): OverviewStats {
  const seenOrderIds = new Set<string>();
  let activeOrders = 0;
  let shippedOrders = 0;
  let onProcessOrders = 0;
  let totalOrderQty = 0;
  let shippedQty = 0;

  for (const order of orders) {
    if (seenOrderIds.has(order.id)) continue;
    seenOrderIds.add(order.id);

    const qty = getOrderQuantities(order, colorFilter);
    activeOrders += 1;
    if (qty.isFullyShipped) {
      shippedOrders += 1;
    } else {
      onProcessOrders += 1;
    }

    totalOrderQty += qty.totalQty;
    shippedQty += qty.shippedQty;
  }

  return {
    activeOrders,
    shippedOrders,
    onProcessOrders,
    totalOrderQty,
    shippedQty,
    onProcessQty: Math.max(0, totalOrderQty - shippedQty),
  };
}

export interface BuyerShippedSlice {
  buyerId: string;
  buyerName: string;
  buyerCode: string;
  shippedQty: number;
  percentage: number;
  color: string;
}

const CHART_PALETTE = [
  '#38BDF8', // Sky
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#818CF8', // Indigo
  '#F472B6', // Rose
  '#2DD4BF', // Teal
  '#FB923C', // Orange
  '#A78BFA', // Violet
];

export function calculateBuyerShippedDistribution(
  orders: GarmentOrder[],
  buyers: Buyer[],
  colorFilter?: string
): BuyerShippedSlice[] {
  const buyerMap = new Map<string, Buyer>();
  for (const b of buyers) {
    buyerMap.set(b.id, b);
  }

  const shippedByBuyer = new Map<string, { name: string; code: string; qty: number }>();
  const seenOrderIds = new Set<string>();
  let grandShipped = 0;

  for (const order of orders) {
    if (seenOrderIds.has(order.id)) continue;
    seenOrderIds.add(order.id);

    const { shippedQty } = getOrderQuantities(order, colorFilter);
    if (shippedQty <= 0) continue;

    grandShipped += shippedQty;
    const bInfo = buyerMap.get(order.buyerId);
    const existing = shippedByBuyer.get(order.buyerId);
    if (existing) {
      existing.qty += shippedQty;
    } else {
      shippedByBuyer.set(order.buyerId, {
        name: bInfo?.buyerName || order.buyerName,
        code: bInfo?.buyerCode || order.buyerName.slice(0, 4).toUpperCase(),
        qty: shippedQty,
      });
    }
  }

  const entries = Array.from(shippedByBuyer.entries()).sort(
    (a, b) => b[1].qty - a[1].qty
  );

  return entries.map(([buyerId, info], idx) => ({
    buyerId,
    buyerName: info.name,
    buyerCode: info.code,
    shippedQty: info.qty,
    percentage: grandShipped > 0 ? (info.qty / grandShipped) * 100 : 0,
    color: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));
}

export interface FollowUpRow {
  rowKey: string;
  orderId: string;
  orderNumber: string;
  styleCode: string;
  styleDescription: string;
  shipDateRevised: string;
  color: string;
  artworkUrl?: string;
  buyerName: string;
  isDemo?: boolean;
}

export interface FailureFollowUpRow extends FollowUpRow {
  failReason: string;
  stage: InspectionStage;
  inspectedAt: string;
}

export function extractReadyForPPList(
  orders: GarmentOrder[],
  colorFilter?: string
): FollowUpRow[] {
  const rows: FollowUpRow[] = [];
  const fColor = colorFilter?.trim().toLowerCase() || '';

  for (const order of orders) {
    for (const line of order.colorLines) {
      if (fColor && line.colorName.toLowerCase() !== fColor) continue;
      if (line.readyForPP) {
        rows.push({
          rowKey: `${order.id}-${line.id}-pp`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          styleCode: order.styleCode,
          styleDescription: order.styleDescription,
          shipDateRevised: order.shipDateRevised,
          color: line.colorName,
          artworkUrl: line.artworkUrl || order.productImageUrl,
          buyerName: order.buyerName,
          isDemo: order.isDemo,
        });
      }
    }
  }

  return rows.sort((a, b) => a.shipDateRevised.localeCompare(b.shipDateRevised));
}

export function extractReadyForFinalList(
  orders: GarmentOrder[],
  colorFilter?: string
): FollowUpRow[] {
  const rows: FollowUpRow[] = [];
  const fColor = colorFilter?.trim().toLowerCase() || '';

  for (const order of orders) {
    for (const line of order.colorLines) {
      if (fColor && line.colorName.toLowerCase() !== fColor) continue;
      if (line.readyForFinal) {
        rows.push({
          rowKey: `${order.id}-${line.id}-final`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          styleCode: order.styleCode,
          styleDescription: order.styleDescription,
          shipDateRevised: order.shipDateRevised,
          color: line.colorName,
          artworkUrl: line.artworkUrl || order.productImageUrl,
          buyerName: order.buyerName,
          isDemo: order.isDemo,
        });
      }
    }
  }

  return rows.sort((a, b) => a.shipDateRevised.localeCompare(b.shipDateRevised));
}

export function extractInspectionFailureList(
  orders: GarmentOrder[],
  colorFilter?: string
): FailureFollowUpRow[] {
  const rows: FailureFollowUpRow[] = [];
  const fColor = colorFilter?.trim().toLowerCase() || '';

  for (const order of orders) {
    const lineLookup = new Map<string, OrderColorLine>();
    for (const l of order.colorLines) {
      lineLookup.set(l.id, l);
    }

    for (const insp of order.inspections) {
      if (insp.result !== 'FAIL') continue;
      if (fColor && insp.colorName.toLowerCase() !== fColor) continue;

      const line = lineLookup.get(insp.colorLineId);
      rows.push({
        rowKey: `${order.id}-${insp.id}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        styleCode: order.styleCode,
        styleDescription: order.styleDescription,
        shipDateRevised: order.shipDateRevised,
        color: insp.colorName,
        failReason: insp.failReason || 'Defect tolerance exceeded',
        stage: insp.stage,
        inspectedAt: insp.inspectedAt,
        artworkUrl: line?.artworkUrl || order.productImageUrl,
        buyerName: order.buyerName,
        isDemo: order.isDemo,
      });
    }
  }

  return rows.sort((a, b) => a.shipDateRevised.localeCompare(b.shipDateRevised));
}

export interface StageInspectionSummary {
  stage: InspectionStage;
  status: InspectionResult;
  passCount: number;
  failCount: number;
  pendingCount: number;
  totalCount: number;
}

export interface DashboardInspectionFilter {
  buyerId?: string;
  orderNumber?: string;
  gpqId?: string;
  inspectionTypeId?: string;
  inspectionDate?: string;
}

function compareInspectionRecency(
  a: StandaloneInspectionRecord,
  b: StandaloneInspectionRecord
): number {
  const dateCmp = (a.inspectionDate || '').localeCompare(b.inspectionDate || '');
  if (dateCmp !== 0) return dateCmp;
  const createdCmp = (a.createdAt || '').localeCompare(b.createdAt || '');
  if (createdCmp !== 0) return createdCmp;
  return (a.updatedAt || '').localeCompare(b.updatedAt || '');
}

/**
 * Returns the latest valid standalone inspection record per
 * (Buyer + Order Number + Lot Number + Inspection Type) combination.
 * Ensures older backdated records never overwrite newer inspection results
 * and repeated attempts are never double-counted.
 */
export function getLatestStandaloneInspections(
  records: StandaloneInspectionRecord[],
  filter?: DashboardInspectionFilter
): StandaloneInspectionRecord[] {
  const latestMap = new Map<string, StandaloneInspectionRecord>();

  for (const rec of records) {
    if (filter?.buyerId && rec.buyerId !== filter.buyerId) continue;
    if (
      filter?.orderNumber &&
      rec.orderNumber.trim().toLowerCase() !==
        filter.orderNumber.trim().toLowerCase()
    ) {
      continue;
    }
    if (filter?.gpqId && rec.assignedGpqId !== filter.gpqId) continue;
    if (
      filter?.inspectionTypeId &&
      rec.inspectionTypeId !== filter.inspectionTypeId
    ) {
      continue;
    }
    if (
      filter?.inspectionDate &&
      rec.inspectionDate !== filter.inspectionDate
    ) {
      continue;
    }

    const key = `${rec.buyerId}::${rec.orderNumber.trim().toLowerCase()}::${rec.lotNumber
      .trim()
      .toLowerCase()}::${rec.inspectionTypeId}`;
    const existing = latestMap.get(key);
    if (!existing || compareInspectionRecency(rec, existing) > 0) {
      latestMap.set(key, rec);
    }
  }

  return Array.from(latestMap.values());
}

export function calculateStageInspectionStatuses(
  orders: GarmentOrder[],
  buyerIdFilter?: string,
  orderIdOrNumberFilter?: string,
  standaloneInspections: StandaloneInspectionRecord[] = [],
  inspectionTypes: InspectionTypeOption[] = [],
  extraFilter?: Omit<DashboardInspectionFilter, 'buyerId' | 'orderNumber'>
): StageInspectionSummary[] {
  const matchedOrder = orderIdOrNumberFilter
    ? orders.find(
        (o) =>
          o.id === orderIdOrNumberFilter ||
          o.orderNumber.toLowerCase() === orderIdOrNumberFilter.toLowerCase()
      )
    : undefined;
  const normalizedOrderNumber = matchedOrder
    ? matchedOrder.orderNumber
    : orderIdOrNumberFilter;

  const scopedOrders = orders.filter((order) => {
    if (buyerIdFilter && order.buyerId !== buyerIdFilter) return false;
    if (
      orderIdOrNumberFilter &&
      order.id !== orderIdOrNumberFilter &&
      order.orderNumber.toLowerCase() !== orderIdOrNumberFilter.toLowerCase()
    ) {
      return false;
    }
    if (extraFilter?.gpqId) {
      const hasGpqInspection = order.inspections.some(
        (i) => i.inspectorId === extraFilter.gpqId
      );
      if (!hasGpqInspection) return false;
    }
    if (extraFilter?.inspectionDate) {
      const hasDateInspection = order.inspections.some(
        (i) => i.inspectedAt === extraFilter.inspectionDate
      );
      if (!hasDateInspection) return false;
    }
    return true;
  });

  const typeById = new Map<string, InspectionTypeOption>();
  for (const t of inspectionTypes) {
    typeById.set(t.id, t);
  }

  const latestStandalone = getLatestStandaloneInspections(standaloneInspections, {
    buyerId: buyerIdFilter,
    orderNumber: normalizedOrderNumber,
    gpqId: extraFilter?.gpqId,
    inspectionTypeId: extraFilter?.inspectionTypeId,
    inspectionDate: extraFilter?.inspectionDate,
  });

  const selectedTypeFilterStage = extraFilter?.inspectionTypeId
    ? typeById.get(extraFilter.inspectionTypeId)?.dashboardTile
    : undefined;

  return INSPECTION_STAGES.map((stage) => {
    let passCount = 0;
    let failCount = 0;
    let pendingCount = 0;

    // 1. Regular order inspections (skipped if filtered specifically to another Inspection Type tile)
    if (!extraFilter?.inspectionTypeId || selectedTypeFilterStage === stage) {
      for (const order of scopedOrders) {
        const stageRecords = order.inspections.filter((i) => {
          if (i.stage !== stage) return false;
          if (extraFilter?.gpqId && i.inspectorId !== extraFilter.gpqId)
            return false;
          if (
            extraFilter?.inspectionDate &&
            i.inspectedAt !== extraFilter.inspectionDate
          ) {
            return false;
          }
          return true;
        });

        if (stageRecords.length === 0) {
          if (!extraFilter?.inspectionDate && !extraFilter?.gpqId) {
            pendingCount += 1;
          }
          continue;
        }
        for (const rec of stageRecords) {
          if (rec.result === 'PASS') passCount += 1;
          else if (rec.result === 'FAIL') failCount += 1;
          else pendingCount += 1;
        }
      }
    }

    // 2. Standalone Inspection Entry records mapped strictly to their corresponding Dashboard Tile
    for (const rec of latestStandalone) {
      const typeOpt = typeById.get(rec.inspectionTypeId);
      const mappedTile = typeOpt?.dashboardTile;
      if (mappedTile !== stage) continue;

      if (rec.inspectionResult === 'PASS') passCount += 1;
      else if (rec.inspectionResult === 'FAIL') failCount += 1;
      else pendingCount += 1;
    }

    let status: InspectionResult = 'PENDING';
    if (failCount > 0) {
      status = 'FAIL';
    } else if (passCount > 0 && pendingCount === 0) {
      status = 'PASS';
    } else {
      status = 'PENDING';
    }

    return {
      stage,
      status,
      passCount,
      failCount,
      pendingCount,
      totalCount: passCount + failCount + pendingCount,
    };
  });
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
