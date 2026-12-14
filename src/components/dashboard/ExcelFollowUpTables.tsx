import React from 'react';
import {
  AlertOctagon,
  ArrowUpDown,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  ImageOff,
  Info,
  Sparkles,
} from 'lucide-react';
import {
  FailureFollowUpRow,
  FollowUpRow,
  formatDateShort,
} from '../../utils/calculations';
import { ArtworkPreviewData } from '../common/ArtworkLightbox';
import { SafeImage } from '../common/SafeImage';

export interface ReadinessFollowUpRow extends FollowUpRow {
  readinessTypeId: string;
  achievedViaBypass: boolean;
  winningPathName: string;
  matchedColors: string[];
  ruleVersion?: number;
}

interface ExcelFollowUpTablesProps {
  ppRows: ReadinessFollowUpRow[];
  finalRows: ReadinessFollowUpRow[];
  failureRows: FailureFollowUpRow[];
  onInspectOrder: (orderId: string) => void;
  onViewReadinessDetails: (orderId: string, readinessTypeId: string) => void;
  onPreviewArtwork: (preview: ArtworkPreviewData) => void;
}

type SortDir = 'asc' | 'desc';

function sortRows<T extends FollowUpRow>(
  rows: T[],
  key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color',
  dir: SortDir
): T[] {
  return [...rows].sort((a, b) => {
    const valA = a[key].toLowerCase();
    const valB = b[key].toLowerCase();
    const cmp = valA.localeCompare(valB);
    return dir === 'asc' ? cmp : -cmp;
  });
}

export const ExcelFollowUpTables: React.FC<ExcelFollowUpTablesProps> = ({
  ppRows,
  finalRows,
  failureRows,
  onInspectOrder,
  onViewReadinessDetails,
  onPreviewArtwork,
}) => {
  const [ppSort, setPpSort] = React.useState<{
    key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color';
    dir: SortDir;
  }>({ key: 'shipDateRevised', dir: 'asc' });

  const [finalSort, setFinalSort] = React.useState<{
    key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color';
    dir: SortDir;
  }>({ key: 'shipDateRevised', dir: 'asc' });

  const [failSort, setFailSort] = React.useState<{
    key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color';
    dir: SortDir;
  }>({ key: 'shipDateRevised', dir: 'asc' });

  const sortedPP = React.useMemo(
    () => sortRows(ppRows, ppSort.key, ppSort.dir),
    [ppRows, ppSort]
  );
  const sortedFinal = React.useMemo(
    () => sortRows(finalRows, finalSort.key, finalSort.dir),
    [finalRows, finalSort]
  );
  const sortedFailures = React.useMemo(
    () => sortRows(failureRows, failSort.key, failSort.dir),
    [failureRows, failSort]
  );

  const toggleSort = (
    setter: React.Dispatch<
      React.SetStateAction<{
        key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color';
        dir: SortDir;
      }>
    >,
    key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color'
  ) => {
    setter((prev) => ({
      key,
      dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  const renderArtworkCell = (row: FollowUpRow) => (
    <button
      type="button"
      onClick={() =>
        onPreviewArtwork({
          title: `${row.orderNumber} · ${row.styleCode}`,
          subtitle: row.styleDescription,
          colorName: row.color,
          imageUrl: row.artworkUrl,
        })
      }
      className="group inline-flex items-center gap-2 rounded-md border border-[#283549] bg-[#0B0F17] p-1 pr-2 text-xs text-slate-300 transition-colors hover:border-sky-500/50 hover:text-sky-300"
      title="View full artwork"
    >
      {row.artworkUrl ? (
        <SafeImage
          src={row.artworkUrl}
          alt={`${row.styleCode} ${row.color}`}
          className="h-7 w-7 rounded-xs object-cover"
          fallback={
            <span className="flex h-7 w-7 items-center justify-center rounded-xs bg-[#141C2B] text-slate-500">
              <ImageOff className="h-3.5 w-3.5" />
            </span>
          }
        />
      ) : (
        <span className="flex h-7 w-7 items-center justify-center rounded-xs bg-[#141C2B] text-slate-500">
          <ImageOff className="h-3.5 w-3.5" />
        </span>
      )}
      <Eye className="h-3 w-3 text-slate-500 group-hover:text-sky-400" />
    </button>
  );

  const renderReadinessTable = (opts: {
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    rows: ReadinessFollowUpRow[];
    sortSetter: React.Dispatch<
      React.SetStateAction<{
        key: 'orderNumber' | 'styleCode' | 'shipDateRevised' | 'color';
        dir: SortDir;
      }>
    >;
    emptyMessage: string;
  }) => (
    <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232E40] bg-[#161F2E] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          {opts.icon}
          <div>
            <h2 className="text-sm font-semibold text-slate-100">{opts.title}</h2>
            <p className="text-xs text-slate-400">{opts.subtitle}</p>
          </div>
        </div>
        <div className="font-mono text-xs text-slate-300 tabular-nums">
          {opts.rows.length} {opts.rows.length === 1 ? 'order' : 'orders'}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#232E40] bg-[#0F1520] text-slate-300">
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort(opts.sortSetter, 'orderNumber')}
                  className="inline-flex items-center gap-1.5 hover:text-sky-300"
                >
                  <span>Order No</span>
                  <ArrowUpDown className="h-3 w-3 text-slate-500" />
                </button>
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                Buyer
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort(opts.sortSetter, 'styleCode')}
                  className="inline-flex items-center gap-1.5 hover:text-sky-300"
                >
                  <span>Style Code</span>
                  <ArrowUpDown className="h-3 w-3 text-slate-500" />
                </button>
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold min-w-[200px]">
                Style Description
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort(opts.sortSetter, 'shipDateRevised')}
                  className="inline-flex items-center gap-1.5 hover:text-sky-300"
                >
                  <span>Ship Date (Revised)</span>
                  <ArrowUpDown className="h-3 w-3 text-slate-500" />
                </button>
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort(opts.sortSetter, 'color')}
                  className="inline-flex items-center gap-1.5 hover:text-sky-300"
                >
                  <span>Color / Matched</span>
                  <ArrowUpDown className="h-3 w-3 text-slate-500" />
                </button>
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                Satisfied Rule Path
              </th>
              <th className="border-r border-[#1E2736] px-4 py-2.5 font-semibold whitespace-nowrap">
                Artwork
              </th>
              <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                Readiness Details
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2736]">
            {opts.rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  {opts.emptyMessage}
                </td>
              </tr>
            ) : (
              opts.rows.map((row) => (
                <tr
                  key={row.rowKey}
                  className="transition-colors hover:bg-[#192334]"
                >
                  <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onInspectOrder(row.orderId)}
                      className="text-sky-400 hover:underline"
                    >
                      {row.orderNumber}
                    </button>
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2.5 text-slate-200 whitespace-nowrap">
                    {row.buyerName}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono text-slate-200 whitespace-nowrap">
                    {row.styleCode}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2.5 text-slate-300">
                    {row.styleDescription}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2.5 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                    {formatDateShort(row.shipDateRevised)}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2.5 font-medium text-slate-200">
                    {row.matchedColors.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-emerald-300">
                          {row.matchedColors.join(', ')}
                        </span>
                      </div>
                    ) : (
                      <span>{row.color}</span>
                    )}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2.5 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {row.achievedViaBypass && (
                        <span className="inline-flex items-center gap-1 rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                          <Sparkles className="h-2.5 w-2.5" />
                          Bypass
                        </span>
                      )}
                      <span className="text-slate-300">{row.winningPathName}</span>
                    </div>
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-1.5 whitespace-nowrap">
                    {renderArtworkCell(row)}
                  </td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onViewReadinessDetails(row.orderId, row.readinessTypeId)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[#2C3A50] bg-[#0E141F] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/50 hover:bg-[#162133]"
                    >
                      <Info className="h-3 w-3" />
                      <span>View Details</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      {/* E. Ready for PP Meeting List (Live Rule Engine Driven) */}
      {renderReadinessTable({
        title: 'Ready for PP Meeting List',
        subtitle:
          'Live evaluation of each buyer’s configurable PP Meeting rules & bypass paths',
        icon: <FileSpreadsheet className="h-4 w-4 text-sky-400" />,
        rows: sortedPP,
        sortSetter: setPpSort,
        emptyMessage:
          'No orders currently satisfy their buyer’s PP Meeting readiness rule in this filter.',
      })}

      {/* F. Ready for Final Inspection List (Live Rule Engine Driven) */}
      {renderReadinessTable({
        title: 'Ready for Final Inspection List',
        subtitle:
          'Live evaluation of each buyer’s configurable Final Inspection rules & bypass paths',
        icon: <ClipboardCheck className="h-4 w-4 text-emerald-400" />,
        rows: sortedFinal,
        sortSetter: setFinalSort,
        emptyMessage:
          'No orders currently satisfy their buyer’s Final Inspection readiness rule in this filter.',
      })}

      {/* G. Inspection Failure List (Visually Highlighted) */}
      <section className="overflow-hidden rounded-xl border border-red-500/35 bg-[#131A26]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-500/25 bg-red-950/30 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <AlertOctagon className="h-4 w-4 text-red-400" />
            <div>
              <h2 className="text-sm font-semibold text-red-200">
                Inspection Failure List
              </h2>
              <p className="text-xs text-red-300/80">
                Failed quality audits requiring immediate corrective action
              </p>
            </div>
          </div>
          <div className="font-mono text-xs font-semibold text-red-300 tabular-nums">
            {sortedFailures.length}{' '}
            {sortedFailures.length === 1 ? 'failure' : 'failures'}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#2A1D24] bg-[#161017] text-slate-300">
                <th className="border-r border-[#241B22] px-4 py-2.5 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort(setFailSort, 'orderNumber')}
                    className="inline-flex items-center gap-1.5 hover:text-red-300"
                  >
                    <span>Order No</span>
                    <ArrowUpDown className="h-3 w-3 text-slate-500" />
                  </button>
                </th>
                <th className="border-r border-[#241B22] px-4 py-2.5 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort(setFailSort, 'styleCode')}
                    className="inline-flex items-center gap-1.5 hover:text-red-300"
                  >
                    <span>Style Code</span>
                    <ArrowUpDown className="h-3 w-3 text-slate-500" />
                  </button>
                </th>
                <th className="border-r border-[#241B22] px-4 py-2.5 font-semibold min-w-[200px]">
                  Style Description
                </th>
                <th className="border-r border-[#241B22] px-4 py-2.5 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort(setFailSort, 'shipDateRevised')}
                    className="inline-flex items-center gap-1.5 hover:text-red-300"
                  >
                    <span>Ship Date (Revised)</span>
                    <ArrowUpDown className="h-3 w-3 text-slate-500" />
                  </button>
                </th>
                <th className="border-r border-[#241B22] px-4 py-2.5 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort(setFailSort, 'color')}
                    className="inline-flex items-center gap-1.5 hover:text-red-300"
                  >
                    <span>Color</span>
                    <ArrowUpDown className="h-3 w-3 text-slate-500" />
                  </button>
                </th>
                <th className="border-r border-[#241B22] px-4 py-2.5 font-semibold min-w-[240px]">
                  Fail Reason
                </th>
                <th className="px-4 py-2.5 font-semibold whitespace-nowrap">
                  Color Artwork
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-red-950/50">
              {sortedFailures.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Zero failed inspection records in current filter scope.
                  </td>
                </tr>
              ) : (
                sortedFailures.map((row) => (
                  <tr
                    key={row.rowKey}
                    className="bg-red-950/20 transition-colors hover:bg-red-950/35"
                  >
                    <td className="border-r border-red-950/40 px-4 py-2.5 font-mono font-semibold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectOrder(row.orderId)}
                        className="text-red-300 hover:underline"
                      >
                        {row.orderNumber}
                      </button>
                    </td>
                    <td className="border-r border-red-950/40 px-4 py-2.5 font-mono text-slate-200 whitespace-nowrap">
                      {row.styleCode}
                    </td>
                    <td className="border-r border-red-950/40 px-4 py-2.5 text-slate-200">
                      {row.styleDescription}
                    </td>
                    <td className="border-r border-red-950/40 px-4 py-2.5 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {formatDateShort(row.shipDateRevised)}
                    </td>
                    <td className="border-r border-red-950/40 px-4 py-2.5 font-medium text-slate-100 whitespace-nowrap">
                      {row.color}
                    </td>
                    <td className="border-r border-red-950/40 px-4 py-2.5 text-red-200">
                      <div className="flex items-start gap-2">
                        <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                        <span>
                          <strong className="font-semibold text-red-300">
                            {row.stage}:
                          </strong>{' '}
                          {row.failReason}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-1.5 whitespace-nowrap">
                      {renderArtworkCell(row)}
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
