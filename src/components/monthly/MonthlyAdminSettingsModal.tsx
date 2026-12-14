import React from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import {
  MonthlyCalendarSetting,
  MonthlyRecognitionRule,
  MonthlyScoringConfig,
} from '../../types/erp';
import { MONTH_NAMES } from '../../utils/monthlyPerformanceEngine';

interface MonthlyAdminSettingsModalProps {
  open: boolean;
  initialTab: 'scoring' | 'calendar' | 'recognition';
  selectedYear: number;
  selectedMonth: number;
  scoringConfig: MonthlyScoringConfig;
  calendarSettings: MonthlyCalendarSetting[];
  recognitionRules: MonthlyRecognitionRule[];
  onClose: () => void;
  onSaveScoringConfig: (nextConfig: MonthlyScoringConfig) => {
    ok: boolean;
    error?: string;
  };
  onSaveCalendarSetting: (setting: {
    year: number;
    month: number;
    workingDays: number;
    countOfficialOutsideWorkAsPresent: boolean;
    countApprovedLeaveAsExcused: boolean;
    notes: string;
  }) => void;
  onSaveRecognitionRules: (rules: MonthlyRecognitionRule[]) => void;
}

export const MonthlyAdminSettingsModal: React.FC<
  MonthlyAdminSettingsModalProps
> = ({
  open,
  initialTab,
  selectedYear,
  selectedMonth,
  scoringConfig,
  calendarSettings,
  recognitionRules,
  onClose,
  onSaveScoringConfig,
  onSaveCalendarSetting,
  onSaveRecognitionRules,
}) => {
  const [tab, setTab] = React.useState<'scoring' | 'calendar' | 'recognition'>(
    initialTab
  );

  // Scoring state
  const [draftScoring, setDraftScoring] =
    React.useState<MonthlyScoringConfig>(scoringConfig);
  const [scoringMsg, setScoringMsg] = React.useState<{
    type: 'error' | 'ok';
    text: string;
  } | null>(null);

  // Calendar state
  const [calYear, setCalYear] = React.useState(selectedYear);
  const [calMonth, setCalMonth] = React.useState(selectedMonth);
  const [workingDays, setWorkingDays] = React.useState<number>(0);
  const [outsideAsPresent, setOutsideAsPresent] = React.useState(true);
  const [leaveExcused, setLeaveExcused] = React.useState(false);
  const [calNotes, setCalNotes] = React.useState('');

  // Recognition state
  const [draftRules, setDraftRules] =
    React.useState<MonthlyRecognitionRule[]>(recognitionRules);

  React.useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setDraftScoring(JSON.parse(JSON.stringify(scoringConfig)));
    setDraftRules(JSON.parse(JSON.stringify(recognitionRules)));
    setCalYear(selectedYear);
    setCalMonth(selectedMonth);
    setScoringMsg(null);
  }, [
    open,
    initialTab,
    scoringConfig,
    recognitionRules,
    selectedYear,
    selectedMonth,
  ]);

  React.useEffect(() => {
    const existing = calendarSettings.find(
      (c) => c.year === calYear && c.month === calMonth
    );
    setWorkingDays(existing?.workingDays ?? 0);
    setOutsideAsPresent(existing?.countOfficialOutsideWorkAsPresent ?? true);
    setLeaveExcused(existing?.countApprovedLeaveAsExcused ?? false);
    setCalNotes(existing?.notes ?? '');
  }, [calYear, calMonth, calendarSettings]);

  if (!open) return null;

  const activeWeightSum = draftScoring.criteria
    .filter((c) => c.active)
    .reduce((sum, c) => sum + (Number(c.weight) || 0), 0);

  const handleSaveScoring = (approve: boolean) => {
    setScoringMsg(null);
    const nextConfig: MonthlyScoringConfig = {
      ...draftScoring,
      approved: approve,
      version: scoringConfig.version + 1,
      updatedAt: new Date().toISOString(),
    };
    const res = onSaveScoringConfig(nextConfig);
    if (!res.ok) {
      setScoringMsg({
        type: 'error',
        text: res.error || 'Unable to save scoring configuration.',
      });
      return;
    }
    setScoringMsg({
      type: 'ok',
      text: approve
        ? 'Scoring formula approved and published across Monthly Performance Cards.'
        : 'Scoring formula saved as disabled/unapproved (cards show "Score Not Configured").',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Monthly Performance Administration Settings"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#101622] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Monthly Performance Governance &amp; Configuration
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Admin-controlled scoring formula, working-day attendance calendar, and recognition criteria
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[#1E2736] bg-[#0E141F] px-6 py-2.5">
          <button
            type="button"
            onClick={() => setTab('scoring')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'scoring'
                ? 'bg-[#D4AF37]/15 text-[#EAB308] border border-[#D4AF37]/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Scoring Engine ({scoringConfig.approved ? 'Published' : 'Not Configured'})
          </button>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'calendar'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Working-Day Calendar &amp; Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab('recognition')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'recognition'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Recognition Rules ({recognitionRules.filter((r) => r.active).length} Active)
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'scoring' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#232E40] bg-[#131A26] p-4">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Formula Status:{' '}
                    <span
                      className={
                        scoringConfig.approved
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }
                    >
                      {scoringConfig.approved
                        ? `Approved & Active (v${scoringConfig.version})`
                        : 'Disabled — Cards Display "Score Not Configured"'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Active criterion weights must equal exactly 100% before publishing. Metrics with zero recorded opportunities are automatically excluded without penalty.
                  </p>
                </div>

                <div className="text-right font-mono tabular-nums">
                  <div className="text-[11px] text-slate-400">Active Weight Sum</div>
                  <div
                    className={`text-lg font-bold ${
                      Math.abs(activeWeightSum - 100) < 0.01
                        ? 'text-emerald-400'
                        : 'text-red-400'
                    }`}
                  >
                    {activeWeightSum}%
                  </div>
                </div>
              </div>

              {scoringMsg && (
                <div
                  className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
                    scoringMsg.type === 'error'
                      ? 'border-red-500/40 bg-red-950/30 text-red-200'
                      : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  }`}
                >
                  {scoringMsg.type === 'error' ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  <span>{scoringMsg.text}</span>
                </div>
              )}

              <div className="space-y-2.5">
                {draftScoring.criteria.map((crit, idx) => (
                  <div
                    key={crit.id}
                    className="rounded-lg border border-[#232E40] bg-[#0D131E] p-3.5"
                  >
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                      <div className="md:col-span-7">
                        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-100 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={crit.active}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setDraftScoring((prev) => ({
                                ...prev,
                                criteria: prev.criteria.map((c, i) =>
                                  i === idx ? { ...c, active: checked } : c
                                ),
                              }));
                            }}
                            className="h-4 w-4 rounded border-slate-600 bg-slate-900 accent-sky-500"
                          />
                          <span>{crit.label}</span>
                        </label>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {crit.description}
                        </p>
                        <div className="mt-1 font-mono text-[10px] text-sky-300/90">
                          Formula: {crit.calculationMethod}
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] text-slate-400">
                          Weight (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!crit.active}
                          value={crit.weight}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0)
                            );
                            setDraftScoring((prev) => ({
                              ...prev,
                              criteria: prev.criteria.map((c, i) =>
                                i === idx ? { ...c, weight: val } : c
                              ),
                            }));
                          }}
                          className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 disabled:opacity-40"
                        />
                      </div>

                      <div className="md:col-span-3">
                        {typeof crit.monthlyTarget === 'number' ? (
                          <>
                            <label className="block text-[10px] text-slate-400">
                              Monthly Benchmark Target
                            </label>
                            <input
                              type="number"
                              min={1}
                              disabled={!crit.active}
                              value={crit.monthlyTarget}
                              onChange={(e) => {
                                const val = Math.max(
                                  1,
                                  parseInt(e.target.value || '1', 10) || 1
                                );
                                setDraftScoring((prev) => ({
                                  ...prev,
                                  criteria: prev.criteria.map((c, i) =>
                                    i === idx ? { ...c, monthlyTarget: val } : c
                                  ),
                                }));
                              }}
                              className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 disabled:opacity-40"
                            />
                          </>
                        ) : (
                          <div className="text-[11px] text-slate-500">
                            Dynamic ratio-based metric
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-[#232E40] bg-[#131A26] p-4">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Enable Admin Comparison Ranking in Department Overview
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Visible strictly to Department Head / Admin accounts. Never exposed to ordinary GPQ members.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftScoring.enableAdminRanking}
                    onChange={(e) =>
                      setDraftScoring((prev) => ({
                        ...prev,
                        enableAdminRanking: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-amber-400"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#1E2736]">
                <button
                  type="button"
                  onClick={() => handleSaveScoring(false)}
                  className="rounded-lg border border-[#283549] bg-[#131A26] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-[#192334]"
                >
                  Save &amp; Keep Scoring Disabled
                </button>
                <button
                  type="button"
                  disabled={Math.abs(activeWeightSum - 100) > 0.01}
                  onClick={() => handleSaveScoring(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-[#E5C158] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Approve &amp; Publish Formula (100%)</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'calendar' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-[#232E40] bg-[#131A26] p-4">
                <p className="text-xs text-slate-300">
                  Attendance percentage is calculated exclusively from the configured working-day calendar for each month. Leave Working Days at <strong>0</strong> if a month&rsquo;s calendar is not yet configured (the card will display attendance counts without inventing a percentage).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Month
                  </label>
                  <select
                    value={calMonth}
                    onChange={(e) => setCalMonth(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100"
                  >
                    {MONTH_NAMES.map((name, i) => (
                      <option key={name} value={i + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Year
                  </label>
                  <input
                    type="number"
                    min={2024}
                    max={2035}
                    value={calYear}
                    onChange={(e) => setCalYear(Number(e.target.value) || 2026)}
                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Configured Working Days (0 = Unconfigured)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={31}
                    value={workingDays}
                    onChange={(e) =>
                      setWorkingDays(
                        Math.max(0, Math.min(31, Number(e.target.value) || 0))
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-lg border border-[#232E40] bg-[#0D131E] p-4">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={outsideAsPresent}
                    onChange={(e) => setOutsideAsPresent(e.target.checked)}
                    className="h-4 w-4 accent-sky-500"
                  />
                  <span>
                    Count Official Outside Work days as Present (never treated as absence)
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leaveExcused}
                    onChange={(e) => setLeaveExcused(e.target.checked)}
                    className="h-4 w-4 accent-sky-500"
                  />
                  <span>
                    Deduct approved Leave days from working-day denominator
                  </span>
                </label>

                <div className="pt-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Calendar / Holiday Notes
                  </label>
                  <input
                    type="text"
                    value={calNotes}
                    onChange={(e) => setCalNotes(e.target.value)}
                    placeholder="e.g. Excludes 4 Fridays and 1 public holiday..."
                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#1E2736]">
                <button
                  type="button"
                  onClick={() => {
                    onSaveCalendarSetting({
                      year: calYear,
                      month: calMonth,
                      workingDays,
                      countOfficialOutsideWorkAsPresent: outsideAsPresent,
                      countApprovedLeaveAsExcused: leaveExcused,
                      notes: calNotes,
                    });
                  }}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  Save Working-Day Calendar ({MONTH_NAMES[calMonth - 1]} {calYear})
                </button>
              </div>
            </div>
          )}

          {tab === 'recognition' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#232E40] bg-[#131A26] p-4 text-xs text-slate-300">
                Only enabled and configured recognition rules generate Monthly Achievement badges on GPQ Monthly Performance Passports. Unconfigured rules produce zero badges.
              </div>

              <div className="space-y-2.5">
                {draftRules.map((rule, idx) => (
                  <div
                    key={rule.id}
                    className="grid grid-cols-1 gap-3 rounded-lg border border-[#232E40] bg-[#0D131E] p-3.5 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-6">
                      <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rule.active}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDraftRules((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, active: checked } : r
                              )
                            );
                          }}
                          className="h-4 w-4 accent-emerald-500"
                        />
                        <span>{rule.label}</span>
                      </label>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {rule.description}
                      </p>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-slate-400">
                        Condition
                      </label>
                      <div className="mt-1 font-mono text-xs text-slate-300">
                        {rule.metricKey.replace(/_/g, ' ')} {rule.operator}
                      </div>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-slate-400">
                        Threshold
                      </label>
                      <input
                        type="number"
                        value={rule.threshold}
                        disabled={!rule.active}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setDraftRules((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, threshold: val } : r
                            )
                          );
                        }}
                        className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 disabled:opacity-40"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#1E2736]">
                <button
                  type="button"
                  onClick={() => onSaveRecognitionRules(draftRules)}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Save Recognition Rules
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
