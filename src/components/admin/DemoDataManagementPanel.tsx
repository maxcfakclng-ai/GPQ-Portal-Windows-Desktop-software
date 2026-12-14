import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Database,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  DemoValidationReport,
  PortalDatabase,
  WorkspaceMode,
} from '../../types/erp';

interface DemoDataManagementPanelProps {
  workspaceMode: WorkspaceMode;
  demoDb: PortalDatabase | null;
  demoExists: boolean;
  validationReport: DemoValidationReport | null;
  isBusy: boolean;
  onEnterDemoMode: () => void;
  onReturnToRealMode: () => void;
  onGenerateDemoData: () => void;
  onRegenerateDemoData: () => void;
  onValidateDemoData: () => void;
  onResetDemoData: () => void;
}

export const DemoDataManagementPanel: React.FC<DemoDataManagementPanelProps> = ({
  workspaceMode,
  demoDb,
  demoExists,
  validationReport,
  isBusy,
  onEnterDemoMode,
  onReturnToRealMode,
  onGenerateDemoData,
  onRegenerateDemoData,
  onValidateDemoData,
  onResetDemoData,
}) => {
  const isDemoPopulated = Boolean(demoDb && demoDb.orders.length > 0);
  const summary = validationReport?.summaryCounts;

  const merchCount = React.useMemo(() => {
    if (summary) return summary.merchandisers;
    if (!demoDb) return 0;
    return new Set(
      demoDb.orders.map((o) => o.merchandiserName.trim()).filter(Boolean)
    ).size;
  }, [demoDb, summary]);

  const colorCount = React.useMemo(() => {
    if (summary) return summary.colorLines;
    if (!demoDb) return 0;
    return demoDb.orders.reduce((acc, o) => acc + o.colorLines.length, 0);
  }, [demoDb, summary]);

  const inspectionCount = React.useMemo(() => {
    if (!demoDb) return 0;
    const orderInsp = demoDb.orders.reduce(
      (acc, o) => acc + o.inspections.length,
      0
    );
    return orderInsp + demoDb.standaloneInspections.length;
  }, [demoDb]);

  const dateCoverageLabel = React.useMemo(() => {
    if (summary && summary.dateRangeStart !== 'N/A') {
      return `${summary.dateRangeStart} → ${summary.dateRangeEnd} (${summary.coveredMonths} mos)`;
    }
    if (!demoDb || demoDb.gpqDailySubmissions.length === 0) return 'Not Generated';
    const dates = demoDb.gpqDailySubmissions.map((s) => s.activityDate).sort();
    return `${dates[0]} → ${dates[dates.length - 1]}`;
  }, [demoDb, summary]);

  return (
    <section className="rounded-xl border border-[#2C3A50] bg-[#131A26] p-5">
      {/* Header & Workspace Status */}
      <div className="flex flex-col gap-4 border-b border-[#1E2736] pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-300">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-100">
                Demo Data Management (Isolated Evaluation Sandbox)
              </h3>
              <span
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                  workspaceMode === 'DEMO'
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                {workspaceMode === 'DEMO'
                  ? 'Active: DEMO ENVIRONMENT'
                  : 'Active: REAL PRODUCTION'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Generate, validate, regenerate, or reset a full 200+ order, 2+ month operational Demo Environment.
              Demo data uses dedicated partitioned storage and never alters real business records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {workspaceMode === 'REAL' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={onEnterDemoMode}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Enter Demo Environment</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={onReturnToRealMode}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Return to Real Environment</span>
            </button>
          )}
        </div>
      </div>

      {/* Real-Data Protection Callout */}
      <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          Strict Workspace Isolation Active: Demo records are stored separately from your Real Production database.
          Resetting or regenerating Demo data leaves Real records 100% intact.
        </span>
      </div>

      {/* Live Demo Dataset Metrics Grid */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Demo Status</div>
          <div
            className={`mt-1 font-mono text-xs font-semibold ${
              isDemoPopulated ? 'text-emerald-400' : 'text-slate-400'
            }`}
          >
            {isDemoPopulated ? 'Populated' : demoExists ? 'Empty Shell' : 'Not Created'}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Demo Buyers</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums">
            {demoDb?.buyers.length ?? 0}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">GPQ / Merch</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums">
            {demoDb?.users.length ?? 0} / {merchCount}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Demo Orders</div>
          <div className="mt-1 font-mono text-sm font-bold text-sky-400 tabular-nums">
            {demoDb?.orders.length ?? 0}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Color Lines</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums">
            {colorCount}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Follow-Ups</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums">
            {demoDb?.followUpRecords.length ?? 0}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Inspections</div>
          <div className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums">
            {inspectionCount}
          </div>
        </div>

        <div className="rounded-lg border border-[#1E2736] bg-[#0D131E] p-3">
          <div className="text-[11px] text-slate-400">Daily Submissions</div>
          <div className="mt-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
            {demoDb?.gpqDailySubmissions.length ?? 0}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          Activity Date Coverage:{' '}
          <span className="font-mono text-slate-200">{dateCoverageLabel}</span>
        </span>
        <span>
          Attendance Records:{' '}
          <span className="font-mono text-slate-200">
            {demoDb?.gpqAttendanceRecords.length ?? 0}
          </span>{' '}
          · GPQ Activity Rows:{' '}
          <span className="font-mono text-slate-200">
            {demoDb?.gpqActivityEntries.length ?? 0}
          </span>
        </span>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#1E2736] pt-4">
        {!isDemoPopulated ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={onGenerateDemoData}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Generate Demo Data (220 Orders · 2+ Months)</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={onRegenerateDemoData}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            <span>Regenerate Demo Data</span>
          </button>
        )}

        <button
          type="button"
          disabled={isBusy || !isDemoPopulated}
          onClick={onValidateDemoData}
          className="inline-flex items-center gap-2 rounded-lg border border-[#2C3A50] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-300 disabled:opacity-45"
        >
          <Database className="h-3.5 w-3.5 text-sky-400" />
          <span>Validate Demo Data</span>
        </button>

        <button
          type="button"
          disabled={isBusy || (!isDemoPopulated && !demoExists)}
          onClick={onResetDemoData}
          className="inline-flex items-center gap-2 rounded-lg border border-red-500/35 bg-red-950/20 px-4 py-2 text-xs font-medium text-red-300 transition-colors hover:bg-red-950/40 disabled:opacity-45"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Reset Demo Data Only</span>
        </button>
      </div>

      {/* Automated Validation Report */}
      {validationReport && (
        <div className="mt-5 overflow-hidden rounded-xl border border-[#232E40] bg-[#0D131E]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] bg-[#161F2E] px-4 py-3">
            <div className="flex items-center gap-2">
              {validationReport.overallPassed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              )}
              <span className="text-xs font-bold text-slate-100">
                Automated Demo Environment Validation Report
              </span>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  validationReport.overallPassed
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              >
                · {validationReport.passedCount} Passed / {validationReport.failedCount} Failed
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Verified {new Date(validationReport.validatedAt).toLocaleTimeString()}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2736] bg-[#0F1520] text-slate-400">
                  <th className="px-3 py-2 font-semibold">Category</th>
                  <th className="px-3 py-2 font-semibold">Validation Check</th>
                  <th className="px-3 py-2 font-semibold">Expected</th>
                  <th className="px-3 py-2 font-semibold">Observed</th>
                  <th className="px-3 py-2 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2736]">
                {validationReport.checks.map((chk) => (
                  <tr key={chk.id} className="hover:bg-[#141D2C]">
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {chk.category}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-200">
                      {chk.label}
                    </td>
                    <td className="px-3 py-2 text-slate-400">{chk.expected}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-200">
                      {chk.actual}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {chk.passed ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-red-400">
                          <XCircle className="h-3.5 w-3.5" />
                          FAIL
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

interface DemoDataManagementModalProps extends DemoDataManagementPanelProps {
  open: boolean;
  onClose: () => void;
}

export const DemoDataManagementModal: React.FC<DemoDataManagementModalProps> = ({
  open,
  onClose,
  ...panelProps
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Demo Data Management"
    >
      <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-[#2C3A50] bg-[#0D131E] p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Administrator Sandbox Controls
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close Demo Management Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <DemoDataManagementPanel {...panelProps} />
      </div>
    </div>
  );
};
