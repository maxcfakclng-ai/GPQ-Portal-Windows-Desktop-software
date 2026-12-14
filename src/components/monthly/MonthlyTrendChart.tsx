import React from 'react';
import { formatNumber } from '../../utils/calculations';
import { MonthlyTrendPoint } from '../../utils/monthlyPerformanceEngine';

interface MonthlyTrendChartProps {
  data: MonthlyTrendPoint[];
}

type TrendSeriesKey =
  | 'inspections'
  | 'garmentsChecked'
  | 'defectsFound'
  | 'ppMeetings';

const SERIES_META: Record<
  TrendSeriesKey,
  { label: string; color: string; unit: string }
> = {
  inspections: {
    label: 'Total Inspections (Inline + Pre-Final + Final)',
    color: '#D4AF37',
    unit: 'sessions',
  },
  garmentsChecked: {
    label: 'Garments Checked (GPQ Inline)',
    color: '#38BDF8',
    unit: 'pcs',
  },
  defectsFound: {
    label: 'Defects Found (GPQ Inline)',
    color: '#F87171',
    unit: 'defects',
  },
  ppMeetings: {
    label: 'PP Meetings Conducted',
    color: '#10B981',
    unit: 'meetings',
  },
};

export const MonthlyTrendChart: React.FC<MonthlyTrendChartProps> = ({ data }) => {
  const [selectedSeries, setSelectedSeries] =
    React.useState<TrendSeriesKey>('inspections');
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  const values = data.map((d) => {
    if (selectedSeries === 'inspections') {
      return d.inlineConducted + d.preFinalConducted + d.finalConducted;
    }
    if (selectedSeries === 'garmentsChecked') return d.garmentsChecked;
    if (selectedSeries === 'defectsFound') return d.defectsFound;
    return d.ppMeetings;
  });

  const maxVal = Math.max(1, ...values);
  const hasAny = values.some((v) => v > 0);
  const meta = SERIES_META[selectedSeries];

  const svgWidth = 680;
  const svgHeight = 200;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const points = data.map((d, idx) => {
    const x =
      data.length > 1
        ? padLeft + (idx / (data.length - 1)) * plotW
        : padLeft + plotW / 2;
    const val = values[idx];
    const y = padTop + plotH - (val / maxVal) * plotH;
    return { x, y, val, d };
  });

  const polylineStr = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr =
    points.length > 0
      ? `M ${points[0].x} ${padTop + plotH} L ${points
          .map((p) => `${p.x} ${p.y}`)
          .join(' L ')} L ${points[points.length - 1].x} ${padTop + plotH} Z`
      : '';

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="passport-print-sub rounded-lg border border-[#1E2736] bg-[#0E1420] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3">
        <div>
          <div className="text-xs font-semibold text-slate-100 passport-print-text">
            6-Month Performance Trend
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400 passport-print-muted">
            {meta.label}
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-1 rounded-lg bg-[#0A0F18] p-1 border border-[#1E2736]">
          {(Object.keys(SERIES_META) as TrendSeriesKey[]).map((key) => {
            const active = selectedSeries === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedSeries(key)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#182235] text-slate-100 border border-[#2C3A52]'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {key === 'inspections'
                  ? 'Inspections'
                  : key === 'garmentsChecked'
                  ? 'Garments Checked'
                  : key === 'defectsFound'
                  ? 'Defects Found'
                  : 'PP Meetings'}
              </button>
            );
          })}
        </div>
      </div>

      {!hasAny ? (
        <div className="flex h-44 flex-col items-center justify-center text-center">
          <div className="text-xs font-medium text-slate-300 passport-print-text">
            No {meta.unit} recorded across the 6-month window
          </div>
          <p className="mt-1 text-[11px] text-slate-500 passport-print-muted">
            Submitted GPQ Daily Activity records will plot chronologically here.
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="h-48 w-full overflow-visible"
            role="img"
            aria-label={`6-month trend chart for ${meta.label}`}
          >
            {gridTicks.map((t) => {
              const y = padTop + plotH - t * plotH;
              const tickVal = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="#1E2736"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[10px] tabular-nums"
                  >
                    {formatNumber(tickVal)}
                  </text>
                </g>
              );
            })}

            {areaStr && (
              <path d={areaStr} fill={meta.color} fillOpacity={0.1} />
            )}

            {points.length > 1 && (
              <polyline
                fill="none"
                stroke={meta.color}
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylineStr}
              />
            )}

            {points.map((pt, idx) => {
              const isHover = hoveredIdx === idx;
              return (
                <g
                  key={pt.d.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHover ? 6 : 4}
                    fill={meta.color}
                    stroke="#0E1420"
                    strokeWidth={2}
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    className="fill-slate-200 font-mono text-[10px] font-semibold tabular-nums"
                  >
                    {formatNumber(pt.val)}
                  </text>
                  <text
                    x={pt.x}
                    y={svgHeight - 8}
                    textAnchor="middle"
                    className="fill-slate-400 font-mono text-[10px]"
                  >
                    {pt.d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
