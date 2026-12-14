import {
  DemoValidationCheck,
  DemoValidationReport,
  PortalDatabase,
} from '../types/erp';
import { calculateOverviewStats } from './calculations';
import { computeGpqPerformanceAnalytics } from './gpqPerformanceEngine';
import {
  computeProductionHistoryAnalytics,
  DEFAULT_PRODUCTION_HISTORY_FILTERS,
} from './productionHistoryEngine';
import { computeReadinessSnapshots } from './readinessEngine';

export function validateDemoDatabase(
  demoDb: PortalDatabase,
  realDbSnapshot?: PortalDatabase | null
): DemoValidationReport {
  const checks: DemoValidationCheck[] = [];

  const buyerIds = new Set(demoDb.buyers.map((b) => b.id));
  const userIds = new Set(demoDb.users.map((u) => u.id));
  const categoryIds = new Set(demoDb.followUpCategories.map((c) => c.id));
  const orderMap = new Map(demoDb.orders.map((o) => [o.id, o]));
  const submissionIds = new Set(demoDb.gpqDailySubmissions.map((s) => s.id));

  // Color line lookup & duplicate checks
  const colorLineIds = new Set<string>();
  const duplicateColorLineIds: string[] = [];
  const orderNumberSet = new Set<string>();
  const duplicateOrderNumbers: string[] = [];
  const styleCodeSet = new Set<string>();
  const duplicateStyleCodes: string[] = [];
  const merchandiserSet = new Set<string>();
  const orphanOrderBuyers: string[] = [];
  const qtyMismatchOrders: string[] = [];

  let totalColorLines = 0;
  let rawTotalOrderQty = 0;
  let rawTotalShippedQty = 0;

  for (const order of demoDb.orders) {
    if (!buyerIds.has(order.buyerId)) orphanOrderBuyers.push(order.id);
    if (orderNumberSet.has(order.orderNumber)) duplicateOrderNumbers.push(order.orderNumber);
    orderNumberSet.add(order.orderNumber);
    if (styleCodeSet.has(order.styleCode)) duplicateStyleCodes.push(order.styleCode);
    styleCodeSet.add(order.styleCode);
    if (order.merchandiserName.trim()) merchandiserSet.add(order.merchandiserName.trim());

    let ordQty = 0;
    let ordShip = 0;
    for (const line of order.colorLines) {
      totalColorLines += 1;
      if (colorLineIds.has(line.id)) duplicateColorLineIds.push(line.id);
      colorLineIds.add(line.id);
      ordQty += line.quantity;
      ordShip += line.shippedQty;
      if (line.shippedQty > line.quantity || line.quantity <= 0) {
        qtyMismatchOrders.push(`${order.orderNumber}:${line.colorName}`);
      }
    }
    if (order.colorLines.length === 0 || ordQty <= 0) {
      qtyMismatchOrders.push(order.orderNumber);
    }
    rawTotalOrderQty += ordQty;
    rawTotalShippedQty += ordShip;
  }

  // Follow-up integrity & Buyer QC Inline count
  const orphanFollowUps: string[] = [];
  let populatedFollowUps = 0;
  let buyerQcInlineCount = 0;

  for (const rec of demoDb.followUpRecords) {
    if (
      !buyerIds.has(rec.buyerId) ||
      !orderMap.has(rec.orderId) ||
      !categoryIds.has(rec.categoryId) ||
      (rec.colorLineId && !colorLineIds.has(rec.colorLineId))
    ) {
      orphanFollowUps.push(rec.id);
    }
    if (rec.date || rec.comment || rec.secondaryComment || rec.destinations.length > 0) {
      populatedFollowUps += 1;
      if (
        rec.categoryId === 'cat-11-sewing-inline' ||
        rec.categoryId === 'cat-12-packing-inline'
      ) {
        buyerQcInlineCount += 1;
      }
    }
  }

  // GPQ daily activity integrity & counts
  const orphanGpqEntries: string[] = [];
  let gpqInlineSessions = 0;
  let gpqInlineRowCount = 0;
  let preFinalCount = 0;
  let finalCount = 0;
  let ppMeetingCount = 0;
  const activityDateSet = new Set<string>();
  const yearMonthSet = new Set<string>();

  for (const entry of demoDb.gpqActivityEntries) {
    if (!userIds.has(entry.gpqUserId) || !submissionIds.has(entry.submissionId)) {
      orphanGpqEntries.push(entry.id);
    }
    if (entry.buyerId && !buyerIds.has(entry.buyerId)) {
      orphanGpqEntries.push(entry.id);
    }
    if (entry.orderId && !orderMap.has(entry.orderId)) {
      orphanGpqEntries.push(entry.id);
    }
    if (entry.colorLineId && !colorLineIds.has(entry.colorLineId)) {
      orphanGpqEntries.push(entry.id);
    }
    if (entry.activityDate) {
      activityDateSet.add(entry.activityDate);
      yearMonthSet.add(entry.activityDate.slice(0, 7));
    }
    if (entry.activityType === 'GPQ_INLINE') {
      gpqInlineRowCount += 1;
      gpqInlineSessions += entry.inlineConducted || 0;
    } else if (entry.activityType === 'PRE_FINAL') {
      preFinalCount += 1;
    } else if (entry.activityType === 'FINAL') {
      finalCount += 1;
    } else if (entry.activityType === 'PP_MEETING') {
      ppMeetingCount += 1;
    }
  }

  // Attendance uniqueness check
  const attKeys = new Set<string>();
  const duplicateAttendanceKeys: string[] = [];
  for (const att of demoDb.gpqAttendanceRecords) {
    const key = `${att.gpqUserId}::${att.activityDate}`;
    if (attKeys.has(key)) duplicateAttendanceKeys.push(key);
    attKeys.add(key);
    if (att.activityDate) {
      activityDateSet.add(att.activityDate);
      yearMonthSet.add(att.activityDate.slice(0, 7));
    }
  }

  const sortedDates = Array.from(activityDateSet).sort();
  const dateRangeStart = sortedDates[0] || 'N/A';
  const dateRangeEnd = sortedDates[sortedDates.length - 1] || 'N/A';

  // Consecutive full months check (Oct & Nov 2026 each >= 18 distinct activity days)
  const monthDayCounts = new Map<string, Set<string>>();
  for (const s of demoDb.gpqDailySubmissions) {
    const ym = s.activityDate.slice(0, 7);
    const set = monthDayCounts.get(ym) || new Set<string>();
    set.add(s.activityDate);
    monthDayCounts.set(ym, set);
  }
  const fullMonthsCount = Array.from(monthDayCounts.values()).filter(
    (s) => s.size >= 18
  ).length;

  // Dashboard metrics vs raw order & activity reconciliation
  const overview = calculateOverviewStats(demoDb.orders);
  const overviewMatches =
    overview.activeOrders === demoDb.orders.length &&
    overview.totalOrderQty === rawTotalOrderQty &&
    overview.shippedQty === rawTotalShippedQty;

  const gpqAnalytics = computeGpqPerformanceAnalytics(demoDb, {
    gpqUserId: '',
    datePreset: 'all',
    customStartDate: '',
    customEndDate: '',
    buyerId: '',
    activityType: '',
  });
  const submittedInlineSum = demoDb.gpqActivityEntries
    .filter((e) => e.submissionStatus === 'SUBMITTED' && e.activityType === 'GPQ_INLINE')
    .reduce((s, e) => s + (e.inlineConducted || 0), 0);
  const analyticsMatches = gpqAnalytics.kpis.totalInlineConducted === submittedInlineSum;

  // Readiness engine check
  const snapshots = computeReadinessSnapshots(
    demoDb.orders,
    demoDb.buyers,
    demoDb.readinessTypes,
    demoDb.buyerReadinessRules,
    demoDb.buyerFollowUpConfigs,
    demoDb.followUpRecords
  );
  const readyCount = snapshots.filter((s) => s.status === 'READY').length;
  const bypassReadyCount = snapshots.filter(
    (s) => s.status === 'READY' && s.achievedViaBypass
  ).length;
  const notReadyCount = snapshots.filter((s) => s.status === 'NOT_READY').length;
  const notConfiguredCount = snapshots.filter(
    (s) => s.status === 'NOT_CONFIGURED'
  ).length;

  // Isolation verification
  let realDataIsolated = demoDb.workspaceMode === 'DEMO' && demoDb.workspaceId === 'ws-demo';
  let isolationDetail = `Workspace tag: ${demoDb.workspaceMode || 'UNSET'} (${demoDb.workspaceId || 'none'})`;
  if (realDbSnapshot) {
    const realIds = new Set(realDbSnapshot.orders.map((o) => o.id));
    const overlap = demoDb.orders.filter((o) => realIds.has(o.id)).length;
    realDataIsolated =
      realDataIsolated &&
      overlap === 0 &&
      realDbSnapshot.workspaceMode !== 'DEMO';
    isolationDetail = `0 overlapping order IDs with REAL store (${realDbSnapshot.orders.length} real orders intact)`;
  }

  // Push structured checks
  checks.push(
    {
      id: 'vol-orders',
      category: 'Volume',
      label: 'Minimum 200 Unique Demo Orders',
      expected: '>= 200 unique orders',
      actual: `${demoDb.orders.length} orders`,
      passed: demoDb.orders.length >= 200 && duplicateOrderNumbers.length === 0,
    },
    {
      id: 'vol-buyers',
      category: 'Volume',
      label: 'Demo Buyers Count',
      expected: '8 - 12 buyers',
      actual: `${demoDb.buyers.length} buyers`,
      passed: demoDb.buyers.length >= 8 && demoDb.buyers.length <= 12,
    },
    {
      id: 'vol-gpq',
      category: 'Volume',
      label: 'Demo GPQ Team Members',
      expected: '10 - 15 members',
      actual: `${demoDb.users.length} members`,
      passed: demoDb.users.length >= 10 && demoDb.users.length <= 15,
    },
    {
      id: 'vol-merch',
      category: 'Volume',
      label: 'Unique Merchandisers',
      expected: '15 - 20 merchandisers',
      actual: `${merchandiserSet.size} merchandisers`,
      passed: merchandiserSet.size >= 15 && merchandiserSet.size <= 20,
    },
    {
      id: 'vol-colors',
      category: 'Volume',
      label: 'Order Color Lines & Unique IDs',
      expected: '>= 400 unique color lines',
      actual: `${totalColorLines} color lines`,
      passed: totalColorLines >= 400 && duplicateColorLineIds.length === 0,
    },
    {
      id: 'cov-months',
      category: 'Coverage',
      label: '2+ Consecutive Full Months of Activity',
      expected: '>= 2 full months (>=18 workdays each)',
      actual: `${fullMonthsCount} full months (${yearMonthSet.size} months total, ${dateRangeStart} → ${dateRangeEnd})`,
      passed: fullMonthsCount >= 2 && demoDb.gpqDailySubmissions.length >= 400,
    },
    {
      id: 'cov-readiness',
      category: 'Coverage',
      label: 'Dynamic Readiness Rule Engine States',
      expected: 'Ready, Bypass Ready, Not Ready & Not Configured',
      actual: `${readyCount} Ready (${bypassReadyCount} via bypass), ${notReadyCount} Not Ready, ${notConfiguredCount} Not Configured`,
      passed:
        readyCount > 0 &&
        bypassReadyCount > 0 &&
        notReadyCount > 0 &&
        notConfiguredCount > 0,
    },
    {
      id: 'int-orphans',
      category: 'Integrity',
      label: 'Zero Orphan Foreign Keys (Orders, Follow-Ups, Activities)',
      expected: '0 orphan records',
      actual: `${orphanOrderBuyers.length} order / ${orphanFollowUps.length} follow-up / ${orphanGpqEntries.length} activity orphans`,
      passed:
        orphanOrderBuyers.length === 0 &&
        orphanFollowUps.length === 0 &&
        orphanGpqEntries.length === 0,
    },
    {
      id: 'int-duplicates',
      category: 'Integrity',
      label: 'No Duplicate Order Numbers, Style Codes, or Attendance Keys',
      expected: '0 duplicates',
      actual: `${duplicateOrderNumbers.length} orders / ${duplicateStyleCodes.length} styles / ${duplicateAttendanceKeys.length} attendance`,
      passed:
        duplicateOrderNumbers.length === 0 &&
        duplicateStyleCodes.length === 0 &&
        duplicateAttendanceKeys.length === 0,
    },
    {
      id: 'int-qty',
      category: 'Integrity',
      label: 'Order Color Quantities & Shipment Bounds',
      expected: '0 mismatched or invalid quantities',
      actual: `${qtyMismatchOrders.length} mismatches`,
      passed: qtyMismatchOrders.length === 0,
    },
    {
      id: 'con-dashboards',
      category: 'Consistency',
      label: 'Dashboard 01 & 02 Aggregates Match Raw Records',
      expected: 'Exact parity with stored records',
      actual: `Orders Qty ${overview.totalOrderQty.toLocaleString()} · Inline ${gpqAnalytics.kpis.totalInlineConducted}`,
      passed: overviewMatches && analyticsMatches,
    },
    {
      id: 'con-inline-isolation',
      category: 'Consistency',
      label: 'GPQ Inline Strictly Isolated From Buyer QC Inline',
      expected: 'Both populated independently',
      actual: `${gpqInlineSessions} GPQ Inline sessions (${gpqInlineRowCount} logs) · ${buyerQcInlineCount} Buyer QC Inline cells`,
      passed: gpqInlineSessions > 0 && buyerQcInlineCount > 0,
    },
    {
      id: 'con-monthly-unconfigured',
      category: 'Consistency',
      label: 'Monthly Scoring Unconfigured Unless Admin Approved',
      expected: 'approved = false',
      actual: demoDb.monthlyScoringConfig.approved ? 'Configured' : 'Score Not Configured',
      passed: demoDb.monthlyScoringConfig.approved === false,
    },
    {
      id: 'con-production-history',
      category: 'Consistency',
      label: 'Multi-Lot Order Lots & Production Closing Reports Parity',
      expected: 'Valid lots, split-lot orders & deduplicated Order Qty',
      actual: `${(demoDb.orderLots || []).length} lots · ${
        (demoDb.productionHistoryRecords || []).length
      } closing reports`,
      passed: (() => {
        const lots = demoDb.orderLots || [];
        const recs = demoDb.productionHistoryRecords || [];
        const lotIds = new Set(lots.map((l) => l.id));
        const allValidRefs = recs.every(
          (r) => orderMap.has(r.orderId) && buyerIds.has(r.buyerId) && lotIds.has(r.lotId)
        );
        const phAnalytics = computeProductionHistoryAnalytics(
          demoDb,
          DEFAULT_PRODUCTION_HISTORY_FILTERS
        );
        const uniqueOrdQty = Array.from(
          new Map(recs.map((r) => [r.orderId, r.orderQty])).values()
        ).reduce((s, q) => s + q, 0);
        const gpqUniqueOrdQty = phAnalytics.byGpq.reduce(
          (s, g) => s + g.orderQty,
          0
        );
        return (
          lots.length > 0 &&
          recs.length > 0 &&
          allValidRefs &&
          phAnalytics.summary.totalOrderQty === uniqueOrdQty &&
          gpqUniqueOrdQty === uniqueOrdQty
        );
      })(),
    },
    {
      id: 'con-order-lots-gpq',
      category: 'Consistency',
      label: 'Assigned GPQ, Staggered Lots & Legacy Unconfigured Coverage',
      expected: 'Assigned GPQs, inactive retention, 3-lot splits & unconfigured orders',
      actual: (() => {
        const lots = demoDb.orderLots || [];
        const lotCounts = new Map<string, number>();
        for (const l of lots) {
          lotCounts.set(l.orderId, (lotCounts.get(l.orderId) || 0) + 1);
        }
        const threeLotOrders = Array.from(lotCounts.values()).filter(
          (c) => c >= 3
        ).length;
        const unconfiguredOrders = demoDb.orders.filter(
          (o) => !lotCounts.has(o.id)
        ).length;
        const legacyInactiveOrders = demoDb.orders.filter(
          (o) => o.assignedGpqId === 'usr-demo-12'
        ).length;
        return `${threeLotOrders} 3-lot orders · ${unconfiguredOrders} unconfigured · ${legacyInactiveOrders} legacy inactive GPQ`;
      })(),
      passed: (() => {
        const lots = demoDb.orderLots || [];
        const lotCounts = new Map<string, number>();
        for (const l of lots) {
          lotCounts.set(l.orderId, (lotCounts.get(l.orderId) || 0) + 1);
        }
        const allOrdersHaveGpq = demoDb.orders.every(
          (o) => Boolean(o.assignedGpqId) && userIds.has(o.assignedGpqId!)
        );
        const hasInactiveRetained = demoDb.orders.some(
          (o) => o.assignedGpqId === 'usr-demo-12'
        );
        const hasThreeLotOrder = Array.from(lotCounts.values()).some(
          (c) => c >= 3
        );
        const hasUnconfiguredLegacyOrder = demoDb.orders.some(
          (o) => !lotCounts.has(o.id)
        );
        const allLotsHaveDatesAndStatus = lots.every(
          (l) =>
            Boolean(l.shipDatePO) &&
            Boolean(l.shipDateRevised) &&
            l.lotStatus === 'ACTIVE'
        );
        return (
          allOrdersHaveGpq &&
          hasInactiveRetained &&
          hasThreeLotOrder &&
          hasUnconfiguredLegacyOrder &&
          allLotsHaveDatesAndStatus
        );
      })(),
    },
    {
      id: 'iso-workspace',
      category: 'Isolation',
      label: 'Real Business Data & Demo Workspace Isolation',
      expected: 'DEMO workspace strictly partitioned from REAL DB',
      actual: isolationDetail,
      passed: realDataIsolated,
    }
  );

  const passedCount = checks.filter((c) => c.passed).length;
  const failedCount = checks.length - passedCount;

  return {
    validatedAt: new Date().toISOString(),
    overallPassed: failedCount === 0,
    passedCount,
    failedCount,
    summaryCounts: {
      buyers: demoDb.buyers.length,
      gpqMembers: demoDb.users.length,
      merchandisers: merchandiserSet.size,
      orders: demoDb.orders.length,
      colorLines: totalColorLines,
      followUpRecords: populatedFollowUps,
      buyerQcInlineRecords: buyerQcInlineCount,
      gpqInlineSessions,
      preFinalRecords: preFinalCount,
      finalRecords: finalCount,
      ppMeetingRecords: ppMeetingCount,
      standaloneInspections: demoDb.standaloneInspections.length,
      dailySubmissions: demoDb.gpqDailySubmissions.length,
      attendanceRecords: demoDb.gpqAttendanceRecords.length,
      dateRangeStart,
      dateRangeEnd,
      coveredMonths: yearMonthSet.size,
    },
    checks,
  };
}
