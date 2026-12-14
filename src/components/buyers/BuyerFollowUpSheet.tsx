import React from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FilePlus2,
  ImageOff,
  Layers,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { isFollowUpRecordPopulated } from '../../data/followUpDefaults';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  FollowUpLevel,
  FollowUpRecord,
  GarmentOrder,
  GpqUser,
  OrderCategoryOption,
  OrderColorLine,
  ProductionHistoryRecord,
} from '../../types/erp';
import {
  formatDateShort,
  formatNumber,
  getOrderQuantities,
  isOrderShippedStatus,
} from '../../utils/calculations';
import {
  EffectiveOrderLot,
  formatPercentOrNA,
  OrderLotClosureSummary,
} from '../../utils/productionHistoryEngine';
import { ArtworkLightbox, ArtworkPreviewData } from '../common/ArtworkLightbox';
import { SafeImage } from '../common/SafeImage';
import { FollowUpCellEditorModal } from './FollowUpCellEditorModal';

interface BuyerFollowUpSheetProps {
  buyer: Buyer;
  orders: GarmentOrder[];
  users: GpqUser[];
  configs: BuyerFollowUpConfigItem[];
  followUpRecords: FollowUpRecord[];
  productTypeCategories: OrderCategoryOption[];
  activeUser: GpqUser;
  closureByOrderId?: Map<string, OrderLotClosureSummary>;
  productionHistoryRecords?: ProductionHistoryRecord[];
  onSaveFollowUpRecord: (payload: {
    orderId: string;
    buyerId: string;
    categoryId: string;
    colorLineId?: string;
    followUpLevel: FollowUpLevel;
    date: string;
    comment: string;
    secondaryComment?: string;
    destinations: string[];
  }) => void;
  onClearFollowUpRecord: (
    orderId: string,
    buyerId: string,
    categoryId: string,
    colorLineId?: string
  ) => void;
  onAddDestinationOption: (
    buyerId: string,
    categoryId: string,
    newDestination: string
  ) => void;
  onEditOrder: (order: GarmentOrder) => void;
  onOpenClosingReport?: (params: {
    buyerId: string;
    orderId: string;
    lotId?: string;
    editingRecord?: ProductionHistoryRecord | null;
  }) => void;
  onOpenLotManager?: (orderId: string) => void;
}

type SortKey =
  | 'orderNumber'
  | 'styleCode'
  | 'shipDatePO'
  | 'shipDateRevised'
  | 'merchandiser';
type CompletionFilter = 'all' | 'populated' | 'empty';
type OrderStatusFilter = 'on-process' | 'shipped';
type SearchScope = 'all' | 'color';

const ZOOM_LEVELS = [70, 80, 90, 100, 115, 130] as const;
type ZoomLevel = (typeof ZOOM_LEVELS)[number];
const ZOOM_STORAGE_KEY = 'gpq_followup_sheet_zoom_v1';

interface ZoomPreset {
  leftPaneMaxW: string;
  leftTableW: string;
  baseText: string;
  subText: string;
  leadingText: string;
  headRowH: string;
  headInnerH: string;
  bodyRowH: string;
  cellBtnH: string;
  cellBtnMinH: string;
  cellWrapMaxH: string;
  colorCellH: string;
  artworkSq1: string;
  artworkSq2: string;
  artworkSq3: string;
  followUpColW: string;
  prodHistColW: string;
  prodHistFirstColW: string;
  cols: [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
}

const ZOOM_STYLE_MAP: Record<ZoomLevel, ZoomPreset> = {
  70: {
    leftPaneMaxW: 'max-w-[718px]',
    leftTableW: 'w-[718px]',
    baseText: 'text-[9px]',
    subText: 'text-[8px]',
    leadingText: 'leading-[10px]',
    headRowH: 'h-8',
    headInnerH: 'h-7',
    bodyRowH: 'h-7',
    cellBtnH: 'h-[25px]',
    cellBtnMinH: 'min-h-[25px]',
    cellWrapMaxH: 'max-h-[24px]',
    colorCellH: 'h-[25px]',
    artworkSq1: 'h-[20px] w-[20px]',
    artworkSq2: 'h-[48px] w-[48px]',
    artworkSq3: 'h-[68px] w-[68px]',
    followUpColW: 'w-[92px] min-w-[92px]',
    prodHistColW: 'min-w-[68px]',
    prodHistFirstColW: 'min-w-[90px]',
    cols: [
      'w-[74px]',
      'w-[70px]',
      'w-[54px]',
      'w-[56px]',
      'w-[86px]',
      'w-[38px]',
      'w-[58px]',
      'w-[62px]',
      'w-[62px]',
      'w-[62px]',
      'w-[48px]',
      'w-[48px]',
    ],
  },
  80: {
    leftPaneMaxW: 'max-w-[800px]',
    leftTableW: 'w-[800px]',
    baseText: 'text-[9.5px]',
    subText: 'text-[8.5px]',
    leadingText: 'leading-[11px]',
    headRowH: 'h-9',
    headInnerH: 'h-8',
    bodyRowH: 'h-8',
    cellBtnH: 'h-[29px]',
    cellBtnMinH: 'min-h-[29px]',
    cellWrapMaxH: 'max-h-7',
    colorCellH: 'h-[29px]',
    artworkSq1: 'h-[24px] w-[24px]',
    artworkSq2: 'h-[56px] w-[56px]',
    artworkSq3: 'h-[76px] w-[76px]',
    followUpColW: 'w-[104px] min-w-[104px]',
    prodHistColW: 'min-w-[76px]',
    prodHistFirstColW: 'min-w-[100px]',
    cols: [
      'w-[82px]',
      'w-[80px]',
      'w-[60px]',
      'w-[62px]',
      'w-[98px]',
      'w-[42px]',
      'w-[64px]',
      'w-[68px]',
      'w-[68px]',
      'w-[68px]',
      'w-[54px]',
      'w-[54px]',
    ],
  },
  90: {
    leftPaneMaxW: 'max-w-[884px]',
    leftTableW: 'w-[884px]',
    baseText: 'text-[10px]',
    subText: 'text-[9px]',
    leadingText: 'leading-[12px]',
    headRowH: 'h-[36px]',
    headInnerH: 'h-8',
    bodyRowH: 'h-9',
    cellBtnH: 'h-[33px]',
    cellBtnMinH: 'min-h-[33px]',
    cellWrapMaxH: 'max-h-8',
    colorCellH: 'h-[33px]',
    artworkSq1: 'h-[28px] w-[28px]',
    artworkSq2: 'h-[64px] w-[64px]',
    artworkSq3: 'h-[82px] w-[82px]',
    followUpColW: 'w-[116px] min-w-[116px]',
    prodHistColW: 'min-w-[84px]',
    prodHistFirstColW: 'min-w-[112px]',
    cols: [
      'w-[88px]',
      'w-[88px]',
      'w-[66px]',
      'w-[70px]',
      'w-[108px]',
      'w-[46px]',
      'w-[70px]',
      'w-[76px]',
      'w-[76px]',
      'w-[76px]',
      'w-[60px]',
      'w-[60px]',
    ],
  },
  100: {
    leftPaneMaxW: 'max-w-[972px]',
    leftTableW: 'w-[972px]',
    baseText: 'text-[11px]',
    subText: 'text-[10px]',
    leadingText: 'leading-[12px]',
    headRowH: 'h-10',
    headInnerH: 'h-9',
    bodyRowH: 'h-10',
    cellBtnH: 'h-[36px]',
    cellBtnMinH: 'min-h-[36px]',
    cellWrapMaxH: 'max-h-9',
    colorCellH: 'h-[36px]',
    artworkSq1: 'h-[32px] w-[32px]',
    artworkSq2: 'h-[72px] w-[72px]',
    artworkSq3: 'h-[88px] w-[88px]',
    followUpColW: 'w-[128px] min-w-[128px]',
    prodHistColW: 'min-w-[92px]',
    prodHistFirstColW: 'min-w-[124px]',
    cols: [
      'w-[94px]',
      'w-[98px]',
      'w-[72px]',
      'w-[76px]',
      'w-[120px]',
      'w-[50px]',
      'w-[78px]',
      'w-[84px]',
      'w-[84px]',
      'w-[84px]',
      'w-[66px]',
      'w-[66px]',
    ],
  },
  115: {
    leftPaneMaxW: 'max-w-[1122px]',
    leftTableW: 'w-[1122px]',
    baseText: 'text-xs',
    subText: 'text-[11px]',
    leadingText: 'leading-[14px]',
    headRowH: 'h-11',
    headInnerH: 'h-10',
    bodyRowH: 'h-12',
    cellBtnH: 'h-[44px]',
    cellBtnMinH: 'min-h-[44px]',
    cellWrapMaxH: 'max-h-11',
    colorCellH: 'h-[44px]',
    artworkSq1: 'h-[40px] w-[40px]',
    artworkSq2: 'h-[88px] w-[88px]',
    artworkSq3: 'h-[104px] w-[104px]',
    followUpColW: 'w-[148px] min-w-[148px]',
    prodHistColW: 'min-w-[106px]',
    prodHistFirstColW: 'min-w-[142px]',
    cols: [
      'w-[110px]',
      'w-[114px]',
      'w-[84px]',
      'w-[88px]',
      'w-[138px]',
      'w-[58px]',
      'w-[90px]',
      'w-[96px]',
      'w-[96px]',
      'w-[96px]',
      'w-[76px]',
      'w-[76px]',
    ],
  },
  130: {
    leftPaneMaxW: 'max-w-[1274px]',
    leftTableW: 'w-[1274px]',
    baseText: 'text-[13px]',
    subText: 'text-xs',
    leadingText: 'leading-[16px]',
    headRowH: 'h-12',
    headInnerH: 'h-11',
    bodyRowH: 'h-14',
    cellBtnH: 'h-[52px]',
    cellBtnMinH: 'min-h-[52px]',
    cellWrapMaxH: 'max-h-[50px]',
    colorCellH: 'h-[52px]',
    artworkSq1: 'h-[48px] w-[48px]',
    artworkSq2: 'h-[104px] w-[104px]',
    artworkSq3: 'h-[120px] w-[120px]',
    followUpColW: 'w-[166px] min-w-[166px]',
    prodHistColW: 'min-w-[120px]',
    prodHistFirstColW: 'min-w-[160px]',
    cols: [
      'w-[126px]',
      'w-[128px]',
      'w-[94px]',
      'w-[100px]',
      'w-[156px]',
      'w-[66px]',
      'w-[102px]',
      'w-[110px]',
      'w-[110px]',
      'w-[110px]',
      'w-[86px]',
      'w-[86px]',
    ],
  },
};

interface WorksheetOrderEntry {
  order: GarmentOrder;
  displayLines: OrderColorLine[];
}

function matchesTokenPrefix(text: string, query: string): boolean {
  if (!text || !query) return false;
  const lower = text.toLowerCase();
  if (lower.startsWith(query)) return true;
  const tokens = lower.split(/[\s\-_/.,()]+/);
  return tokens.some((t) => t.startsWith(query));
}

export const BuyerFollowUpSheet: React.FC<BuyerFollowUpSheetProps> = ({
  buyer,
  orders,
  users,
  configs,
  followUpRecords,
  productTypeCategories,
  activeUser,
  closureByOrderId,
  productionHistoryRecords = [],
  onSaveFollowUpRecord,
  onClearFollowUpRecord,
  onAddDestinationOption,
  onEditOrder,
  onOpenClosingReport,
  onOpenLotManager,
}) => {
  const [orderStatusFilter, setOrderStatusFilter] =
    React.useState<OrderStatusFilter>('on-process');
  const [selectedLotIndexByOrder, setSelectedLotIndexByOrder] = React.useState<
    Record<string, number>
  >({});
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searchScope, setSearchScope] = React.useState<SearchScope>('all');
  const [completionFilter, setCompletionFilter] =
    React.useState<CompletionFilter>('all');
  const [sortKey, setSortKey] = React.useState<SortKey>('shipDateRevised');
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');
  const [pageSize, setPageSize] = React.useState<number>(25);
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [shippedLotHistoryExpanded, setShippedLotHistoryExpanded] =
    React.useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = React.useState<ZoomLevel>(() => {
    try {
      const saved = Number(window.localStorage.getItem(ZOOM_STORAGE_KEY));
      if ((ZOOM_LEVELS as readonly number[]).includes(saved)) {
        return saved as ZoomLevel;
      }
    } catch {
      // Ignore storage access errors
    }
    return 100;
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(zoomLevel));
    } catch {
      // Ignore storage access errors
    }
  }, [zoomLevel]);

  const z = ZOOM_STYLE_MAP[zoomLevel];

  const handleZoomOut = () => {
    setZoomLevel((curr) => {
      const idx = ZOOM_LEVELS.indexOf(curr);
      return idx > 0 ? ZOOM_LEVELS[idx - 1] : curr;
    });
  };

  const handleZoomIn = () => {
    setZoomLevel((curr) => {
      const idx = ZOOM_LEVELS.indexOf(curr);
      return idx >= 0 && idx < ZOOM_LEVELS.length - 1
        ? ZOOM_LEVELS[idx + 1]
        : curr;
    });
  };

  const [editingCell, setEditingCell] = React.useState<{
    order: GarmentOrder;
    colorLine?: OrderColorLine | null;
    configItem: BuyerFollowUpConfigItem;
  } | null>(null);
  const [artworkPreview, setArtworkPreview] =
    React.useState<ArtworkPreviewData | null>(null);

  const leftScrollRef = React.useRef<HTMLDivElement>(null);
  const rightScrollRef = React.useRef<HTMLDivElement>(null);
  const syncingScrollRef = React.useRef<'left' | 'right' | null>(null);

  React.useEffect(() => {
    setOrderStatusFilter('on-process');
    setCurrentPage(1);
  }, [buyer.id]);

  const handleLeftScroll = () => {
    if (syncingScrollRef.current === 'right') return;
    const left = leftScrollRef.current;
    const right = rightScrollRef.current;
    if (!left || !right) return;
    syncingScrollRef.current = 'left';
    right.scrollTop = left.scrollTop;
    window.requestAnimationFrame(() => {
      syncingScrollRef.current = null;
    });
  };

  const handleRightScroll = () => {
    if (syncingScrollRef.current === 'left') return;
    const left = leftScrollRef.current;
    const right = rightScrollRef.current;
    if (!left || !right) return;
    syncingScrollRef.current = 'right';
    left.scrollTop = right.scrollTop;
    window.requestAnimationFrame(() => {
      syncingScrollRef.current = null;
    });
  };

  React.useEffect(() => {
    const left = leftScrollRef.current;
    if (!left) return;

    const handleLeftWheel = (e: WheelEvent) => {
      const right = rightScrollRef.current;
      if (!right) return;
      if (e.deltaY === 0 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;

      const maxScroll = Math.max(0, right.scrollHeight - right.clientHeight);
      if (maxScroll <= 0) return;

      const canScrollDown = e.deltaY > 0 && right.scrollTop < maxScroll - 0.5;
      const canScrollUp = e.deltaY < 0 && right.scrollTop > 0.5;
      if (!canScrollDown && !canScrollUp) return;

      e.preventDefault();
      const nextTop = Math.max(0, Math.min(maxScroll, right.scrollTop + e.deltaY));
      syncingScrollRef.current = 'right';
      right.scrollTop = nextTop;
      left.scrollTop = nextTop;
      window.requestAnimationFrame(() => {
        syncingScrollRef.current = null;
      });
    };

    left.addEventListener('wheel', handleLeftWheel, { passive: false });
    return () => {
      left.removeEventListener('wheel', handleLeftWheel);
    };
  }, [
    buyer.id,
    orderStatusFilter,
    searchQuery,
    searchScope,
    completionFilter,
    pageSize,
    currentPage,
    zoomLevel,
  ]);

  const userMap = React.useMemo(() => {
    const map = new Map<string, GpqUser>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const activeCategories = React.useMemo(
    () =>
      configs
        .filter((c) => c.buyerId === buyer.id && !c.archived)
        .sort((a, b) => a.position - b.position),
    [configs, buyer.id]
  );

  // Separate O(1) lookups for Order-Wise records and Color-Wise records
  const { orderRecordLookup, colorRecordLookup } = React.useMemo(() => {
    const orderMap = new Map<string, FollowUpRecord>();
    const colorMap = new Map<string, FollowUpRecord>();

    for (const rec of followUpRecords) {
      if (rec.buyerId !== buyer.id) continue;
      if (rec.colorLineId) {
        colorMap.set(
          `${rec.orderId}::${rec.categoryId}::${rec.colorLineId}`,
          rec
        );
      } else if (rec.followUpLevel !== 'COLOR_WISE') {
        orderMap.set(`${rec.orderId}::${rec.categoryId}`, rec);
      }
    }

    return { orderRecordLookup: orderMap, colorRecordLookup: colorMap };
  }, [followUpRecords, buyer.id]);

  const canEditFollowUp =
    activeUser.role === 'ADMIN_HEAD' ||
    activeUser.assignedBuyerIds.includes(buyer.id) ||
    buyer.assignedGpqId === activeUser.id ||
    orders.some((o) => o.assignedGpqId === activeUser.id);

  const productTypeLookup = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of productTypeCategories) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [productTypeCategories]);

  // Lot-aware partition: an order with multiple lots can appear in Shipped Orders for its Final-Inspected closed lots
  // and remain in On-Process Orders for its uncompleted lots.
  const { onProcessOrders, shippedOrders } = React.useMemo(() => {
    const onProcess: GarmentOrder[] = [];
    const shipped: GarmentOrder[] = [];

    for (const order of orders) {
      const closure = closureByOrderId?.get(order.id);
      if (closure) {
        if (closure.hasAnyClosedLot || closure.isLegacyPhysicallyShipped) {
          shipped.push(order);
        }
        if (closure.hasAnyOnProcessLot && !closure.isLegacyPhysicallyShipped) {
          onProcess.push(order);
        } else if (closure.hasAnyOnProcessLot && closure.totalLotsCount > 1) {
          onProcess.push(order);
        }
      } else {
        if (isOrderShippedStatus(order)) {
          shipped.push(order);
        } else {
          onProcess.push(order);
        }
      }
    }

    return { onProcessOrders: onProcess, shippedOrders: shipped };
  }, [orders, closureByOrderId]);

  const activeReportByLotId = React.useMemo(() => {
    const map = new Map<string, ProductionHistoryRecord>();
    for (const rec of productionHistoryRecords) {
      if (rec.status === 'ACTIVE') {
        map.set(rec.lotId, rec);
      }
    }
    return map;
  }, [productionHistoryRecords]);

  const statusScopedOrders =
    orderStatusFilter === 'on-process' ? onProcessOrders : shippedOrders;

  const onProcessLotRows = React.useMemo(() => {
    if (orderStatusFilter !== 'on-process') return [];
    const list: Array<{
      order: GarmentOrder;
      lot: EffectiveOrderLot;
      gpqName: string;
    }> = [];
    for (const order of statusScopedOrders) {
      const closure = closureByOrderId?.get(order.id);
      if (!closure) continue;
      const gpqId = order.assignedGpqId || buyer.assignedGpqId || '';
      const gpqName = (gpqId && userMap.get(gpqId)?.fullName) || 'Unassigned';
      const pendingLots = closure.lots.filter((l) => !l.effectiveShippedClosed);
      for (const lot of pendingLots) {
        list.push({ order, lot, gpqName });
      }
    }
    return list;
  }, [orderStatusFilter, statusScopedOrders, closureByOrderId, buyer.assignedGpqId, userMap]);

  const shippedLotRows = React.useMemo(() => {
    if (orderStatusFilter !== 'shipped') return [];
    const list: Array<{
      order: GarmentOrder;
      lot: EffectiveOrderLot;
      gpqName: string;
      report?: ProductionHistoryRecord;
    }> = [];
    for (const order of statusScopedOrders) {
      const closure = closureByOrderId?.get(order.id);
      const gpqId = order.assignedGpqId || buyer.assignedGpqId || '';
      const gpqName = (gpqId && userMap.get(gpqId)?.fullName) || 'Unassigned';
      const closedLots = closure
        ? closure.lots.filter(
            (l) => l.effectiveShippedClosed || closure.isLegacyPhysicallyShipped
          )
        : [];
      for (const lot of closedLots) {
        list.push({
          order,
          lot,
          gpqName,
          report: activeReportByLotId.get(lot.id),
        });
      }
    }
    return list;
  }, [
    orderStatusFilter,
    statusScopedOrders,
    closureByOrderId,
    activeReportByLotId,
    buyer.assignedGpqId,
    userMap,
  ]);

  const processedEntries = React.useMemo<WorksheetOrderEntry[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    const hasAnyColorMatch =
      Boolean(q) &&
      statusScopedOrders.some((order) =>
        order.colorLines.some((line) =>
          line.colorName.toLowerCase().includes(q)
        )
      );

    const entries: WorksheetOrderEntry[] = [];

    for (const order of statusScopedOrders) {
      let displayLines = order.colorLines;

      if (q) {
        const matchingColorLines = order.colorLines.filter((line) =>
          line.colorName.toLowerCase().includes(q)
        );

        if (searchScope === 'color') {
          if (matchingColorLines.length === 0) continue;
          displayLines = matchingColorLines;
        } else if (matchingColorLines.length > 0) {
          // Exact Color Search: show ONLY matching color rows of this order
          displayLines = matchingColorLines;
        } else {
          // If any color in this status scope matched the query, do not surface unrelated color rows
          if (hasAnyColorMatch) continue;

          const resolvedProductType =
            (order.productTypeId &&
              productTypeLookup.get(order.productTypeId)) ||
            order.productType ||
            '';
          const orderGpqName =
            userMap.get(order.assignedGpqId || buyer.assignedGpqId || '')
              ?.fullName || '';
          const orderLotsList = closureByOrderId?.get(order.id)?.lots || [];
          const hasLotMatch = orderLotsList.some((l) =>
            l.lotNumber.toLowerCase().includes(q)
          );

          const nonColorMatch =
            order.orderNumber.toLowerCase().includes(q) ||
            order.styleCode.toLowerCase().includes(q) ||
            matchesTokenPrefix(order.styleDescription, q) ||
            matchesTokenPrefix(order.merchandiserName, q) ||
            matchesTokenPrefix(orderGpqName, q) ||
            hasLotMatch ||
            matchesTokenPrefix(order.productGroup, q) ||
            matchesTokenPrefix(resolvedProductType, q);

          if (!nonColorMatch) continue;
        }
      }

      if (completionFilter !== 'all') {
        const hasAnyCompleted = activeCategories.some((cat) => {
          if (cat.followUpLevel === 'COLOR_WISE') {
            return displayLines.some((line) =>
              isFollowUpRecordPopulated(
                colorRecordLookup.get(
                  `${order.id}::${cat.categoryId}::${line.id}`
                )
              )
            );
          }
          return isFollowUpRecordPopulated(
            orderRecordLookup.get(`${order.id}::${cat.categoryId}`)
          );
        });
        if (completionFilter === 'populated' && !hasAnyCompleted) continue;
        if (completionFilter === 'empty' && hasAnyCompleted) continue;
      }

      entries.push({ order, displayLines });
    }

    entries.sort((a, b) => {
      let valA = '';
      let valB = '';
      if (sortKey === 'orderNumber') {
        valA = a.order.orderNumber.toLowerCase();
        valB = b.order.orderNumber.toLowerCase();
      } else if (sortKey === 'styleCode') {
        valA = a.order.styleCode.toLowerCase();
        valB = b.order.styleCode.toLowerCase();
      } else if (sortKey === 'shipDatePO') {
        valA = a.order.shipDatePO;
        valB = b.order.shipDatePO;
      } else if (sortKey === 'shipDateRevised') {
        valA = a.order.shipDateRevised;
        valB = b.order.shipDateRevised;
      } else {
        valA = a.order.merchandiserName.toLowerCase();
        valB = b.order.merchandiserName.toLowerCase();
      }
      const cmp = valA.localeCompare(valB);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return entries;
  }, [
    statusScopedOrders,
    searchQuery,
    searchScope,
    completionFilter,
    sortKey,
    sortDir,
    activeCategories,
    orderRecordLookup,
    colorRecordLookup,
    productTypeLookup,
    userMap,
    buyer.assignedGpqId,
    closureByOrderId,
  ]);

  const totalVisibleColorRows = React.useMemo(
    () =>
      processedEntries.reduce(
        (sum, entry) => sum + Math.max(1, entry.displayLines.length),
        0
      ),
    [processedEntries]
  );

  const totalPages = Math.max(1, Math.ceil(processedEntries.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedEntries = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return processedEntries.slice(start, start + pageSize);
  }, [processedEntries, safePage, pageSize]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [buyer.id, orderStatusFilter, searchQuery, searchScope, completionFilter, pageSize]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const getCellTone = (record?: FollowUpRecord) => {
    if (!isFollowUpRecordPopulated(record)) {
      return 'bg-[#0B0F17] text-slate-600 hover:bg-[#141D2D]';
    }
    const text = `${record?.comment || ''} ${record?.secondaryComment || ''}`.toLowerCase();
    if (text.includes('fail') || text.includes('red')) {
      return 'bg-red-950/25 text-red-200 hover:bg-red-950/40';
    }
    if (
      text.includes('yellow') ||
      text.includes('commercial') ||
      text.includes('permission')
    ) {
      return 'bg-amber-950/20 text-amber-200 hover:bg-amber-950/35';
    }
    return 'bg-emerald-950/15 text-emerald-200 hover:bg-emerald-950/30';
  };

  const renderCellDisplay = (
    cat: BuyerFollowUpConfigItem,
    rec?: FollowUpRecord
  ) => {
    if (!isFollowUpRecordPopulated(rec)) {
      return (
        <span className={`${z.baseText} text-slate-600 select-none`}>—</span>
      );
    }
    const commentText =
      cat.selectionType === 'dual-select'
        ? `${rec?.comment} · ${rec?.secondaryComment}`
        : cat.selectionType === 'multi-checkbox' || cat.multipleSelection
        ? (rec?.destinations || []).join(', ')
        : rec?.comment;

    return (
      <>
        {rec?.date && (
          <span
            className={`font-mono ${z.baseText} font-medium text-slate-300 tabular-nums ${z.leadingText} whitespace-nowrap`}
          >
            {formatDateShort(rec.date)}
          </span>
        )}
        <span
          className={`${
            rec?.date ? 'line-clamp-1' : 'line-clamp-2'
          } ${z.baseText} font-semibold ${z.leadingText}`}
        >
          {commentText}
        </span>
      </>
    );
  };

  const activeModalRecord = React.useMemo(() => {
    if (!editingCell) return undefined;
    const { order, colorLine, configItem } = editingCell;
    if (configItem.followUpLevel === 'COLOR_WISE') {
      if (!colorLine) return undefined;
      return colorRecordLookup.get(
        `${order.id}::${configItem.categoryId}::${colorLine.id}`
      );
    }
    return orderRecordLookup.get(`${order.id}::${configItem.categoryId}`);
  }, [editingCell, colorRecordLookup, orderRecordLookup]);

  return (
    <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
      {/* Compact Worksheet Toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-[#232E40] bg-[#161F2E] px-4 py-2.5 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-slate-100 leading-tight">
            {buyer.buyerName} — Order Follow-Up Worksheet
          </h4>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Showing{' '}
            <span className="font-mono font-semibold text-slate-200 tabular-nums">
              {processedEntries.length}
            </span>{' '}
            {orderStatusFilter === 'on-process' ? 'On-Process' : 'Shipped'}{' '}
            {processedEntries.length === 1 ? 'order' : 'orders'} ·{' '}
            <span className="font-mono text-slate-300 tabular-nums">
              {totalVisibleColorRows}
            </span>{' '}
            color {totalVisibleColorRows === 1 ? 'row' : 'rows'} ·{' '}
            {activeCategories.length} follow-up columns
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Prominent Order Status Filter */}
          <div
            className="inline-flex items-center rounded-lg border border-[#283549] bg-[#0B0F17] p-0.5"
            role="group"
            aria-label="Order Status Filter"
          >
            <button
              type="button"
              onClick={() => setOrderStatusFilter('on-process')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                orderStatusFilter === 'on-process'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              On-Process Orders ({onProcessOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderStatusFilter('shipped')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                orderStatusFilter === 'shipped'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Shipped Orders ({shippedOrders.length})
            </button>
          </div>

          {/* Search Input with Exact Color Matching & Clear Button */}
          <div className="flex items-center rounded-lg border border-[#283549] bg-[#0B0F17] focus-within:border-sky-500">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchScope === 'color'
                    ? 'Search exact color...'
                    : 'Search color, order, style...'
                }
                aria-label="Search color, order, or style"
                className="w-44 bg-transparent py-1 pl-8 pr-6 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none sm:w-48"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                  aria-label="Clear search"
                  className="absolute right-1.5 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center border-l border-[#232E40] px-1">
              <button
                type="button"
                onClick={() =>
                  setSearchScope((prev) => (prev === 'all' ? 'color' : 'all'))
                }
                title={
                  searchScope === 'color'
                    ? 'Searching color names only (click for all fields)'
                    : 'Click to filter strictly by color name only'
                }
                className={`whitespace-nowrap shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                  searchScope === 'color'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {searchScope === 'color' ? 'Color Only' : 'All Fields'}
              </button>
            </div>
          </div>

          <select
            value={completionFilter}
            onChange={(e) =>
              setCompletionFilter(e.target.value as CompletionFilter)
            }
            aria-label="Filter by follow-up completion"
            className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2 py-1 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All ({statusScopedOrders.length})</option>
            <option value="populated">With Follow-Up Data</option>
            <option value="empty">All Empty Cells</option>
          </select>

          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            aria-label="Rows per page"
            className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2 py-1 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          >
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>

          {/* Zoom In / Out Control */}
          <div
            className="inline-flex items-center rounded-lg border border-[#283549] bg-[#0B0F17] p-0.5"
            role="group"
            aria-label="Worksheet Zoom Controls"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomLevel <= ZOOM_LEVELS[0]}
              title="Zoom out worksheet"
              aria-label="Zoom out worksheet"
              className="rounded-md p-1 text-slate-300 transition-colors hover:bg-[#192232] hover:text-slate-100 disabled:opacity-35 disabled:hover:bg-transparent"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel(100)}
              title="Reset zoom to 100%"
              aria-label={`Current zoom ${zoomLevel} percent, click to reset to 100%`}
              className="min-w-[42px] px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold text-slate-200 tabular-nums transition-colors hover:text-sky-300"
            >
              {zoomLevel}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomLevel >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
              title="Zoom in worksheet"
              aria-label="Zoom in worksheet"
              className="rounded-md p-1 text-slate-300 transition-colors hover:bg-[#192232] hover:text-slate-100 disabled:opacity-35 disabled:hover:bg-transparent"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {pagedEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center text-xs text-slate-400">
          <p>
            {searchQuery.trim()
              ? `No matching ${
                  searchScope === 'color' ? 'color entries' : 'orders or colors'
                } found for "${searchQuery.trim()}" in ${
                  orderStatusFilter === 'on-process'
                    ? 'On-Process Orders'
                    : 'Shipped Orders'
                }.`
              : `No ${
                  orderStatusFilter === 'on-process'
                    ? 'On-Process Orders'
                    : 'Shipped Orders'
                } found for ${buyer.buyerName}.`}
          </p>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="rounded-md border border-[#283549] bg-[#0B0F17] px-3 py-1 text-xs font-semibold text-sky-400 hover:border-sky-500/40 hover:text-sky-300"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        /* Excel-Style Compact Split Freeze Panel: Fixed Top Column Headers + Middle Scrollable Order Rows + Always-Visible Bottom Slide Scrollbars */
        <div className="flex h-[clamp(280px,calc(100dvh-268px),680px)] w-full items-stretch bg-[#0D131E]">
          {/* FROZEN LEFT PANE: Fixed Order Information Columns (1 - 12 Exact Sequence) */}
          <div
            ref={leftScrollRef}
            onScroll={handleLeftScroll}
            className={`h-full w-[62%] ${z.leftPaneMaxW} shrink-0 overflow-x-scroll overflow-y-hidden border-r-2 border-sky-500/40 [scrollbar-width:thin]`}
          >
            <table className={`${z.leftTableW} table-fixed border-separate border-spacing-0 text-center ${z.baseText}`}>
              <thead className="sticky top-0 z-20">
                <tr className={`${z.headRowH} bg-[#0F1520] ${z.baseText} text-slate-200`}>
                  <th className={`${z.cols[0]} border-b border-r border-[#232E40] bg-[#0F1520] px-0.5 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden leading-tight`}>
                      Artwork
                    </div>
                  </th>
                  <th className={`${z.cols[1]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('merchandiser')}
                      className={`inline-flex ${z.headInnerH} items-center justify-center gap-0.5 leading-tight hover:text-sky-300`}
                    >
                      <span>Merchandiser / GPQ</span>
                      <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500" />
                    </button>
                  </th>
                  <th className={`${z.cols[2]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('orderNumber')}
                      className={`inline-flex ${z.headInnerH} items-center justify-center gap-0.5 leading-tight hover:text-sky-300`}
                    >
                      <span>Order No</span>
                      <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500" />
                    </button>
                  </th>
                  <th className={`${z.cols[3]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('styleCode')}
                      className={`inline-flex ${z.headInnerH} items-center justify-center gap-0.5 leading-tight hover:text-sky-300`}
                    >
                      <span>Style Code</span>
                      <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500" />
                    </button>
                  </th>
                  <th className={`${z.cols[4]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden leading-tight`}>
                      Style Name / Description
                    </div>
                  </th>
                  <th className={`${z.cols[5]} border-b border-r border-[#232E40] bg-[#0F1520] px-0.5 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden`}>
                      Season
                    </div>
                  </th>
                  <th className={`${z.cols[6]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden leading-tight`}>
                      Product Group
                    </div>
                  </th>
                  <th className={`${z.cols[7]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('shipDatePO')}
                      className={`inline-flex ${z.headInnerH} items-center justify-center gap-0.5 leading-tight hover:text-sky-300`}
                    >
                      <span>Ship Date (PO)</span>
                      <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500" />
                    </button>
                  </th>
                  <th className={`${z.cols[8]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('shipDateRevised')}
                      className={`inline-flex ${z.headInnerH} items-center justify-center gap-0.5 leading-tight hover:text-sky-300`}
                    >
                      <span>Ship Date (Rev.)</span>
                      <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500" />
                    </button>
                  </th>
                  <th className={`${z.cols[9]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden`}>
                      Color
                    </div>
                  </th>
                  <th className={`${z.cols[10]} border-b border-r border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden leading-tight`}>
                      Color Wise Qty
                    </div>
                  </th>
                  <th className={`${z.cols[11]} border-b border-[#232E40] bg-[#0F1520] px-1 text-center align-middle font-semibold`}>
                    <div className={`flex ${z.headInnerH} items-center justify-center overflow-hidden leading-tight`}>
                      Total Order Qty
                    </div>
                  </th>
                </tr>
              </thead>

              <tbody>
                {pagedEntries.map(({ order, displayLines }, orderIdx) => {
                  const rowCount = Math.max(1, displayLines.length);
                  const rowItems: (OrderColorLine | null)[] =
                    displayLines.length > 0 ? displayLines : [null];
                  const colorsDisplay = displayLines
                    .map((c) => c.colorName)
                    .join(', ');
                  const primaryImage =
                    order.productImageUrl ||
                    displayLines.find((c) => c.artworkUrl)?.artworkUrl ||
                    order.colorLines.find((c) => c.artworkUrl)?.artworkUrl;
                  const { totalQty } = getOrderQuantities(order);
                  const resolvedProductType =
                    (order.productTypeId &&
                      productTypeLookup.get(order.productTypeId)) ||
                    order.productType ||
                    '';
                  const rowBg =
                    orderIdx % 2 === 0 ? 'bg-[#0D131E]' : 'bg-[#101724]';
                  const orderGpqUser = userMap.get(
                    order.assignedGpqId || buyer.assignedGpqId || ''
                  );

                  return rowItems.map((line, lineIdx) => {
                    const isFirstRow = lineIdx === 0;
                    const isLastRow = lineIdx === rowCount - 1;
                    const rowBottomBorder = isLastRow
                      ? 'border-b-2 border-b-[#2B394F]'
                      : 'border-b border-b-[#1E2736]';
                    const orderBottomBorder = 'border-b-2 border-b-[#2B394F]';

                    return (
                      <tr
                        key={`${order.id}-left-${line?.id || 'empty'}`}
                        className={`${z.bodyRowH} ${rowBg}`}
                      >
                        {isFirstRow && (
                          <>
                            {/* 1. Artwork */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} bg-[#101723] p-[2px] text-center align-middle`}
                            >
                              <div className="flex h-full w-full items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setArtworkPreview({
                                      title: `${order.orderNumber} · ${order.styleCode}`,
                                      subtitle: order.styleDescription,
                                      colorName: colorsDisplay || 'Standard',
                                      imageUrl: primaryImage,
                                    })
                                  }
                                  className={`${
                                    rowCount === 1
                                      ? z.artworkSq1
                                      : rowCount === 2
                                      ? z.artworkSq2
                                      : z.artworkSq3
                                  } aspect-square shrink-0 overflow-hidden rounded-xs border border-[#283549] bg-[#0B0F17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500`}
                                  title="Click to inspect full artwork"
                                >
                                  {primaryImage ? (
                                    <SafeImage
                                      src={primaryImage}
                                      alt={`${order.styleCode} artwork`}
                                      className="h-full w-full object-cover object-center transition-transform duration-150 hover:scale-105"
                                      fallback={
                                        <div className="flex h-full w-full items-center justify-center text-slate-600">
                                          <ImageOff className="h-4 w-4" />
                                        </div>
                                      }
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-slate-600">
                                      <ImageOff className="h-4 w-4" />
                                    </div>
                                  )}
                                </button>
                              </div>
                            </td>

                            {/* 2. Merchandiser / GPQ */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} bg-[#101723] px-1 py-0 text-center align-middle text-slate-200`}
                              title={`${order.merchandiserName} · GPQ: ${
                                orderGpqUser
                                  ? `${orderGpqUser.fullName} (${orderGpqUser.employeeId})`
                                  : 'Unassigned'
                              }`}
                            >
                              <div className={`${z.cellWrapMaxH} overflow-hidden`}>
                                <div className={`truncate ${z.baseText} font-medium ${z.leadingText}`}>
                                  {order.merchandiserName}
                                </div>
                                <div className={`truncate ${z.subText} text-sky-300/90 ${z.leadingText}`}>
                                  {orderGpqUser?.fullName || 'Unassigned'}
                                </div>
                              </div>
                            </td>

                            {/* 3. Order No */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} bg-[#101723] px-1 py-0 text-center align-middle font-mono ${z.baseText} font-semibold`}
                            >
                              <div className={`${z.cellWrapMaxH} overflow-hidden`}>
                                <button
                                  type="button"
                                  onClick={() => onEditOrder(order)}
                                  className={`line-clamp-2 ${z.leadingText} text-sky-400 hover:underline`}
                                >
                                  {order.orderNumber}
                                </button>
                              </div>
                            </td>

                            {/* 4. Style Code */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} bg-[#101723] px-1 py-0 text-center align-middle font-mono ${z.baseText} text-slate-200`}
                            >
                              <div className={`${z.cellWrapMaxH} overflow-hidden`}>
                                <div className={`line-clamp-2 ${z.leadingText}`}>
                                  {order.styleCode}
                                </div>
                              </div>
                            </td>

                            {/* 5. Style Name / Description */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} px-1.5 py-0 text-center align-middle ${z.baseText} text-slate-300`}
                              title={order.styleDescription}
                            >
                              <div className={`${z.cellWrapMaxH} overflow-hidden`}>
                                <div className={`line-clamp-2 ${z.leadingText}`}>
                                  {order.styleDescription}
                                </div>
                              </div>
                            </td>

                            {/* 6. Season */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} px-1 py-0 text-center align-middle font-mono ${z.baseText} text-slate-200`}
                            >
                              <div className="truncate">
                                {order.season || '—'}
                              </div>
                            </td>

                            {/* 7. Product Group */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} px-1 py-0 text-center align-middle ${z.baseText} text-slate-200`}
                            >
                              <div className={`${z.cellWrapMaxH} overflow-hidden`}>
                                <div className={`truncate ${z.leadingText}`}>
                                  {order.productGroup || '—'}
                                </div>
                                {resolvedProductType && (
                                  <div className={`truncate ${z.subText} text-sky-300 ${z.leadingText}`}>
                                    {resolvedProductType}
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* 8. Ship Date (PO) */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} px-1 py-0 text-center align-middle font-mono ${z.baseText} text-slate-300 tabular-nums whitespace-nowrap`}
                            >
                              {formatDateShort(order.shipDatePO)}
                            </td>

                            {/* 9. Ship Date (Revised) */}
                            <td
                              rowSpan={rowCount}
                              className={`border-r border-[#1E2736] ${orderBottomBorder} px-1 py-0 text-center align-middle font-mono ${z.baseText} text-slate-200 tabular-nums whitespace-nowrap`}
                            >
                              {formatDateShort(order.shipDateRevised)}
                            </td>
                          </>
                        )}

                        {/* 10. Color (Individual Row Per Matching Color) */}
                        <td
                          className={`border-r border-[#1E2736] ${rowBottomBorder} px-1 py-0 text-center align-middle ${z.baseText} text-slate-200`}
                          title={line ? line.colorName : undefined}
                        >
                          <div className={`flex ${z.colorCellH} items-center justify-center overflow-hidden`}>
                            <span className={`line-clamp-2 ${z.leadingText}`}>
                              {line ? line.colorName : '—'}
                            </span>
                          </div>
                        </td>

                        {/* 11. Color Wise Qty (Numerical Only — Pcs/Pack Removed) */}
                        <td
                          className={`border-r border-[#1E2736] ${rowBottomBorder} px-1 py-0 text-center align-middle font-mono ${z.baseText} font-semibold text-slate-100 tabular-nums`}
                        >
                          <div className={`flex ${z.colorCellH} items-center justify-center overflow-hidden whitespace-nowrap`}>
                            {line ? formatNumber(line.quantity) : '—'}
                          </div>
                        </td>

                        {/* 12. Total Order Qty */}
                        {isFirstRow && (
                          <td
                            rowSpan={rowCount}
                            className={`${orderBottomBorder} px-1 py-0 text-center align-middle font-mono ${z.baseText} font-bold text-sky-300 tabular-nums whitespace-nowrap`}
                          >
                            {formatNumber(totalQty)}
                          </td>
                        )}
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </div>

          {/* SCROLLABLE RIGHT PANE: Follow-Up Point #1 Begins Immediately Here */}
          <div
            ref={rightScrollRef}
            onScroll={handleRightScroll}
            className="h-full min-w-0 flex-1 overflow-x-scroll overflow-y-auto [scrollbar-width:thin]"
          >
            {activeCategories.length === 0 ? (
              <div className="flex h-40 items-center justify-center px-6 text-xs text-slate-500">
                No active follow-up categories configured for {buyer.buyerName}.
              </div>
            ) : (
              <table className={`w-max min-w-full table-fixed border-separate border-spacing-0 text-center ${z.baseText}`}>
                <thead className="sticky top-0 z-20">
                  <tr className={`${z.headRowH} bg-[#131C2B] text-sky-200`}>
                    {activeCategories.map((cat, idx) => {
                      const isColorWise = cat.followUpLevel === 'COLOR_WISE';
                      return (
                        <th
                          key={cat.id}
                          title={`${cat.name} (${
                            isColorWise ? 'Color-Wise' : 'Order-Wise'
                          })`}
                          className={`${z.followUpColW} border-b border-r border-[#232E40] bg-[#131C2B] px-1 text-center align-middle font-semibold`}
                        >
                          <div className={`flex ${z.headInnerH} flex-col items-center justify-center overflow-hidden`}>
                            <div className={`flex items-center gap-1 font-mono ${z.subText} leading-none`}>
                              <span className="text-slate-400">#{idx + 1}</span>
                              <span
                                className={
                                  isColorWise
                                    ? 'text-amber-300'
                                    : 'text-sky-400'
                                }
                              >
                                {isColorWise ? 'Color-Wise' : 'Order-Wise'}
                              </span>
                            </div>
                            <div className={`mt-0.5 line-clamp-2 ${z.baseText} ${z.leadingText} text-sky-100`}>
                              {cat.name}
                            </div>
                          </div>
                        </th>
                      );
                    })}
                    {orderStatusFilter === 'shipped' && (
                      <>
                        {[
                          'Lot / FI Date',
                          '01. Cut Qty',
                          '02. Cut Rej',
                          '03. Panel %',
                          '04. Input',
                          '05. Output',
                          '06. Smp/Test',
                          '07. Inc Rej',
                          '08. Cmp Rej',
                          '09. Tot Rej',
                          '10. Rej %',
                          '11. Line WIP',
                          '12. Fin Rec',
                          '13. Packed',
                          '14. Shipped',
                          '15. +/- Ship%',
                          '16. Fin Rej',
                          '17. Oth Smp',
                          '18. Leftover',
                          'Closing Action',
                        ].map((colTitle, cIdx) => (
                          <th
                            key={colTitle}
                            className={`${z.prodHistColW} border-b border-r border-[#232E40] bg-[#0F2420] px-1.5 text-center align-middle font-semibold ${
                              cIdx === 0
                                ? `${z.prodHistFirstColW} border-l-2 border-l-emerald-500/50`
                                : ''
                            }`}
                          >
                            <div className={`flex ${z.headInnerH} flex-col items-center justify-center overflow-hidden`}>
                              <span className={`text-[9px] font-medium uppercase tracking-wider text-emerald-400`}>
                                Prod. History
                              </span>
                              <span className={`truncate ${z.baseText} leading-tight text-emerald-100`}>
                                {colTitle}
                              </span>
                            </div>
                          </th>
                        ))}
                      </>
                    )}
                    <th className="w-0 border-0 p-0" aria-hidden="true" />
                  </tr>
                </thead>

                <tbody>
                  {pagedEntries.map(({ order, displayLines }) => {
                    const rowCount = Math.max(1, displayLines.length);
                    const rowItems: (OrderColorLine | null)[] =
                      displayLines.length > 0 ? displayLines : [null];

                    return rowItems.map((line, lineIdx) => {
                      const isFirstRow = lineIdx === 0;
                      const isLastRow = lineIdx === rowCount - 1;
                      const rowBottomBorder = isLastRow
                        ? 'border-b-2 border-b-[#2B394F]'
                        : 'border-b border-b-[#1E2736]';
                      const orderBottomBorder = 'border-b-2 border-b-[#2B394F]';

                      return (
                        <tr
                          key={`${order.id}-right-${line?.id || 'empty'}`}
                          className={`${z.bodyRowH} bg-[#0B0F17]`}
                        >
                          {activeCategories.map((cat) => {
                            const isColorWise =
                              cat.followUpLevel === 'COLOR_WISE';

                            // COLOR-WISE FOLLOW-UP: Independent cell per color row
                            if (isColorWise) {
                              const rec = line
                                ? colorRecordLookup.get(
                                    `${order.id}::${cat.categoryId}::${line.id}`
                                  )
                                : undefined;

                              return (
                                <td
                                  key={`${cat.id}-${line?.id || 'empty'}`}
                                  className={`${z.followUpColW} border-r border-[#1E2736] ${rowBottomBorder} p-0 text-center align-middle transition-colors ${getCellTone(
                                    rec
                                  )}`}
                                >
                                  {line ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingCell({
                                          order,
                                          colorLine: line,
                                          configItem: cat,
                                        })
                                      }
                                      className={`flex ${z.cellBtnH} w-full flex-col items-center justify-center overflow-hidden px-1.5 py-0 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500`}
                                      title={
                                        canEditFollowUp
                                          ? `Update ${cat.name} for ${order.orderNumber} (${line.colorName})`
                                          : `View ${cat.name} (${line.colorName})`
                                      }
                                    >
                                      {renderCellDisplay(cat, rec)}
                                    </button>
                                  ) : (
                                    <div className={`flex ${z.cellBtnH} items-center justify-center text-slate-600`}>
                                      —
                                    </div>
                                  )}
                                </td>
                              );
                            }

                            // ORDER-WISE FOLLOW-UP: Dynamic vertical Merge & Center across visible color rows of this order
                            if (!isFirstRow) {
                              return null;
                            }

                            const rec = orderRecordLookup.get(
                              `${order.id}::${cat.categoryId}`
                            );

                            return (
                              <td
                                key={`${cat.id}-order`}
                                rowSpan={rowCount}
                                onClick={() =>
                                  setEditingCell({
                                    order,
                                    colorLine: null,
                                    configItem: cat,
                                  })
                                }
                                className={`${z.followUpColW} cursor-pointer border-r border-[#1E2736] ${orderBottomBorder} p-0 text-center align-middle transition-colors ${getCellTone(
                                  rec
                                )}`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingCell({
                                      order,
                                      colorLine: null,
                                      configItem: cat,
                                    });
                                  }}
                                  className={`flex h-full ${z.cellBtnMinH} w-full flex-col items-center justify-center overflow-hidden px-1.5 py-0 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500`}
                                  title={
                                    canEditFollowUp
                                      ? `Update Order-Wise ${cat.name} for ${order.orderNumber}`
                                      : `View Order-Wise ${cat.name}`
                                  }
                                >
                                  <div className={`flex ${z.cellWrapMaxH} flex-col items-center justify-center overflow-hidden`}>
                                    {renderCellDisplay(cat, rec)}
                                  </div>
                                </button>
                              </td>
                            );
                          })}

                          {/* Production History / Order Closing Report columns in Shipped Orders view */}
                          {orderStatusFilter === 'shipped' && isFirstRow && (() => {
                            const closure = closureByOrderId?.get(order.id);
                            const closedLots = closure
                              ? closure.lots.filter(
                                  (l) =>
                                    l.effectiveShippedClosed ||
                                    closure.isLegacyPhysicallyShipped
                                )
                              : [];
                            const lotIdx = Math.min(
                              selectedLotIndexByOrder[order.id] || 0,
                              Math.max(0, closedLots.length - 1)
                            );
                            const activeLot = closedLots[lotIdx];
                            const phRec = activeLot
                              ? activeReportByLotId.get(activeLot.id)
                              : undefined;
                            const numCellClass = `border-r border-[#1E2736] ${orderBottomBorder} bg-[#091315] px-1.5 py-0 text-center align-middle font-mono ${z.baseText} tabular-nums text-slate-200 whitespace-nowrap`;

                            return (
                              <>
                                <td
                                  rowSpan={rowCount}
                                  className={`border-l-2 border-l-emerald-500/40 border-r border-[#1E2736] ${orderBottomBorder} bg-[#091518] px-1.5 py-0.5 text-center align-middle`}
                                >
                                  {activeLot ? (
                                    <div className="flex flex-col items-center justify-center leading-tight">
                                      <div className="flex items-center gap-1">
                                        <span className={`font-mono ${z.baseText} font-semibold text-emerald-300`}>
                                          {activeLot.lotNumber}
                                        </span>
                                        {closedLots.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSelectedLotIndexByOrder((prev) => ({
                                                ...prev,
                                                [order.id]:
                                                  (lotIdx + 1) % closedLots.length,
                                              }))
                                            }
                                            className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1 text-[9px] font-mono text-emerald-200 hover:bg-emerald-500/25"
                                            title="Switch closed lot preview (all lots listed separately below)"
                                          >
                                            {lotIdx + 1}/{closedLots.length}
                                          </button>
                                        )}
                                      </div>
                                      <span className={`font-mono ${z.subText} text-slate-400`}>
                                        {activeLot.finalInspectionDate
                                          ? formatDateShort(activeLot.finalInspectionDate)
                                          : 'Closed'}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className={`${z.baseText} text-slate-600`}>—</span>
                                  )}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.cuttingQty) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.cuttingRejection) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatPercentOrNA(phRec.calculated.panelRejectionPct)
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.totalInput) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.output) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.sampleAndTest) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatNumber(phRec.inputs.incompleteRejection)
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatNumber(phRec.inputs.completeGmtsRejection)
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatNumber(phRec.calculated.totalRejection)
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatPercentOrNA(phRec.calculated.rejectionPct)
                                    : '—'}
                                </td>
                                <td
                                  rowSpan={rowCount}
                                  className={`${numCellClass} ${
                                    phRec && phRec.calculated.lineWip < 0
                                      ? 'text-amber-300 font-semibold'
                                      : ''
                                  }`}
                                >
                                  {phRec ? formatNumber(phRec.calculated.lineWip) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatNumber(phRec.inputs.finishingReceived)
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.packedPcs) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={`${numCellClass} text-emerald-300 font-semibold`}>
                                  {phRec ? formatNumber(phRec.inputs.shippedQty) : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatPercentOrNA(
                                        phRec.calculated.shippedVariancePct,
                                        true
                                      )
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec
                                    ? formatNumber(phRec.inputs.finishingRejection)
                                    : '—'}
                                </td>
                                <td rowSpan={rowCount} className={numCellClass}>
                                  {phRec ? formatNumber(phRec.inputs.othersSample) : '—'}
                                </td>
                                <td
                                  rowSpan={rowCount}
                                  className={`${numCellClass} ${
                                    phRec && phRec.calculated.leftoverQty < 0
                                      ? 'text-amber-300 font-semibold'
                                      : ''
                                  }`}
                                >
                                  {phRec ? formatNumber(phRec.calculated.leftoverQty) : '—'}
                                </td>
                                <td
                                  rowSpan={rowCount}
                                  className={`border-r border-[#1E2736] ${orderBottomBorder} bg-[#091315] px-1.5 py-0 text-center align-middle`}
                                >
                                  {activeLot && onOpenClosingReport ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenClosingReport({
                                          buyerId: buyer.id,
                                          orderId: order.id,
                                          lotId: activeLot.id,
                                          editingRecord: phRec || null,
                                        })
                                      }
                                      className={`rounded px-2 py-1 text-[10px] font-semibold whitespace-nowrap ${
                                        phRec
                                          ? 'border border-sky-500/35 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                                          : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                      }`}
                                    >
                                      {phRec
                                        ? `Edit (Rev #${phRec.revisionNumber})`
                                        : '+ Closing Report'}
                                    </button>
                                  ) : (
                                    <span className="text-[10px] text-slate-600">—</span>
                                  )}
                                </td>
                              </>
                            );
                          })()}
                          <td className="w-0 border-0 p-0" aria-hidden="true">
                            <div className={`${z.bodyRowH} w-0 overflow-hidden`} />
                          </td>
                        </tr>
                      );
                    });
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* On-Process Lot Schedule Panel (shows per-lot shipment dates & partial FI status without duplicating Order Qty) */}
      {orderStatusFilter === 'on-process' && onProcessLotRows.length > 0 && (
        <div className="border-t border-[#232E40] bg-[#0B111A] px-4 py-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-sky-400" />
              <h5 className="text-xs font-semibold text-slate-100">
                On-Process Lot Schedule & Final Inspection Status (
                {onProcessLotRows.length}{' '}
                {onProcessLotRows.length === 1 ? 'lot' : 'lots'})
              </h5>
              <span className="text-[11px] text-slate-400">
                · Individual lots remain On-Process until their own Final Inspection completes
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#232E40] bg-[#0B0F17]">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-[#232E40] bg-[#121A28] font-semibold text-slate-300">
                <tr>
                  <th className="px-2.5 py-2 whitespace-nowrap">Order No</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Style Code</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Assigned GPQ</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot No</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">Lot Qty</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot PO Ship</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot Rev. Ship</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Final Insp.</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot Status</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {onProcessLotRows.map(({ order, lot, gpqName }) => (
                  <tr key={`${order.id}-${lot.id}`} className="hover:bg-[#111826]">
                    <td className="px-2.5 py-2 font-mono font-semibold text-sky-400 whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-300 whitespace-nowrap">
                      {order.styleCode}
                    </td>
                    <td className="px-2.5 py-2 text-slate-200 whitespace-nowrap">
                      {gpqName}
                    </td>
                    <td className="px-2.5 py-2 font-mono font-semibold text-sky-300 whitespace-nowrap">
                      {lot.lotNumber}
                      {lot.isLegacyUnconfigured && (
                        <span className="ml-1.5 font-sans text-[10px] font-normal text-amber-400">
                          (Lots Not Configured)
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {formatNumber(lot.lotQty)}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-300 whitespace-nowrap">
                      {formatDateShort(lot.shipDatePO)}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-200 whitespace-nowrap">
                      {formatDateShort(lot.shipDateRevised)}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-amber-300">
                      {lot.finalInspectionResult || 'PENDING'}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap font-medium text-sky-300">
                      On-Process
                    </td>
                    <td className="px-2.5 py-2 text-right whitespace-nowrap">
                      {onOpenLotManager && (
                        <button
                          type="button"
                          onClick={() => onOpenLotManager(order.id)}
                          className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#131A26] px-2 py-1 text-[10px] text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                        >
                          <Layers className="h-3 w-3" />
                          <span>Manage Lots</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Separate Lot-Wise Production History Panel in Shipped Orders mode (Collapsible, collapsed by default) */}
      {orderStatusFilter === 'shipped' && shippedLotRows.length > 0 && (
        <div className="border-t border-[#232E40] bg-[#0B111A] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShippedLotHistoryExpanded((prev) => !prev)}
              aria-expanded={shippedLotHistoryExpanded}
              className="flex flex-1 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-md py-0.5"
            >
              {shippedLotHistoryExpanded ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              )}
              <ClipboardCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <h5 className="text-xs font-semibold text-slate-100">
                Lot-Wise Shipped Orders & Production History ({shippedLotRows.length} closed{' '}
                {shippedLotRows.length === 1 ? 'lot' : 'lots'})
              </h5>
              <span className="hidden text-[11px] text-slate-400 sm:inline">
                · Multiple lots under one order are shown separately
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShippedLotHistoryExpanded((prev) => !prev)}
              aria-expanded={shippedLotHistoryExpanded}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#283549] bg-[#121A28] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              {shippedLotHistoryExpanded ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Collapse</span>
                </>
              ) : (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span>Expand</span>
                </>
              )}
            </button>
          </div>

          {shippedLotHistoryExpanded && (
            <div className="mt-2.5 overflow-x-auto rounded-lg border border-[#232E40] bg-[#0B0F17]">
              <table className="w-full text-left text-[11px]">
              <thead className="border-b border-[#232E40] bg-[#121A28] font-semibold text-slate-300">
                <tr>
                  <th className="px-2.5 py-2 whitespace-nowrap">Order No</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Style Code</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Assigned GPQ</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot No</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">Lot Qty</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot PO Ship</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot Rev. Ship</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Final Insp. Date</th>
                  <th className="px-2.5 py-2 whitespace-nowrap">Lot Closing</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">01. Cut</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">02. Cut Rej</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">03. Panel %</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">04. Input</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">05. Output</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">09. Tot Rej</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">10. Rej %</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">11. WIP</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">12. Fin Rec</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">13. Packed</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">14. Shipped</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">15. +/- %</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">18. Leftover</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {shippedLotRows.map(({ order, lot, gpqName, report }) => (
                  <tr key={`${order.id}-${lot.id}`} className="hover:bg-[#111826]">
                    <td className="px-2.5 py-2 font-mono font-semibold text-sky-400 whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-300 whitespace-nowrap">
                      {order.styleCode}
                    </td>
                    <td className="px-2.5 py-2 text-slate-200 whitespace-nowrap">
                      {gpqName}
                    </td>
                    <td className="px-2.5 py-2 font-mono font-semibold text-emerald-300 whitespace-nowrap">
                      {lot.lotNumber}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {formatNumber(lot.lotQty)}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-300 whitespace-nowrap">
                      {formatDateShort(lot.shipDatePO)}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-200 whitespace-nowrap">
                      {formatDateShort(lot.shipDateRevised)}
                    </td>
                    <td className="px-2.5 py-2 font-mono text-slate-300 whitespace-nowrap">
                      {lot.finalInspectionDate
                        ? formatDateShort(lot.finalInspectionDate)
                        : '—'}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap font-medium text-emerald-300">
                      {report ? `Closed (Rev #${report.revisionNumber})` : 'FI Closed'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report ? formatNumber(report.inputs.cuttingQty) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report ? formatNumber(report.inputs.cuttingRejection) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report
                        ? formatPercentOrNA(report.calculated.panelRejectionPct)
                        : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report ? formatNumber(report.inputs.totalInput) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report ? formatNumber(report.inputs.output) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report ? formatNumber(report.calculated.totalRejection) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report
                        ? formatPercentOrNA(report.calculated.rejectionPct)
                        : '—'}
                    </td>
                    <td
                      className={`px-2.5 py-2 text-right font-mono tabular-nums ${
                        report && report.calculated.lineWip < 0
                          ? 'text-amber-300 font-semibold'
                          : 'text-slate-200'
                      }`}
                    >
                      {report ? formatNumber(report.calculated.lineWip) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report
                        ? formatNumber(report.inputs.finishingReceived)
                        : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report ? formatNumber(report.inputs.packedPcs) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums text-emerald-300">
                      {report
                        ? formatNumber(report.inputs.shippedQty)
                        : formatNumber(lot.physicalShippedQty)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-200">
                      {report
                        ? formatPercentOrNA(
                            report.calculated.shippedVariancePct,
                            true
                          )
                        : '—'}
                    </td>
                    <td
                      className={`px-2.5 py-2 text-right font-mono tabular-nums ${
                        report && report.calculated.leftoverQty < 0
                          ? 'text-amber-300 font-semibold'
                          : 'text-slate-200'
                      }`}
                    >
                      {report ? formatNumber(report.calculated.leftoverQty) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onOpenLotManager && (
                          <button
                            type="button"
                            onClick={() => onOpenLotManager(order.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#131A26] px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                            title="Manage or split lots"
                          >
                            <Layers className="h-3 w-3" />
                            <span>Lots</span>
                          </button>
                        )}
                        {onOpenClosingReport && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenClosingReport({
                                buyerId: buyer.id,
                                orderId: order.id,
                                lotId: lot.id,
                                editingRecord: report || null,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            <FilePlus2 className="h-3 w-3" />
                            <span>
                              {report ? `Rev #${report.revisionNumber}` : 'Enter Report'}
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      )}

      {/* Compact Pagination & Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232E40] bg-[#111824] px-4 py-2 text-[11px] text-slate-400">
        <div>
          {orderStatusFilter === 'on-process'
            ? 'On-Process Orders'
            : 'Shipped Orders'}{' '}
          · Merged cells = Order-Wise · Separate rows = Color-Wise
        </div>

        <div className="flex items-center gap-2.5 font-mono tabular-nums">
          <span>
            Page {safePage} of {totalPages} ({processedEntries.length}{' '}
            {processedEntries.length === 1 ? 'order' : 'orders'})
          </span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#283549] bg-[#0B0F17] p-1 text-slate-300 hover:border-sky-500/40 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[#283549] bg-[#0B0F17] p-1 text-slate-300 hover:border-sky-500/40 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Cell Editor Modal */}
      <FollowUpCellEditorModal
        open={Boolean(editingCell)}
        order={editingCell?.order || null}
        colorLine={editingCell?.colorLine || null}
        configItem={editingCell?.configItem || null}
        existingRecord={activeModalRecord}
        canEdit={canEditFollowUp}
        onClose={() => setEditingCell(null)}
        onSave={onSaveFollowUpRecord}
        onClear={onClearFollowUpRecord}
        onAddDestinationOption={onAddDestinationOption}
      />

      {/* Artwork Lightbox */}
      <ArtworkLightbox
        preview={artworkPreview}
        onClose={() => setArtworkPreview(null)}
      />
    </section>
  );
};
