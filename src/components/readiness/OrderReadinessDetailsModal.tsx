import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { GarmentOrder } from '../../types/erp';
import {
  OrderReadinessEvaluation,
  ReadinessConditionEvaluation,
  ReadinessGroupEvaluation,
} from '../../utils/readinessEngine';
import { formatDateShort, formatNumber, getOrderQuantities } from '../../utils/calculations';

interface OrderReadinessDetailsModalProps {
  open: boolean;
  order: GarmentOrder | null;
  evaluations: OrderReadinessEvaluation[];
  initialReadinessTypeId?: string;
  onClose: () => void;
  onEditOrder?: (order: GarmentOrder) => void;
  onOpenRuleConfig?: (buyerId: string, readinessTypeId: string) => void;
  canConfigureRules: boolean;
}

const SCOPE_LABELS: Record<string, string> = {
  ORDER_WISE: 'Order-Wise',
  ANY_COLOR: 'Any Color',
  ALL_COLORS: 'All Colors',
  SPECIFIC_COLOR: 'Specific Color',
};

const FIELD_LABELS: Record<string, string> = {
  status: 'Status / Comment',
  secondaryStatus: 'Secondary Status',
  date: 'Date',
  destinations: 'Destinations',
  anyPopulated: 'Any Populated Entry',
};

export const OrderReadinessDetailsModal: React.FC<OrderReadinessDetailsModalProps> = ({
  open,
  order,
  evaluations,
  initialReadinessTypeId,
  onClose,
  onEditOrder,
  onOpenRuleConfig,
  canConfigureRules,
}) => {
  const [selectedTypeId, setSelectedTypeId] = React.useState<string>('');

  React.useEffect(() => {
    if (!open) return;
    if (
      initialReadinessTypeId &&
      evaluations.some((e) => e.readinessTypeId === initialReadinessTypeId)
    ) {
      setSelectedTypeId(initialReadinessTypeId);
    } else if (evaluations.length > 0) {
      setSelectedTypeId(evaluations[0].readinessTypeId);
    }
  }, [open, initialReadinessTypeId, evaluations]);

  if (!open || !order) return null;

  const activeEval =
    evaluations.find((e) => e.readinessTypeId === selectedTypeId) ||
    evaluations[0] ||
    null;
  const qty = getOrderQuantities(order);

  const renderConditionRow = (c: ReadinessConditionEvaluation) => {
    return (
      <div
        key={c.conditionId}
        className={`rounded-lg border px-3.5 py-2.5 text-xs ${
          c.satisfied
            ? 'border-emerald-500/30 bg-emerald-950/20'
            : c.missingCategory
            ? 'border-amber-500/40 bg-amber-950/25'
            : 'border-red-500/25 bg-red-950/15'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            {c.satisfied ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : c.missingCategory ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            )}
            <div>
              <div className="font-semibold text-slate-100">
                {c.categoryName}
                <span className="ml-2 text-[11px] font-normal text-slate-400">
                  ({FIELD_LABELS[c.field] || c.field} · {SCOPE_LABELS[c.scope] || c.scope}
                  {c.scope === 'SPECIFIC_COLOR' && c.specificColorName
                    ? `: ${c.specificColorName}`
                    : ''}
                  )
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">{c.detailMessage}</div>
            </div>
          </div>

          <span
            className={`font-mono text-[11px] font-semibold uppercase whitespace-nowrap ${
              c.satisfied
                ? 'text-emerald-400'
                : c.missingCategory
                ? 'text-amber-300'
                : 'text-red-400'
            }`}
          >
            {c.satisfied ? 'SATISFIED' : c.missingCategory ? 'MISSING CATEGORY' : 'NOT MET'}
          </span>
        </div>

        <div className="mt-2 grid grid-cols-1 gap-1.5 border-t border-white/5 pt-2 text-[11px] sm:grid-cols-2">
          <div>
            <span className="text-slate-400">Rule Requirement: </span>
            <span className="font-mono text-slate-200">
              {c.operator === 'IS_POPULATED'
                ? 'Must be populated'
                : c.operator === 'IS_EMPTY'
                ? 'Must be empty'
                : `${c.operator === 'NOT_IN' ? 'Not in' : 'Any of'} [${c.acceptedValues.join(
                    ', '
                  )}]`}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Recorded Value: </span>
            <span className="font-mono text-slate-200">
              {c.observedValues.length > 0 ? c.observedValues.join(' | ') : 'Blank / Not entered'}
            </span>
          </div>
        </div>

        {(c.matchedColors.length > 0 || c.unsatisfiedColors.length > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
            {c.matchedColors.length > 0 && (
              <span className="text-emerald-300">
                Matched Colors: <strong className="font-semibold">{c.matchedColors.join(', ')}</strong>
              </span>
            )}
            {c.unsatisfiedColors.length > 0 && (
              <span className="text-slate-400">
                Pending Colors: {c.unsatisfiedColors.join(', ')}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderGroup = (grp: ReadinessGroupEvaluation, depth = 0) => (
    <div
      key={grp.groupId}
      className={`rounded-lg border border-[#283549] bg-[#0E141F] p-3 ${
        depth > 0 ? 'mt-2' : ''
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-200">
          <Layers className="h-3.5 w-3.5 text-sky-400" />
          <span>{grp.name}</span>
          <span className="rounded bg-[#192334] px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
            {grp.logic}
          </span>
        </div>
        <span
          className={`font-mono text-[11px] font-semibold ${
            grp.satisfied ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {grp.satisfied ? 'GROUP MET' : 'GROUP INCOMPLETE'}
        </span>
      </div>
      <div className="space-y-2">
        {grp.conditionResults.map(renderConditionRow)}
        {grp.groupResults.map((sub) => renderGroup(sub, depth + 1))}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Order Readiness Evaluation Details"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#263244] bg-[#0F1520] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1E2736] bg-[#131B29] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-sky-400">
                {order.orderNumber}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-sm font-semibold text-slate-100">
                {order.buyerName}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-xs text-slate-300">
                {order.styleCode}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-slate-400">
              {order.styleDescription} · Ship (Rev.): {formatDateShort(order.shipDateRevised)} ·{' '}
              {order.colorLines.length} color line(s) · {formatNumber(qty.totalQty)} pcs
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#263244] bg-[#0E141F] p-1.5 text-slate-400 hover:text-slate-100"
            aria-label="Close readiness details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Readiness Type Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1E2736] bg-[#101724] px-6 py-3">
          {evaluations.map((ev) => {
            const isSelected = activeEval?.readinessTypeId === ev.readinessTypeId;
            return (
              <button
                key={ev.readinessTypeId}
                type="button"
                onClick={() => setSelectedTypeId(ev.readinessTypeId)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-[#253145] bg-[#141C2B] text-slate-300 hover:border-[#344660]'
                }`}
              >
                {ev.status === 'READY' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : ev.status === 'NOT_CONFIGURED' ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-red-400" />
                )}
                <span>{ev.readinessTypeName}</span>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    ev.status === 'READY'
                      ? 'text-emerald-400'
                      : ev.status === 'NOT_CONFIGURED'
                      ? 'text-amber-400'
                      : 'text-red-400'
                  }`}
                >
                  {ev.status === 'READY'
                    ? 'READY'
                    : ev.status === 'NOT_CONFIGURED'
                    ? 'UNCONFIGURED'
                    : 'NOT READY'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {activeEval ? (
            <>
              {/* Summary Status Card */}
              <div
                className={`rounded-xl border p-4 ${
                  activeEval.status === 'READY'
                    ? 'border-emerald-500/35 bg-emerald-950/20'
                    : activeEval.status === 'NOT_CONFIGURED'
                    ? 'border-amber-500/35 bg-amber-950/20'
                    : 'border-red-500/30 bg-red-950/15'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {activeEval.status === 'READY' ? (
                        <ShieldCheck className="h-5 w-5 text-emerald-400" />
                      ) : activeEval.status === 'NOT_CONFIGURED' ? (
                        <ShieldAlert className="h-5 w-5 text-amber-400" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-400" />
                      )}
                      <h3 className="text-base font-bold text-slate-100">
                        {activeEval.statusLabel}
                      </h3>
                      {activeEval.achievedViaBypass && (
                        <span className="inline-flex items-center gap-1 rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                          <Sparkles className="h-3 w-3" />
                          Achieved via Bypass Rule
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {activeEval.summaryReason}
                    </p>
                  </div>

                  {canConfigureRules && onOpenRuleConfig && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenRuleConfig(order.buyerId, activeEval.readinessTypeId);
                      }}
                      className="rounded-lg border border-[#2C3A50] bg-[#141D2C] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/50"
                    >
                      Configure Buyer Rule →
                    </button>
                  )}
                </div>

                {/* 7-point Metadata Grid */}
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-slate-400">Buyer Rule Applied</div>
                    <div className="mt-0.5 font-medium text-slate-100">
                      {activeEval.ruleId
                        ? `${activeEval.buyerName} · v${activeEval.ruleVersion || 1}`
                        : 'No rule configured'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Readiness Type</div>
                    <div className="mt-0.5 font-medium text-slate-100">
                      {activeEval.readinessTypeName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Satisfied Path</div>
                    <div className="mt-0.5 font-medium text-slate-100">
                      {activeEval.winningPath ? activeEval.winningPath.name : 'None'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Matched Color(s)</div>
                    <div className="mt-0.5 font-medium text-slate-100">
                      {activeEval.matchedColors.length > 0
                        ? activeEval.matchedColors.join(', ')
                        : activeEval.status === 'READY'
                        ? 'Order-Wise Rule'
                        : 'None'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Missing Categories Warning */}
              {activeEval.missingCategories.length > 0 && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 text-xs text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <div className="font-semibold">
                      Missing / Archived Follow-Up Category Detected
                    </div>
                    <p className="mt-0.5 text-amber-200/85">
                      This rule references category{' '}
                      <strong>{activeEval.missingCategories.join(', ')}</strong>, which is not
                      active on {activeEval.buyerName}&apos;s Follow-Up Sheet. Missing categories
                      never pass silently—restore or add them to the buyer&apos;s sheet or update
                      the rule.
                    </p>
                  </div>
                </div>
              )}

              {/* Path-by-Path Breakdown */}
              {activeEval.pathEvaluations.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Rule Evaluation Breakdown (Paths joined with OR)
                    </h4>
                    <span className="font-mono text-[11px] text-slate-400">
                      {activeEval.satisfiedConditions.length} satisfied ·{' '}
                      {activeEval.unsatisfiedConditions.length} incomplete
                    </span>
                  </div>

                  {activeEval.pathEvaluations.map((pathEval, idx) => {
                    const isWinner = activeEval.winningPath?.pathId === pathEval.pathId;
                    return (
                      <div key={pathEval.pathId} className="space-y-2">
                        {idx > 0 && (
                          <div className="flex items-center gap-3 py-1">
                            <div className="h-px flex-1 bg-[#222D3F]" />
                            <span className="rounded border border-sky-500/30 bg-[#121B29] px-2.5 py-0.5 font-mono text-[10px] font-bold text-sky-400">
                              OR
                            </span>
                            <div className="h-px flex-1 bg-[#222D3F]" />
                          </div>
                        )}

                        <div
                          className={`rounded-xl border p-4 ${
                            isWinner
                              ? 'border-emerald-500/40 bg-[#111D24]'
                              : 'border-[#232E40] bg-[#131A26]'
                          }`}
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <GitBranch
                                className={`h-4 w-4 ${
                                  pathEval.satisfied ? 'text-emerald-400' : 'text-slate-400'
                                }`}
                              />
                              <span className="text-sm font-semibold text-slate-100">
                                {pathEval.name}
                              </span>
                              <span className="rounded bg-[#1B2537] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                                {pathEval.logic}
                              </span>
                              {pathEval.isBypass && (
                                <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                                  BYPASS PATH
                                </span>
                              )}
                            </div>

                            <span
                              className={`font-mono text-xs font-semibold ${
                                pathEval.satisfied ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {pathEval.satisfied
                                ? isWinner
                                  ? 'SATISFIED (APPLIED)'
                                  : 'SATISFIED'
                                : 'INCOMPLETE'}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {pathEval.conditionResults.map(renderConditionRow)}
                            {pathEval.groupResults.map((grp) => renderGroup(grp))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="py-10 text-center text-sm text-slate-400">
              No active readiness types configured.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2736] bg-[#111824] px-6 py-3.5">
          <div className="text-[11px] text-slate-400">
            Color lines on order:{' '}
            <span className="text-slate-200">
              {order.colorLines.map((c) => c.colorName).join(', ')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onEditOrder && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditOrder(order);
                }}
                className="rounded-lg border border-[#2C3A50] bg-[#161F2E] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
              >
                Open Order Details
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
