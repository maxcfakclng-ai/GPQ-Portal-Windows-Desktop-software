import { CATEGORY_TO_INSPECTION_STAGE } from '../data/followUpDefaults';
import {
  AuditLogEntry,
  Buyer,
  BuyerFollowUpConfigItem,
  FollowUpHistoryEntry,
  FollowUpRecord,
  GarmentOrder,
  GpqActivityCategoryType,
  GpqActivityEntry,
  GpqAttendanceRecord,
  GpqAttendanceStatus,
  GpqDailySubmission,
  GpqInspectionAttemptRecord,
  GpqSampleTypeCategory,
  GpqSubmissionStatus,
  GpqTestCategory,
  GpqUser,
  InspectionRecord,
  PortalDatabase,
} from '../types/erp';
import { computeReadinessSnapshots } from './readinessEngine';

export interface GpqInlineEntryInput {
  id: string;
  inlineConducted: number;
  inlinePassed: number;
  inlineFailed: number;
  garmentsChecked: number;
  defectsFound: number;
}

export interface GpqInspectionEntryInput {
  id: string;
  buyerId: string;
  orderId: string;
  colorLineId: string;
  inspectionResult: 'PASS' | 'FAIL';
  failureReason: string;
  inspectionNotes: string;
}

export interface GpqPpMeetingInput {
  id: string;
  buyerId: string;
  orderId: string;
  colorLineId: string;
  ppMeetingNote: string;
}

export interface GpqSampleCheckInput {
  id: string;
  sampleTypeId: string;
  quantityChecked: number;
}

export interface GpqTestGarmentInput {
  id: string;
  testCategoryId: string;
  quantityChecked: number;
}

export interface GpqOutsideWorkInput {
  id: string;
  purpose: string;
  note: string;
  duration: string;
}

export interface GpqDailySubmissionPayload {
  submissionId?: string;
  gpqUserId: string;
  activityDate: string;
  assignedBuyerFilterId?: string;
  submissionStatus: GpqSubmissionStatus;
  attendanceStatus: GpqAttendanceStatus;
  attendanceReason?: string;
  attendanceOutsideWorkNote?: string;
  inlineEntries: GpqInlineEntryInput[];
  preFinalEntries: GpqInspectionEntryInput[];
  finalEntries: GpqInspectionEntryInput[];
  awarenessPostCount: number;
  ppMeetings: GpqPpMeetingInput[];
  sampleCheckings: GpqSampleCheckInput[];
  testGarments: GpqTestGarmentInput[];
  outsideWorkNotes: GpqOutsideWorkInput[];
}

export interface GpqSubmissionValidationResult {
  valid: boolean;
  error?: string;
  fieldErrors: Record<string, string>;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isNonNegInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && Number.isInteger(n) && n >= 0;
}

export function validateGpqSubmissionPayload(
  db: PortalDatabase,
  payload: GpqDailySubmissionPayload,
  actorUser: GpqUser
): GpqSubmissionValidationResult {
  const fieldErrors: Record<string, string> = {};

  const targetUser = db.users.find((u) => u.id === payload.gpqUserId);
  if (!targetUser) {
    fieldErrors.gpqUserId = 'GPQ Member profile could not be verified.';
  }

  // Permission check: GPQ_MEMBER can only submit/edit their own records
  if (
    actorUser.role !== 'ADMIN_HEAD' &&
    payload.gpqUserId !== actorUser.id
  ) {
    return {
      valid: false,
      error: 'You do not have permission to submit or modify another GPQ member’s daily activity.',
      fieldErrors: { gpqUserId: 'Unauthorized GPQ user mismatch.' },
    };
  }

  if (!payload.activityDate || !/^\d{4}-\d{2}-\d{2}$/.test(payload.activityDate)) {
    fieldErrors.activityDate = 'Valid Activity Date is required.';
  }

  // Unique attendance/submission check per GPQ member + date
  if (payload.gpqUserId && payload.activityDate) {
    const existingSub = db.gpqDailySubmissions.find(
      (s) =>
        s.gpqUserId === payload.gpqUserId &&
        s.activityDate === payload.activityDate &&
        s.id !== payload.submissionId
    );
    if (existingSub) {
      fieldErrors.activityDate = `A ${
        existingSub.submissionStatus === 'DRAFT' ? 'draft' : 'submitted'
      } activity record already exists for ${targetUser?.fullName || 'this GPQ'} on ${
        payload.activityDate
      }. Edit the existing record instead of creating a duplicate.`;
    }
  }

  const isSubmit = payload.submissionStatus === 'SUBMITTED';

  // Attendance validation
  if (
    isSubmit &&
    (payload.attendanceStatus === 'Leave' || payload.attendanceStatus === 'Absent') &&
    !payload.attendanceReason?.trim()
  ) {
    fieldErrors.attendanceReason = `Reason is required when Attendance is marked ${payload.attendanceStatus}.`;
  }

  if (
    isSubmit &&
    payload.attendanceStatus === 'Official Outside Work' &&
    !payload.attendanceOutsideWorkNote?.trim()
  ) {
    fieldErrors.attendanceOutsideWorkNote =
      'Descriptive note is mandatory for Official Outside Work attendance.';
  }

  // Awareness Post validation
  if (!isNonNegInt(payload.awarenessPostCount)) {
    fieldErrors.awarenessPostCount = 'Awareness Post count must be a non-negative whole number.';
  }

  const orderMap = new Map(db.orders.map((o) => [o.id, o]));
  const buyerMap = new Map(db.buyers.map((b) => [b.id, b]));
  const sampleTypeMap = new Map(db.gpqSampleTypes.map((s) => [s.id, s]));
  const testCatMap = new Map(db.gpqTestCategories.map((t) => [t.id, t]));

  // GPQ Inline entries validation (Conducted, Passed, Failed, Garments Checked, Defects Found only)
  payload.inlineEntries.forEach((entry, idx) => {
    const prefix = `inline.${idx}`;
    if (!isNonNegInt(entry.inlineConducted)) {
      fieldErrors[`${prefix}.inlineConducted`] = 'Must be >= 0.';
    }
    if (!isNonNegInt(entry.inlinePassed)) {
      fieldErrors[`${prefix}.inlinePassed`] = 'Must be >= 0.';
    }
    if (!isNonNegInt(entry.inlineFailed)) {
      fieldErrors[`${prefix}.inlineFailed`] = 'Must be >= 0.';
    }
    if (
      isNonNegInt(entry.inlineConducted) &&
      isNonNegInt(entry.inlinePassed) &&
      isNonNegInt(entry.inlineFailed) &&
      entry.inlinePassed + entry.inlineFailed !== entry.inlineConducted
    ) {
      fieldErrors[`${prefix}.inlineConducted`] =
        'Passed + Failed must equal Number of Inline Inspections Conducted.';
    }
    if (!isNonNegInt(entry.garmentsChecked)) {
      fieldErrors[`${prefix}.garmentsChecked`] = 'Garments Checked must be >= 0.';
    }
    if (!isNonNegInt(entry.defectsFound)) {
      fieldErrors[`${prefix}.defectsFound`] = 'Defects Found must be >= 0.';
    }
  });

  // Pre-Final entries validation
  payload.preFinalEntries.forEach((entry, idx) => {
    const prefix = `preFinal.${idx}`;
    const order = orderMap.get(entry.orderId);
    if (!order) {
      fieldErrors[`${prefix}.orderId`] = 'Select a valid Order Number.';
    } else {
      if (entry.buyerId && order.buyerId !== entry.buyerId) {
        fieldErrors[`${prefix}.buyerId`] = 'Buyer must match the selected Order.';
      }
      if (!order.colorLines.some((c) => c.id === entry.colorLineId)) {
        fieldErrors[`${prefix}.colorLineId`] = 'Color must belong to the selected Order.';
      }
    }
    if (entry.inspectionResult !== 'PASS' && entry.inspectionResult !== 'FAIL') {
      fieldErrors[`${prefix}.inspectionResult`] = 'Result must be Pass or Fail.';
    }
    if (isSubmit && entry.inspectionResult === 'FAIL' && !entry.failureReason?.trim()) {
      fieldErrors[`${prefix}.failureReason`] =
        'Failure Reason is mandatory when Pre-Final result is Fail.';
    }
  });

  // Final entries validation
  payload.finalEntries.forEach((entry, idx) => {
    const prefix = `final.${idx}`;
    const order = orderMap.get(entry.orderId);
    if (!order) {
      fieldErrors[`${prefix}.orderId`] = 'Select a valid Order Number.';
    } else {
      if (entry.buyerId && order.buyerId !== entry.buyerId) {
        fieldErrors[`${prefix}.buyerId`] = 'Buyer must match the selected Order.';
      }
      if (!order.colorLines.some((c) => c.id === entry.colorLineId)) {
        fieldErrors[`${prefix}.colorLineId`] = 'Color must belong to the selected Order.';
      }
    }
    if (entry.inspectionResult !== 'PASS' && entry.inspectionResult !== 'FAIL') {
      fieldErrors[`${prefix}.inspectionResult`] = 'Result must be Pass or Fail.';
    }
    if (isSubmit && entry.inspectionResult === 'FAIL' && !entry.failureReason?.trim()) {
      fieldErrors[`${prefix}.failureReason`] =
        'Failure Reason is mandatory when Final result is Fail.';
    }
  });

  // PP Meetings validation
  payload.ppMeetings.forEach((entry, idx) => {
    const prefix = `pp.${idx}`;
    const order = orderMap.get(entry.orderId);
    if (!order) {
      fieldErrors[`${prefix}.orderId`] = 'Select a valid Order Number.';
    } else if (!order.colorLines.some((c) => c.id === entry.colorLineId)) {
      fieldErrors[`${prefix}.colorLineId`] = 'Select a valid Color for this Order.';
    }
    if (isSubmit && !entry.ppMeetingNote?.trim()) {
      fieldErrors[`${prefix}.ppMeetingNote`] = 'PP Meeting Note is required.';
    }
  });

  // Sample Checking validation
  payload.sampleCheckings.forEach((entry, idx) => {
    const prefix = `sample.${idx}`;
    if (!sampleTypeMap.has(entry.sampleTypeId)) {
      fieldErrors[`${prefix}.sampleTypeId`] = 'Select a valid Sample Type.';
    }
    if (!isNonNegInt(entry.quantityChecked)) {
      fieldErrors[`${prefix}.quantityChecked`] = 'Quantity Checked must be >= 0.';
    }
  });

  // Test Garments validation
  payload.testGarments.forEach((entry, idx) => {
    const prefix = `test.${idx}`;
    if (!testCatMap.has(entry.testCategoryId)) {
      fieldErrors[`${prefix}.testCategoryId`] = 'Select a valid Test Category.';
    }
    if (!isNonNegInt(entry.quantityChecked)) {
      fieldErrors[`${prefix}.quantityChecked`] = 'Quantity Checked must be >= 0.';
    }
  });

  // Official Outside Work Notes validation
  payload.outsideWorkNotes.forEach((entry, idx) => {
    const prefix = `outside.${idx}`;
    if (isSubmit && !entry.purpose?.trim()) {
      fieldErrors[`${prefix}.purpose`] = 'Purpose is required.';
    }
    if (isSubmit && !entry.note?.trim()) {
      fieldErrors[`${prefix}.note`] = 'Description / Note is required.';
    }
  });

  const keys = Object.keys(fieldErrors);
  if (keys.length > 0) {
    return {
      valid: false,
      error: fieldErrors[keys[0]],
      fieldErrors,
    };
  }

  return { valid: true, fieldErrors: {} };
}

function upsertFollowUpAndOrderInspection(params: {
  stage: 'Pre-Final' | 'Final';
  categoryId: 'cat-15-pre-final' | 'cat-16-final-inspection';
  entry: {
    entryId: string;
    orderId: string;
    buyerId: string;
    colorLineId: string;
    result: 'PASS' | 'FAIL';
    failureReason?: string;
    inspectionNotes?: string;
    activityDate: string;
  };
  gpqUser: GpqUser;
  actorUser: GpqUser;
  now: string;
  orders: GarmentOrder[];
  buyerFollowUpConfigs: BuyerFollowUpConfigItem[];
  followUpRecords: FollowUpRecord[];
  attempts: GpqInspectionAttemptRecord[];
}): {
  orders: GarmentOrder[];
  followUpRecords: FollowUpRecord[];
  attempts: GpqInspectionAttemptRecord[];
} {
  const {
    stage,
    categoryId,
    entry,
    gpqUser,
    actorUser,
    now,
    orders,
    buyerFollowUpConfigs,
    followUpRecords,
    attempts,
  } = params;

  const targetOrder = orders.find((o) => o.id === entry.orderId);
  if (!targetOrder) {
    throw new Error(`Referenced Order "${entry.orderId}" was not found.`);
  }
  const targetColorLine = targetOrder.colorLines.find(
    (c) => c.id === entry.colorLineId
  );
  if (!targetColorLine) {
    throw new Error(
      `Referenced Color "${entry.colorLineId}" was not found on Order ${targetOrder.orderNumber}.`
    );
  }

  // 1. Preserve chronological attempt log (never overwrite prior inspection attempts)
  const attemptRecord: GpqInspectionAttemptRecord = {
    id: `attempt-${entry.entryId}-${Date.now()}`,
    sourceEntryId: entry.entryId,
    stage,
    buyerId: targetOrder.buyerId,
    orderId: targetOrder.id,
    orderNumber: targetOrder.orderNumber,
    colorLineId: targetColorLine.id,
    colorName: targetColorLine.colorName,
    result: entry.result,
    failureReason: entry.result === 'FAIL' ? entry.failureReason?.trim() : undefined,
    inspectionNotes: entry.inspectionNotes?.trim() || undefined,
    gpqUserId: gpqUser.id,
    gpqMemberName: gpqUser.fullName,
    activityDate: entry.activityDate,
    createdAt: now,
  };
  const nextAttempts = [attemptRecord, ...attempts];

  // 2. Update Buyer-Wise Follow-Up Sheet record respecting COLOR_WISE vs ORDER_WISE
  const config = buyerFollowUpConfigs.find(
    (c) => c.buyerId === targetOrder.buyerId && c.categoryId === categoryId
  );
  const effectiveLevel = config?.followUpLevel || 'ORDER_WISE';
  const isColorWise = effectiveLevel === 'COLOR_WISE';

  const existingIdx = followUpRecords.findIndex((r) => {
    if (
      r.orderId !== targetOrder.id ||
      r.buyerId !== targetOrder.buyerId ||
      r.categoryId !== categoryId
    ) {
      return false;
    }
    if (isColorWise) {
      return r.colorLineId === targetColorLine.id;
    }
    return !r.colorLineId && r.followUpLevel !== 'COLOR_WISE';
  });

  const prevRec = existingIdx >= 0 ? followUpRecords[existingIdx] : undefined;
  const commentLabel = entry.result === 'PASS' ? 'Pass' : 'Fail';
  const detailNote = [
    entry.result === 'FAIL' && entry.failureReason?.trim()
      ? `Fail Reason: ${entry.failureReason.trim()}`
      : '',
    entry.inspectionNotes?.trim() ? `Note: ${entry.inspectionNotes.trim()}` : '',
    `Color: ${targetColorLine.colorName}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const historyEntry: FollowUpHistoryEntry = {
    id: `fuh-gpq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    updatedAt: now,
    updatedByUserId: actorUser.id,
    updatedByUserName: `${actorUser.fullName} (GPQ Daily Activity)`,
    date: entry.activityDate,
    comment: commentLabel,
    secondaryComment: detailNote || undefined,
    destinations: prevRec?.destinations ? [...prevRec.destinations] : [],
    level: effectiveLevel,
    colorLineId: isColorWise ? targetColorLine.id : undefined,
    colorName: targetColorLine.colorName,
  };

  const nextFollowUpRecord: FollowUpRecord = {
    id: isColorWise
      ? `fur-${targetOrder.id}-${categoryId}-${targetColorLine.id}`
      : prevRec?.id || `fur-${targetOrder.id}-${categoryId}`,
    buyerId: targetOrder.buyerId,
    orderId: targetOrder.id,
    colorLineId: isColorWise ? targetColorLine.id : undefined,
    categoryId,
    followUpLevel: effectiveLevel,
    date: entry.activityDate,
    comment: commentLabel,
    secondaryComment:
      entry.result === 'FAIL'
        ? entry.failureReason?.trim() || prevRec?.secondaryComment
        : prevRec?.secondaryComment,
    destinations: prevRec?.destinations ? [...prevRec.destinations] : [],
    updatedByUserId: gpqUser.id,
    updatedByUserName: gpqUser.fullName,
    updatedAt: now,
    history: [historyEntry, ...(prevRec?.history || [])],
  };

  const nextFollowUpRecords =
    existingIdx >= 0
      ? followUpRecords.map((r, i) => (i === existingIdx ? nextFollowUpRecord : r))
      : [...followUpRecords, nextFollowUpRecord];

  // 3. Update Order Inspection Status (Pre-Final / Final ONLY; NEVER touches Sewing Inline or Packing Inline)
  const mappedStage = CATEGORY_TO_INSPECTION_STAGE[categoryId];
  const nextOrders = orders.map((o) => {
    if (o.id !== targetOrder.id) return o;
    const inspIdx = o.inspections.findIndex(
      (i) => i.stage === mappedStage && i.colorLineId === targetColorLine.id
    );
    const nextInsp: InspectionRecord = {
      id:
        inspIdx >= 0
          ? o.inspections[inspIdx].id
          : `insp-gpq-${Date.now()}-${targetColorLine.id}`,
      stage: mappedStage,
      colorLineId: targetColorLine.id,
      colorName: targetColorLine.colorName,
      result: entry.result,
      failReason:
        entry.result === 'FAIL'
          ? entry.failureReason?.trim() || `${mappedStage} marked Fail via GPQ Daily Activity`
          : undefined,
      inspectorId: gpqUser.id,
      inspectedAt: entry.activityDate,
    };
    const updatedInspections =
      inspIdx >= 0
        ? o.inspections.map((it, i) => (i === inspIdx ? nextInsp : it))
        : [...o.inspections, nextInsp];

    return {
      ...o,
      inspections: updatedInspections,
      updatedAt: now,
    };
  });

  return {
    orders: nextOrders,
    followUpRecords: nextFollowUpRecords,
    attempts: nextAttempts,
  };
}

export function applyGpqDailySubmissionTransaction(
  db: PortalDatabase,
  payload: GpqDailySubmissionPayload,
  actorUser: GpqUser
): {
  ok: boolean;
  data?: PortalDatabase;
  submissionId?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
} {
  const validation = validateGpqSubmissionPayload(db, payload, actorUser);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.error || 'Validation failed.',
      fieldErrors: validation.fieldErrors,
    };
  }

  const gpqUser = db.users.find((u) => u.id === payload.gpqUserId);
  if (!gpqUser) {
    return { ok: false, error: 'GPQ Member not found.' };
  }

  const now = new Date().toISOString();
  const isEdit = Boolean(payload.submissionId);
  const existingSub = isEdit
    ? db.gpqDailySubmissions.find((s) => s.id === payload.submissionId)
    : undefined;

  if (isEdit && !existingSub) {
    return { ok: false, error: 'Submission record to update was not found.' };
  }

  const submissionId =
    existingSub?.id ||
    `gpqsub-${payload.activityDate}-${gpqUser.id}-${Date.now()}`;

  // Maintain strictly ONE attendance record per GPQ member per working date
  const existingAttendance = db.gpqAttendanceRecords.find(
    (a) =>
      a.gpqUserId === gpqUser.id && a.activityDate === payload.activityDate
  );
  const attendanceId =
    existingAttendance?.id ||
    `gpqatt-${payload.activityDate}-${gpqUser.id}`;

  const nextAttendance: GpqAttendanceRecord = {
    id: attendanceId,
    gpqUserId: gpqUser.id,
    employeeId: gpqUser.employeeId,
    gpqMemberName: gpqUser.fullName,
    activityDate: payload.activityDate,
    status: payload.attendanceStatus,
    reason:
      payload.attendanceStatus === 'Leave' || payload.attendanceStatus === 'Absent'
        ? payload.attendanceReason?.trim() || ''
        : undefined,
    outsideWorkNote:
      payload.attendanceStatus === 'Official Outside Work' ||
      payload.attendanceOutsideWorkNote?.trim()
        ? payload.attendanceOutsideWorkNote?.trim() || ''
        : undefined,
    submissionStatus: payload.submissionStatus,
    createdAt: existingAttendance?.createdAt || now,
    updatedAt: now,
    createdBy: existingAttendance?.createdBy || actorUser.fullName,
    updatedBy: actorUser.fullName,
  };

  const nextSubmission: GpqDailySubmission = {
    id: submissionId,
    gpqUserId: gpqUser.id,
    employeeId: gpqUser.employeeId,
    gpqMemberName: gpqUser.fullName,
    activityDate: payload.activityDate,
    assignedBuyerFilterId: payload.assignedBuyerFilterId || undefined,
    attendanceId,
    awarenessPostCount: payload.awarenessPostCount || 0,
    submissionStatus: payload.submissionStatus,
    submittedAt:
      payload.submissionStatus === 'SUBMITTED'
        ? existingSub?.submittedAt || now
        : undefined,
    createdAt: existingSub?.createdAt || now,
    updatedAt: now,
    createdBy: existingSub?.createdBy || actorUser.fullName,
    updatedBy: actorUser.fullName,
  };

  const orderMap = new Map(db.orders.map((o) => [o.id, o]));
  const buyerMap = new Map(db.buyers.map((b) => [b.id, b]));
  const sampleTypeMap = new Map(db.gpqSampleTypes.map((s) => [s.id, s]));
  const testCatMap = new Map(db.gpqTestCategories.map((t) => [t.id, t]));

  const generatedEntries: GpqActivityEntry[] = [];

  // C. GPQ Inline Entries (STRICTLY ISOLATED from Buyer QC Inline; no buyer/order/style/color)
  payload.inlineEntries.forEach((item, idx) => {
    const entryResult: GpqActivityEntry['result'] =
      item.inlineFailed > 0 && item.inlinePassed > 0
        ? 'MIXED'
        : item.inlineFailed > 0
        ? 'FAIL'
        : 'PASS';

    generatedEntries.push({
      id: item.id || `gpqact-inl-${Date.now()}-${idx}`,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      activityType: 'GPQ_INLINE',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `${item.inlineConducted} Inline (${item.inlinePassed} Pass, ${item.inlineFailed} Fail) · ${item.garmentsChecked} pcs checked · ${item.defectsFound} defects`,
      result: entryResult,
      inlineConducted: item.inlineConducted,
      inlinePassed: item.inlinePassed,
      inlineFailed: item.inlineFailed,
      garmentsChecked: item.garmentsChecked,
      defectsFound: item.defectsFound,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });
  });

  let nextOrders = db.orders;
  let nextFollowUpRecords = db.followUpRecords;
  let nextAttempts = db.gpqInspectionAttempts;

  // D. Pre-Final Inspection Entries
  payload.preFinalEntries.forEach((item, idx) => {
    const order = orderMap.get(item.orderId);
    const buyer = order ? buyerMap.get(order.buyerId) : undefined;
    const colorLine = order?.colorLines.find((c) => c.id === item.colorLineId);
    const entryId = item.id || `gpqact-prefinal-${Date.now()}-${idx}`;

    generatedEntries.push({
      id: entryId,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      buyerId: order?.buyerId,
      buyerName: buyer?.buyerName || order?.buyerName,
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      styleDescription: order?.styleDescription,
      colorLineId: colorLine?.id,
      colorName: colorLine?.colorName,
      activityType: 'PRE_FINAL',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `Pre-Final Inspection: ${item.inspectionResult}${
        item.inspectionResult === 'FAIL' && item.failureReason?.trim()
          ? ` — ${item.failureReason.trim()}`
          : ''
      }`,
      result: item.inspectionResult,
      inspectionResult: item.inspectionResult,
      failureReason:
        item.inspectionResult === 'FAIL' ? item.failureReason?.trim() : undefined,
      inspectionNotes: item.inspectionNotes?.trim() || undefined,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });

    if (payload.submissionStatus === 'SUBMITTED' && order && colorLine) {
      const res = upsertFollowUpAndOrderInspection({
        stage: 'Pre-Final',
        categoryId: 'cat-15-pre-final',
        entry: {
          entryId,
          orderId: order.id,
          buyerId: order.buyerId,
          colorLineId: colorLine.id,
          result: item.inspectionResult,
          failureReason: item.failureReason,
          inspectionNotes: item.inspectionNotes,
          activityDate: payload.activityDate,
        },
        gpqUser,
        actorUser,
        now,
        orders: nextOrders,
        buyerFollowUpConfigs: db.buyerFollowUpConfigs,
        followUpRecords: nextFollowUpRecords,
        attempts: nextAttempts,
      });
      nextOrders = res.orders;
      nextFollowUpRecords = res.followUpRecords;
      nextAttempts = res.attempts;
    }
  });

  // E. Final Inspection Entries
  payload.finalEntries.forEach((item, idx) => {
    const order = orderMap.get(item.orderId);
    const buyer = order ? buyerMap.get(order.buyerId) : undefined;
    const colorLine = order?.colorLines.find((c) => c.id === item.colorLineId);
    const entryId = item.id || `gpqact-final-${Date.now()}-${idx}`;

    generatedEntries.push({
      id: entryId,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      buyerId: order?.buyerId,
      buyerName: buyer?.buyerName || order?.buyerName,
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      styleDescription: order?.styleDescription,
      colorLineId: colorLine?.id,
      colorName: colorLine?.colorName,
      activityType: 'FINAL',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `Final Inspection: ${item.inspectionResult}${
        item.inspectionResult === 'FAIL' && item.failureReason?.trim()
          ? ` — ${item.failureReason.trim()}`
          : ''
      }`,
      result: item.inspectionResult,
      inspectionResult: item.inspectionResult,
      failureReason:
        item.inspectionResult === 'FAIL' ? item.failureReason?.trim() : undefined,
      inspectionNotes: item.inspectionNotes?.trim() || undefined,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });

    if (payload.submissionStatus === 'SUBMITTED' && order && colorLine) {
      const res = upsertFollowUpAndOrderInspection({
        stage: 'Final',
        categoryId: 'cat-16-final-inspection',
        entry: {
          entryId,
          orderId: order.id,
          buyerId: order.buyerId,
          colorLineId: colorLine.id,
          result: item.inspectionResult,
          failureReason: item.failureReason,
          inspectionNotes: item.inspectionNotes,
          activityDate: payload.activityDate,
        },
        gpqUser,
        actorUser,
        now,
        orders: nextOrders,
        buyerFollowUpConfigs: db.buyerFollowUpConfigs,
        followUpRecords: nextFollowUpRecords,
        attempts: nextAttempts,
      });
      nextOrders = res.orders;
      nextFollowUpRecords = res.followUpRecords;
      nextAttempts = res.attempts;
    }
  });

  // F. Awareness Post (if > 0)
  if (payload.awarenessPostCount > 0) {
    generatedEntries.push({
      id: `gpqact-aware-${submissionId}`,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      buyerId: payload.assignedBuyerFilterId || undefined,
      buyerName: payload.assignedBuyerFilterId
        ? buyerMap.get(payload.assignedBuyerFilterId)?.buyerName
        : undefined,
      activityType: 'AWARENESS_POST',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `${payload.awarenessPostCount} Awareness Post(s) conducted`,
      result: 'LOGGED',
      awarenessCount: payload.awarenessPostCount,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });
  }

  // G. PP Meeting Conducted Today
  payload.ppMeetings.forEach((item, idx) => {
    const order = orderMap.get(item.orderId);
    const buyer = order ? buyerMap.get(order.buyerId) : undefined;
    const colorLine = order?.colorLines.find((c) => c.id === item.colorLineId);
    generatedEntries.push({
      id: item.id || `gpqact-pp-${Date.now()}-${idx}`,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      buyerId: order?.buyerId,
      buyerName: buyer?.buyerName || order?.buyerName,
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      styleDescription: order?.styleDescription,
      colorLineId: colorLine?.id,
      colorName: colorLine?.colorName,
      activityType: 'PP_MEETING',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `PP Meeting conducted — ${item.ppMeetingNote.trim()}`,
      result: 'LOGGED',
      ppMeetingNote: item.ppMeetingNote.trim(),
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });
  });

  // H. Sample Checking
  payload.sampleCheckings.forEach((item, idx) => {
    const st = sampleTypeMap.get(item.sampleTypeId);
    generatedEntries.push({
      id: item.id || `gpqact-smp-${Date.now()}-${idx}`,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      buyerId: payload.assignedBuyerFilterId || undefined,
      buyerName: payload.assignedBuyerFilterId
        ? buyerMap.get(payload.assignedBuyerFilterId)?.buyerName
        : undefined,
      activityType: 'SAMPLE_CHECK',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `${st?.name || 'Sample'}: ${item.quantityChecked} checked`,
      result: 'LOGGED',
      sampleTypeId: item.sampleTypeId,
      sampleTypeName: st?.name || 'Sample',
      quantityChecked: item.quantityChecked,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });
  });

  // I. Test Garment Checking
  payload.testGarments.forEach((item, idx) => {
    const tc = testCatMap.get(item.testCategoryId);
    generatedEntries.push({
      id: item.id || `gpqact-tst-${Date.now()}-${idx}`,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      buyerId: payload.assignedBuyerFilterId || undefined,
      buyerName: payload.assignedBuyerFilterId
        ? buyerMap.get(payload.assignedBuyerFilterId)?.buyerName
        : undefined,
      activityType: 'TEST_GARMENT_CHECK',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `${tc?.name || 'Test Garment'}: ${item.quantityChecked} checked`,
      result: 'LOGGED',
      testCategoryId: item.testCategoryId,
      testCategoryName: tc?.name || 'Test Garment',
      quantityChecked: item.quantityChecked,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });
  });

  // J. Official Outside Work Notes
  payload.outsideWorkNotes.forEach((item, idx) => {
    generatedEntries.push({
      id: item.id || `gpqact-out-${Date.now()}-${idx}`,
      submissionId,
      gpqUserId: gpqUser.id,
      employeeId: gpqUser.employeeId,
      gpqMemberName: gpqUser.fullName,
      activityDate: payload.activityDate,
      activityType: 'OUTSIDE_WORK',
      source: 'GPQ_DAILY_ACTIVITY',
      activityDetails: `${item.purpose.trim()}${
        item.duration?.trim() ? ` (${item.duration.trim()})` : ''
      } — ${item.note.trim()}`,
      result: 'LOGGED',
      outsideWorkPurpose: item.purpose.trim(),
      outsideWorkNote: item.note.trim(),
      outsideWorkDuration: item.duration?.trim() || undefined,
      submissionStatus: payload.submissionStatus,
      createdAt: now,
      updatedAt: now,
      createdBy: actorUser.fullName,
      updatedBy: actorUser.fullName,
    });
  });

  // Upsert Attendance, Submission, and replace entries belonging to this submissionId
  const nextAttendanceRecords = existingAttendance
    ? db.gpqAttendanceRecords.map((a) =>
        a.id === existingAttendance.id ? nextAttendance : a
      )
    : [nextAttendance, ...db.gpqAttendanceRecords];

  const nextSubmissions = existingSub
    ? db.gpqDailySubmissions.map((s) =>
        s.id === existingSub.id ? nextSubmission : s
      )
    : [nextSubmission, ...db.gpqDailySubmissions];

  const remainingEntries = db.gpqActivityEntries.filter(
    (e) => e.submissionId !== submissionId
  );
  const nextActivityEntries = [...generatedEntries, ...remainingEntries];

  // Immediately re-evaluate Buyer-Wise Readiness Rule Engine
  const nextReadiness = computeReadinessSnapshots(
    nextOrders,
    db.buyers,
    db.readinessTypes,
    db.buyerReadinessRules,
    db.buyerFollowUpConfigs,
    nextFollowUpRecords
  );

  const auditEntry: AuditLogEntry = {
    id: `aud-gpq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    actorName: actorUser.fullName,
    action: isEdit ? 'UPDATE' : 'CREATE',
    entityType: 'GpqDailyActivity',
    entityLabel: `${gpqUser.fullName} · ${payload.activityDate}`,
    details: `${
      payload.submissionStatus === 'DRAFT' ? 'Saved draft' : 'Submitted'
    } daily activity (${payload.attendanceStatus}, ${generatedEntries.length} activity record(s))`,
  };

  const nextDb: PortalDatabase = {
    ...db,
    lastSavedAt: now,
    orders: nextOrders,
    followUpRecords: nextFollowUpRecords,
    orderReadinessEvaluations: nextReadiness,
    gpqAttendanceRecords: nextAttendanceRecords,
    gpqDailySubmissions: nextSubmissions,
    gpqActivityEntries: nextActivityEntries,
    gpqInspectionAttempts: nextAttempts,
    auditLogs: [auditEntry, ...db.auditLogs],
  };

  return {
    ok: true,
    data: nextDb,
    submissionId,
  };
}

// =============================================================================
// DASHBOARD ANALYTICS, DATE PRESETS & FILTERS
// =============================================================================

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'previous_month'
  | 'custom'
  | 'all';

export interface GpqDashboardFilters {
  gpqUserId: string;
  datePreset: DateRangePreset;
  customStartDate: string;
  customEndDate: string;
  buyerId: string;
  activityType: '' | GpqActivityCategoryType;
}

export interface ResolvedDateWindow {
  startDate: string | null;
  endDate: string | null;
  label: string;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveDateRangePreset(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string,
  referenceDate = new Date()
): ResolvedDateWindow {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  switch (preset) {
    case 'today': {
      const iso = toIsoDate(today);
      return { startDate: iso, endDate: iso, label: 'Today' };
    }
    case 'yesterday': {
      const yest = new Date(today);
      yest.setDate(today.getDate() - 1);
      const iso = toIsoDate(yest);
      return { startDate: iso, endDate: iso, label: 'Yesterday' };
    }
    case 'this_week': {
      // Saturday-Friday or Monday-Sunday? Standard ISO Monday-Sunday
      const dayOfWeek = today.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(today);
      monday.setDate(today.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return {
        startDate: toIsoDate(monday),
        endDate: toIsoDate(sunday),
        label: 'This Week',
      };
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return {
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        label: 'This Month',
      };
    }
    case 'previous_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        label: 'Previous Month',
      };
    }
    case 'custom': {
      return {
        startDate: customStart || null,
        endDate: customEnd || null,
        label:
          customStart || customEnd
            ? `${customStart || '...'} to ${customEnd || '...'}`
            : 'Custom Range',
      };
    }
    case 'all':
    default:
      return { startDate: null, endDate: null, label: 'All Time' };
  }
}

export function isDateWithinWindow(
  isoDate: string,
  window: ResolvedDateWindow
): boolean {
  if (!isoDate) return false;
  const datePart = isoDate.slice(0, 10);
  if (window.startDate && datePart < window.startDate) return false;
  if (window.endDate && datePart > window.endDate) return false;
  return true;
}

export interface PersonPerformanceRow {
  gpqUserId: string;
  gpqName: string;
  employeeId: string;
  status: 'Active' | 'Inactive';
  allocatedOrdersTotal: number;
  allocatedOrdersInPeriod: number;
  inlineConducted: number;
  inlinePassed: number;
  inlineFailed: number;
  garmentsChecked: number;
  defectsFound: number;
  preFinalConducted: number;
  preFinalPass: number;
  preFinalFail: number;
  finalConducted: number;
  finalPass: number;
  finalFail: number;
  ppMeetings: number;
  samplesChecked: number;
  testGarmentsChecked: number;
  awarenessPosts: number;
  presentDays: number;
  outsideWorkDays: number;
  leaveDays: number;
  absentDays: number;
  trackedVolumeCount: number;
}

export interface GpqPerformanceAnalytics {
  dateWindow: ResolvedDateWindow;
  filteredEntries: GpqActivityEntry[];
  filteredAttendance: GpqAttendanceRecord[];
  leaveAbsentRecords: GpqAttendanceRecord[];
  personRows: PersonPerformanceRow[];
  kpis: {
    totalGpqMembers: number;
    trackedVolumeTotal: number;
    totalOrdersAllocated: number;
    totalOrdersAllocatedInPeriod: number;
    totalInlineConducted: number;
    totalInlinePassed: number;
    totalInlineFailed: number;
    totalGarmentsChecked: number;
    totalDefectsFound: number;
    totalPreFinalConducted: number;
    totalFinalConducted: number;
    totalPpMeetings: number;
    totalSamplesChecked: number;
    totalTestGarmentsChecked: number;
    totalAwarenessPosts: number;
    totalLeaveDays: number;
    totalAbsentDays: number;
  };
}

export function computeGpqPerformanceAnalytics(
  db: PortalDatabase,
  filters: GpqDashboardFilters
): GpqPerformanceAnalytics {
  const dateWindow = resolveDateRangePreset(
    filters.datePreset,
    filters.customStartDate,
    filters.customEndDate
  );

  // Determine GPQ users in scope
  const scopedUsers = db.users.filter((u) => {
    if (filters.gpqUserId && u.id !== filters.gpqUserId) return false;
    return true;
  });

  // Buyer allocation lookup: canonical owner is buyer.assignedGpqId
  const buyerOwnerLookup = new Map<string, string>();
  for (const b of db.buyers) {
    if (b.assignedGpqId) {
      buyerOwnerLookup.set(b.id, b.assignedGpqId);
    }
  }

  // Only SUBMITTED entries count in completed performance metrics
  const submittedEntries = db.gpqActivityEntries.filter(
    (e) => e.submissionStatus === 'SUBMITTED'
  );

  const filteredEntries = submittedEntries.filter((e) => {
    if (filters.gpqUserId && e.gpqUserId !== filters.gpqUserId) return false;
    if (!isDateWithinWindow(e.activityDate, dateWindow)) return false;
    if (filters.buyerId && e.buyerId !== filters.buyerId) return false;
    if (filters.activityType && e.activityType !== filters.activityType)
      return false;
    return true;
  });

  // Attendance is buyer-independent (unless GPQ or Date Range is filtered), deduplicated by (gpqUserId, activityDate)
  const attendanceUniqueMap = new Map<string, GpqAttendanceRecord>();
  for (const att of db.gpqAttendanceRecords) {
    if (att.submissionStatus !== 'SUBMITTED') continue;
    if (filters.gpqUserId && att.gpqUserId !== filters.gpqUserId) continue;
    if (!isDateWithinWindow(att.activityDate, dateWindow)) continue;
    const key = `${att.gpqUserId}::${att.activityDate}`;
    const existing = attendanceUniqueMap.get(key);
    if (!existing || att.updatedAt > existing.updatedAt) {
      attendanceUniqueMap.set(key, att);
    }
  }
  const filteredAttendance = Array.from(attendanceUniqueMap.values());
  const leaveAbsentRecords = filteredAttendance
    .filter((a) => a.status === 'Leave' || a.status === 'Absent')
    .sort((a, b) => b.activityDate.localeCompare(a.activityDate));

  // Build per-person metrics
  const rowMap = new Map<string, PersonPerformanceRow>();
  for (const u of scopedUsers) {
    rowMap.set(u.id, {
      gpqUserId: u.id,
      gpqName: u.fullName,
      employeeId: u.employeeId,
      status: u.status,
      allocatedOrdersTotal: 0,
      allocatedOrdersInPeriod: 0,
      inlineConducted: 0,
      inlinePassed: 0,
      inlineFailed: 0,
      garmentsChecked: 0,
      defectsFound: 0,
      preFinalConducted: 0,
      preFinalPass: 0,
      preFinalFail: 0,
      finalConducted: 0,
      finalPass: 0,
      finalFail: 0,
      ppMeetings: 0,
      samplesChecked: 0,
      testGarmentsChecked: 0,
      awarenessPosts: 0,
      presentDays: 0,
      outsideWorkDays: 0,
      leaveDays: 0,
      absentDays: 0,
      trackedVolumeCount: 0,
    });
  }

  // Distinct Order allocation per GPQ member
  const seenTotalOrderPerUser = new Set<string>();
  const seenPeriodOrderPerUser = new Set<string>();
  const totalDistinctOrders = new Set<string>();
  const periodDistinctOrders = new Set<string>();

  for (const order of db.orders) {
    if (filters.buyerId && order.buyerId !== filters.buyerId) continue;
    const ownerId = buyerOwnerLookup.get(order.buyerId);
    if (!ownerId) continue;
    const row = rowMap.get(ownerId);
    if (!row) continue;

    const totalKey = `${ownerId}::${order.id}`;
    if (!seenTotalOrderPerUser.has(totalKey)) {
      seenTotalOrderPerUser.add(totalKey);
      row.allocatedOrdersTotal += 1;
      totalDistinctOrders.add(order.id);
    }

    if (isDateWithinWindow(order.createdAt, dateWindow)) {
      const periodKey = `${ownerId}::${order.id}`;
      if (!seenPeriodOrderPerUser.has(periodKey)) {
        seenPeriodOrderPerUser.add(periodKey);
        row.allocatedOrdersInPeriod += 1;
        periodDistinctOrders.add(order.id);
      }
    }
  }

  // Aggregate activity entries (GPQ Inline strictly isolated from Buyer QC Inline!)
  for (const entry of filteredEntries) {
    const row = rowMap.get(entry.gpqUserId);
    if (!row) continue;

    switch (entry.activityType) {
      case 'GPQ_INLINE': {
        const cond = entry.inlineConducted || 0;
        row.inlineConducted += cond;
        row.inlinePassed += entry.inlinePassed || 0;
        row.inlineFailed += entry.inlineFailed || 0;
        row.garmentsChecked += entry.garmentsChecked || 0;
        row.defectsFound += entry.defectsFound || 0;
        row.trackedVolumeCount += cond;
        break;
      }
      case 'PRE_FINAL': {
        row.preFinalConducted += 1;
        if (entry.inspectionResult === 'PASS') row.preFinalPass += 1;
        if (entry.inspectionResult === 'FAIL') row.preFinalFail += 1;
        row.trackedVolumeCount += 1;
        break;
      }
      case 'FINAL': {
        row.finalConducted += 1;
        if (entry.inspectionResult === 'PASS') row.finalPass += 1;
        if (entry.inspectionResult === 'FAIL') row.finalFail += 1;
        row.trackedVolumeCount += 1;
        break;
      }
      case 'PP_MEETING': {
        row.ppMeetings += 1;
        row.trackedVolumeCount += 1;
        break;
      }
      case 'SAMPLE_CHECK': {
        row.samplesChecked += entry.quantityChecked || 0;
        row.trackedVolumeCount += 1;
        break;
      }
      case 'TEST_GARMENT_CHECK': {
        row.testGarmentsChecked += entry.quantityChecked || 0;
        row.trackedVolumeCount += 1;
        break;
      }
      case 'AWARENESS_POST': {
        const cnt = entry.awarenessCount || 0;
        row.awarenessPosts += cnt;
        row.trackedVolumeCount += cnt;
        break;
      }
      case 'OUTSIDE_WORK': {
        row.trackedVolumeCount += 1;
        break;
      }
    }
  }

  for (const att of filteredAttendance) {
    const row = rowMap.get(att.gpqUserId);
    if (!row) continue;
    if (att.status === 'Present') row.presentDays += 1;
    else if (att.status === 'Official Outside Work') row.outsideWorkDays += 1;
    else if (att.status === 'Leave') row.leaveDays += 1;
    else if (att.status === 'Absent') row.absentDays += 1;
  }

  const personRows = Array.from(rowMap.values());

  const kpis = personRows.reduce(
    (acc, r) => ({
      totalGpqMembers: acc.totalGpqMembers,
      trackedVolumeTotal: acc.trackedVolumeTotal + r.trackedVolumeCount,
      totalOrdersAllocated: totalDistinctOrders.size,
      totalOrdersAllocatedInPeriod: periodDistinctOrders.size,
      totalInlineConducted: acc.totalInlineConducted + r.inlineConducted,
      totalInlinePassed: acc.totalInlinePassed + r.inlinePassed,
      totalInlineFailed: acc.totalInlineFailed + r.inlineFailed,
      totalGarmentsChecked: acc.totalGarmentsChecked + r.garmentsChecked,
      totalDefectsFound: acc.totalDefectsFound + r.defectsFound,
      totalPreFinalConducted: acc.totalPreFinalConducted + r.preFinalConducted,
      totalFinalConducted: acc.totalFinalConducted + r.finalConducted,
      totalPpMeetings: acc.totalPpMeetings + r.ppMeetings,
      totalSamplesChecked: acc.totalSamplesChecked + r.samplesChecked,
      totalTestGarmentsChecked:
        acc.totalTestGarmentsChecked + r.testGarmentsChecked,
      totalAwarenessPosts: acc.totalAwarenessPosts + r.awarenessPosts,
      totalLeaveDays: acc.totalLeaveDays + r.leaveDays,
      totalAbsentDays: acc.totalAbsentDays + r.absentDays,
    }),
    {
      totalGpqMembers: scopedUsers.filter((u) => u.status === 'Active').length,
      trackedVolumeTotal: 0,
      totalOrdersAllocated: totalDistinctOrders.size,
      totalOrdersAllocatedInPeriod: periodDistinctOrders.size,
      totalInlineConducted: 0,
      totalInlinePassed: 0,
      totalInlineFailed: 0,
      totalGarmentsChecked: 0,
      totalDefectsFound: 0,
      totalPreFinalConducted: 0,
      totalFinalConducted: 0,
      totalPpMeetings: 0,
      totalSamplesChecked: 0,
      totalTestGarmentsChecked: 0,
      totalAwarenessPosts: 0,
      totalLeaveDays: 0,
      totalAbsentDays: 0,
    }
  );

  return {
    dateWindow,
    filteredEntries,
    filteredAttendance,
    leaveAbsentRecords,
    personRows,
    kpis,
  };
}

export function activityTypeLabel(type: GpqActivityCategoryType): string {
  switch (type) {
    case 'GPQ_INLINE':
      return 'GPQ Inline';
    case 'PRE_FINAL':
      return 'Pre-Final';
    case 'FINAL':
      return 'Final Inspection';
    case 'PP_MEETING':
      return 'PP Meeting';
    case 'SAMPLE_CHECK':
      return 'Sample Checking';
    case 'TEST_GARMENT_CHECK':
      return 'Test Garment';
    case 'AWARENESS_POST':
      return 'Awareness Post';
    case 'OUTSIDE_WORK':
      return 'Outside Work';
    default:
      return type;
  }
}
