import React from 'react';
import { BuyerShippedSlice, formatNumber } from '../../utils/calculations';

interface BuyerShippedPieChartProps {
  slices: BuyerShippedSlice[];
  selectedBuyerId: string;
  onSelectBuyer: (buyerId: string) => void;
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
  const safeEnd = endAngle - startAngle >= 359.99 ? startAngle + 359.99 : endAngle;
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

export const BuyerShippedPieChart: React.FC<BuyerShippedPieChartProps> = ({
  slices,
  selectedBuyerId,
  onSelectBuyer,
}) => {
  const [hoveredBuyerId, setHoveredBuyerId] = React.useState<string | null>(null);

  const totalShipped = slices.reduce((acc, s) => acc + s.shippedQty, 0);
  const activeId = hoveredBuyerId || (selectedBuyerId || null);
  const activeSlice = slices.find((s) => s.buyerId === activeId) || null;

  let currentAngle = 0;
  const computedArcs = slices.map((slice) => {
    const sweep = totalShipped > 0 ? (slice.shippedQty / totalShipped) * 360 : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      ...slice,
      startAngle,
      endAngle,
    };
  });

  return (
    <section className="flex flex-col justify-between rounded-xl border border-[#232E40] bg-[#131A26] p-5">
      <div className="flex items-start justify-between gap-4 border-b border-[#1E2736] pb-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Buyer-Wise Shipped Quantity
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Share of shipped garment units across filtered orders
          </p>
        </div>
        <div className="text-right">
          <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {formatNumber(totalShipped)} pcs
          </div>
          <div className="text-[11px] text-slate-400">Total Shipped</div>
        </div>
      </div>

      {slices.length === 0 ? (
        <div className="flex h-64 flex-col items-center justify-center text-center">
          <div className="text-sm font-medium text-slate-300">
            No shipped quantity in current filter
          </div>
          <p className="mt-1 max-w-xs text-xs text-slate-500">
            Adjust active filters or record shipped quantities on an order to populate buyer distribution.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          {/* Interactive SVG Donut/Pie Chart */}
          <div className="relative flex items-center justify-center md:col-span-5">
            <svg
              viewBox="0 0 220 220"
              className="h-52 w-52 overflow-visible"
              role="img"
              aria-label="Buyer-wise shipped quantity pie chart"
            >
              {computedArcs.map((arc) => {
                const isFocused = activeId === arc.buyerId;
                const isDimmed = activeId !== null && !isFocused;
                const pathData = describeArcSlice(
                  110,
                  110,
                  isFocused ? 96 : 90,
                  54,
                  arc.startAngle,
                  arc.endAngle
                );
                return (
                  <path
                    key={arc.buyerId}
                    d={pathData}
                    fill={arc.color}
                    fillOpacity={isDimmed ? 0.35 : 0.95}
                    stroke="#131A26"
                    strokeWidth={2}
                    className="cursor-pointer transition-all duration-150"
                    onMouseEnter={() => setHoveredBuyerId(arc.buyerId)}
                    onMouseLeave={() => setHoveredBuyerId(null)}
                    onClick={() =>
                      onSelectBuyer(selectedBuyerId === arc.buyerId ? '' : arc.buyerId)
                    }
                  />
                );
              })}

              {/* Center Readout */}
              <text
                x="110"
                y="102"
                textAnchor="middle"
                className="fill-slate-400 text-[11px] font-medium"
              >
                {activeSlice ? activeSlice.buyerCode : 'ALL BUYERS'}
              </text>
              <text
                x="110"
                y="124"
                textAnchor="middle"
                className="fill-slate-100 font-mono text-[16px] font-semibold tabular-nums"
              >
                {activeSlice
                  ? `${activeSlice.percentage.toFixed(1)}%`
                  : `${slices.length} Active`}
              </text>
            </svg>
          </div>

          {/* Buyer Breakdown Table */}
          <div className="space-y-1.5 md:col-span-7">
            <div className="grid grid-cols-12 px-2.5 pb-1 text-[11px] font-medium text-slate-500">
              <div className="col-span-6">Buyer</div>
              <div className="col-span-4 text-right">Shipped Qty</div>
              <div className="col-span-2 text-right">Share</div>
            </div>

            {computedArcs.map((slice) => {
              const isSelected = selectedBuyerId === slice.buyerId;
              const isHovered = hoveredBuyerId === slice.buyerId;

              return (
                <button
                  key={slice.buyerId}
                  type="button"
                  onMouseEnter={() => setHoveredBuyerId(slice.buyerId)}
                  onMouseLeave={() => setHoveredBuyerId(null)}
                  onClick={() =>
                    onSelectBuyer(isSelected ? '' : slice.buyerId)
                  }
                  className={`grid w-full grid-cols-12 items-center rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? 'border-sky-500/40 bg-sky-500/10 text-slate-100'
                      : isHovered
                      ? 'border-[#2D3B52] bg-[#182131] text-slate-100'
                      : 'border-transparent bg-[#0F1520] text-slate-300 hover:border-[#232E40]'
                  }`}
                >
                  <div className="col-span-6 flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">{slice.buyerName}</span>
                  </div>
                  <div className="col-span-4 text-right font-mono tabular-nums text-slate-200">
                    {formatNumber(slice.shippedQty)}
                  </div>
                  <div className="col-span-2 text-right font-mono tabular-nums text-slate-400">
                    {slice.percentage.toFixed(1)}%
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
