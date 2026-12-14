import React from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  Eye,
  FilterX,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  Buyer,
  GpqUser,
  InspectionResult,
  InspectionTypeOption,
  StandaloneInspectionRecord,
} from '../../types/erp';
import { formatDateShort, formatNumber } from '../../utils/calculations';

interface InspectionModuleViewProps {
  records: StandaloneInspectionRecord[];
  buyers: Buyer[];
  users: GpqUser[];
  inspectionTypes: InspectionTypeOption[];
  isAdmin: boolean;
  onOpenNewInspection: () => void;
  onEditInspection: (record: StandaloneInspectionRecord) => void;
  onDeleteInspection: (record: StandaloneInspectionRecord) => void;
  onViewInspection: (record: StandaloneInspectionRecord) => void;
  onOpenTypeManager: () => void;
}

interface ModuleFilters {
  search: string;
  buyerId: string;
  gpqId: string;
  orderNumber: string;
  inspectionTypeId: string;
  inspectionResult: InspectionResult | '';
  inspectionDate: string;
}

const EMPTY_MODULE_FILTERS: ModuleFilters = {
  search: '',
  buyerId: '',
  gpqId: '',
  orderNumber: '',
  inspectionTypeId: '',
  inspectionResult: '',
  inspectionDate: '',
};

export const InspectionModuleView: React.FC<InspectionModuleViewProps> = ({
  records,
  buyers,
  users,
  inspectionTypes,
  isAdmin,
  onOpenNewInspection,
  onEditInspection,
  onDeleteInspection,
  onViewInspection,
  onOpenTypeManager,
}) => {
  const [filters, setFilters] = React.useState<ModuleFilters>(
    EMPTY_MODULE_FILTERS
  );

  const uniqueOrderNumbers = React.useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.orderNumber) set.add(r.orderNumber);
    }
    return Array.from(set).sort();
  }, [records]);

  const sortedTypes = React.useMemo(
    () =>
      [...inspectionTypes].sort((a, b) => a.displayOrder - b.displayOrder),
    [inspectionTypes]
  );

  const filteredRecords = React.useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return records
      .filter((r) => {
        if (filters.buyerId && r.buyerId !== filters.buyerId) return false;
        if (filters.gpqId && r.assignedGpqId !== filters.gpqId) return false;
        if (
          filters.orderNumber &&
          r.orderNumber.trim().toLowerCase() !==
            filters.orderNumber.trim().toLowerCase()
        ) {
          return false;
        }
        if (
          filters.inspectionTypeId &&
          r.inspectionTypeId !== filters.inspectionTypeId
        ) {
          return false;
        }
        if (
          filters.inspectionResult &&
          r.inspectionResult !== filters.inspectionResult
        ) {
          return false;
        }
        if (
          filters.inspectionDate &&
          r.inspectionDate !== filters.inspectionDate
        ) {
          return false;
        }
        if (q) {
          const hay = [
            r.buyerName,
            r.orderNumber,
            r.lotNumber,
            r.styleCode,
            r.styleDescription,
            r.merchandiserName,
            r.assignedGpqName,
            r.customer,
            r.inspectionTypeName,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        `${b.inspectionDate}::${b.createdAt}`.localeCompare(
          `${a.inspectionDate}::${a.createdAt}`
        )
      );
  }, [records, filters]);

  const stats = React.useMemo(() => {
    let passCount = 0;
    let failCount = 0;
    let pendingCount = 0;
    const uniqueLots = new Set<string>();

    for (const r of filteredRecords) {
      uniqueLots.add(
        `${r.buyerId}::${r.orderNumber.toLowerCase()}::${r.lotNumber.toLowerCase()}`
      );
      if (r.inspectionResult === 'PASS') passCount += 1;
      else if (r.inspectionResult === 'FAIL') failCount += 1;
      else pendingCount += 1;
    }

    return {
      total: filteredRecords.length,
      uniqueLots: uniqueLots.size,
      passCount,
      failCount,
      pendingCount,
    };
  }, [filteredRecords]);

  const hasActiveFilters = Object.values(filters).some((v) => v !== '');

  const renderResultBadge = (res: InspectionResult) => {
    if (res === 'PASS') {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-950/30 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          PASS
        </span>
      );
    }
    if (res === 'FAIL') {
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

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            Inspection Entry &amp; Records
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Standalone order &amp; quality inspection ledger for inspection-only buyers — automatically syncs with Dashboard 01 inspection tiles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenTypeManager}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#131A26] px-3.5 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/40 hover:text-sky-300 whitespace-nowrap"
          >
            <Settings2 className="h-4 w-4 text-sky-400" />
            <span>
              {isAdmin ? 'Manage Inspection Types' : 'Inspection Types'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNewInspection}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-semibold tracking-wide text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>NEW INSPECTION ENTRY</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
          <div className="text-xs font-medium text-slate-400">
            Inspection Records
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {formatNumber(stats.total)}
          </div>
        </div>
        <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
          <div className="text-xs font-medium text-slate-400">
            Unique Order / Lots
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-sky-400 tabular-nums">
            {formatNumber(stats.uniqueLots)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-[#131A26] p-4">
          <div className="text-xs font-medium text-slate-400">Pass</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {formatNumber(stats.passCount)}
          </div>
        </div>
        <div className="rounded-xl border border-red-500/25 bg-[#131A26] p-4">
          <div className="text-xs font-medium text-slate-400">Fail</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-red-400 tabular-nums">
            {formatNumber(stats.failCount)}
          </div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-[#131A26] p-4">
          <div className="text-xs font-medium text-slate-400">Pending</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {formatNumber(stats.pendingCount)}
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Search className="h-3.5 w-3.5 text-sky-400" />
            <span>Search &amp; Multi-Criteria Inspection Filters</span>
            <span className="font-normal text-slate-400 tabular-nums">
              · Showing {filteredRecords.length} of {records.length} records
            </span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_MODULE_FILTERS)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#172131] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
            >
              <FilterX className="h-3.5 w-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Search
            </label>
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                setFilters((p) => ({ ...p, search: e.target.value }))
              }
              placeholder="Order, Lot, Style, Merch..."
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Buyer
            </label>
            <select
              value={filters.buyerId}
              onChange={(e) =>
                setFilters((p) => ({ ...p, buyerId: e.target.value }))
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
              GPQ Member
            </label>
            <select
              value={filters.gpqId}
              onChange={(e) =>
                setFilters((p) => ({ ...p, gpqId: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All GPQ</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Order Number
            </label>
            <select
              value={filters.orderNumber}
              onChange={(e) =>
                setFilters((p) => ({ ...p, orderNumber: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Orders</option>
              {uniqueOrderNumbers.map((ord) => (
                <option key={ord} value={ord}>
                  {ord}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Inspection Type
            </label>
            <select
              value={filters.inspectionTypeId}
              onChange={(e) =>
                setFilters((p) => ({ ...p, inspectionTypeId: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Types</option>
              {sortedTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Inspection Result
            </label>
            <select
              value={filters.inspectionResult}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  inspectionResult: e.target.value as InspectionResult | '',
                }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="">All Results</option>
              <option value="PASS">Pass</option>
              <option value="FAIL">Fail</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Inspection Date
            </label>
            <input
              type="date"
              value={filters.inspectionDate}
              onChange={(e) =>
                setFilters((p) => ({ ...p, inspectionDate: e.target.value }))
              }
              className="w-full rounded-lg border border-[#263244] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Excel-Style Center-Aligned 14-Column Inspection Ledger */}
      <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232E40] bg-[#161F2E] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="h-4 w-4 text-sky-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Standalone Inspection Ledger
              </h3>
              <p className="text-xs text-slate-400">
                Repeated inspection attempts remain preserved as audit history; latest result per Order + Lot + Inspection Type updates Dashboard 01
              </p>
            </div>
          </div>
          <div className="font-mono text-xs text-slate-300 tabular-nums">
            {filteredRecords.length} entries
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-center text-xs">
            <thead>
              <tr className="border-b border-[#232E40] bg-[#0F1520] text-slate-300">
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Buyer
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Order Number
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Lot Number
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Style Code
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Style Description
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Merchandiser
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Assigned GPQ
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Inspection Type
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Inspection Date
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Inspection Result
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Total Order Qty
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Total Shipped Qty
                </th>
                <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                  Ship Date (Revised)
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={14}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    {records.length === 0
                      ? 'No inspection records logged yet. Click NEW INSPECTION ENTRY to record your first inspection-only order.'
                      : 'No inspection records match your current search or filters.'}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="transition-colors hover:bg-[#192334]"
                  >
                    <td className="border-r border-[#1E2736] px-3 py-2.5 text-slate-200 whitespace-nowrap">
                      {rec.buyerName}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono font-semibold text-sky-400 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewInspection(rec)}
                        className="hover:underline"
                      >
                        {rec.orderNumber}
                      </button>
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono text-slate-200 whitespace-nowrap">
                      {rec.lotNumber}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono text-slate-300 whitespace-nowrap">
                      {rec.styleCode}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 text-slate-300 max-w-[220px] truncate">
                      {rec.styleDescription}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 text-slate-300 whitespace-nowrap">
                      {rec.merchandiserName}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 text-slate-200 whitespace-nowrap">
                      {rec.assignedGpqName}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 text-slate-200 whitespace-nowrap">
                      {rec.inspectionTypeName}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {formatDateShort(rec.inspectionDate)}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 whitespace-nowrap">
                      {renderResultBadge(rec.inspectionResult)}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono text-slate-100 tabular-nums whitespace-nowrap">
                      {formatNumber(rec.totalOrderQty)}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatNumber(rec.totalShippedQty)}
                    </td>
                    <td className="border-r border-[#1E2736] px-3 py-2.5 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {formatDateShort(rec.shipDateRevised)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewInspection(rec)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#283549] bg-[#0E141F] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
                          title="View full details"
                        >
                          <Eye className="h-3 w-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditInspection(rec)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#283549] bg-[#0E141F] px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
                          title="Edit inspection record"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteInspection(rec)}
                          className="inline-flex items-center rounded-md border border-[#283549] bg-[#0E141F] p-1 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                          title="Delete inspection record"
                          aria-label={`Delete inspection ${rec.orderNumber} ${rec.lotNumber}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
