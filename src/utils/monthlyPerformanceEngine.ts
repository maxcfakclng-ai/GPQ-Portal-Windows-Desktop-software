import {
  Buyer,
  GpqActivityEntry,
  GpqAttendanceRecord,
  GpqUser,
  MonthlyCalendarSetting,
  MonthlyManagerReview,
  MonthlyPerformanceSnapshot,
  MonthlyRecognitionLabel,
  MonthlyRecognitionRule,
  MonthlyScoreBreakdownItem,
  MonthlyScoreEvaluation,
  MonthlyScoringConfig,
  PortalDatabase,
} from '../types/erp';

export const MONTH_NAMES = [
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
];

export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export interface MonthDateBounds {
  year: number;
  month: number; // 1-12
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  daysInMonth: number;
  label: string;
  shortLabel: string;
}

export function getMonthDateBounds(year: number, month: number): MonthDateBounds {
  const safeMonth = Math.min(12, Math.max(1, month));
  const daysInMonth = new Date(year, safeMonth, 0).getDate();
  const mm = String(safeMonth).padStart(2, '0');
  const ddEnd = String(daysInMonth).padStart(2, '0');
  return {
    year,
    month: safeMonth,
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${ddEnd}`,
    daysInMonth,
    label: `${MONTH_NAMES[safeMonth - 1]} ${year}`,
    shortLabel: `${MONTH_SHORT_NAMES[safeMonth - 1]} ${String(year).slice(-2)}`,
  };
}

export function getPreviousMonth(
  year: number,
  month: number
): { year: number; month: number } {
  if (month <= 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

export function getNextMonth(
  year: number,
  month: number
): { year: number; month: number } {
  if (month >= 12) return { year: year + 1, month: 1 };
  return { year, month: month + 1 };
}

export function getSixMonthWindow(
  year: number,
  month: number
): MonthDateBounds[] {
  const result: MonthDateBounds[] = [];
  let y = year;
  let m = month;
  for (let i = 0; i < 6; i += 1) {
    result.unshift(getMonthDateBounds(y, m));
    const prev = getPreviousMonth(y, m);
    y = prev.year;
    m = prev.month;
  }
  return result;
}

export interface MonthlyFailureReasonSummary {
  reason: string;
  count: number;
  stages: string[];
  sampleOrders: string[];
}

export interface MonthlyBuyerDefectRow {
  buyerId: string;
  buyerCode: string;
  buyerName: string;
  defectsFound: number;
}

export interface MonthlyBuyerContributionRow {
  buyerId: string;
  buyerCode: string;
  buyerName: string;
  distinctOrdersCount: number;
  orderNumbers: string[];
  inlineConducted: number;
  preFinalConducted: number;
  finalConducted: number;
  ppMeetings: number;
  garmentsChecked: number;
  defectsFound: number;
  totalActions: number;
  entries: GpqActivityEntry[];
}

export interface MonthlyComparisonMetric {
  key: string;
  label: string;
  unit: string;
  previousValue: number;
  currentValue: number;
  absoluteDiff: number;
  pctChange: number | null;
  direction: 'up' | 'down' | 'flat';
  neutralNote: string;
}

export interface MonthlyTrendPoint {
  year: number;
  month: number;
  label: string;
  inlineConducted: number;
  preFinalConducted: number;
  finalConducted: number;
  ppMeetings: number;
  garmentsChecked: number;
  defectsFound: number;
  awarenessPosts: number;
}

export interface EarnedRecognitionBadge {
  ruleId: string;
  label: MonthlyRecognitionLabel;
  description: string;
  actualValueText: string;
}

export interface MonthlyCardComputedMetrics {
  userId: string;
  employeeId: string;
  fullName: string;
  designation: string;
  avatarUrl: string;
  accountStatus: 'Active' | 'Inactive';
  assignedBuyers: Array<{ id: string; buyerCode: string; buyerName: string }>;
  year: number;
  month: number;
  monthLabel: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  buyerFilterId: string;
  buyerFilterName: string;

  // Workload & Volume (units strictly separated!)
  totalActivitySessions: number;
  inlineConducted: number;
  inlinePassed: number;
  inlineFailed: number;
  inlinePassRate: number | null;
  inlineFailRate: number | null;
  inlineGarmentsChecked: number;
  inlineDefectsFound: number;

  preFinalConducted: number;
  preFinalPass: number;
  preFinalFail: number;
  preFinalPassRate: number | null;
  preFinalFailRate: number | null;

  finalConducted: number;
  finalPass: number;
  finalFail: number;
  finalPassRate: number | null;
  finalFailRate: number | null;

  ppMeetings: number;
  samplesCheckedQty: number;
  sampleCheckSessions: number;
  testGarmentsCheckedQty: number;
  testGarmentSessions: number;
  awarenessPosts: number;
  outsideWorkNotesCount: number;

  distinctOrdersWorkedOn: number;
  distinctOrderNumbers: string[];
  distinctBuyersWorkedWith: number;
  assignedActiveOrdersCount: number;

  // Defect Analysis
  totalDefectsFound: number;
  buyerDefectDistribution: MonthlyBuyerDefectRow[];
  commonFailureReasons: MonthlyFailureReasonSummary[];

  // Attendance & Discipline (deduplicated strictly per member + date)
  presentDays: number;
  leaveDays: number;
  absentDays: number;
  officialOutsideWorkDays: number;
  totalRecordedAttendanceDays: number;
  configuredWorkingDays: number | null;
  attendancePct: number | null;
  attendancePolicyNote: string;
  missingEntryDates: string[];
  attendanceLogs: GpqAttendanceRecord[];

  // Month-to-Month & 6-Month Trend
  previousMonthLabel: string;
  comparisons: MonthlyComparisonMetric[];
  sixMonthTrend: MonthlyTrendPoint[];

  // Buyer-Wise Contribution
  buyerContributions: MonthlyBuyerContributionRow[];
  unassignedActivities: {
    inlineConducted: number;
    garmentsChecked: number;
    defectsFound: number;
    samplesCheckedQty: number;
    testGarmentsCheckedQty: number;
    awarenessPosts: number;
    outsideWorkNotesCount: number;
    entries: GpqActivityEntry[];
  };

  // Scoring & Recognition
  scoreEvaluation: MonthlyScoreEvaluation;
  previousMonthScore: number | null;
  earnedBadges: EarnedRecognitionBadge[];
}

export interface MonthlyPassportResult {
  isFinalized: boolean;
  snapshot: MonthlyPerformanceSnapshot | null;
  metrics: MonthlyCardComputedMetrics;
  liveMetrics: MonthlyCardComputedMetrics;
  review: MonthlyManagerReview | null;
  rawMonthEntries: GpqActivityEntry[];
}

function getDeduplicatedAttendanceForMonth(
  records: GpqAttendanceRecord[],
  gpqUserId: string,
  startDate: string,
  endDate: string
): GpqAttendanceRecord[] {
  const uniqueByDate = new Map<string, GpqAttendanceRecord>();
  for (const rec of records) {
    if (rec.submissionStatus !== 'SUBMITTED') continue;
    if (rec.gpqUserId !== gpqUserId) continue;
    const d = rec.activityDate.slice(0, 10);
    if (d < startDate || d > endDate) continue;
    const existing = uniqueByDate.get(d);
    if (!existing || rec.updatedAt > existing.updatedAt) {
      uniqueByDate.set(d, rec);
    }
  }
  return Array.from(uniqueByDate.values()).sort((a, b) =>
    b.activityDate.localeCompare(a.activityDate)
  );
}

function getMissingWeekdaysInMonth(
  year: number,
  month: number,
  recordedDates: Set<string>
): string[] {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();
  const missing: string[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(
      day
    ).padStart(2, '0')}`;
    if (iso > todayIso) break;
    const weekday = new Date(year, month - 1, day).getDay();
    // Standard 5-day workweek check (Monday-Friday) or flag missing business weekdays
    if (weekday === 0 || weekday === 6) continue;
    if (!recordedDates.has(iso)) {
      missing.push(iso);
    }
  }
  return missing;
}

function computeBasePeriodStats(
  db: PortalDatabase,
  user: GpqUser,
  bounds: MonthDateBounds,
  buyerIdFilter: string
) {
  const submittedEntries = db.gpqActivityEntries.filter(
    (e) =>
      e.submissionStatus === 'SUBMITTED' &&
      e.source === 'GPQ_DAILY_ACTIVITY' &&
      e.gpqUserId === user.id &&
      e.activityDate.slice(0, 10) >= bounds.startDate &&
      e.activityDate.slice(0, 10) <= bounds.endDate &&
      (!buyerIdFilter || e.buyerId === buyerIdFilter)
  );

  let inlineConducted = 0;
  let inlinePassed = 0;
  let inlineFailed = 0;
  let inlineGarmentsChecked = 0;
  let inlineDefectsFound = 0;

  let preFinalConducted = 0;
  let preFinalPass = 0;
  let preFinalFail = 0;

  let finalConducted = 0;
  let finalPass = 0;
  let finalFail = 0;

  let ppMeetings = 0;
  let samplesCheckedQty = 0;
  let sampleCheckSessions = 0;
  let testGarmentsCheckedQty = 0;
  let testGarmentSessions = 0;
  let awarenessPosts = 0;
  let awarenessLogCount = 0;
  let outsideWorkNotesCount = 0;

  const distinctOrderIds = new Set<string>();
  const distinctOrderNumberSet = new Set<string>();
  const distinctBuyerIds = new Set<string>();

  for (const e of submittedEntries) {
    if (e.orderId) {
      distinctOrderIds.add(e.orderId);
      if (e.orderNumber) distinctOrderNumberSet.add(e.orderNumber);
    }
    if (e.buyerId) {
      distinctBuyerIds.add(e.buyerId);
    }

    switch (e.activityType) {
      case 'GPQ_INLINE':
        inlineConducted += e.inlineConducted || 0;
        inlinePassed += e.inlinePassed || 0;
        inlineFailed += e.inlineFailed || 0;
        inlineGarmentsChecked += e.garmentsChecked || 0;
        inlineDefectsFound += e.defectsFound || 0;
        break;
      case 'PRE_FINAL':
        preFinalConducted += 1;
        if (e.inspectionResult === 'PASS') preFinalPass += 1;
        else if (e.inspectionResult === 'FAIL') preFinalFail += 1;
        break;
      case 'FINAL':
        finalConducted += 1;
        if (e.inspectionResult === 'PASS') finalPass += 1;
        else if (e.inspectionResult === 'FAIL') finalFail += 1;
        break;
      case 'PP_MEETING':
        ppMeetings += 1;
        break;
      case 'SAMPLE_CHECK':
        sampleCheckSessions += 1;
        samplesCheckedQty += e.quantityChecked || 0;
        break;
      case 'TEST_GARMENT_CHECK':
        testGarmentSessions += 1;
        testGarmentsCheckedQty += e.quantityChecked || 0;
        break;
      case 'AWARENESS_POST':
        awarenessLogCount += 1;
        awarenessPosts += e.awarenessCount || 0;
        break;
      case 'OUTSIDE_WORK':
        outsideWorkNotesCount += 1;
        break;
    }
  }

  const attendanceLogs = getDeduplicatedAttendanceForMonth(
    db.gpqAttendanceRecords,
    user.id,
    bounds.startDate,
    bounds.endDate
  );

  let presentDays = 0;
  let leaveDays = 0;
  let absentDays = 0;
  let officialOutsideWorkDays = 0;
  const recordedDateSet = new Set<string>();

  for (const att of attendanceLogs) {
    recordedDateSet.add(att.activityDate.slice(0, 10));
    if (att.status === 'Present') presentDays += 1;
    else if (att.status === 'Leave') leaveDays += 1;
    else if (att.status === 'Absent') absentDays += 1;
    else if (att.status === 'Official Outside Work') officialOutsideWorkDays += 1;
  }

  const totalActivitySessions =
    inlineConducted +
    preFinalConducted +
    finalConducted +
    ppMeetings +
    sampleCheckSessions +
    testGarmentSessions +
    awarenessLogCount +
    outsideWorkNotesCount;

  const calendar: MonthlyCalendarSetting | undefined =
    db.monthlyCalendarSettings.find(
      (c) => c.year === bounds.year && c.month === bounds.month
    );

  let configuredWorkingDays: number | null = null;
  let attendancePct: number | null = null;
  let attendancePolicyNote =
    'Working-day calendar not configured for this month. Individual attendance counts shown without invented percentages.';

  if (calendar && calendar.workingDays > 0) {
    configuredWorkingDays = calendar.workingDays;
    const attendedNumerator =
      presentDays +
      (calendar.countOfficialOutsideWorkAsPresent ? officialOutsideWorkDays : 0);
    const effectiveDenominator = calendar.countApprovedLeaveAsExcused
      ? Math.max(1, calendar.workingDays - leaveDays)
      : calendar.workingDays;

    attendancePct = Math.min(
      100,
      Number(((attendedNumerator / effectiveDenominator) * 100).toFixed(1))
    );
    attendancePolicyNote = `Configured ${calendar.workingDays} working days · ${
      calendar.countOfficialOutsideWorkAsPresent
        ? 'Official Outside Work counted as present'
        : 'Present days only'
    }${calendar.countApprovedLeaveAsExcused ? ' · Approved Leave excused' : ''}`;
  }

  return {
    submittedEntries,
    totalActivitySessions,
    inlineConducted,
    inlinePassed,
    inlineFailed,
    inlinePassRate:
      inlineConducted > 0
        ? Number(((inlinePassed / inlineConducted) * 100).toFixed(1))
        : null,
    inlineFailRate:
      inlineConducted > 0
        ? Number(((inlineFailed / inlineConducted) * 100).toFixed(1))
        : null,
    inlineGarmentsChecked,
    inlineDefectsFound,
    preFinalConducted,
    preFinalPass,
    preFinalFail,
    preFinalPassRate:
      preFinalConducted > 0
        ? Number(((preFinalPass / preFinalConducted) * 100).toFixed(1))
        : null,
    preFinalFailRate:
      preFinalConducted > 0
        ? Number(((preFinalFail / preFinalConducted) * 100).toFixed(1))
        : null,
    finalConducted,
    finalPass,
    finalFail,
    finalPassRate:
      finalConducted > 0
        ? Number(((finalPass / finalConducted) * 100).toFixed(1))
        : null,
    finalFailRate:
      finalConducted > 0
        ? Number(((finalFail / finalConducted) * 100).toFixed(1))
        : null,
    ppMeetings,
    samplesCheckedQty,
    sampleCheckSessions,
    testGarmentsCheckedQty,
    testGarmentSessions,
    awarenessPosts,
    outsideWorkNotesCount,
    distinctOrdersWorkedOn: distinctOrderIds.size,
    distinctOrderNumbers: Array.from(distinctOrderNumberSet).sort(),
    distinctBuyersWorkedWith: distinctBuyerIds.size,
    attendanceLogs,
    presentDays,
    leaveDays,
    absentDays,
    officialOutsideWorkDays,
    totalRecordedAttendanceDays: attendanceLogs.length,
    configuredWorkingDays,
    attendancePct,
    attendancePolicyNote,
    missingEntryDates: getMissingWeekdaysInMonth(
      bounds.year,
      bounds.month,
      recordedDateSet
    ),
  };
}

export function evaluateMonthlyScore(
  config: MonthlyScoringConfig,
  stats: ReturnType<typeof computeBasePeriodStats>,
  assignedActiveOrdersCount: number
): MonthlyScoreEvaluation {
  const activeCriteria = config.criteria.filter((c) => c.active && c.weight > 0);
  const weightSum = activeCriteria.reduce((s, c) => s + c.weight, 0);

  if (!config.approved || Math.abs(weightSum - 100) > 0.01) {
    return {
      configured: false,
      totalScore: null,
      gradeLabel: null,
      gradeTone: null,
      formulaVersion: null,
      breakdown: [],
    };
  }

  // First pass: evaluate raw scores and applicability (never penalize N/A or zero-opportunity metrics)
  const rawEvaluations = activeCriteria.map((crit) => {
    let rawScore: number | null = null;
    let applicable = true;
    let explanation = '';

    switch (crit.key) {
      case 'productivity': {
        const target = Math.max(1, crit.monthlyTarget || 25);
        const completed =
          stats.inlineConducted +
          stats.preFinalConducted +
          stats.finalConducted +
          stats.ppMeetings +
          stats.sampleCheckSessions +
          stats.testGarmentSessions;
        rawScore = Math.min(100, Number(((completed / target) * 100).toFixed(1)));
        explanation = `${completed} completed sessions vs benchmark target of ${target}`;
        break;
      }
      case 'inspection_quality': {
        const totalInspections =
          stats.inlineConducted + stats.preFinalConducted + stats.finalConducted;
        const totalPassed =
          stats.inlinePassed + stats.preFinalPass + stats.finalPass;
        if (totalInspections === 0) {
          applicable = false;
          rawScore = null;
          explanation =
            'No inspections conducted in period (excluded without penalty)';
        } else {
          rawScore = Number(((totalPassed / totalInspections) * 100).toFixed(1));
          explanation = `${totalPassed} passed out of ${totalInspections} total inspections`;
        }
        break;
      }
      case 'attendance': {
        if (stats.attendancePct === null) {
          applicable = false;
          rawScore = null;
          explanation =
            'Working-day calendar not configured for this month (excluded without penalty)';
        } else {
          rawScore = stats.attendancePct;
          explanation = `${stats.presentDays} present + ${stats.officialOutsideWorkDays} outside work vs ${stats.configuredWorkingDays} working days`;
        }
        break;
      }
      case 'assigned_workload': {
        if (assignedActiveOrdersCount === 0 && stats.distinctOrdersWorkedOn === 0) {
          applicable = false;
          rawScore = null;
          explanation =
            'No assigned active orders in scope (excluded without penalty)';
        } else {
          const target = Math.max(
            1,
            assignedActiveOrdersCount || crit.monthlyTarget || 1
          );
          rawScore = Math.min(
            100,
            Number(((stats.distinctOrdersWorkedOn / target) * 100).toFixed(1))
          );
          explanation = `${stats.distinctOrdersWorkedOn} distinct orders worked on vs ${target} assigned orders`;
        }
        break;
      }
      case 'pp_meeting_contribution': {
        const target = Math.max(1, crit.monthlyTarget || 4);
        rawScore = Math.min(
          100,
          Number(((stats.ppMeetings / target) * 100).toFixed(1))
        );
        explanation = `${stats.ppMeetings} PP meetings conducted vs benchmark of ${target}`;
        break;
      }
      case 'awareness_and_testing': {
        const target = Math.max(1, crit.monthlyTarget || 10);
        const total = stats.awarenessPosts + stats.testGarmentsCheckedQty;
        rawScore = Math.min(100, Number(((total / target) * 100).toFixed(1)));
        explanation = `${total} awareness posts & test garments vs target of ${target}`;
        break;
      }
    }

    return { crit, rawScore, applicable, explanation };
  });

  const applicableWeightSum = rawEvaluations
    .filter((r) => r.applicable && r.rawScore !== null)
    .reduce((s, r) => s + r.crit.weight, 0);

  if (applicableWeightSum <= 0) {
    return {
      configured: true,
      totalScore: null,
      gradeLabel: null,
      gradeTone: null,
      formulaVersion: config.version,
      breakdown: rawEvaluations.map((r) => ({
        criterionId: r.crit.id,
        key: r.crit.key,
        label: r.crit.label,
        configuredWeight: r.crit.weight,
        effectiveWeight: 0,
        rawScore: r.rawScore,
        weightedPoints: 0,
        applicable: r.applicable,
        explanation: r.explanation,
      })),
    };
  }

  let runningTotal = 0;
  const breakdown: MonthlyScoreBreakdownItem[] = rawEvaluations.map((r) => {
    if (!r.applicable || r.rawScore === null) {
      return {
        criterionId: r.crit.id,
        key: r.crit.key,
        label: r.crit.label,
        configuredWeight: r.crit.weight,
        effectiveWeight: 0,
        rawScore: null,
        weightedPoints: 0,
        applicable: false,
        explanation: r.explanation,
      };
    }
    const effectiveWeight = Number(
      ((r.crit.weight / applicableWeightSum) * 100).toFixed(1)
    );
    const weightedPoints = Number(
      ((r.rawScore * effectiveWeight) / 100).toFixed(2)
    );
    runningTotal += weightedPoints;
    return {
      criterionId: r.crit.id,
      key: r.crit.key,
      label: r.crit.label,
      configuredWeight: r.crit.weight,
      effectiveWeight,
      rawScore: r.rawScore,
      weightedPoints,
      applicable: true,
      explanation: r.explanation,
    };
  });

  const totalScore = Math.min(100, Number(runningTotal.toFixed(1)));
  const sortedBands = [...config.gradeBands].sort(
    (a, b) => b.minScore - a.minScore
  );
  const matchedBand =
    sortedBands.find((b) => totalScore >= b.minScore) || sortedBands[sortedBands.length - 1];

  return {
    configured: true,
    totalScore,
    gradeLabel: matchedBand?.label || null,
    gradeTone: matchedBand?.tone || null,
    formulaVersion: config.version,
    breakdown,
  };
}

function evaluateRecognitionRules(
  rules: MonthlyRecognitionRule[],
  stats: ReturnType<typeof computeBasePeriodStats>,
  prevStats: ReturnType<typeof computeBasePeriodStats>
): EarnedRecognitionBadge[] {
  const activeRules = rules.filter((r) => r.active);
  if (activeRules.length === 0) return [];

  const earned: EarnedRecognitionBadge[] = [];

  for (const rule of activeRules) {
    let actual: number | null = null;
    let actualValueText = 'N/A';

    switch (rule.metricKey) {
      case 'total_sessions':
        actual = stats.totalActivitySessions;
        actualValueText = `${actual} sessions`;
        break;
      case 'inline_pass_rate':
        actual = stats.inlinePassRate;
        actualValueText = actual !== null ? `${actual}%` : 'N/A';
        break;
      case 'prefinal_final_pass_rate': {
        const total = stats.preFinalConducted + stats.finalConducted;
        const passed = stats.preFinalPass + stats.finalPass;
        actual = total > 0 ? Number(((passed / total) * 100).toFixed(1)) : null;
        actualValueText = actual !== null ? `${actual}%` : 'N/A';
        break;
      }
      case 'pp_meetings':
        actual = stats.ppMeetings;
        actualValueText = `${actual} PP meetings`;
        break;
      case 'present_days':
        actual = stats.presentDays + stats.officialOutsideWorkDays;
        actualValueText = `${actual} days`;
        break;
      case 'attendance_pct':
        actual = stats.attendancePct;
        actualValueText = actual !== null ? `${actual}%` : 'N/A';
        break;
      case 'month_over_month_delta':
        if (prevStats.totalActivitySessions > 0) {
          actual = Number(
            (
              ((stats.totalActivitySessions - prevStats.totalActivitySessions) /
                prevStats.totalActivitySessions) *
              100
            ).toFixed(1)
          );
          actualValueText = `${actual >= 0 ? '+' : ''}${actual}% MoM`;
        } else {
          actual = null;
        }
        break;
    }

    if (actual === null) continue;
    const passes =
      rule.operator === '>=' ? actual >= rule.threshold : actual <= rule.threshold;
    if (passes) {
      earned.push({
        ruleId: rule.id,
        label: rule.label,
        description: rule.description,
        actualValueText,
      });
    }
  }

  return earned;
}

function makeComparisonRow(
  key: string,
  label: string,
  unit: string,
  previousValue: number,
  currentValue: number,
  neutralNote: string
): MonthlyComparisonMetric {
  const absoluteDiff = currentValue - previousValue;
  const pctChange =
    previousValue > 0
      ? Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1))
      : currentValue === 0
      ? 0
      : null;
  const direction: 'up' | 'down' | 'flat' =
    absoluteDiff > 0 ? 'up' : absoluteDiff < 0 ? 'down' : 'flat';
  return {
    key,
    label,
    unit,
    previousValue,
    currentValue,
    absoluteDiff,
    pctChange,
    direction,
    neutralNote,
  };
}

export function computeMonthlyMemberPassport(
  db: PortalDatabase,
  params: {
    gpqUserId: string;
    year: number;
    month: number;
    buyerId?: string;
    ignoreSnapshot?: boolean;
  }
): MonthlyPassportResult | null {
  const user = db.users.find((u) => u.id === params.gpqUserId);
  if (!user) return null;

  const buyerIdFilter = params.buyerId || '';
  const bounds = getMonthDateBounds(params.year, params.month);
  const prevRef = getPreviousMonth(params.year, params.month);
  const prevBounds = getMonthDateBounds(prevRef.year, prevRef.month);

  const assignedBuyers = db.buyers
    .filter(
      (b) =>
        b.assignedGpqId === user.id || user.assignedBuyerIds.includes(b.id)
    )
    .map((b) => ({ id: b.id, buyerCode: b.buyerCode, buyerName: b.buyerName }));

  const buyerMap = new Map<string, Buyer>(db.buyers.map((b) => [b.id, b]));
  const assignedBuyerIdSet = new Set(assignedBuyers.map((b) => b.id));

  // Distinct orders assigned to this GPQ member via buyer ownership
  const assignedOrderSet = new Set<string>();
  for (const order of db.orders) {
    if (buyerIdFilter && order.buyerId !== buyerIdFilter) continue;
    const b = buyerMap.get(order.buyerId);
    if (b?.assignedGpqId === user.id || assignedBuyerIdSet.has(order.buyerId)) {
      assignedOrderSet.add(order.id);
    }
  }

  const currStats = computeBasePeriodStats(db, user, bounds, buyerIdFilter);
  const prevStats = computeBasePeriodStats(db, user, prevBounds, buyerIdFilter);

  // Common failure reasons from actual saved failureReason strings
  const reasonMap = new Map<
    string,
    { count: number; stages: Set<string>; orders: Set<string> }
  >();
  for (const e of currStats.submittedEntries) {
    const reasonsToLog: string[] = [];
    if ((e.activityType === 'PRE_FINAL' || e.activityType === 'FINAL') && e.inspectionResult === 'FAIL' && e.failureReason?.trim()) {
      reasonsToLog.push(e.failureReason.trim());
    }
    if (e.activityType === 'GPQ_INLINE' && Array.isArray(e.failureReasons)) {
      for (const r of e.failureReasons) {
        if (r?.trim()) reasonsToLog.push(r.trim());
      }
    }
    for (const r of reasonsToLog) {
      const existing = reasonMap.get(r) || {
        count: 0,
        stages: new Set<string>(),
        orders: new Set<string>(),
      };
      existing.count += 1;
      existing.stages.add(
        e.activityType === 'PRE_FINAL'
          ? 'Pre-Final'
          : e.activityType === 'FINAL'
          ? 'Final'
          : 'GPQ Inline'
      );
      if (e.orderNumber) existing.orders.add(e.orderNumber);
      reasonMap.set(r, existing);
    }
  }
  const commonFailureReasons: MonthlyFailureReasonSummary[] = Array.from(
    reasonMap.entries()
  )
    .map(([reason, info]) => ({
      reason,
      count: info.count,
      stages: Array.from(info.stages),
      sampleOrders: Array.from(info.orders).slice(0, 4),
    }))
    .sort((a, b) => b.count - a.count);

  // Buyer-wise contribution & buyer-wise defect distribution
  const buyerContribMap = new Map<
    string,
    {
      buyer: Buyer;
      orderIds: Set<string>;
      orderNumbers: Set<string>;
      inlineConducted: number;
      preFinalConducted: number;
      finalConducted: number;
      ppMeetings: number;
      garmentsChecked: number;
      defectsFound: number;
      entries: GpqActivityEntry[];
    }
  >();

  const unassignedActivities = {
    inlineConducted: 0,
    garmentsChecked: 0,
    defectsFound: 0,
    samplesCheckedQty: 0,
    testGarmentsCheckedQty: 0,
    awarenessPosts: 0,
    outsideWorkNotesCount: 0,
    entries: [] as GpqActivityEntry[],
  };

  for (const e of currStats.submittedEntries) {
    const buyer = e.buyerId ? buyerMap.get(e.buyerId) : undefined;
    if (!buyer) {
      unassignedActivities.entries.push(e);
      if (e.activityType === 'GPQ_INLINE') {
        unassignedActivities.inlineConducted += e.inlineConducted || 0;
        unassignedActivities.garmentsChecked += e.garmentsChecked || 0;
        unassignedActivities.defectsFound += e.defectsFound || 0;
      } else if (e.activityType === 'SAMPLE_CHECK') {
        unassignedActivities.samplesCheckedQty += e.quantityChecked || 0;
      } else if (e.activityType === 'TEST_GARMENT_CHECK') {
        unassignedActivities.testGarmentsCheckedQty += e.quantityChecked || 0;
      } else if (e.activityType === 'AWARENESS_POST') {
        unassignedActivities.awarenessPosts += e.awarenessCount || 0;
      } else if (e.activityType === 'OUTSIDE_WORK') {
        unassignedActivities.outsideWorkNotesCount += 1;
      }
      continue;
    }

    const bucket = buyerContribMap.get(buyer.id) || {
      buyer,
      orderIds: new Set<string>(),
      orderNumbers: new Set<string>(),
      inlineConducted: 0,
      preFinalConducted: 0,
      finalConducted: 0,
      ppMeetings: 0,
      garmentsChecked: 0,
      defectsFound: 0,
      entries: [],
    };
    bucket.entries.push(e);
    if (e.orderId) {
      bucket.orderIds.add(e.orderId);
      if (e.orderNumber) bucket.orderNumbers.add(e.orderNumber);
    }
    if (e.activityType === 'GPQ_INLINE') {
      bucket.inlineConducted += e.inlineConducted || 0;
      bucket.garmentsChecked += e.garmentsChecked || 0;
      bucket.defectsFound += e.defectsFound || 0;
    } else if (e.activityType === 'PRE_FINAL') {
      bucket.preFinalConducted += 1;
    } else if (e.activityType === 'FINAL') {
      bucket.finalConducted += 1;
    } else if (e.activityType === 'PP_MEETING') {
      bucket.ppMeetings += 1;
    }
    buyerContribMap.set(buyer.id, bucket);
  }

  const buyerContributions: MonthlyBuyerContributionRow[] = Array.from(
    buyerContribMap.values()
  )
    .map((b) => ({
      buyerId: b.buyer.id,
      buyerCode: b.buyer.buyerCode,
      buyerName: b.buyer.buyerName,
      distinctOrdersCount: b.orderIds.size,
      orderNumbers: Array.from(b.orderNumbers).sort(),
      inlineConducted: b.inlineConducted,
      preFinalConducted: b.preFinalConducted,
      finalConducted: b.finalConducted,
      ppMeetings: b.ppMeetings,
      garmentsChecked: b.garmentsChecked,
      defectsFound: b.defectsFound,
      totalActions:
        b.inlineConducted +
        b.preFinalConducted +
        b.finalConducted +
        b.ppMeetings,
      entries: b.entries.sort((a, x) => x.activityDate.localeCompare(a.activityDate)),
    }))
    .sort((a, b) => b.totalActions - a.totalActions || b.distinctOrdersCount - a.distinctOrdersCount);

  const buyerDefectDistribution: MonthlyBuyerDefectRow[] = buyerContributions
    .filter((b) => b.defectsFound > 0)
    .map((b) => ({
      buyerId: b.buyerId,
      buyerCode: b.buyerCode,
      buyerName: b.buyerName,
      defectsFound: b.defectsFound,
    }));

  // 6-Month Trend
  const sixMonthWindow = getSixMonthWindow(params.year, params.month);
  const sixMonthTrend: MonthlyTrendPoint[] = sixMonthWindow.map((w) => {
    const s =
      w.year === bounds.year && w.month === bounds.month
        ? currStats
        : w.year === prevBounds.year && w.month === prevBounds.month
        ? prevStats
        : computeBasePeriodStats(db, user, w, buyerIdFilter);
    return {
      year: w.year,
      month: w.month,
      label: w.shortLabel,
      inlineConducted: s.inlineConducted,
      preFinalConducted: s.preFinalConducted,
      finalConducted: s.finalConducted,
      ppMeetings: s.ppMeetings,
      garmentsChecked: s.inlineGarmentsChecked,
      defectsFound: s.inlineDefectsFound,
      awarenessPosts: s.awarenessPosts,
    };
  });

  // Month-to-Month comparison (neutral, management-interpreted descriptions)
  const comparisons: MonthlyComparisonMetric[] = [
    makeComparisonRow(
      'inlineConducted',
      'Total Inline Inspections',
      'sessions',
      prevStats.inlineConducted,
      currStats.inlineConducted,
      'Higher session count reflects increased line inspection volume.'
    ),
    makeComparisonRow(
      'preFinalConducted',
      'Pre-Final Inspections',
      'attempts',
      prevStats.preFinalConducted,
      currStats.preFinalConducted,
      'Reflects pre-shipment verification attempts logged.'
    ),
    makeComparisonRow(
      'finalConducted',
      'Final Inspections',
      'attempts',
      prevStats.finalConducted,
      currStats.finalConducted,
      'Reflects final buyer shipment readiness audits conducted.'
    ),
    makeComparisonRow(
      'ppMeetings',
      'PP Meetings',
      'meetings',
      prevStats.ppMeetings,
      currStats.ppMeetings,
      'Pre-production coordination and sign-off meetings held.'
    ),
    makeComparisonRow(
      'garmentsChecked',
      'Garments Checked',
      'pcs',
      prevStats.inlineGarmentsChecked,
      currStats.inlineGarmentsChecked,
      'Physical garment checking volume across GPQ inline audits.'
    ),
    makeComparisonRow(
      'defectsFound',
      'Defects Found',
      'defects',
      prevStats.inlineDefectsFound,
      currStats.inlineDefectsFound,
      'Higher defect count may indicate larger checking volume or stronger defect detection.'
    ),
    makeComparisonRow(
      'awarenessPosts',
      'Awareness Posts',
      'posts',
      prevStats.awarenessPosts,
      currStats.awarenessPosts,
      'Quality briefing and floor awareness postings logged.'
    ),
    makeComparisonRow(
      'leaveDays',
      'Leave Days',
      'days',
      prevStats.leaveDays,
      currStats.leaveDays,
      'Approved leave days logged on unique working dates.'
    ),
    makeComparisonRow(
      'absentDays',
      'Absent Days',
      'days',
      prevStats.absentDays,
      currStats.absentDays,
      'Unscheduled absence days logged on unique working dates.'
    ),
  ];

  const scoreEvaluation = evaluateMonthlyScore(
    db.monthlyScoringConfig,
    currStats,
    assignedOrderSet.size
  );
  const prevScoreEval = evaluateMonthlyScore(
    db.monthlyScoringConfig,
    prevStats,
    assignedOrderSet.size
  );

  const earnedBadges = evaluateRecognitionRules(
    db.monthlyRecognitionRules,
    currStats,
    prevStats
  );

  const liveMetrics: MonthlyCardComputedMetrics = {
    userId: user.id,
    employeeId: user.employeeId,
    fullName: user.fullName,
    designation: user.designation,
    avatarUrl: user.avatarUrl,
    accountStatus: user.status,
    assignedBuyers,
    year: params.year,
    month: params.month,
    monthLabel: bounds.label,
    periodStart: bounds.startDate,
    periodEnd: bounds.endDate,
    generatedAt: new Date().toISOString(),
    buyerFilterId: buyerIdFilter,
    buyerFilterName: buyerIdFilter
      ? buyerMap.get(buyerIdFilter)?.buyerName || 'Selected Buyer'
      : 'All Assigned & Worked Buyers',

    totalActivitySessions: currStats.totalActivitySessions,
    inlineConducted: currStats.inlineConducted,
    inlinePassed: currStats.inlinePassed,
    inlineFailed: currStats.inlineFailed,
    inlinePassRate: currStats.inlinePassRate,
    inlineFailRate: currStats.inlineFailRate,
    inlineGarmentsChecked: currStats.inlineGarmentsChecked,
    inlineDefectsFound: currStats.inlineDefectsFound,

    preFinalConducted: currStats.preFinalConducted,
    preFinalPass: currStats.preFinalPass,
    preFinalFail: currStats.preFinalFail,
    preFinalPassRate: currStats.preFinalPassRate,
    preFinalFailRate: currStats.preFinalFailRate,

    finalConducted: currStats.finalConducted,
    finalPass: currStats.finalPass,
    finalFail: currStats.finalFail,
    finalPassRate: currStats.finalPassRate,
    finalFailRate: currStats.finalFailRate,

    ppMeetings: currStats.ppMeetings,
    samplesCheckedQty: currStats.samplesCheckedQty,
    sampleCheckSessions: currStats.sampleCheckSessions,
    testGarmentsCheckedQty: currStats.testGarmentsCheckedQty,
    testGarmentSessions: currStats.testGarmentSessions,
    awarenessPosts: currStats.awarenessPosts,
    outsideWorkNotesCount: currStats.outsideWorkNotesCount,

    distinctOrdersWorkedOn: currStats.distinctOrdersWorkedOn,
    distinctOrderNumbers: currStats.distinctOrderNumbers,
    distinctBuyersWorkedWith: currStats.distinctBuyersWorkedWith,
    assignedActiveOrdersCount: assignedOrderSet.size,

    totalDefectsFound: currStats.inlineDefectsFound,
    buyerDefectDistribution,
    commonFailureReasons,

    presentDays: currStats.presentDays,
    leaveDays: currStats.leaveDays,
    absentDays: currStats.absentDays,
    officialOutsideWorkDays: currStats.officialOutsideWorkDays,
    totalRecordedAttendanceDays: currStats.totalRecordedAttendanceDays,
    configuredWorkingDays: currStats.configuredWorkingDays,
    attendancePct: currStats.attendancePct,
    attendancePolicyNote: currStats.attendancePolicyNote,
    missingEntryDates: currStats.missingEntryDates,
    attendanceLogs: currStats.attendanceLogs,

    previousMonthLabel: prevBounds.label,
    comparisons,
    sixMonthTrend,

    buyerContributions,
    unassignedActivities,

    scoreEvaluation,
    previousMonthScore: prevScoreEval.totalScore,
    earnedBadges,
  };

  // Check for finalized historical snapshot (only applies when viewing full month without a buyer filter)
  const snapshot =
    db.monthlyPerformanceSnapshots.find(
      (s) =>
        s.gpqUserId === user.id &&
        s.year === params.year &&
        s.month === params.month
    ) || null;

  let activeMetrics = liveMetrics;
  let isFinalized = false;

  if (snapshot && !buyerIdFilter && !params.ignoreSnapshot) {
    try {
      const parsed = JSON.parse(snapshot.metricsJson) as MonthlyCardComputedMetrics;
      if (parsed && parsed.userId === user.id) {
        activeMetrics = parsed;
        isFinalized = true;
      }
    } catch {
      // fallback to live metrics if snapshot JSON corrupt
    }
  }

  const review =
    db.monthlyManagerReviews.find(
      (r) =>
        r.gpqUserId === user.id &&
        r.year === params.year &&
        r.month === params.month
    ) || null;

  return {
    isFinalized,
    snapshot,
    metrics: activeMetrics,
    liveMetrics,
    review,
    rawMonthEntries: currStats.submittedEntries,
  };
}

export interface DepartmentMemberOverviewRow {
  user: GpqUser;
  passport: MonthlyPassportResult;
  score: number | null;
  combinedPassRate: number | null;
  totalInspections: number;
  momDeltaPct: number | null;
}

export function computeDepartmentMonthlyOverview(
  db: PortalDatabase,
  year: number,
  month: number,
  buyerId?: string
): {
  memberRows: DepartmentMemberOverviewRow[];
  buyerWorkloadMatrix: Array<{
    buyer: Buyer;
    totalDistinctOrders: number;
    totalInspections: number;
    totalPpMeetings: number;
    contributors: Array<{ userId: string; fullName: string; actions: number }>;
  }>;
} {
  const memberRows: DepartmentMemberOverviewRow[] = [];

  for (const user of db.users) {
    const passport = computeMonthlyMemberPassport(db, {
      gpqUserId: user.id,
      year,
      month,
      buyerId,
    });
    if (!passport) continue;

    const m = passport.metrics;
    const totalInspections =
      m.inlineConducted + m.preFinalConducted + m.finalConducted;
    const totalPassed = m.inlinePassed + m.preFinalPass + m.finalPass;
    const combinedPassRate =
      totalInspections > 0
        ? Number(((totalPassed / totalInspections) * 100).toFixed(1))
        : null;

    const prevSessions = m.comparisons
      .filter((c) =>
        ['inlineConducted', 'preFinalConducted', 'finalConducted', 'ppMeetings'].includes(
          c.key
        )
      )
      .reduce((s, c) => s + c.previousValue, 0);
    const currSessions =
      m.inlineConducted + m.preFinalConducted + m.finalConducted + m.ppMeetings;
    const momDeltaPct =
      prevSessions > 0
        ? Number((((currSessions - prevSessions) / prevSessions) * 100).toFixed(1))
        : null;

    memberRows.push({
      user,
      passport,
      score: m.scoreEvaluation.totalScore,
      combinedPassRate,
      totalInspections,
      momDeltaPct,
    });
  }

  // Buyer-wise team workload distribution
  const buyerWorkloadMatrix = db.buyers
    .filter((b) => !buyerId || b.id === buyerId)
    .map((buyer) => {
      const contributors: Array<{
        userId: string;
        fullName: string;
        actions: number;
      }> = [];
      let totalDistinctOrders = 0;
      let totalInspections = 0;
      let totalPpMeetings = 0;

      for (const row of memberRows) {
        const bc = row.passport.metrics.buyerContributions.find(
          (c) => c.buyerId === buyer.id
        );
        if (bc) {
          totalDistinctOrders += bc.distinctOrdersCount;
          totalInspections +=
            bc.inlineConducted + bc.preFinalConducted + bc.finalConducted;
          totalPpMeetings += bc.ppMeetings;
          contributors.push({
            userId: row.user.id,
            fullName: row.user.fullName,
            actions: bc.totalActions,
          });
        }
      }

      return {
        buyer,
        totalDistinctOrders,
        totalInspections,
        totalPpMeetings,
        contributors: contributors.sort((a, b) => b.actions - a.actions),
      };
    });

  return { memberRows, buyerWorkloadMatrix };
}
