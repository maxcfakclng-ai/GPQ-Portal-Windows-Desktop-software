import React from 'react';
import {
  CalendarClock,
  FilterX,
  Layers,
  Package,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  BuyerReadinessRule,
  FollowUpRecord,
  GarmentOrder,
  GpqInspectionAttemptRecord,
  GpqUser,
  InspectionResult,
  InspectionStage,
  InspectionTypeOption,
  OrderCategoryOption,
  OrderFilters,
  OrderLot,
  PortalDatabase,
  ProductionHistoryRecord,
  ReadinessTypeDefinition,
  StandaloneInspectionRecord,
} from '../../types/erp';
import {
  calculateBuyerShippedDistribution,
  calculateOverviewStats,
  extractInspectionFailureList,
  filterOrders,
  formatDateShort,
  formatNumber,
  getOrderQuantities,
} from '../../utils/calculations';
import {
  EffectiveOrderLot,
  resolveAllOrderLots,
} from '../../utils/productionHistoryEngine';
import {
  evaluateAllReadinessForOrder,
  OrderReadinessEvaluation,
} from '../../utils/readinessEngine';
import { ArtworkLightbox, ArtworkPreviewData } from '../common/ArtworkLightbox';
import { OrderReadinessDetailsModal } from '../readiness/OrderReadinessDetailsModal';
import { BuyerShippedPieChart } from './BuyerShippedPieChart';
import {
  ExcelFollowUpTables,
  ReadinessFollowUpRow,
} from './ExcelFollowUpTables';
import { InspectionStatusSection } from './InspectionStatusSection';

interface OrderTrackerDashboardProps {
  orders: GarmentOrder[];
  buyers: Buyer[];
  users: GpqUser[];
  productTypeCategories: OrderCategoryOption[];
  standaloneInspections: StandaloneInspectionRecord[];
  inspectionTypes: InspectionTypeOption[];
  buyerFollowUpConfigs: BuyerFollowUpConfigItem[];
  followUpRecords: FollowUpRecord[];
  readinessTypes: ReadinessTypeDefinition[];
  buyerReadinessRules: BuyerReadinessRule[];
  orderLots?: OrderLot[];
  productionHistoryRecords?: ProductionHistoryRecord[];
  gpqInspectionAttempts?: GpqInspectionAttemptRecord[];
  activeUser: GpqUser;
  onOpenNewOrder: () => void;
  onEditOrder: (order: GarmentOrder) => void;
  onDeleteOrder: (order: GarmentOrder) => void;
  onQuickUpdateInspection: (
    orderId: string,
    stage: InspectionStage,
    colorLineId: string,
    result: InspectionResult,
    failReason?: string
  ) => void;
  onOpenNewInspection: () => void;
  onEditStandaloneInspection: (record: StandaloneInspectionRecord) => void;
  onOpenRuleConfig?: (buyerId: string, readinessTypeId: string) => void;
  onOpenLotManager?: (orderId?: string) => void;
  onOpenClosingReport?: (params: {
    buyerId?: string;
    orderId?: string;
    lotId?: string;
  }) => void;
}

const EMPTY_FILTERS: OrderFilters = {
  buyerId: '',
  orderNumber: '',
  color: '',
  styleCode: '',
  styleDetails: '',
  productGroup: '',
  merchandiserName: '',
  assignedGpqId: '',
  lotNumber: '',
  lotShipDate: '',
  lotFinalInspectionDate: '',
};

type ReportingLevelTab = 'ORDER_LEVEL' | 'LOT_LEVEL' | 'GPQ_LEVEL';
type LotScheduleFilter = 'ALL' | 'UPCOMING' | 'OVERDUE' | 'FI_DONE' | 'FI_PENDING';

export const OrderTrackerDashboard: React.FC<OrderTrackerDashboardProps> = ({
  orders,
  buyers,
  users,
  productTypeCategories: _productTypeCategories,
  standaloneInspections,
  inspectionTypes,
  buyerFollowUpConfigs,
  followUpRecords,
  readinessTypes,
  buyerReadinessRules,
  orderLots = [],
  productionHistoryRecords = [],
  gpqInspectionAttempts = [],
  activeUser,
  onOpenNewOrder,
  onEditOrder,
  onDeleteOrder: _onDeleteOrder,
  onQuickUpdateInspection,
  onOpenNewInspection,
  onEditStandaloneInspection,
  onOpenRuleConfig,
  onOpenLotManager,
  onOpenClosingReport,
}) => {
  const [filters, setFilters] = React.useState<OrderFilters>(EMPTY_FILTERS);
  const [readinessFilter, setReadinessFilter] = React.useState<string>('');
  const [reportingLevel, setReportingLevel] =
    React.useState<ReportingLevelTab>('ORDER_LEVEL');
  const [lotScheduleFilter, setLotScheduleFilter] =
    React.useState<LotScheduleFilter>('ALL');
  const [artworkPreview, setArtworkPreview] =
    React.useState<ArtworkPreviewData | null>(null);
  const [readinessModalState, setReadinessModalState] = React.useState<{
    orderId: string;
    initialTypeId?: string;
  } | null>(null);

  const buyerMap = React.useMemo(() => {
    const map = new Map<string, Buyer>();
    for (const b of buyers) map.set(b.id, b);
    return map;
  }, [buyers]);

  const userMap = React.useMemo(() => {
    const map = new Map<string, GpqUser>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const getEffectiveOrderGpqId = React.useCallback(
    (order: GarmentOrder): string =>
      order.assignedGpqId || buyerMap.get(order.buyerId)?.assignedGpqId || '',
    [buyerMap]
  );

  // Resolve lots & per-lot Final Inspection closure status across all orders
  const lotResolution = React.useMemo(
    () =>
      resolveAllOrderLots({
        orders,
        buyers,
        users,
        orderLots,
        productionHistoryRecords,
        standaloneInspections,
        inspectionTypes,
        followUpRecords,
        gpqInspectionAttempts,
      } as unknown as PortalDatabase),
    [
      orders,
      buyers,
      users,
      orderLots,
      productionHistoryRecords,
      standaloneInspections,
      inspectionTypes,
      followUpRecords,
      gpqInspectionAttempts,
    ]
  );

  // Live Rule Engine evaluation per order
  const evaluationsByOrderId = React.useMemo(() => {
    const map = new Map<string, OrderReadinessEvaluation[]>();
    for (const order of orders) {
      map.set(
        order.id,
        evaluateAllReadinessForOrder(
          order,
          buyers,
          readinessTypes,
          buyerReadinessRules,
          buyerFollowUpConfigs,
          followUpRecords
        )
      );
    }
    return map;
  }, [
    orders,
    buyers,
    readinessTypes,
    buyerReadinessRules,
    buyerFollowUpConfigs,
    followUpRecords,
  ]);

  // Derive unique filter options from real stored orders
  const filterOptions = React.useMemo(() => {
    const colors = new Set<string>();
    const productGroups = new Set<string>();
    const merchandisers = new Set<string>();

    for (const o of orders) {
      if (o.productGroup) productGroups.add(o.productGroup);
      if (o.merchandiserName) merchandisers.add(o.merchandiserName);
      for (const c of o.colorLines) {
        if (c.colorName) colors.add(c.colorName);
      }
    }

    return {
      colors: Array.from(colors).sort(),
      productGroups: Array.from(productGroups).sort(),
      merchandisers: Array.from(merchandisers).sort(),
    };
  }, [orders]);

  const filteredOrders = React.useMemo(() => {
    const base = filterOrders(orders, filters);
    const qLot = (filters.lotNumber || '').trim().toLowerCase();
    const qShipDate = (filters.lotShipDate || '').trim();
    const qFiDate = (filters.lotFinalInspectionDate || '').trim();
    const qGpq = (filters.assignedGpqId || '').trim();

    return base.filter((order) => {
      if (qGpq && getEffectiveOrderGpqId(order) !== qGpq) {
        return false;
      }

      if (qLot || qShipDate || qFiDate) {
        const orderLotList = lotResolution.lotsByOrderId.get(order.id) || [];
        const hasMatchingLot = orderLotList.some((lot) => {
          if (qLot && !lot.lotNumber.toLowerCase().includes(qLot)) return false;
          if (
            qShipDate &&
            lot.shipDatePO !== qShipDate &&
            lot.shipDateRevised !== qShipDate
          ) {
            return false;
          }
          if (qFiDate && lot.finalInspectionDate !== qFiDate) {
            return false;
          }
          return true;
        });
        if (!hasMatchingLot) return false;
      }

      if (!readinessFilter) return true;
      const evals = evaluationsByOrderId.get(order.id) || [];
      if (readinessFilter === 'NOT_CONFIGURED') {
        return evals.some((e) => e.status === 'NOT_CONFIGURED');
      }
      const [rtId, expectedStatus] = readinessFilter.split('::');
      const match = evals.find((e) => e.readinessTypeId === rtId);
      return match ? match.status === expectedStatus : false;
    });
  }, [
    orders,
    filters,
    readinessFilter,
    evaluationsByOrderId,
    getEffectiveOrderGpqId,
    lotResolution.lotsByOrderId,
  ]);

  const overview = React.useMemo(
    () => calculateOverviewStats(filteredOrders, filters.color),
    [filteredOrders, filters.color]
  );

  const buyerSlices = React.useMemo(
    () => calculateBuyerShippedDistribution(filteredOrders, buyers, filters.color),
    [filteredOrders, buyers, filters.color]
  );

  const buildReadinessRowsForType = React.useCallback(
    (targetTypeId: string): ReadinessFollowUpRow[] => {
      const rows: ReadinessFollowUpRow[] = [];
      const fColor = filters.color.trim().toLowerCase();

      for (const order of filteredOrders) {
        const evals = evaluationsByOrderId.get(order.id) || [];
        const ev = evals.find((e) => e.readinessTypeId === targetTypeId);
        if (!ev || ev.status !== 'READY') continue;

        const matchingArtworkLine =
          (fColor &&
            order.colorLines.find(
              (l) => l.colorName.toLowerCase() === fColor && l.artworkUrl
            )) ||
          (ev.matchedColors.length > 0
            ? order.colorLines.find(
                (l) =>
                  ev.matchedColors.some(
                    (mc) => mc.toLowerCase() === l.colorName.toLowerCase()
                  ) && l.artworkUrl
              )
            : undefined) ||
          order.colorLines.find((l) => Boolean(l.artworkUrl)) ||
          order.colorLines[0];

        const colorSummary =
          ev.matchedColors.length > 0
            ? ev.matchedColors.join(', ')
            : order.colorLines.map((l) => l.colorName).join(', ');

        rows.push({
          rowKey: `${order.id}-${targetTypeId}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          styleCode: order.styleCode,
          styleDescription: order.styleDescription,
          shipDateRevised: order.shipDateRevised,
          color: colorSummary || '—',
          artworkUrl: matchingArtworkLine?.artworkUrl || order.productImageUrl,
          buyerName: order.buyerName,
          isDemo: order.isDemo,
          readinessTypeId: targetTypeId,
          achievedViaBypass: ev.achievedViaBypass,
          winningPathName: ev.winningPath?.name || 'Configured Rule',
          matchedColors: ev.matchedColors,
          ruleVersion: ev.ruleVersion,
        });
      }

      return rows.sort((a, b) =>
        a.shipDateRevised.localeCompare(b.shipDateRevised)
      );
    },
    [filteredOrders, evaluationsByOrderId, filters.color]
  );

  const ppType =
    readinessTypes.find((t) => t.id === 'rt-pp-meeting' || t.code === 'PP_MEETING') ||
    readinessTypes[0];
  const finalType =
    readinessTypes.find(
      (t) => t.id === 'rt-final-inspection' || t.code === 'FINAL_INSPECTION'
    ) || readinessTypes[1];

  const ppRows = React.useMemo(
    () => (ppType ? buildReadinessRowsForType(ppType.id) : []),
    [ppType, buildReadinessRowsForType]
  );

  const finalRows = React.useMemo(
    () => (finalType ? buildReadinessRowsForType(finalType.id) : []),
    [finalType, buildReadinessRowsForType]
  );

  const customReadinessTypes = React.useMemo(
    () =>
      readinessTypes.filter(
        (rt) => rt.active && rt.id !== ppType?.id && rt.id !== finalType?.id
      ),
    [readinessTypes, ppType?.id, finalType?.id]
  );

  const failureRows = React.useMemo(
    () => extractInspectionFailureList(filteredOrders, filters.color),
    [filteredOrders, filters.color]
  );

  const hasActiveFilters =
    Object.values(filters).some((v) => String(v || '').trim() !== '') ||
    readinessFilter !== '';

  const canModifyOrder = (order: GarmentOrder) => {
    if (activeUser.role === 'ADMIN_HEAD') return true;
    if (order.assignedGpqId && order.assignedGpqId === activeUser.id) return true;
    return activeUser.assignedBuyerIds.includes(order.buyerId);
  };

  const todayIso = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const upcomingCutoffIso = React.useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  }, []);

  // Level 2: Lot-Level dataset derived from filteredOrders (respecting lot-specific filters too)
  const lotLevelData = React.useMemo(() => {
    const orderById = new Map(filteredOrders.map((o) => [o.id, o]));
    const qLot = (filters.lotNumber || '').trim().toLowerCase();
    const qShipDate = (filters.lotShipDate || '').trim();
    const qFiDate = (filters.lotFinalInspectionDate || '').trim();

    const rows: Array<{
      lot: EffectiveOrderLot;
      order: GarmentOrder;
      gpqUser?: GpqUser;
      isOverdue: boolean;
      isUpcoming: boolean;
    }> = [];

    let unconfiguredOrderCount = 0;

    for (const order of filteredOrders) {
      const closure = lotResolution.closureByOrderId.get(order.id);
      if (closure && !closure.hasConfiguredLots) {
        unconfiguredOrderCount += 1;
      }
      const orderLotsForOrder = lotResolution.lotsByOrderId.get(order.id) || [];
      const gpqId = getEffectiveOrderGpqId(order);
      const gpqUser = gpqId ? userMap.get(gpqId) : undefined;

      for (const lot of orderLotsForOrder) {
        if (qLot && !lot.lotNumber.toLowerCase().includes(qLot)) continue;
        if (
          qShipDate &&
          lot.shipDatePO !== qShipDate &&
          lot.shipDateRevised !== qShipDate
        ) {
          continue;
        }
        if (qFiDate && lot.finalInspectionDate !== qFiDate) continue;

        const targetShip = lot.shipDateRevised || lot.shipDatePO || '';
        const isClosed = lot.effectiveShippedClosed;
        const isOverdue = Boolean(!isClosed && targetShip && targetShip < todayIso);
        const isUpcoming = Boolean(
          !isClosed &&
            targetShip &&
            targetShip >= todayIso &&
            targetShip <= upcomingCutoffIso
        );

        rows.push({
          lot,
          order,
          gpqUser,
          isOverdue,
          isUpcoming,
        });
      }
    }

    rows.sort((a, b) => {
      const aDate = a.lot.shipDateRevised || a.lot.shipDatePO || '9999-12-31';
      const bDate = b.lot.shipDateRevised || b.lot.shipDatePO || '9999-12-31';
      return aDate.localeCompare(bDate);
    });

    const totalLots = rows.length;
    const fiCompletedLots = rows.filter((r) => r.lot.effectiveShippedClosed).length;
    const fiPendingLots = totalLots - fiCompletedLots;
    const upcomingLots = rows.filter((r) => r.isUpcoming).length;
    const overdueLots = rows.filter((r) => r.isOverdue).length;

    const visibleRows = rows.filter((r) => {
      if (lotScheduleFilter === 'UPCOMING') return r.isUpcoming;
      if (lotScheduleFilter === 'OVERDUE') return r.isOverdue;
      if (lotScheduleFilter === 'FI_DONE') return r.lot.effectiveShippedClosed;
      if (lotScheduleFilter === 'FI_PENDING') return !r.lot.effectiveShippedClosed;
      return true;
    });

    void orderById;
    return {
      rows,
      visibleRows,
      totalLots,
      fiCompletedLots,
      fiPendingLots,
      upcomingLots,
      overdueLots,
      unconfiguredOrderCount,
    };
  }, [
    filteredOrders,
    filters.lotNumber,
    filters.lotShipDate,
    filters.lotFinalInspectionDate,
    lotResolution,
    getEffectiveOrderGpqId,
    userMap,
    todayIso,
    upcomingCutoffIso,
    lotScheduleFilter,
  ]);

  // Level 3: Assigned GPQ-Level summary (strictly deduplicating distinct orderId & Order Qty!)
  const gpqLevelSummary = React.useMemo(() => {
    const accMap = new Map<
      string,
      {
        gpqId: string;
        fullName: string;
        employeeId: string;
        status: 'Active' | 'Inactive' | 'Unassigned';
        seenOrderIds: Set<string>;
        distinctOrderQty: number;
        distinctShippedQty: number;
        totalLots: number;
        configuredLots: number;
        fiCompletedLots: number;
        fiPendingLots: number;
        overdueLots: number;
        closingReportsCount: number;
      }
    >();

    for (const order of filteredOrders) {
      const gpqId = getEffectiveOrderGpqId(order) || 'unassigned';
      const gpqUser = gpqId !== 'unassigned' ? userMap.get(gpqId) : undefined;
      let acc = accMap.get(gpqId);
      if (!acc) {
        acc = {
          gpqId,
          fullName: gpqUser?.fullName || 'Unassigned',
          employeeId: gpqUser?.employeeId || '—',
          status: gpqUser ? gpqUser.status : 'Unassigned',
          seenOrderIds: new Set<string>(),
          distinctOrderQty: 0,
          distinctShippedQty: 0,
          totalLots: 0,
          configuredLots: 0,
          fiCompletedLots: 0,
          fiPendingLots: 0,
          overdueLots: 0,
          closingReportsCount: 0,
        };
        accMap.set(gpqId, acc);
      }

      if (!acc.seenOrderIds.has(order.id)) {
        acc.seenOrderIds.add(order.id);
        const qty = getOrderQuantities(order, filters.color);
        acc.distinctOrderQty += qty.totalQty;
        acc.distinctShippedQty += qty.shippedQty;
      }

      const orderLotsForOrder = lotResolution.lotsByOrderId.get(order.id) || [];
      for (const lot of orderLotsForOrder) {
        acc.totalLots += 1;
        if (!lot.isLegacyUnconfigured) acc.configuredLots += 1;
        if (lot.effectiveShippedClosed) {
          acc.fiCompletedLots += 1;
        } else {
          acc.fiPendingLots += 1;
          const targetShip = lot.shipDateRevised || lot.shipDatePO || '';
          if (targetShip && targetShip < todayIso) {
            acc.overdueLots += 1;
          }
        }
        if (lot.activeClosingReportId) {
          acc.closingReportsCount += 1;
        }
      }
    }

    return Array.from(accMap.values())
      .map((item) => ({
        ...item,
        distinctOrdersCount: item.seenOrderIds.size,
      }))
      .sort((a, b) => b.distinctOrderQty - a.distinctOrderQty);
  }, [
    filteredOrders,
    getEffectiveOrderGpqId,
    userMap,
    filters.color,
    lotResolution.lotsByOrderId,
    todayIso,
  ]);

  const handleInspectOrder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (target) onEditOrder(target);
  };

  const activeModalOrder = readinessModalState
    ? orders.find((o) => o.id === readinessModalState.orderId) || null
    : null;
  const activeModalEvaluations = activeModalOrder
    ? evaluationsByOrderId.get(activeModalOrder.id) || []
    : [];

  return (
    <div className="space-y-6">
      {/* Section Title & Top-Right ADD NEW ORDER CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            Dashboard 01: Order Tracker
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time garment order volume, buyer shipments, and rule-driven readiness evaluation
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewOrder}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-semibold tracking-wide text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>ADD NEW ORDER</span>
        </button>
      </div>

      {/* A. Filter Options Toolbar */}
      <section
        aria-label="Order Tracker Filters"
        className="rounded-xl border border-[#232E40] bg-[#131A26] p-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Search className="h-3.5 w-3.5 text-sky-400" />
            <span>Dynamic Multi-Criteria Filters</span>
            <span className="font-normal text-slate-400 tabular-nums">
              · Showing {filteredOrders.length} of {orders.length} orders
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setReadinessFilter('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#172131] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap"
            >
              <FilterX className="h-3.5 w-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Buyer
            </label>
            <select
              value={filters.buyerId}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, buyerId: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Buyers</option>
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.buyerName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Assigned GPQ
            </label>
            <select
              value={filters.assignedGpqId || ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  assignedGpqId: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All GPQ Members</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.employeeId})
                  {u.status === 'Inactive' ? ' [Inactive]' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Order Number
            </label>
            <input
              type="text"
              value={filters.orderNumber}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, orderNumber: e.target.value }))
              }
              placeholder="e.g. NL-26041"
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Lot Number
            </label>
            <input
              type="text"
              value={filters.lotNumber || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, lotNumber: e.target.value }))
              }
              placeholder="e.g. LOT-01"
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Color
            </label>
            <select
              value={filters.color}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, color: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Colors</option>
              {filterOptions.colors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Style Code
            </label>
            <input
              type="text"
              value={filters.styleCode}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, styleCode: e.target.value }))
              }
              placeholder="e.g. KST-DN-112"
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Style Details
            </label>
            <input
              type="text"
              value={filters.styleDetails}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, styleDetails: e.target.value }))
              }
              placeholder="Search description..."
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Product Group
            </label>
            <select
              value={filters.productGroup}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, productGroup: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Groups</option>
              {filterOptions.productGroups.map((pg) => (
                <option key={pg} value={pg}>
                  {pg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Merchandiser Name
            </label>
            <select
              value={filters.merchandiserName}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  merchandiserName: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Merchandisers</option>
              {filterOptions.merchandisers.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Lot Shipment Date
            </label>
            <input
              type="date"
              value={filters.lotShipDate || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, lotShipDate: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Lot Final Insp. Date
            </label>
            <input
              type="date"
              value={filters.lotFinalInspectionDate || ''}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  lotFinalInspectionDate: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Readiness Status
            </label>
            <select
              value={readinessFilter}
              onChange={(e) => setReadinessFilter(e.target.value)}
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Readiness States</option>
              {readinessTypes
                .filter((t) => t.active)
                .map((rt) => (
                  <React.Fragment key={rt.id}>
                    <option value={`${rt.id}::READY`}>{rt.readyLabel}</option>
                    <option value={`${rt.id}::NOT_READY`}>{rt.notReadyLabel}</option>
                  </React.Fragment>
                ))}
              <option value="NOT_CONFIGURED">Rule Not Configured</option>
            </select>
          </div>
        </div>
      </section>

      {/* 3-Level Reporting Perspective Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232E40] bg-[#101622] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReportingLevel('ORDER_LEVEL')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              reportingLevel === 'ORDER_LEVEL'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-[#263244] bg-[#0B0F17] text-slate-300 hover:border-sky-500/40 hover:text-sky-300'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>Order-Level Overview ({filteredOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setReportingLevel('LOT_LEVEL')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              reportingLevel === 'LOT_LEVEL'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-[#263244] bg-[#0B0F17] text-slate-300 hover:border-sky-500/40 hover:text-sky-300'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Lot-Level Schedule ({lotLevelData.totalLots})</span>
          </button>

          <button
            type="button"
            onClick={() => setReportingLevel('GPQ_LEVEL')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              reportingLevel === 'GPQ_LEVEL'
                ? 'bg-sky-500 text-slate-950'
                : 'border border-[#263244] bg-[#0B0F17] text-slate-300 hover:border-sky-500/40 hover:text-sky-300'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Assigned GPQ-Level ({gpqLevelSummary.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          <span>
            Distinct Orders:{' '}
            <strong className="font-mono text-slate-200 tabular-nums">
              {formatNumber(overview.activeOrders)}
            </strong>
          </span>
          <span>·</span>
          <span>
            Distinct Order Qty:{' '}
            <strong className="font-mono text-sky-300 tabular-nums">
              {formatNumber(overview.totalOrderQty)} pcs
            </strong>
          </span>
          {lotLevelData.overdueLots > 0 && (
            <>
              <span>·</span>
              <button
                type="button"
                onClick={() => {
                  setReportingLevel('LOT_LEVEL');
                  setLotScheduleFilter('OVERDUE');
                }}
                className="font-mono font-semibold text-amber-300 hover:underline whitespace-nowrap"
              >
                {lotLevelData.overdueLots} Overdue Lot
                {lotLevelData.overdueLots === 1 ? '' : 's'}
              </button>
            </>
          )}
        </div>
      </div>

      {reportingLevel === 'LOT_LEVEL' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                Total Tracked Lots
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {formatNumber(lotLevelData.totalLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Across {formatNumber(filteredOrders.length)} filtered orders
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                FI Completed Lots
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {formatNumber(lotLevelData.fiCompletedLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Moved to Shipped Orders
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                FI Pending Lots
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-sky-400 tabular-nums">
                {formatNumber(lotLevelData.fiPendingLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Active On-Process lots
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                Upcoming Shipments (14d)
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                {formatNumber(lotLevelData.upcomingLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Pending lots due within 14 days
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                Overdue Pending Lots
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {formatNumber(lotLevelData.overdueLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Rev. ship date past today without FI
              </div>
            </div>
          </div>

          {lotLevelData.unconfiguredOrderCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#263244] bg-[#101826] px-4 py-2.5 text-xs text-slate-300">
              <span>
                <strong className="font-mono text-amber-300">
                  {lotLevelData.unconfiguredOrderCount}
                </strong>{' '}
                legacy order{lotLevelData.unconfiguredOrderCount === 1 ? ' has' : 's have'}{' '}
                <span className="font-semibold text-slate-100">
                  Lots Not Configured
                </span>{' '}
                and appear as single-line fallback schedules without fake lot creation.
              </span>
            </div>
          )}

          <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232E40] bg-[#161F2E] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="h-4 w-4 text-sky-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Lot-Wise Shipment & Final Inspection Schedule
                  </h2>
                  <p className="text-xs text-slate-400">
                    Independent lot quantities, PO/Revised shipment dates, and per-lot Final Inspection closure
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['ALL', `All (${lotLevelData.totalLots})`],
                    ['UPCOMING', `Upcoming (${lotLevelData.upcomingLots})`],
                    ['OVERDUE', `Overdue (${lotLevelData.overdueLots})`],
                    ['FI_DONE', `FI Completed (${lotLevelData.fiCompletedLots})`],
                    ['FI_PENDING', `FI Pending (${lotLevelData.fiPendingLots})`],
                  ] as Array<[LotScheduleFilter, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLotScheduleFilter(key)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      lotScheduleFilter === key
                        ? 'bg-sky-500 text-slate-950'
                        : 'border border-[#263244] bg-[#0B0F17] text-slate-300 hover:border-sky-500/40'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232E40] bg-[#0F1520] text-slate-300">
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Order No
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Buyer
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Style Code
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Assigned GPQ
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Lot Number
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Lot Qty
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      PO Ship Date
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Rev. Ship Date
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Final Inspection
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Lot Status
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2736]">
                  {lotLevelData.visibleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No lots match the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    lotLevelData.visibleRows.map(
                      ({ lot, order, gpqUser, isOverdue, isUpcoming }) => {
                        const editable = canModifyOrder(order);
                        return (
                          <tr
                            key={lot.id}
                            className="transition-colors hover:bg-[#192334]"
                          >
                            <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono font-semibold text-sky-400 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onEditOrder(order)}
                                disabled={!editable}
                                className="hover:underline disabled:cursor-default disabled:no-underline"
                              >
                                {order.orderNumber}
                              </button>
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 text-slate-200 whitespace-nowrap">
                              {order.buyerName}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono text-slate-300 whitespace-nowrap">
                              {order.styleCode}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 text-slate-300 whitespace-nowrap">
                              {gpqUser ? (
                                <span>
                                  {gpqUser.fullName}{' '}
                                  <span className="font-mono text-[10px] text-slate-400">
                                    · {gpqUser.employeeId}
                                  </span>
                                  {gpqUser.status === 'Inactive' && (
                                    <span className="ml-1 font-mono text-[10px] text-amber-400">
                                      [Inactive]
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-slate-500">Unassigned</span>
                              )}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono whitespace-nowrap">
                              {lot.isLegacyUnconfigured ? (
                                <span className="text-amber-300">
                                  Lots Not Configured
                                </span>
                              ) : (
                                <span className="font-semibold text-emerald-300">
                                  {lot.lotNumber}
                                </span>
                              )}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono text-slate-100 tabular-nums whitespace-nowrap">
                              {formatNumber(lot.lotQty)}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                              {formatDateShort(lot.shipDatePO || '')}
                            </td>
                            <td
                              className={`border-r border-[#1E2736] px-4 py-2.5 font-mono tabular-nums whitespace-nowrap ${
                                isOverdue
                                  ? 'font-semibold text-amber-300'
                                  : isUpcoming
                                  ? 'text-cyan-300'
                                  : 'text-slate-300'
                              }`}
                            >
                              {formatDateShort(lot.shipDateRevised || '')}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono whitespace-nowrap">
                              {lot.effectiveShippedClosed ? (
                                <span className="text-emerald-400">
                                  PASS ·{' '}
                                  {formatDateShort(lot.finalInspectionDate || '')}
                                </span>
                              ) : (
                                <span className="text-slate-400">PENDING</span>
                              )}
                            </td>
                            <td className="border-r border-[#1E2736] px-4 py-2.5 whitespace-nowrap">
                              {lot.effectiveShippedClosed ? (
                                <span className="font-mono text-[11px] font-semibold text-emerald-400">
                                  SHIPPED / CLOSED
                                  {lot.activeClosingReportId ? ' · Report Saved' : ''}
                                </span>
                              ) : isOverdue ? (
                                <span className="font-mono text-[11px] font-semibold text-amber-300">
                                  ON-PROCESS · OVERDUE
                                </span>
                              ) : isUpcoming ? (
                                <span className="font-mono text-[11px] font-semibold text-cyan-300">
                                  ON-PROCESS · UPCOMING
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-sky-300">
                                  ON-PROCESS
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {onOpenLotManager && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenLotManager(order.id)}
                                    className="inline-flex items-center gap-1 rounded-md border border-[#283549] bg-[#0E141F] px-2 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/50"
                                  >
                                    <Layers className="h-3 w-3" />
                                    <span>Manage Lots</span>
                                  </button>
                                )}
                                {onOpenClosingReport &&
                                  lot.effectiveShippedClosed && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenClosingReport({
                                          buyerId: order.buyerId,
                                          orderId: order.id,
                                          lotId: lot.id,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                                    >
                                      <span>Report</span>
                                    </button>
                                  )}
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {reportingLevel === 'GPQ_LEVEL' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                GPQs with Assigned Orders
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {formatNumber(gpqLevelSummary.length)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Includes legacy inactive if retained
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                Distinct Orders
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-sky-400 tabular-nums">
                {formatNumber(overview.activeOrders)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Zero multi-lot duplication
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                Distinct Order Qty
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {formatNumber(overview.totalOrderQty)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Exact unique PO piece volume
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                FI Completed Lots
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {formatNumber(lotLevelData.fiCompletedLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Across {formatNumber(lotLevelData.totalLots)} total lots
              </div>
            </div>

            <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
              <div className="text-xs font-medium text-slate-400">
                Overdue Pending Lots
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {formatNumber(lotLevelData.overdueLots)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Requiring GPQ follow-up
              </div>
            </div>
          </div>

          <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232E40] bg-[#161F2E] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-sky-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Assigned GPQ-Wise Order & Lot Responsibility Summary
                  </h2>
                  <p className="text-xs text-slate-400">
                    Distinct order count and distinct order quantity per GPQ (never inflated by multi-lot splits)
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232E40] bg-[#0F1520] text-slate-300">
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      GPQ Member
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Employee ID
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                      Status
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Distinct Orders
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Distinct Order Qty
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Total Lots
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      FI Completed
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      FI Pending
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Overdue Lots
                    </th>
                    <th className="border-r border-[#1E2736] px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Closing Reports
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2736]">
                  {gpqLevelSummary.length === 0 ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No GPQ order assignments match the active filters.
                      </td>
                    </tr>
                  ) : (
                    gpqLevelSummary.map((row) => (
                      <tr
                        key={row.gpqId}
                        className="transition-colors hover:bg-[#192334]"
                      >
                        <td className="border-r border-[#1E2736] px-4 py-2.5 font-medium text-slate-100 whitespace-nowrap">
                          {row.fullName}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono text-slate-300 whitespace-nowrap">
                          {row.employeeId}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono text-[11px] whitespace-nowrap">
                          {row.status === 'Active' ? (
                            <span className="text-emerald-400">Active</span>
                          ) : row.status === 'Inactive' ? (
                            <span className="text-amber-400">
                              Inactive (Legacy)
                            </span>
                          ) : (
                            <span className="text-slate-500">Unassigned</span>
                          )}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono font-semibold text-sky-300 tabular-nums whitespace-nowrap">
                          {formatNumber(row.distinctOrdersCount)}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                          {formatNumber(row.distinctOrderQty)}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                          {formatNumber(row.totalLots)}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatNumber(row.fiCompletedLots)}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono text-sky-300 tabular-nums whitespace-nowrap">
                          {formatNumber(row.fiPendingLots)}
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={
                              row.overdueLots > 0
                                ? 'font-semibold text-amber-300'
                                : 'text-slate-400'
                            }
                          >
                            {formatNumber(row.overdueLots)}
                          </span>
                        </td>
                        <td className="border-r border-[#1E2736] px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                          {formatNumber(row.closingReportsCount)}
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          {row.gpqId !== 'unassigned' && (
                            <button
                              type="button"
                              onClick={() => {
                                setFilters((prev) => ({
                                  ...prev,
                                  assignedGpqId: row.gpqId,
                                }));
                                setReportingLevel('ORDER_LEVEL');
                              }}
                              className="rounded-md border border-[#283549] bg-[#0E141F] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/50"
                            >
                              Filter Orders
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {reportingLevel === 'ORDER_LEVEL' && (
        <>
          {/* B. Number of Orders (3 cards) + C. Order Quantity Overview (3 cards) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* B. Number of Orders */}
            <div>
              <div className="mb-2.5 text-xs font-semibold text-slate-300">
                Number of Orders
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Active Orders
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                    {formatNumber(overview.activeOrders)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Total tracked POs
                  </div>
                </div>

                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Shipped Orders
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                    {formatNumber(overview.shippedOrders)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    100% quantity dispatched
                  </div>
                </div>

                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-xs font-medium text-slate-400">
                    On-Process Orders
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-sky-400 tabular-nums">
                    {formatNumber(overview.onProcessOrders)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    In production / inspection
                  </div>
                </div>
              </div>
            </div>

            {/* C. Order Quantity Overview */}
            <div>
              <div className="mb-2.5 text-xs font-semibold text-slate-300">
                Order Quantity Overview
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Total Order Qty
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                    {formatNumber(overview.totalOrderQty)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Pieces across unique lines
                  </div>
                </div>

                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-xs font-medium text-slate-400">
                    Shipped Qty
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                    {formatNumber(overview.shippedQty)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {overview.totalOrderQty > 0
                      ? `${((overview.shippedQty / overview.totalOrderQty) * 100).toFixed(1)}% of total`
                      : '0.0% of total'}
                  </div>
                </div>

                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-xs font-medium text-slate-400">
                    On-Process Qty
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                    {formatNumber(overview.onProcessQty)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {overview.totalOrderQty > 0
                      ? `${((overview.onProcessQty / overview.totalOrderQty) * 100).toFixed(1)}% balance`
                      : '0.0% balance'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* D. Buyer-Wise Shipped Quantity Pie Chart & I. Buyer-Wise Inspection Status */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-5">
              <BuyerShippedPieChart
                slices={buyerSlices}
                selectedBuyerId={filters.buyerId}
                onSelectBuyer={(buyerId) =>
                  setFilters((prev) => ({ ...prev, buyerId }))
                }
              />
            </div>

            <div className="xl:col-span-7">
              <InspectionStatusSection
                orders={filteredOrders}
                buyers={buyers}
                users={users}
                standaloneInspections={standaloneInspections}
                inspectionTypes={inspectionTypes}
                canUpdateInspection={true}
                onQuickUpdateInspection={onQuickUpdateInspection}
                onOpenNewInspection={onOpenNewInspection}
                onEditStandaloneInspection={onEditStandaloneInspection}
              />
            </div>
          </div>

          {/* E, F, G: Live Rule-Driven Readiness Lists + Inspection Failure List */}
          <ExcelFollowUpTables
            ppRows={ppRows}
            finalRows={finalRows}
            failureRows={failureRows}
            onInspectOrder={handleInspectOrder}
            onViewReadinessDetails={(orderId, readinessTypeId) =>
              setReadinessModalState({ orderId, initialTypeId: readinessTypeId })
            }
            onPreviewArtwork={setArtworkPreview}
          />

          {/* Dynamic Custom Readiness Types created via Admin Settings */}
          {customReadinessTypes.length > 0 && (
            <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Additional Custom Readiness Summary
                  </h2>
                  <p className="text-xs text-slate-400">
                    Live evaluations for extra Readiness Types configured in Admin Settings
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {customReadinessTypes.map((rt) => {
                  const readyOrders = buildReadinessRowsForType(rt.id);
                  return (
                    <div
                      key={rt.id}
                      className="rounded-xl border border-[#253247] bg-[#0F1622] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {rt.name}
                        </span>
                        <span className="font-mono text-xs font-bold text-sky-400 tabular-nums">
                          {readyOrders.length} Ready
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {rt.description}
                      </p>
                      {readyOrders.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {readyOrders.map((r) => (
                            <button
                              key={r.rowKey}
                              type="button"
                              onClick={() =>
                                setReadinessModalState({
                                  orderId: r.orderId,
                                  initialTypeId: rt.id,
                                })
                              }
                              className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300 hover:bg-emerald-500/20"
                            >
                              {r.orderNumber}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

        </>
      )}

      <ArtworkLightbox
        preview={artworkPreview}
        onClose={() => setArtworkPreview(null)}
      />

      <OrderReadinessDetailsModal
        open={Boolean(activeModalOrder)}
        order={activeModalOrder}
        evaluations={activeModalEvaluations}
        initialReadinessTypeId={readinessModalState?.initialTypeId}
        onClose={() => setReadinessModalState(null)}
        onEditOrder={onEditOrder}
        onOpenRuleConfig={onOpenRuleConfig}
        canConfigureRules={activeUser.role === 'ADMIN_HEAD'}
      />
    </div>
  );
};
