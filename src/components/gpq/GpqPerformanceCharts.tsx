import React from 'react';
import { formatNumber } from '../../utils/calculations';

const CHART_PALETTE = [
  '#38BDF8',
  '#10B981',
  '#F59E0B',
  '#818CF8',
  '#F472B6',
  '#2DD4BF',
  '#FB923C',
  '#A78BFA',
];

export interface BarDatum {
  id: string;
  label: string;
  subLabel?: string;
  value: number;
  secondaryValue?: number;
  secondaryLabel?: string;
  footnote?: string;
}

interface PersonMetricBarChartProps {
  title: string;
  subtitle: string;
  unitLabel: string;
  data: BarDatum[];
  primaryColor?: string;
  secondaryColor?: string;
  primarySeriesLabel?: string;
  secondarySeriesLabel?: string;
  barMode?: 'stacked' | 'comparison';
  emptyMessage?: string;
}

export const PersonMetricBarChart: React.FC<PersonMetricBarChartProps> = ({
  title,
  subtitle,
  unitLabel,
  data,
  primaryColor = '#38BDF8',
  secondaryColor = '#F59E0B',
  primarySeriesLabel,
  secondarySeriesLabel,
  barMode = 'stacked',
  emptyMessage = 'No records in the selected filter range.',
}) => {
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);

  const totalPrimary = data.reduce((s, d) => s + d.value, 0);
  const totalSecondary = data.reduce((s, d) => s + (d.secondaryValue || 0), 0);
  const hasSecondary = Boolean(secondarySeriesLabel);
  const headerTotal =
    hasSecondary && barMode === 'stacked'
      ? totalPrimary + totalSecondary
      : totalPrimary;
  const hasAny = totalPrimary > 0 || totalSecondary > 0;

  const sortedData = React.useMemo(() => {
    return [...data].sort((a, b) => {
      const aScore =
        hasSecondary && barMode === 'stacked'
          ? a.value + (a.secondaryValue || 0)
          : a.value;
      const bScore =
        hasSecondary && barMode === 'stacked'
          ? b.value + (b.secondaryValue || 0)
          : b.value;
      if (bScore !== aScore) return bScore - aScore;
      return (b.secondaryValue || 0) - (a.secondaryValue || 0);
    });
  }, [data, hasSecondary, barMode]);

  const maxVal = Math.max(
    1,
    ...sortedData.map((d) =>
      hasSecondary && barMode === 'stacked'
        ? d.value + (d.secondaryValue || 0)
        : Math.max(d.value, d.secondaryValue || 0)
    )
  );

  return (
    <section className="flex flex-col justify-between rounded-xl border border-[#232E40] bg-[#131A26] p-3.5">
      <div>
        <div className="flex items-start justify-between gap-2.5 border-b border-[#1E2736] pb-2.5">
          <div className="min-w-0">
            <h3 className="truncate text-[13px] font-semibold text-slate-100" title={title}>
              {title}
            </h3>
            <p className="mt-0.5 truncate text-[11px] text-slate-400" title={subtitle}>
              {subtitle}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono text-sm font-bold text-slate-100 tabular-nums">
              {formatNumber(headerTotal)}
            </div>
            <div className="text-[10px] text-slate-400">{unitLabel}</div>
          </div>
        </div>

        {primarySeriesLabel && secondarySeriesLabel && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-xs"
                style={{ backgroundColor: primaryColor }}
              />
              <span>
                {primarySeriesLabel}:{' '}
                <strong className="font-mono text-slate-200 tabular-nums">
                  {formatNumber(totalPrimary)}
                </strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-xs"
                style={{ backgroundColor: secondaryColor }}
              />
              <span>
                {secondarySeriesLabel}:{' '}
                <strong className="font-mono text-slate-200 tabular-nums">
                  {formatNumber(totalSecondary)}
                </strong>
              </span>
            </span>
          </div>
        )}
      </div>

      {!hasAny ? (
        <div className="flex h-40 flex-col items-center justify-center text-center">
          <div className="text-xs font-medium text-slate-300">No data recorded</div>
          <p className="mt-1 max-w-xs text-[11px] text-slate-500">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="mt-2.5 max-h-[214px] space-y-1.5 overflow-y-auto pr-1">
          {sortedData.map((row, idx) => {
            const sVal = row.secondaryValue || 0;
            const rowTotal =
              hasSecondary && barMode === 'stacked' ? row.value + sVal : row.value;
            const pPct = (row.value / maxVal) * 100;
            const sPct = (sVal / maxVal) * 100;
            const sharePct =
              headerTotal > 0 ? Math.round((rowTotal / headerTotal) * 100) : 0;
            const isHovered = hoveredId === row.id;
            const isMuted = rowTotal === 0 && sVal === 0;

            return (
              <div
                key={row.id}
                onMouseEnter={() => setHoveredId(row.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`rounded-md px-1.5 py-1 transition-colors ${
                  isHovered ? 'bg-[#192334]' : ''
                } ${isMuted ? 'opacity-50' : ''}`}
              >
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <div
                    className="flex min-w-0 items-baseline gap-1.5"
                    title={
                      row.subLabel ? `${row.label} (${row.subLabel})` : row.label
                    }
                  >
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate font-medium text-slate-200">
                      {row.label}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-baseline gap-1.5 font-mono tabular-nums">
                    {row.footnote && (
                      <span className="text-[10px] text-slate-400">
                        {row.footnote}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-slate-100">
                      {hasSecondary
                        ? `${formatNumber(row.value)} / ${formatNumber(sVal)}`
                        : formatNumber(row.value)}
                    </span>
                    {rowTotal > 0 && (
                      <span className="w-7 text-right text-[10px] text-slate-400">
                        {sharePct}%
                      </span>
                    )}
                  </div>
                </div>

                {hasSecondary && barMode === 'comparison' ? (
                  <div className="mt-1 space-y-0.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                      {row.value > 0 && (
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${Math.max(2, pPct)}%`,
                            backgroundColor: primaryColor,
                          }}
                        />
                      )}
                    </div>
                    {sVal > 0 && (
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${Math.max(2, sPct)}%`,
                            backgroundColor: secondaryColor,
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                    {row.value > 0 && (
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${Math.max(2, pPct)}%`,
                          backgroundColor: primaryColor,
                        }}
                      />
                    )}
                    {sVal > 0 && (
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${Math.max(2, sPct)}%`,
                          backgroundColor: secondaryColor,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export interface PieDatum {
  id: string;
  label: string;
  subLabel?: string;
  value: number;
  extraText?: string;
}

interface PersonPieChartProps {
  title: string;
  subtitle: string;
  unitLabel: string;
  centerLabel: string;
  data: PieDatum[];
  emptyMessage: string;
  summaryBanner?: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
) {
  const safeEnd =
    endAngle - startAngle >= 359.99 ? startAngle + 359.99 : endAngle;
  const largeArc = safeEnd - startAngle > 180 ? 1 : 0;

  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, safeEnd);
  const p3 = polarToCartesian(cx, cy, innerR, safeEnd);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

export const PersonPieChart: React.FC<PersonPieChartProps> = ({
  title,
  subtitle,
  unitLabel,
  centerLabel,
  data,
  emptyMessage,
  summaryBanner,
}) => {
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);

  const nonZero = React.useMemo(
    () => [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value),
    [data]
  );
  const total = nonZero.reduce((s, d) => s + d.value, 0);

  let currentAngle = 0;
  const arcs = nonZero.map((d, idx) => {
    const sweep = total > 0 ? (d.value / total) * 360 : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      ...d,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
      percentage: total > 0 ? (d.value / total) * 100 : 0,
      startAngle,
      endAngle,
    };
  });

  const activeSlice = arcs.find((a) => a.id === hoveredId) || null;

  return (
    <section className="flex flex-col justify-between rounded-xl border border-[#232E40] bg-[#131A26] p-3.5">
      <div className="flex items-start justify-between gap-2.5 border-b border-[#1E2736] pb-2.5">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-semibold text-slate-100" title={title}>
            {title}
          </h3>
          <p className="mt-0.5 truncate text-[11px] text-slate-400" title={subtitle}>
            {subtitle}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-sm font-bold text-slate-100 tabular-nums">
            {formatNumber(total)}{' '}
            <span className="font-sans text-[10px] font-normal text-slate-400">
              {unitLabel}
            </span>
          </div>
          {summaryBanner && (
            <div className="text-[10px] text-slate-400 whitespace-nowrap">
              {summaryBanner}
            </div>
          )}
        </div>
      </div>

      {nonZero.length === 0 ? (
        <div className="flex h-40 flex-col items-center justify-center text-center">
          <div className="text-xs font-medium text-slate-300">No data recorded</div>
          <p className="mt-1 max-w-xs text-[11px] text-slate-500">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
          <div className="flex shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 160 160"
              className="h-28 w-28 overflow-visible"
              role="img"
              aria-label={title}
            >
              {arcs.map((arc) => {
                const isFocused = hoveredId === arc.id;
                const isDimmed = hoveredId !== null && !isFocused;
                return (
                  <path
                    key={arc.id}
                    d={describeArcSlice(
                      80,
                      80,
                      isFocused ? 72 : 66,
                      41,
                      arc.startAngle,
                      arc.endAngle
                    )}
                    fill={arc.color}
                    fillOpacity={isDimmed ? 0.3 : 0.95}
                    stroke="#131A26"
                    strokeWidth={1.5}
                    className="cursor-pointer transition-all duration-150"
                    onMouseEnter={() => setHoveredId(arc.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  />
                );
              })}

              <text
                x="80"
                y="74"
                textAnchor="middle"
                className="fill-slate-400 text-[8.5px] font-medium"
              >
                {activeSlice
                  ? activeSlice.label.split(' ')[0]
                  : centerLabel}
              </text>
              <text
                x="80"
                y="91"
                textAnchor="middle"
                className="fill-slate-100 font-mono text-[13px] font-bold tabular-nums"
              >
                {activeSlice
                  ? `${activeSlice.percentage.toFixed(1)}%`
                  : formatNumber(total)}
              </text>
              {activeSlice && (
                <text
                  x="80"
                  y="102"
                  textAnchor="middle"
                  className="fill-sky-300 font-mono text-[8.5px] tabular-nums"
                >
                  {formatNumber(activeSlice.value)}
                </text>
              )}
            </svg>
          </div>

          <div className="max-h-[196px] w-full flex-1 space-y-1 overflow-y-auto pr-1">
            {arcs.map((slice) => (
              <div
                key={slice.id}
                onMouseEnter={() => setHoveredId(slice.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 text-[11px] transition-colors ${
                  hoveredId === slice.id
                    ? 'bg-[#192334] text-slate-100'
                    : 'bg-[#0F1520] text-slate-300'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-xs"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate font-medium" title={slice.label}>
                    {slice.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-baseline gap-1.5 font-mono tabular-nums">
                  <span className="font-semibold text-slate-100">
                    {formatNumber(slice.value)}
                  </span>
                  {slice.extraText && (
                    <span className="text-[9.5px] text-slate-500">
                      {slice.extraText}
                    </span>
                  )}
                  <span className="w-10 text-right text-[10px] text-slate-400">
                    {slice.percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
