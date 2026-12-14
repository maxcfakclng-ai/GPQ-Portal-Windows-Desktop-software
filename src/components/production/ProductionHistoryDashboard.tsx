import React from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FilePlus2,
  Filter,
  History,
  Layers,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  GpqUser,
  PortalDatabase,
  ProductionHistoryRecord,
} from '../../types/erp';
import { formatDateShort, formatNumber } from '../../utils/calculations';
import {
  computeProductionHistoryAnalytics,
  DEFAULT_PRODUCTION_HISTORY_FILTERS,
  formatPercentOrNA,
  ProductionHistoryFilterState,
} from '../../utils/productionHistoryEngine';

interface ProductionHistoryDashboardProps {
  db: PortalDatabase;
  activeUser: GpqUser;
  onOpenClosingReport: (params: {
    buyerId?: string;
    orderId?: string;
    lotId?: string;
    editingRecord?: ProductionHistoryRecord | null;
  }) => void;
  onOpenLotManager: (orderId?: string) => void;
}

type TableSortKey =
  | 'productionClosingDate'
  | 'buyerName'
  | 'orderNumber'
  | 'lotNumber'
  | 'cuttingQty'
  | 'output'
  | 'totalRejection'
  | 'rejectionPct'
  | 'shippedQty'
  | 'leftoverQty';

interface GroupedBarChartProps {
  title: string;
  subtitle: string;
  items: Array<{
    key: string;
    label: string;
    sublabel?: string;
    primaryLabel: string;
    primaryValue: number;
    primaryColor: string;
    secondaryLabel?: string;
    secondaryValue?: number;
    secondaryColor?: string;
    extraTag?: string;
  }>;
  emptyText?: string;
}

const CategoryBarChartCard: React.FC<GroupedBarChartProps> = ({
  title,
  subtitle,
  items,
  emptyText = 'No production closing records match active filters.',
}) => {
  const maxVal = React.useMemo(() => {
    let max = 0;
    for (const it of items) {
      max = Math.max(
        max,
        Math.abs(it.primaryValue),
        Math.abs(it.secondaryValue ?? 0)
      );
    }
    return max > 0 ? max : 1;
  }, [items]);

  const hasSecondary = items.some((i) => i.secondaryLabel !== undefined);
  const firstItem = items[0];

  return (
    <section className="flex flex-col rounded-xl border border-[#232E40] bg-[#131A26] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1E2736] pb-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-100">{title}</h3>
          <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>
        </div>
        {firstItem && (
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-xs"
                style={{ backgroundColor: firstItem.primaryColor }}
              />
              <span>{firstItem.primaryLabel}</span>
            </span>
            {hasSecondary && firstItem.secondaryLabel && (
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-xs"
                  style={{ backgroundColor: firstItem.secondaryColor }}
                />
                <span>{firstItem.secondaryLabel}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-center text-xs text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
          {items.slice(0, 12).map((item) => {
            const w1 = Math.min(
              100,
              Math.max(2, (Math.abs(item.primaryValue) / maxVal) * 100)
            );
            const w2 =
              item.secondaryValue !== undefined
                ? Math.min(
                    100,
                    Math.max(
                      item.secondaryValue === 0 ? 0 : 2,
                      (Math.abs(item.secondaryValue) / maxVal) * 100
                    )
                  )
                : 0;
            const isNegativePrimary = item.primaryValue < 0;

            return (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0 truncate font-medium text-slate-200">
                    {item.label}
                    {item.sublabel && (
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                        {item.sublabel}
                      </span>
                    )}
                  </div>
                  <div className="shrink-0 font-mono text-[10px] tabular-nums text-slate-300">
                    <span
                      className={
                        isNegativePrimary ? 'text-amber-300 font-semibold' : ''
                      }
                    >
                      {formatNumber(item.primaryValue)}
                    </span>
                    {item.secondaryValue !== undefined && (
                      <span className="text-slate-400">
                        {' '}
                        / {formatNumber(item.secondaryValue)}
                      </span>
                    )}
                    {item.extraTag && (
                      <span className="ml-1.5 text-sky-300">
                        ({item.extraTag})
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.primaryValue === 0 ? 0 : w1}%`,
                        backgroundColor: isNegativePrimary
                          ? '#F59E0B'
                          : item.primaryColor,
                      }}
                    />
                  </div>
                  {item.secondaryValue !== undefined && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${w2}%`,
                          backgroundColor: item.secondaryColor || '#F43F5E',
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export const ProductionHistoryDashboard: React.FC<
  ProductionHistoryDashboardProps
> = ({ db, activeUser, onOpenClosingReport, onOpenLotManager }) => {
  const [filters, setFilters] = React.useState<ProductionHistoryFilterState>(
    DEFAULT_PRODUCTION_HISTORY_FILTERS
  );
  const [sortKey, setSortKey] = React.useState<TableSortKey>(
    'productionClosingDate'
  );
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = React.useState(25);
  const [page, setPage] = React.useState(1);

  const analytics = React.useMemo(
    () => computeProductionHistoryAnalytics(db, filters),
    [db, filters]
  );

  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    for (const r of db.productionHistoryRecords || []) {
      const y = (r.productionClosingDate || r.entryDate || '').slice(0, 4);
      if (y) years.add(y);
    }
    if (years.size === 0) years.add(new Date().getFullYear().toString());
    return Array.from(years).sort().reverse();
  }, [db.productionHistoryRecords]);

  const productGroups = React.useMemo(() => {
    const set = new Set<string>();
    for (const o of db.orders) {
      if (o.productGroup) set.add(o.productGroup);
    }
    return Array.from(set).sort();
  }, [db.orders]);

  const merchandisers = React.useMemo(() => {
    const set = new Set<string>();
    for (const o of db.orders) {
      if (o.merchandiserName) set.add(o.merchandiserName);
    }
    return Array.from(set).sort();
  }, [db.orders]);

  const sortedRecords = React.useMemo(() => {
    const arr = [...analytics.filteredRecords];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'buyerName':
          cmp = a.buyerName.localeCompare(b.buyerName);
          break;
        case 'orderNumber':
          cmp = a.orderNumber.localeCompare(b.orderNumber);
          break;
        case 'lotNumber':
          cmp = a.lotNumber.localeCompare(b.lotNumber);
          break;
        case 'cuttingQty':
          cmp = a.inputs.cuttingQty - b.inputs.cuttingQty;
          break;
        case 'output':
          cmp = a.inputs.output - b.inputs.output;
          break;
        case 'totalRejection':
          cmp = a.calculated.totalRejection - b.calculated.totalRejection;
          break;
        case 'rejectionPct':
          cmp =
            (a.calculated.rejectionPct ?? -1) -
            (b.calculated.rejectionPct ?? -1);
          break;
        case 'shippedQty':
          cmp = a.inputs.shippedQty - b.inputs.shippedQty;
          break;
        case 'leftoverQty':
          cmp = a.calculated.leftoverQty - b.calculated.leftoverQty;
          break;
        case 'productionClosingDate':
        default:
          cmp = (a.productionClosingDate || '').localeCompare(
            b.productionClosingDate || ''
          );
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [analytics.filteredRecords, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, safePage, pageSize]);

  React.useEffect(() => {
    setPage(1);
  }, [filters, pageSize]);

  const toggleSort = (key: TableSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const s = analytics.summary;

  const summaryCards: Array<{
    sl: string;
    label: string;
    value: string;
    tone?: 'default' | 'positive' | 'warn' | 'negative';
    sub?: string;
  }> = [
    {
      sl: '01',
      label: 'Cutting Qty',
      value: formatNumber(s.cuttingQty),
    },
    {
      sl: '02',
      label: 'Cutting Rejection',
      value: formatNumber(s.cuttingRejection),
      tone: s.cuttingRejection > 0 ? 'warn' : 'default',
    },
    {
      sl: '03',
      label: 'Panel Rejection %',
      value: formatPercentOrNA(s.panelRejectionPct),
      tone:
        s.panelRejectionPct !== null && s.panelRejectionPct > 3
          ? 'warn'
          : 'default',
    },
    {
      sl: '04',
      label: 'Total Input',
      value: formatNumber(s.totalInput),
    },
    {
      sl: '05',
      label: 'Output',
      value: formatNumber(s.output),
    },
    {
      sl: '06',
      label: 'Sample & Test',
      value: formatNumber(s.sampleAndTest),
    },
    {
      sl: '07',
      label: 'Incomplete Rejection',
      value: formatNumber(s.incompleteRejection),
    },
    {
      sl: '08',
      label: 'Complete GMTS Rejection',
      value: formatNumber(s.completeGmtsRejection),
    },
    {
      sl: '09',
      label: 'Total Rejection',
      value: formatNumber(s.totalRejection),
      tone: s.totalRejection > 0 ? 'warn' : 'default',
    },
    {
      sl: '10',
      label: 'Rejection %',
      value: formatPercentOrNA(s.rejectionPct),
      tone: s.rejectionPct !== null && s.rejectionPct > 3 ? 'warn' : 'default',
    },
    {
      sl: '11',
      label: 'Line WIP',
      value: formatNumber(s.lineWip),
      tone: s.lineWip < 0 ? 'negative' : 'default',
      sub:
        s.negativeWipCount > 0
          ? `${s.negativeWipCount} negative lot(s)`
          : undefined,
    },
    {
      sl: '12',
      label: 'Finishing Received',
      value: formatNumber(s.finishingReceived),
    },
    {
      sl: '13',
      label: 'Packed (Pcs)',
      value: formatNumber(s.packedPcs),
    },
    {
      sl: '14',
      label: 'Shipped Qty',
      value: formatNumber(s.shippedQty),
      tone: 'positive',
    },
    {
      sl: '15',
      label: '+/- Shipped %',
      value: formatPercentOrNA(s.shippedVariancePct, true),
      tone:
        s.shippedVariancePct === null
          ? 'default'
          : s.shippedVariancePct >= 0
          ? 'positive'
          : 'warn',
      sub: `vs ${formatNumber(s.totalOrderQty)} Ord Qty`,
    },
    {
      sl: '16',
      label: 'Finishing Rejection',
      value: formatNumber(s.finishingRejection),
    },
    {
      sl: '17',
      label: 'Others Sample',
      value: formatNumber(s.othersSample),
    },
    {
      sl: '18',
      label: 'Leftover Qty',
      value: formatNumber(s.leftoverQty),
      tone: s.leftoverQty < 0 ? 'negative' : 'positive',
      sub:
        s.negativeLeftoverCount > 0
          ? `${s.negativeLeftoverCount} negative lot(s)`
          : undefined,
    },
  ];

  const hasActiveFilters = Object.entries(filters).some(
    ([k, v]) => (k === 'closureStatus' ? v !== 'ALL' : Boolean(v))
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            04. Production History & Order Closing Dashboard
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Lot-wise production reconciliation, rejection percentages, WIP, shipment variance, and leftover tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenLotManager()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#131A26] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Manage / Split Lots</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenClosingReport({})}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Closing Report</span>
          </button>
        </div>
      </div>

      {/* Multi-Filter Bar */}
      <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Filter className="h-3.5 w-3.5 text-sky-400" />
            <span>Multi-Dimensional Production Filters</span>
            <span className="font-mono text-[11px] font-normal text-slate-400">
              · {s.recordCount} closing {s.recordCount === 1 ? 'report' : 'reports'} across{' '}
              {s.uniqueOrderCount} unique {s.uniqueOrderCount === 1 ? 'order' : 'orders'} (Order Qty:{' '}
              {formatNumber(s.totalOrderQty)} pcs)
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_PRODUCTION_HISTORY_FILTERS)}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Closing Date From
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((f) => ({ ...f, dateFrom: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Closing Date To
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters((f) => ({ ...f, dateTo: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Month
            </label>
            <select
              value={filters.month}
              onChange={(e) =>
                setFilters((f) => ({ ...f, month: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Months</option>
              {[
                'January',
                'February',
                'March',
                'April',
                'May',
                'June',
                'July',
                'August',
                'September',
                'October',
                'November',
                'December',
              ].map((mName, idx) => (
                <option key={mName} value={String(idx + 1)}>
                  {mName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Year
            </label>
            <select
              value={filters.year}
              onChange={(e) =>
                setFilters((f) => ({ ...f, year: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Buyer
            </label>
            <select
              value={filters.buyerId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, buyerId: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Buyers</option>
              {db.buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.buyerName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Order No
            </label>
            <input
              type="text"
              value={filters.orderNumber}
              onChange={(e) =>
                setFilters((f) => ({ ...f, orderNumber: e.target.value }))
              }
              placeholder="Filter Order No..."
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Style Code
            </label>
            <input
              type="text"
              value={filters.styleCode}
              onChange={(e) =>
                setFilters((f) => ({ ...f, styleCode: e.target.value }))
              }
              placeholder="Filter Style Code..."
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Lot Number
            </label>
            <input
              type="text"
              value={filters.lotNumber}
              onChange={(e) =>
                setFilters((f) => ({ ...f, lotNumber: e.target.value }))
              }
              placeholder="e.g. LOT-01"
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Product Group
            </label>
            <select
              value={filters.productGroup}
              onChange={(e) =>
                setFilters((f) => ({ ...f, productGroup: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Groups</option>
              {productGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Merchandiser
            </label>
            <select
              value={filters.merchandiserName}
              onChange={(e) =>
                setFilters((f) => ({ ...f, merchandiserName: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Merchandisers</option>
              {merchandisers.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              GPQ Team Member
            </label>
            <select
              value={filters.gpqUserId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, gpqUserId: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All GPQ Members</option>
              {db.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Shipped / Closed Status
            </label>
            <select
              value={filters.closureStatus}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  closureStatus: e.target
                    .value as ProductionHistoryFilterState['closureStatus'],
                }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="SHIPPED_CLOSED">Shipped / Closed Lots</option>
              <option value="ON_PROCESS">On-Process Lots</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Lot Ship Date From
            </label>
            <input
              type="date"
              value={filters.lotShipDateFrom || ''}
              onChange={(e) =>
                setFilters((f) => ({ ...f, lotShipDateFrom: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Lot Ship Date To
            </label>
            <input
              type="date"
              value={filters.lotShipDateTo || ''}
              onChange={(e) =>
                setFilters((f) => ({ ...f, lotShipDateTo: e.target.value }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-medium text-slate-400">
              Final Insp. Date
            </label>
            <input
              type="date"
              value={filters.finalInspectionDate || ''}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  finalInspectionDate: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Pending Closing Reports Banner for Final-Inspected Closed Lots */}
      {analytics.closedLotsWithoutReport.length > 0 && (
        <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-emerald-200">
              <ClipboardCheck className="h-4 w-4 text-emerald-400" />
              <span>
                <span className="font-mono font-bold">
                  {analytics.closedLotsWithoutReport.length}
                </span>{' '}
                Shipped / Closed {analytics.closedLotsWithoutReport.length === 1 ? 'lot has' : 'lots have'} completed Final Inspection without an Order Closing Report yet.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {analytics.closedLotsWithoutReport.slice(0, 4).map((lot) => (
                <button
                  key={lot.id}
                  type="button"
                  onClick={() =>
                    onOpenClosingReport({
                      buyerId: lot.buyerId,
                      orderId: lot.orderId,
                      lotId: lot.id,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-[#0B1514] px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <FilePlus2 className="h-3 w-3" />
                  <span>
                    {lot.orderNumber} ({lot.lotNumber})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 18 Production Summary Cards (Exact Sequence 01..18) */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            18 Production Summary Metrics (Aggregated Numerators & Denominators)
          </h3>
          <span className="font-mono text-[11px] text-slate-400">
            Unique Order Qty: {formatNumber(s.totalOrderQty)} pcs · Lot Qty:{' '}
            {formatNumber(s.totalLotQty)} pcs
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {summaryCards.map((card) => {
            const borderTone =
              card.tone === 'negative'
                ? 'border-amber-500/45 bg-amber-950/15'
                : card.tone === 'warn'
                ? 'border-amber-500/30 bg-[#131A26]'
                : card.tone === 'positive'
                ? 'border-emerald-500/30 bg-[#131A26]'
                : 'border-[#232E40] bg-[#131A26]';
            const valueColor =
              card.tone === 'negative' || card.tone === 'warn'
                ? 'text-amber-300'
                : card.tone === 'positive'
                ? 'text-emerald-400'
                : 'text-slate-100';

            return (
              <div
                key={card.sl}
                className={`rounded-xl border px-3.5 py-3 ${borderTone}`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400">
                  <span className="truncate font-medium">{card.label}</span>
                  <span className="font-mono text-[10px] text-sky-400">
                    #{card.sl}
                  </span>
                </div>
                <div
                  className={`mt-1.5 font-mono text-base font-bold tabular-nums ${valueColor}`}
                >
                  {card.value}
                </div>
                {card.sub && (
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {card.sub}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* All 10 Category-Wise Charts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-sky-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Category-Wise Production Analytics (10 Views)
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 1. Cutting Qty vs Cutting Rejection */}
          <CategoryBarChartCard
            title="01. Cutting Qty vs Cutting Rejection"
            subtitle="Buyer-wise cut quantity compared against cutting panel rejection"
            items={analytics.byBuyer.map((b) => ({
              key: b.buyerId,
              label: b.buyerName,
              primaryLabel: 'Cutting Qty',
              primaryValue: b.cuttingQty,
              primaryColor: '#38BDF8',
              secondaryLabel: 'Cutting Rej',
              secondaryValue: b.cuttingRejection,
              secondaryColor: '#F59E0B',
              extraTag: formatPercentOrNA(b.panelRejectionPct),
            }))}
          />

          {/* 2. Total Input vs Output */}
          <CategoryBarChartCard
            title="02. Total Input vs Output"
            subtitle="Buyer-wise line feeding input compared against sewing output"
            items={analytics.byBuyer.map((b) => ({
              key: b.buyerId,
              label: b.buyerName,
              primaryLabel: 'Total Input',
              primaryValue: b.totalInput,
              primaryColor: '#818CF8',
              secondaryLabel: 'Output',
              secondaryValue: b.output,
              secondaryColor: '#10B981',
              extraTag: `WIP ${formatNumber(b.lineWip)}`,
            }))}
          />

          {/* 3. Incomplete Rejection vs Complete GMTS Rejection */}
          <CategoryBarChartCard
            title="03. Incomplete Rejection vs Complete GMTS Rejection"
            subtitle="Rejection split across semi-finished vs complete garment defects"
            items={analytics.byBuyer.map((b) => ({
              key: b.buyerId,
              label: b.buyerName,
              primaryLabel: 'Incomplete Rej',
              primaryValue: b.incompleteRejection,
              primaryColor: '#F59E0B',
              secondaryLabel: 'Complete GMTS Rej',
              secondaryValue: b.completeGmtsRejection,
              secondaryColor: '#EF4444',
            }))}
          />

          {/* 4. Buyer-Wise Total Rejection */}
          <CategoryBarChartCard
            title="04. Buyer-Wise Total Rejection"
            subtitle="Aggregated total rejection pcs ranked highest to lowest"
            items={analytics.byBuyer
              .slice()
              .sort((a, b) => b.totalRejection - a.totalRejection)
              .map((b) => ({
                key: b.buyerId,
                label: b.buyerName,
                primaryLabel: 'Total Rejection',
                primaryValue: b.totalRejection,
                primaryColor: '#F43F5E',
              }))}
          />

          {/* 5. Buyer-Wise Rejection % */}
          <section className="flex flex-col rounded-xl border border-[#232E40] bg-[#131A26] p-4">
            <div className="border-b border-[#1E2736] pb-3">
              <h3 className="text-xs font-semibold text-slate-100">
                05. Buyer-Wise Rejection %
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Computed from aggregated (Buyer Total Rejection / Buyer Output) × 100
              </p>
            </div>
            {analytics.byBuyer.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                No production closing records match active filters.
              </div>
            ) : (
              <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
                {analytics.byBuyer
                  .slice()
                  .sort(
                    (a, b) => (b.rejectionPct ?? -1) - (a.rejectionPct ?? -1)
                  )
                  .map((b) => {
                    const pct = b.rejectionPct ?? 0;
                    const barW = Math.min(100, Math.max(pct > 0 ? 4 : 0, pct * 12));
                    return (
                      <div key={b.buyerId} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="truncate font-medium text-slate-200">
                            {b.buyerName}
                          </span>
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              b.rejectionPct !== null && b.rejectionPct > 3
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          >
                            {formatPercentOrNA(b.rejectionPct)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${barW}%`,
                              backgroundColor:
                                pct > 3 ? '#F59E0B' : '#10B981',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {/* 6. Buyer-Wise Finishing Received vs Packed Qty */}
          <CategoryBarChartCard
            title="06. Buyer-Wise Finishing Received vs Packed Qty"
            subtitle="Finishing intake compared with export-packed garment pcs"
            items={analytics.byBuyer.map((b) => ({
              key: b.buyerId,
              label: b.buyerName,
              primaryLabel: 'Finishing Received',
              primaryValue: b.finishingReceived,
              primaryColor: '#2DD4BF',
              secondaryLabel: 'Packed (Pcs)',
              secondaryValue: b.packedPcs,
              secondaryColor: '#38BDF8',
            }))}
          />

          {/* 7. Buyer-Wise Shipped Qty */}
          <CategoryBarChartCard
            title="07. Buyer-Wise Shipped Qty"
            subtitle="Physical shipped quantity vs deduplicated buyer order quantity"
            items={analytics.byBuyer.map((b) => ({
              key: b.buyerId,
              label: b.buyerName,
              primaryLabel: 'Shipped Qty',
              primaryValue: b.shippedQty,
              primaryColor: '#10B981',
              secondaryLabel: 'Order Qty',
              secondaryValue: b.orderQty,
              secondaryColor: '#475569',
            }))}
          />

          {/* 8. Buyer-Wise Leftover Qty */}
          <CategoryBarChartCard
            title="08. Buyer-Wise Leftover Qty"
            subtitle="Finishing Received − Shipped + Others Sample + Finishing Rejection"
            items={analytics.byBuyer
              .slice()
              .sort((a, b) => b.leftoverQty - a.leftoverQty)
              .map((b) => ({
                key: b.buyerId,
                label: b.buyerName,
                primaryLabel: 'Leftover Qty',
                primaryValue: b.leftoverQty,
                primaryColor: '#A78BFA',
              }))}
          />

          {/* 9. Order-Wise Production Performance */}
          <CategoryBarChartCard
            title="09. Order-Wise Production Performance"
            subtitle="Aggregated per Order across closed lots (Shipped Qty vs Order Qty)"
            items={analytics.byOrder.map((o) => ({
              key: o.orderId,
              label: `${o.orderNumber} (${o.buyerName})`,
              sublabel: `${o.lotsCount} ${o.lotsCount === 1 ? 'lot' : 'lots'}`,
              primaryLabel: 'Shipped Qty',
              primaryValue: o.shippedQty,
              primaryColor: '#10B981',
              secondaryLabel: 'Order Qty',
              secondaryValue: o.orderQty,
              secondaryColor: '#38BDF8',
              extraTag: `Rej ${formatPercentOrNA(o.rejectionPct)}`,
            }))}
          />

          {/* 10. Lot-Wise Production Performance */}
          <CategoryBarChartCard
            title="10. Lot-Wise Production Performance"
            subtitle="Individual lot closing comparison (Lot Shipped Qty vs Lot Qty)"
            items={analytics.byLot.map((l) => ({
              key: l.recordId,
              label: l.label,
              sublabel: l.buyerName,
              primaryLabel: 'Lot Shipped',
              primaryValue: l.shippedQty,
              primaryColor: '#2DD4BF',
              secondaryLabel: 'Lot Qty',
              secondaryValue: l.lotQty,
              secondaryColor: '#64748B',
              extraTag: formatPercentOrNA(l.shippedVariancePct, true),
            }))}
          />
        </div>

        {/* 11. Assigned GPQ-Wise Order & Lot Production Performance (Deduplicated Order Qty) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <CategoryBarChartCard
              title="11. Assigned GPQ-Wise Shipped vs Order Qty"
              subtitle="Deduplicated unique Order Qty & cumulative lot Shipped Qty per Assigned GPQ"
              items={analytics.byGpq.map((g) => ({
                key: g.gpqUserId,
                label: g.gpqMemberName,
                sublabel: `${g.uniqueOrdersCount} ord · ${g.lotsCount} lots`,
                primaryLabel: 'Shipped Qty',
                primaryValue: g.shippedQty,
                primaryColor: '#10B981',
                secondaryLabel: 'Distinct Order Qty',
                secondaryValue: g.orderQty,
                secondaryColor: '#38BDF8',
                extraTag: `Rej ${formatPercentOrNA(g.rejectionPct)}`,
              }))}
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26] lg:col-span-7">
            <div className="border-b border-[#1E2736] bg-[#161F2E] px-4 py-3">
              <h3 className="text-xs font-semibold text-slate-100">
                Assigned GPQ-Wise Order & Lot Closing Summary
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Distinct Order Counts & Quantities (never double-counted across multi-lot orders)
              </p>
            </div>
            {analytics.byGpq.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                No Assigned GPQ closing records match active filters.
              </div>
            ) : (
              <div className="max-h-72 overflow-auto [scrollbar-width:thin]">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 bg-[#0F1520] text-slate-300">
                    <tr className="border-b border-[#232E40]">
                      <th className="px-3 py-2 font-semibold whitespace-nowrap">
                        Assigned GPQ
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Orders
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Order Qty
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Lots
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Lot Qty
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Output
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Rej %
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Shipped
                      </th>
                      <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                        Leftover
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2736]">
                    {analytics.byGpq.map((g) => (
                      <tr key={g.gpqUserId} className="hover:bg-[#192334]">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className="font-medium text-slate-100">
                            {g.gpqMemberName}
                          </span>
                          <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                            {g.employeeId}
                          </span>
                          {g.status === 'Inactive' && (
                            <span className="ml-1 font-mono text-[10px] text-amber-400">
                              [Inactive]
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-sky-300 tabular-nums">
                          {formatNumber(g.uniqueOrdersCount)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-100 tabular-nums">
                          {formatNumber(g.orderQty)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300 tabular-nums">
                          {formatNumber(g.lotsCount)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300 tabular-nums">
                          {formatNumber(g.lotQty)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-200 tabular-nums">
                          {formatNumber(g.output)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-amber-300 tabular-nums">
                          {formatPercentOrNA(g.rejectionPct)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                          {formatNumber(g.shippedQty)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-200 tabular-nums">
                          {formatNumber(g.leftoverQty)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </section>

      {/* Excel-Style Detailed Production History Table (All 25+ Columns) */}
      <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
        <div className="flex flex-col gap-2.5 border-b border-[#232E40] bg-[#161F2E] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Detailed Production History & Order Closing Register
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Showing {sortedRecords.length} active lot closing{' '}
              {sortedRecords.length === 1 ? 'report' : 'reports'} · Click Rev / Edit to revise with full audit trail
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={filters.searchQuery}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, searchQuery: e.target.value }))
                }
                placeholder="Search register..."
                className="w-48 rounded-lg border border-[#283549] bg-[#0B0F17] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
        </div>

        {pagedRecords.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-400">
            No Production History records match the active filter criteria. Click{' '}
            <span className="font-semibold text-sky-400">+ New Closing Report</span>{' '}
            to record a lot closing report.
          </div>
        ) : (
          <div className="overflow-x-auto [scrollbar-width:thin]">
            <table className="w-max min-w-full border-separate border-spacing-0 text-left text-[11px]">
              <thead className="sticky top-0 z-10 bg-[#0F1520] text-slate-200">
                <tr>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('buyerName')}
                      className="inline-flex items-center gap-1 hover:text-sky-300"
                    >
                      <span>Buyer Name</span>
                      <ArrowUpDown className="h-3 w-3 text-slate-500" />
                    </button>
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('orderNumber')}
                      className="inline-flex items-center gap-1 hover:text-sky-300"
                    >
                      <span>Order No</span>
                      <ArrowUpDown className="h-3 w-3 text-slate-500" />
                    </button>
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    Style Code
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    Style Name / Description
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('lotNumber')}
                      className="inline-flex items-center gap-1 hover:text-sky-300"
                    >
                      <span>Lot No</span>
                      <ArrowUpDown className="h-3 w-3 text-slate-500" />
                    </button>
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    Order / Lot Qty
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    Final Insp. Date
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('productionClosingDate')}
                      className="inline-flex items-center gap-1 hover:text-sky-300"
                    >
                      <span>Closing Date</span>
                      <ArrowUpDown className="h-3 w-3 text-slate-500" />
                    </button>
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    01. Cutting Qty
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    02. Cut Rej
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    03. Panel Rej %
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    04. Total Input
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    05. Output
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    06. Sample & Test
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    07. Inc Rej
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    08. Complete Rej
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    09. Total Rej
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    10. Rejection %
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    11. Line WIP
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    12. Fin Received
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    13. Packed
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    14. Shipped Qty
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    15. +/- Shipped %
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    16. Fin Rej
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    17. Others Sample
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    18. Leftover Qty
                  </th>
                  <th className="border-b border-r border-[#232E40] px-3 py-2.5 font-semibold whitespace-nowrap">
                    Entered By
                  </th>
                  <th className="border-b border-[#232E40] px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#1E2736] bg-[#0B0F17]">
                {pagedRecords.map((rec) => {
                  const negWip = rec.calculated.lineWip < 0;
                  const negLeftover = rec.calculated.leftoverQty < 0;
                  return (
                    <tr key={rec.id} className="hover:bg-[#111928]">
                      <td className="border-r border-[#1E2736] px-3 py-2 font-medium text-slate-200 whitespace-nowrap">
                        {rec.buyerName}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono font-semibold text-sky-400 whitespace-nowrap">
                        {rec.orderNumber}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono text-slate-300 whitespace-nowrap">
                        {rec.styleCode}
                      </td>
                      <td
                        className="max-w-[200px] truncate border-r border-[#1E2736] px-3 py-2 text-slate-300"
                        title={rec.styleDescription}
                      >
                        {rec.styleDescription}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono font-semibold text-emerald-300 whitespace-nowrap">
                        {rec.lotNumber}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {formatNumber(rec.orderQty)} /{' '}
                        <span className="text-sky-300">
                          {formatNumber(rec.lotQty)}
                        </span>
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono text-slate-300 whitespace-nowrap">
                        {formatDateShort(rec.finalInspectionDate)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 font-mono text-slate-200 whitespace-nowrap">
                        {formatDateShort(rec.productionClosingDate)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.cuttingQty)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.cuttingRejection)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatPercentOrNA(rec.calculated.panelRejectionPct)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.totalInput)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.output)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.sampleAndTest)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.incompleteRejection)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.completeGmtsRejection)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono font-semibold tabular-nums text-amber-300">
                        {formatNumber(rec.calculated.totalRejection)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatPercentOrNA(rec.calculated.rejectionPct)}
                      </td>
                      <td
                        className={`border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums ${
                          negWip
                            ? 'bg-amber-950/20 font-semibold text-amber-300'
                            : 'text-slate-200'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {negWip && <AlertTriangle className="h-3 w-3" />}
                          <span>{formatNumber(rec.calculated.lineWip)}</span>
                        </span>
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.finishingReceived)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.packedPcs)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono font-semibold tabular-nums text-emerald-400">
                        {formatNumber(rec.inputs.shippedQty)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatPercentOrNA(
                          rec.calculated.shippedVariancePct,
                          true
                        )}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.finishingRejection)}
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                        {formatNumber(rec.inputs.othersSample)}
                      </td>
                      <td
                        className={`border-r border-[#1E2736] px-3 py-2 text-right font-mono tabular-nums ${
                          negLeftover
                            ? 'bg-amber-950/20 font-semibold text-amber-300'
                            : 'text-slate-200'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {negLeftover && <AlertTriangle className="h-3 w-3" />}
                          <span>{formatNumber(rec.calculated.leftoverQty)}</span>
                        </span>
                      </td>
                      <td className="border-r border-[#1E2736] px-3 py-2 text-slate-300 whitespace-nowrap">
                        <div>{rec.enteredByName}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {formatDateShort(rec.entryDate)}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenClosingReport({
                              buyerId: rec.buyerId,
                              orderId: rec.orderId,
                              lotId: rec.lotId,
                              editingRecord: rec,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/25"
                        >
                          <History className="h-3 w-3" />
                          <span>
                            {activeUser.role === 'ADMIN_HEAD' ||
                            rec.gpqUserId === activeUser.id
                              ? `View / Edit (Rev #${rec.revisionNumber})`
                              : `View (Rev #${rec.revisionNumber})`}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232E40] bg-[#111824] px-4 py-2.5 text-[11px] text-slate-400">
          <span>
            Page {safePage} of {totalPages} · {sortedRecords.length} active closing{' '}
            {sortedRecords.length === 1 ? 'record' : 'records'}
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-[#283549] bg-[#0B0F17] p-1 text-slate-300 hover:border-sky-500/40 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-[#283549] bg-[#0B0F17] p-1 text-slate-300 hover:border-sky-500/40 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
