import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Plus,
  RefreshCw,
  Save,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  Buyer,
  GarmentOrder,
  GpqActivityEntry,
  GpqAttendanceRecord,
  GpqAttendanceStatus,
  GpqDailySubmission,
  GpqSampleTypeCategory,
  GpqTestCategory,
  GpqUser,
} from '../../types/erp';
import {
  getTodayIsoDate,
  GpqDailySubmissionPayload,
  GpqInlineEntryInput,
  GpqInspectionEntryInput,
  GpqOutsideWorkInput,
  GpqPpMeetingInput,
  GpqSampleCheckInput,
  GpqTestGarmentInput,
  validateGpqSubmissionPayload,
} from '../../utils/gpqPerformanceEngine';

interface GpqDailyActivityFormModalProps {
  open: boolean;
  activeUser: GpqUser;
  users: GpqUser[];
  buyers: Buyer[];
  orders: GarmentOrder[];
  sampleTypes: GpqSampleTypeCategory[];
  testCategories: GpqTestCategory[];
  existingSubmissions: GpqDailySubmission[];
  existingAttendance: GpqAttendanceRecord[];
  existingEntries: GpqActivityEntry[];
  editingSubmission?: GpqDailySubmission | null;
  portalDbSnapshot: Parameters<typeof validateGpqSubmissionPayload>[0];
  onClose: () => void;
  onOpenCategoryManager: (tab: 'sampleTypes' | 'testCategories') => void;
  onSubmitTransaction: (payload: GpqDailySubmissionPayload) => Promise<{
    ok: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const GpqDailyActivityFormModal: React.FC<GpqDailyActivityFormModalProps> = ({
  open,
  activeUser,
  users,
  buyers,
  orders,
  sampleTypes,
  testCategories,
  existingSubmissions,
  existingAttendance,
  existingEntries,
  editingSubmission,
  portalDbSnapshot,
  onClose,
  onOpenCategoryManager,
  onSubmitTransaction,
}) => {
  const isAdmin = activeUser.role === 'ADMIN_HEAD';

  const [targetSubmissionId, setTargetSubmissionId] = React.useState<string | undefined>(
    undefined
  );
  const [gpqUserId, setGpqUserId] = React.useState(activeUser.id);
  const [activityDate, setActivityDate] = React.useState(getTodayIsoDate());
  const [assignedBuyerFilterId, setAssignedBuyerFilterId] = React.useState('');

  // Attendance
  const [attendanceStatus, setAttendanceStatus] =
    React.useState<GpqAttendanceStatus>('Present');
  const [attendanceReason, setAttendanceReason] = React.useState('');
  const [attendanceOutsideWorkNote, setAttendanceOutsideWorkNote] =
    React.useState('');

  // Repeatable sections
  const [inlineEntries, setInlineEntries] = React.useState<GpqInlineEntryInput[]>([]);
  const [editingInlineIdx, setEditingInlineIdx] = React.useState<number | null>(null);

  const [preFinalEntries, setPreFinalEntries] = React.useState<
    GpqInspectionEntryInput[]
  >([]);
  const [finalEntries, setFinalEntries] = React.useState<
    GpqInspectionEntryInput[]
  >([]);
  const [awarenessPostCount, setAwarenessPostCount] = React.useState<number>(0);
  const [ppMeetings, setPpMeetings] = React.useState<GpqPpMeetingInput[]>([]);
  const [sampleCheckings, setSampleCheckings] = React.useState<
    GpqSampleCheckInput[]
  >([]);
  const [testGarments, setTestGarments] = React.useState<
    GpqTestGarmentInput[]
  >([]);
  const [outsideWorkNotes, setOutsideWorkNotes] = React.useState<
    GpqOutsideWorkInput[]
  >([]);

  // UI state
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState('');
  const [reviewStep, setReviewStep] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const loadSubmissionIntoForm = React.useCallback(
    (sub: GpqDailySubmission) => {
      setTargetSubmissionId(sub.id);
      setGpqUserId(sub.gpqUserId);
      setActivityDate(sub.activityDate);
      setAssignedBuyerFilterId(sub.assignedBuyerFilterId || '');

      const att = existingAttendance.find((a) => a.id === sub.attendanceId);
      setAttendanceStatus(att?.status || 'Present');
      setAttendanceReason(att?.reason || '');
      setAttendanceOutsideWorkNote(att?.outsideWorkNote || '');
      setAwarenessPostCount(sub.awarenessPostCount || 0);

      const subEntries = existingEntries.filter((e) => e.submissionId === sub.id);

      setInlineEntries(
        subEntries
          .filter((e) => e.activityType === 'GPQ_INLINE')
          .map((e) => ({
            id: e.id,
            inlineConducted: e.inlineConducted || 0,
            inlinePassed: e.inlinePassed || 0,
            inlineFailed: e.inlineFailed || 0,
            garmentsChecked: e.garmentsChecked || 0,
            defectsFound: e.defectsFound || 0,
          }))
      );

      setPreFinalEntries(
        subEntries
          .filter((e) => e.activityType === 'PRE_FINAL')
          .map((e) => ({
            id: e.id,
            buyerId: e.buyerId || '',
            orderId: e.orderId || '',
            colorLineId: e.colorLineId || '',
            inspectionResult: e.inspectionResult || 'PASS',
            failureReason: e.failureReason || '',
            inspectionNotes: e.inspectionNotes || '',
          }))
      );

      setFinalEntries(
        subEntries
          .filter((e) => e.activityType === 'FINAL')
          .map((e) => ({
            id: e.id,
            buyerId: e.buyerId || '',
            orderId: e.orderId || '',
            colorLineId: e.colorLineId || '',
            inspectionResult: e.inspectionResult || 'PASS',
            failureReason: e.failureReason || '',
            inspectionNotes: e.inspectionNotes || '',
          }))
      );

      setPpMeetings(
        subEntries
          .filter((e) => e.activityType === 'PP_MEETING')
          .map((e) => ({
            id: e.id,
            buyerId: e.buyerId || '',
            orderId: e.orderId || '',
            colorLineId: e.colorLineId || '',
            ppMeetingNote: e.ppMeetingNote || '',
          }))
      );

      setSampleCheckings(
        subEntries
          .filter((e) => e.activityType === 'SAMPLE_CHECK')
          .map((e) => ({
            id: e.id,
            sampleTypeId: e.sampleTypeId || '',
            quantityChecked: e.quantityChecked || 0,
          }))
      );

      setTestGarments(
        subEntries
          .filter((e) => e.activityType === 'TEST_GARMENT_CHECK')
          .map((e) => ({
            id: e.id,
            testCategoryId: e.testCategoryId || '',
            quantityChecked: e.quantityChecked || 0,
          }))
      );

      setOutsideWorkNotes(
        subEntries
          .filter((e) => e.activityType === 'OUTSIDE_WORK')
          .map((e) => ({
            id: e.id,
            purpose: e.outsideWorkPurpose || '',
            note: e.outsideWorkNote || '',
            duration: e.outsideWorkDuration || '',
          }))
      );

      setFieldErrors({});
      setSubmitError('');
      setReviewStep(false);
    },
    [existingAttendance, existingEntries]
  );

  React.useEffect(() => {
    if (!open) return;
    if (editingSubmission) {
      loadSubmissionIntoForm(editingSubmission);
      return;
    }
    setTargetSubmissionId(undefined);
    setGpqUserId(activeUser.id);
    setActivityDate(getTodayIsoDate());
    setAssignedBuyerFilterId('');
    setAttendanceStatus('Present');
    setAttendanceReason('');
    setAttendanceOutsideWorkNote('');
    setInlineEntries([]);
    setEditingInlineIdx(null);
    setPreFinalEntries([]);
    setFinalEntries([]);
    setAwarenessPostCount(0);
    setPpMeetings([]);
    setSampleCheckings([]);
    setTestGarments([]);
    setOutsideWorkNotes([]);
    setFieldErrors({});
    setSubmitError('');
    setReviewStep(false);
  }, [open, editingSubmission, activeUser.id, loadSubmissionIntoForm]);

  if (!open) return null;

  const formGpqUser = users.find((u) => u.id === gpqUserId) || activeUser;
  const activeSampleTypes = [...sampleTypes]
    .filter((s) => s.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const activeTestCategories = [...testCategories]
    .filter((t) => t.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const duplicateForDate = existingSubmissions.find(
    (s) =>
      s.gpqUserId === gpqUserId &&
      s.activityDate === activityDate &&
      s.id !== targetSubmissionId
  );

  const scopedOrdersForBuyer = (buyerId: string) => {
    const base = buyerId ? orders.filter((o) => o.buyerId === buyerId) : orders;
    return base;
  };

  const inlineTotals = inlineEntries.reduce(
    (acc, r) => ({
      conducted: acc.conducted + (r.inlineConducted || 0),
      passed: acc.passed + (r.inlinePassed || 0),
      failed: acc.failed + (r.inlineFailed || 0),
      garments: acc.garments + (r.garmentsChecked || 0),
      defects: acc.defects + (r.defectsFound || 0),
    }),
    { conducted: 0, passed: 0, failed: 0, garments: 0, defects: 0 }
  );

  const buildPayload = (
    status: 'DRAFT' | 'SUBMITTED'
  ): GpqDailySubmissionPayload => ({
    submissionId: targetSubmissionId,
    gpqUserId,
    activityDate,
    assignedBuyerFilterId: assignedBuyerFilterId || undefined,
    submissionStatus: status,
    attendanceStatus,
    attendanceReason,
    attendanceOutsideWorkNote,
    inlineEntries,
    preFinalEntries,
    finalEntries,
    awarenessPostCount,
    ppMeetings,
    sampleCheckings,
    testGarments,
    outsideWorkNotes,
  });

  const handleSaveDraft = async () => {
    setSubmitError('');
    setFieldErrors({});
    const payload = buildPayload('DRAFT');
    const validation = validateGpqSubmissionPayload(
      portalDbSnapshot,
      payload,
      activeUser
    );
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setSubmitError(validation.error || 'Please correct highlighted fields.');
      return;
    }
    setIsSaving(true);
    const res = await onSubmitTransaction(payload);
    setIsSaving(false);
    if (!res.ok) {
      setSubmitError(res.error || 'Failed to save draft.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }
    onClose();
  };

  const handleOpenReview = () => {
    setSubmitError('');
    setFieldErrors({});
    const payload = buildPayload('SUBMITTED');
    const validation = validateGpqSubmissionPayload(
      portalDbSnapshot,
      payload,
      activeUser
    );
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setSubmitError(
        validation.error || 'Please resolve validation errors before submitting.'
      );
      return;
    }
    setReviewStep(true);
  };

  const handleFinalSubmit = async () => {
    setSubmitError('');
    setIsSaving(true);
    const payload = buildPayload('SUBMITTED');
    const res = await onSubmitTransaction(payload);
    setIsSaving(false);
    if (!res.ok) {
      setSubmitError(
        res.error || 'Transaction failed. No partial updates were committed.'
      );
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }
    onClose();
  };

  // Repeatable helpers
  const addInlineEntry = () => {
    const nextIdx = inlineEntries.length;
    setInlineEntries((prev) => [
      ...prev,
      {
        id: makeUid('inl'),
        inlineConducted: 1,
        inlinePassed: 1,
        inlineFailed: 0,
        garmentsChecked: 20,
        defectsFound: 0,
      },
    ]);
    setEditingInlineIdx(nextIdx);
  };

  const addInspectionEntry = (kind: 'preFinal' | 'final') => {
    const defaultOrder =
      (assignedBuyerFilterId
        ? orders.find((o) => o.buyerId === assignedBuyerFilterId)
        : undefined) || orders[0];
    const newItem: GpqInspectionEntryInput = {
      id: makeUid(kind === 'preFinal' ? 'pf' : 'fn'),
      buyerId: defaultOrder?.buyerId || '',
      orderId: defaultOrder?.id || '',
      colorLineId: defaultOrder?.colorLines[0]?.id || '',
      inspectionResult: 'PASS',
      failureReason: '',
      inspectionNotes: '',
    };
    if (kind === 'preFinal') {
      setPreFinalEntries((prev) => [...prev, newItem]);
    } else {
      setFinalEntries((prev) => [...prev, newItem]);
    }
  };

  const addPpMeeting = () => {
    const defaultOrder =
      (assignedBuyerFilterId
        ? orders.find((o) => o.buyerId === assignedBuyerFilterId)
        : undefined) || orders[0];
    setPpMeetings((prev) => [
      ...prev,
      {
        id: makeUid('pp'),
        buyerId: defaultOrder?.buyerId || '',
        orderId: defaultOrder?.id || '',
        colorLineId: defaultOrder?.colorLines[0]?.id || '',
        ppMeetingNote: '',
      },
    ]);
  };

  const addSampleChecking = () => {
    setSampleCheckings((prev) => [
      ...prev,
      {
        id: makeUid('smp'),
        sampleTypeId: activeSampleTypes[0]?.id || '',
        quantityChecked: 1,
      },
    ]);
  };

  const addTestGarment = () => {
    setTestGarments((prev) => [
      ...prev,
      {
        id: makeUid('tst'),
        testCategoryId: activeTestCategories[0]?.id || '',
        quantityChecked: 1,
      },
    ]);
  };

  const addOutsideWorkNote = () => {
    setOutsideWorkNotes((prev) => [
      ...prev,
      {
        id: makeUid('out'),
        purpose: '',
        note: '',
        duration: '',
      },
    ]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="GPQ Daily Activity Entry Form"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#101622] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-slate-100">
                {targetSubmissionId
                  ? 'Update GPQ Daily Activity Entry'
                  : 'GPQ Daily Activity Entry Form'}
              </h2>
              <span className="rounded border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                {editingSubmission
                  ? editingSubmission.submissionStatus
                  : 'NEW ENTRY'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Centralized daily work, attendance, GPQ inline, Pre-Final, Final, PP Meeting &amp; sample/test tracking
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Error / Retry Banner */}
        {submitError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-500/35 bg-red-950/35 px-6 py-3 text-xs text-red-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{submitError}</span>
            </div>
            {reviewStep && (
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-400/50 bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-100 hover:bg-red-500/30"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Retry Submit</span>
              </button>
            )}
          </div>
        )}

        {/* Duplicate Date Warning */}
        {duplicateForDate && !reviewStep && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/35 bg-amber-950/25 px-6 py-3 text-xs text-amber-200">
            <span>
              An existing {duplicateForDate.submissionStatus.toLowerCase()} submission already exists for{' '}
              <strong>{formGpqUser.fullName}</strong> on{' '}
              <span className="font-mono">{activityDate}</span>. Load it to update without creating duplicate attendance.
            </span>
            <button
              type="button"
              onClick={() => loadSubmissionIntoForm(duplicateForDate)}
              className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/30 whitespace-nowrap"
            >
              Load Existing Record
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {reviewStep ? (
            /* Pre-Submission Summary Confirmation View */
            <div className="space-y-5">
              <div className="rounded-xl border border-sky-500/35 bg-sky-950/15 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                  <ClipboardCheck className="h-4 w-4" />
                  <span>Pre-Submission Summary Review</span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Confirm all quantities, inspection outcomes, and attendance before committing to the central database.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-[11px] text-slate-400">GPQ Member &amp; Date</div>
                  <div className="mt-1 text-sm font-semibold text-slate-100">
                    {formGpqUser.fullName}
                  </div>
                  <div className="font-mono text-xs text-slate-400">
                    {formGpqUser.employeeId} · {activityDate}
                  </div>
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-[11px] text-slate-400">Attendance Status</div>
                  <div className="mt-1 text-sm font-semibold text-slate-100">
                    {attendanceStatus}
                  </div>
                  {(attendanceReason || attendanceOutsideWorkNote) && (
                    <div className="mt-1 text-xs text-slate-400">
                      {attendanceReason || attendanceOutsideWorkNote}
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-4">
                  <div className="text-[11px] text-slate-400">Awareness Posts</div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                    {awarenessPostCount}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3">
                  <div className="text-[11px] text-slate-400">GPQ Inline</div>
                  <div className="mt-1 font-mono text-base font-bold text-sky-300 tabular-nums">
                    {inlineTotals.conducted} ({inlineTotals.passed}P / {inlineTotals.failed}F)
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {inlineTotals.garments} pcs · {inlineTotals.defects} defects
                  </div>
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3">
                  <div className="text-[11px] text-slate-400">Pre-Final</div>
                  <div className="mt-1 font-mono text-base font-bold text-emerald-300 tabular-nums">
                    {preFinalEntries.length}
                  </div>
                  <div className="text-[10px] text-slate-500">Updates Follow-Up Sheet</div>
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3">
                  <div className="text-[11px] text-slate-400">Final Inspection</div>
                  <div className="mt-1 font-mono text-base font-bold text-emerald-300 tabular-nums">
                    {finalEntries.length}
                  </div>
                  <div className="text-[10px] text-slate-500">Updates Follow-Up Sheet</div>
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3">
                  <div className="text-[11px] text-slate-400">PP Meetings</div>
                  <div className="mt-1 font-mono text-base font-bold text-slate-100 tabular-nums">
                    {ppMeetings.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3">
                  <div className="text-[11px] text-slate-400">Samples Checked</div>
                  <div className="mt-1 font-mono text-base font-bold text-slate-100 tabular-nums">
                    {sampleCheckings.reduce((s, r) => s + (r.quantityChecked || 0), 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-3">
                  <div className="text-[11px] text-slate-400">Test Garments</div>
                  <div className="mt-1 font-mono text-base font-bold text-slate-100 tabular-nums">
                    {testGarments.reduce((s, r) => s + (r.quantityChecked || 0), 0)}
                  </div>
                </div>
              </div>

              {(preFinalEntries.length > 0 || finalEntries.length > 0) && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4 text-xs text-emerald-200">
                  <strong>Automatic ERP Integration on Confirm:</strong>{' '}
                  {preFinalEntries.length} Pre-Final and {finalEntries.length} Final inspection record(s) will update Buyer-Wise Follow-Up Sheets, Order Tracker Inspection Status, and Buyer-Wise Readiness Rule evaluations while preserving full history.
                </div>
              )}

              {inlineEntries.length > 0 && (
                <div className="rounded-xl border border-[#232E40] bg-[#0D131E] p-4 text-xs text-slate-300">
                  <strong>GPQ Inline Isolation Confirmed:</strong> GPQ Inline entries will record strictly in personal GPQ performance metrics and will NOT modify Buyer QC Inline columns in Buyer List or Follow-Up Sheets.
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* SECTION A: BASIC INFORMATION */}
              <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  A. Basic Information
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Activity Date *
                    </label>
                    <input
                      type="date"
                      value={activityDate}
                      onChange={(e) => setActivityDate(e.target.value)}
                      className={`mt-1 w-full rounded-lg border bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none ${
                        fieldErrors.activityDate
                          ? 'border-red-500'
                          : 'border-[#283549] focus:border-sky-500'
                      }`}
                    />
                    {fieldErrors.activityDate && (
                      <p className="mt-1 text-[11px] text-red-400">
                        {fieldErrors.activityDate}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      GPQ Member Name
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formGpqUser.fullName}
                      className="mt-1 w-full cursor-not-allowed rounded-lg border border-[#232E40] bg-[#0D131E] px-3 py-2 text-xs font-medium text-slate-300"
                    />
                    <span className="mt-1 block text-[10px] text-slate-500">
                      Auto-populated from authenticated profile
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      GPQ Employee ID
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formGpqUser.employeeId}
                      className="mt-1 w-full cursor-not-allowed rounded-lg border border-[#232E40] bg-[#0D131E] px-3 py-2 font-mono text-xs text-slate-300"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300">
                      Assigned Buyer (Optional Filter)
                    </label>
                    <select
                      value={assignedBuyerFilterId}
                      onChange={(e) => setAssignedBuyerFilterId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="">All Buyers (Optional Context)</option>
                      {buyers.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.buyerName} ({b.buyerCode})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {/* SECTION B: ATTENDANCE */}
              <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  B. Attendance
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      'Present',
                      'Leave',
                      'Absent',
                      'Official Outside Work',
                    ] as GpqAttendanceStatus[]
                  ).map((status) => {
                    const selected = attendanceStatus === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setAttendanceStatus(status)}
                        className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                          selected
                            ? status === 'Leave'
                              ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                              : status === 'Absent'
                              ? 'border-red-500 bg-red-500/20 text-red-200'
                              : status === 'Official Outside Work'
                              ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                              : 'border-emerald-500 bg-emerald-500/20 text-emerald-200'
                            : 'border-[#283549] bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>

                {(attendanceStatus === 'Leave' || attendanceStatus === 'Absent') && (
                  <div className="mt-3">
                    <label className="block text-xs font-medium text-slate-300">
                      {attendanceStatus} Reason *
                    </label>
                    <input
                      type="text"
                      value={attendanceReason}
                      onChange={(e) => setAttendanceReason(e.target.value)}
                      placeholder={`Enter mandatory reason for ${attendanceStatus}...`}
                      className={`mt-1 w-full rounded-lg border bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none ${
                        fieldErrors.attendanceReason
                          ? 'border-red-500'
                          : 'border-[#283549] focus:border-sky-500'
                      }`}
                    />
                    {fieldErrors.attendanceReason && (
                      <p className="mt-1 text-[11px] text-red-400">
                        {fieldErrors.attendanceReason}
                      </p>
                    )}
                  </div>
                )}

                {(attendanceStatus === 'Official Outside Work' ||
                  attendanceStatus === 'Present') && (
                  <div className="mt-3">
                    <label className="block text-xs font-medium text-slate-300">
                      {attendanceStatus === 'Official Outside Work'
                        ? 'Official Outside Work Note *'
                        : 'Supplementary Outside Factory Work Note (Optional — keeps Attendance as Present)'}
                    </label>
                    <input
                      type="text"
                      value={attendanceOutsideWorkNote}
                      onChange={(e) => setAttendanceOutsideWorkNote(e.target.value)}
                      placeholder="Describe factory visit, port duty, lab test follow-up, or outside assignment..."
                      className={`mt-1 w-full rounded-lg border bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none ${
                        fieldErrors.attendanceOutsideWorkNote
                          ? 'border-red-500'
                          : 'border-[#283549] focus:border-sky-500'
                      }`}
                    />
                    {fieldErrors.attendanceOutsideWorkNote && (
                      <p className="mt-1 text-[11px] text-red-400">
                        {fieldErrors.attendanceOutsideWorkNote}
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* SECTION C: GPQ INLINE INSPECTION (STRICTLY ISOLATED) */}
              <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                      C. GPQ Inline Inspection — Personal Performance Record
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Updates personal GPQ performance metrics only. Never alters Buyer QC Inline columns or statuses.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addInlineEntry}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add GPQ Inline Entry</span>
                  </button>
                </div>

                {inlineEntries.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#1E2736] bg-[#0D131E] p-3 text-xs sm:grid-cols-5">
                    <div>
                      <span className="text-[10px] text-slate-400">Total Conducted</span>
                      <div className="font-mono font-bold text-slate-100 tabular-nums">
                        {inlineTotals.conducted}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Total Passed</span>
                      <div className="font-mono font-bold text-emerald-400 tabular-nums">
                        {inlineTotals.passed}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Total Failed</span>
                      <div className="font-mono font-bold text-red-400 tabular-nums">
                        {inlineTotals.failed}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Garments Checked</span>
                      <div className="font-mono font-bold text-sky-300 tabular-nums">
                        {inlineTotals.garments}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">Defects Found</span>
                      <div className="font-mono font-bold text-amber-300 tabular-nums">
                        {inlineTotals.defects}
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-3 space-y-3">
                  {inlineEntries.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                      No GPQ Inline entries added for this date.
                    </div>
                  ) : (
                    inlineEntries.map((row, idx) => {
                      const isEditing =
                        editingInlineIdx === null || editingInlineIdx === idx;

                      return (
                        <div
                          key={row.id}
                          className="rounded-xl border border-[#232E40] bg-[#0D131E] p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2736] pb-2.5">
                            <span className="font-mono text-xs font-semibold text-slate-200">
                              GPQ Inline #{idx + 1}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingInlineIdx(isEditing ? -1 : idx)
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#283549] px-2 py-1 text-[11px] text-slate-300 hover:border-sky-500/40"
                              >
                                <Edit3 className="h-3 w-3" />
                                <span>{isEditing ? 'Collapse' : 'Edit Entry'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setInlineEntries((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-red-500/30 px-2 py-1 text-[11px] text-red-300 hover:bg-red-950/30"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="mt-3 space-y-3">
                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-300">
                                    Conducted *
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={row.inlineConducted}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        0,
                                        parseInt(e.target.value || '0', 10) || 0
                                      );
                                      setInlineEntries((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, inlineConducted: val }
                                            : item
                                        )
                                      );
                                    }}
                                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-slate-300">
                                    Passed *
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={row.inlinePassed}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        0,
                                        parseInt(e.target.value || '0', 10) || 0
                                      );
                                      setInlineEntries((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, inlinePassed: val }
                                            : item
                                        )
                                      );
                                    }}
                                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-emerald-300 focus:border-sky-500 focus:outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-slate-300">
                                    Failed *
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={row.inlineFailed}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        0,
                                        parseInt(e.target.value || '0', 10) || 0
                                      );
                                      setInlineEntries((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, inlineFailed: val }
                                            : item
                                        )
                                      );
                                    }}
                                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-red-300 focus:border-sky-500 focus:outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-slate-300">
                                    Garments Checked
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={row.garmentsChecked}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        0,
                                        parseInt(e.target.value || '0', 10) || 0
                                      );
                                      setInlineEntries((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, garmentsChecked: val }
                                            : item
                                        )
                                      );
                                    }}
                                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-slate-300">
                                    Defects Found
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={row.defectsFound}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        0,
                                        parseInt(e.target.value || '0', 10) || 0
                                      );
                                      setInlineEntries((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, defectsFound: val }
                                            : item
                                        )
                                      );
                                    }}
                                    className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-amber-300 focus:border-sky-500 focus:outline-none"
                                  />
                                </div>
                              </div>

                              {fieldErrors[`inline.${idx}.inlineConducted`] && (
                                <p className="text-[11px] text-red-400">
                                  {fieldErrors[`inline.${idx}.inlineConducted`]}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* SECTION D & E: PRE-FINAL & FINAL INSPECTIONS (INTEGRATED) */}
              {(
                [
                  {
                    key: 'preFinal' as const,
                    title: 'D. Pre-Final Inspection (Integrated)',
                    subtitle:
                      'Automatically updates Pre-Final in Buyer Follow-Up Sheet, Order Tracker & Readiness Rules',
                    list: preFinalEntries,
                    setter: setPreFinalEntries,
                  },
                  {
                    key: 'final' as const,
                    title: 'E. Final Inspection (Integrated)',
                    subtitle:
                      'Automatically updates Final Inspection in Buyer Follow-Up Sheet, Order Tracker & Readiness Rules',
                    list: finalEntries,
                    setter: setFinalEntries,
                  },
                ]
              ).map((section) => (
                <section
                  key={section.key}
                  className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                        {section.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {section.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addInspectionEntry(section.key)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        Add {section.key === 'preFinal' ? 'Pre-Final' : 'Final'} Entry
                      </span>
                    </button>
                  </div>

                  <div className="mt-3 space-y-3">
                    {section.list.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                        No {section.key === 'preFinal' ? 'Pre-Final' : 'Final'} entries added.
                      </div>
                    ) : (
                      section.list.map((row, idx) => {
                        const rowOrder = orders.find((o) => o.id === row.orderId);
                        const rowBuyer = buyers.find(
                          (b) => b.id === (rowOrder?.buyerId || row.buyerId)
                        );
                        const errPrefix = `${section.key}.${idx}`;
                        return (
                          <div
                            key={row.id}
                            className="rounded-xl border border-[#232E40] bg-[#0D131E] p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between border-b border-[#1E2736] pb-2">
                              <span className="font-mono text-xs font-semibold text-slate-200">
                                {section.key === 'preFinal'
                                  ? 'Pre-Final'
                                  : 'Final'}{' '}
                                #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  section.setter((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-red-500/30 px-2 py-1 text-[11px] text-red-300 hover:bg-red-950/30"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Remove</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Order Number *
                                </label>
                                <select
                                  value={row.orderId}
                                  onChange={(e) => {
                                    const ord = orders.find(
                                      (o) => o.id === e.target.value
                                    );
                                    section.setter((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              orderId: e.target.value,
                                              buyerId: ord?.buyerId || '',
                                              colorLineId:
                                                ord?.colorLines[0]?.id || '',
                                            }
                                          : item
                                      )
                                    );
                                  }}
                                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                                >
                                  <option value="">Select Order</option>
                                  {scopedOrdersForBuyer(assignedBuyerFilterId).map(
                                    (o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.orderNumber} — {o.buyerName}
                                      </option>
                                    )
                                  )}
                                </select>
                                {fieldErrors[`${errPrefix}.orderId`] && (
                                  <p className="mt-1 text-[10px] text-red-400">
                                    {fieldErrors[`${errPrefix}.orderId`]}
                                  </p>
                                )}
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Buyer (Auto-populated)
                                </label>
                                <input
                                  type="text"
                                  readOnly
                                  value={rowBuyer?.buyerName || rowOrder?.buyerName || '—'}
                                  className="mt-1 w-full cursor-not-allowed rounded-lg border border-[#232E40] bg-[#121926] px-2.5 py-2 text-xs text-slate-300"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Style Name / Description
                                </label>
                                <input
                                  type="text"
                                  readOnly
                                  value={rowOrder?.styleDescription || '—'}
                                  className="mt-1 w-full cursor-not-allowed rounded-lg border border-[#232E40] bg-[#121926] px-2.5 py-2 text-xs text-slate-300"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Color * (Order Colors Only)
                                </label>
                                <select
                                  value={row.colorLineId}
                                  onChange={(e) =>
                                    section.setter((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, colorLineId: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                                >
                                  <option value="">Select Color</option>
                                  {rowOrder?.colorLines.map((cl) => (
                                    <option key={cl.id} value={cl.id}>
                                      {cl.colorName}
                                    </option>
                                  ))}
                                </select>
                                {fieldErrors[`${errPrefix}.colorLineId`] && (
                                  <p className="mt-1 text-[10px] text-red-400">
                                    {fieldErrors[`${errPrefix}.colorLineId`]}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Inspection Result *
                                </label>
                                <div className="mt-1 grid grid-cols-2 gap-2">
                                  {(['PASS', 'FAIL'] as const).map((res) => (
                                    <button
                                      key={res}
                                      type="button"
                                      onClick={() =>
                                        section.setter((prev) =>
                                          prev.map((item, i) =>
                                            i === idx
                                              ? { ...item, inspectionResult: res }
                                              : item
                                          )
                                        )
                                      }
                                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                        row.inspectionResult === res
                                          ? res === 'PASS'
                                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                                            : 'border-red-500 bg-red-500/20 text-red-300'
                                          : 'border-[#283549] bg-[#0B0F17] text-slate-400'
                                      }`}
                                    >
                                      {res === 'PASS' ? 'Pass' : 'Fail'}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Failure Reason {row.inspectionResult === 'FAIL' ? '*' : '(If Fail)'}
                                </label>
                                <input
                                  type="text"
                                  disabled={row.inspectionResult !== 'FAIL'}
                                  value={row.failureReason}
                                  onChange={(e) =>
                                    section.setter((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, failureReason: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  placeholder={
                                    row.inspectionResult === 'FAIL'
                                      ? 'Mandatory failure reason...'
                                      : 'Only required if Fail'
                                  }
                                  className={`mt-1 w-full rounded-lg border px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-45 ${
                                    fieldErrors[`${errPrefix}.failureReason`]
                                      ? 'border-red-500 bg-[#0B0F17]'
                                      : 'border-[#283549] bg-[#0B0F17] focus:border-sky-500'
                                  }`}
                                />
                                {fieldErrors[`${errPrefix}.failureReason`] && (
                                  <p className="mt-1 text-[10px] text-red-400">
                                    {fieldErrors[`${errPrefix}.failureReason`]}
                                  </p>
                                )}
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-300">
                                  Inspection Notes (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={row.inspectionNotes}
                                  onChange={(e) =>
                                    section.setter((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, inspectionNotes: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  placeholder="AQL sample size, carton condition, remarks..."
                                  className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              ))}

              {/* SECTION F & G: AWARENESS POST & PP MEETING */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5 lg:col-span-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                    F. Awareness Post
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Number of Awareness Posts conducted on this date (0 if none)
                  </p>
                  <div className="mt-3">
                    <label className="block text-xs font-medium text-slate-300">
                      Number of Awareness Posts
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={awarenessPostCount}
                      onChange={(e) =>
                        setAwarenessPostCount(
                          Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-sm font-semibold text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </section>

                <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5 lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                        G. PP Meeting Conducted Today
                      </h3>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Each PP meeting entry is counted individually in GPQ performance reports
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addPpMeeting}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add PP Meeting</span>
                    </button>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {ppMeetings.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                        No PP Meetings logged.
                      </div>
                    ) : (
                      ppMeetings.map((row, idx) => {
                        const rowOrder = orders.find((o) => o.id === row.orderId);
                        return (
                          <div
                            key={row.id}
                            className="rounded-lg border border-[#232E40] bg-[#0D131E] p-3 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] font-semibold text-slate-300">
                                PP Meeting #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPpMeetings((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="text-xs text-red-400 hover:text-red-300"
                              >
                                Remove
                              </button>
                            </div>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                              <select
                                value={row.orderId}
                                onChange={(e) => {
                                  const ord = orders.find(
                                    (o) => o.id === e.target.value
                                  );
                                  setPpMeetings((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            orderId: e.target.value,
                                            buyerId: ord?.buyerId || '',
                                            colorLineId:
                                              ord?.colorLines[0]?.id || '',
                                          }
                                        : item
                                    )
                                  );
                                }}
                                className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                              >
                                <option value="">Select Order</option>
                                {scopedOrdersForBuyer(assignedBuyerFilterId).map(
                                  (o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.orderNumber} · {o.buyerName}
                                    </option>
                                  )
                                )}
                              </select>
                              <input
                                type="text"
                                readOnly
                                value={rowOrder?.styleDescription || '—'}
                                className="cursor-not-allowed rounded-lg border border-[#232E40] bg-[#121926] px-2.5 py-1.5 text-xs text-slate-400"
                              />
                              <select
                                value={row.colorLineId}
                                onChange={(e) =>
                                  setPpMeetings((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? { ...item, colorLineId: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                              >
                                <option value="">Select Color</option>
                                {rowOrder?.colorLines.map((cl) => (
                                  <option key={cl.id} value={cl.id}>
                                    {cl.colorName}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <input
                              type="text"
                              value={row.ppMeetingNote}
                              onChange={(e) =>
                                setPpMeetings((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, ppMeetingNote: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="PP Meeting note (attendees, critical construction points, approvals)..."
                              className={`w-full rounded-lg border bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none ${
                                fieldErrors[`pp.${idx}.ppMeetingNote`]
                                  ? 'border-red-500'
                                  : 'border-[#283549] focus:border-sky-500'
                              }`}
                            />
                            {fieldErrors[`pp.${idx}.ppMeetingNote`] && (
                              <p className="text-[10px] text-red-400">
                                {fieldErrors[`pp.${idx}.ppMeetingNote`]}
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              </div>

              {/* SECTION H & I: SAMPLE CHECKING & TEST GARMENT CHECKING */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* H. Sample Checking */}
                <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                        H. Sample Checking
                      </h3>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Categories managed in Admin database settings
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onOpenCategoryManager('sampleTypes')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#0D131E] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-sky-500/40"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          <span>Manage</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={activeSampleTypes.length === 0}
                        onClick={addSampleChecking}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Sample</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {activeSampleTypes.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-amber-500/35 bg-amber-950/15 p-3 text-xs text-amber-200">
                        No active Sample Types in database. Ask Admin to add Sample Types.
                      </div>
                    ) : sampleCheckings.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                        No Sample Checking entries added.
                      </div>
                    ) : (
                      sampleCheckings.map((row, idx) => (
                        <div
                          key={row.id}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#232E40] bg-[#0D131E] p-2.5"
                        >
                          <select
                            value={row.sampleTypeId}
                            onChange={(e) =>
                              setSampleCheckings((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, sampleTypeId: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="min-w-0 flex-1 rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          >
                            <option value="">Select Sample Type</option>
                            {activeSampleTypes.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.name}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={row.quantityChecked}
                            onChange={(e) => {
                              const val = Math.max(
                                0,
                                parseInt(e.target.value || '0', 10) || 0
                              );
                              setSampleCheckings((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, quantityChecked: val } : item
                                )
                              );
                            }}
                            className="w-24 rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                            aria-label="Sample quantity checked"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setSampleCheckings((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded p-1.5 text-red-400 hover:bg-red-950/30"
                            aria-label="Remove sample checking row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* I. Test Garment Checking */}
                <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                        I. Test Garment Checking
                      </h3>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Categories managed in Admin database settings
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onOpenCategoryManager('testCategories')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#0D131E] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-sky-500/40"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          <span>Manage</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={activeTestCategories.length === 0}
                        onClick={addTestGarment}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Test Garment</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {activeTestCategories.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-amber-500/35 bg-amber-950/15 p-3 text-xs text-amber-200">
                        No active Test Categories in database. Ask Admin to add Test Categories.
                      </div>
                    ) : testGarments.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-4 text-center text-xs text-slate-500">
                        No Test Garment Checking entries added.
                      </div>
                    ) : (
                      testGarments.map((row, idx) => (
                        <div
                          key={row.id}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#232E40] bg-[#0D131E] p-2.5"
                        >
                          <select
                            value={row.testCategoryId}
                            onChange={(e) =>
                              setTestGarments((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, testCategoryId: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="min-w-0 flex-1 rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          >
                            <option value="">Select Test Category</option>
                            {activeTestCategories.map((tc) => (
                              <option key={tc.id} value={tc.id}>
                                {tc.name}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={row.quantityChecked}
                            onChange={(e) => {
                              const val = Math.max(
                                0,
                                parseInt(e.target.value || '0', 10) || 0
                              );
                              setTestGarments((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, quantityChecked: val } : item
                                )
                              );
                            }}
                            className="w-24 rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                            aria-label="Test garment quantity checked"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setTestGarments((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded p-1.5 text-red-400 hover:bg-red-950/30"
                            aria-label="Remove test garment row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>

              {/* SECTION J: OFFICIAL OUTSIDE WORK NOTE */}
              <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                      J. Official Outside Work Note (Optional)
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Record external factory/lab/buyer office assignments without triggering Absent or Leave status
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addOutsideWorkNote}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Outside Work Note</span>
                  </button>
                </div>

                <div className="mt-3 space-y-2.5">
                  {outsideWorkNotes.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#263244] bg-[#0B0F17] p-3 text-center text-xs text-slate-500">
                      No additional Official Outside Work notes logged.
                    </div>
                  ) : (
                    outsideWorkNotes.map((row, idx) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#232E40] bg-[#0D131E] p-3 sm:grid-cols-12"
                      >
                        <input
                          type="text"
                          value={row.purpose}
                          onChange={(e) =>
                            setOutsideWorkNotes((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, purpose: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Purpose *"
                          className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:col-span-3"
                        />
                        <input
                          type="text"
                          value={row.note}
                          onChange={(e) =>
                            setOutsideWorkNotes((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, note: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Description / Note *"
                          className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:col-span-6"
                        />
                        <input
                          type="text"
                          value={row.duration}
                          onChange={(e) =>
                            setOutsideWorkNotes((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, duration: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Time / Duration"
                          className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:col-span-2"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOutsideWorkNotes((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="flex items-center justify-center rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-950/30 sm:col-span-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div className="text-[11px] text-slate-400">
            {reviewStep
              ? 'Ready for transactional commit to GPQ central database'
              : `Logged in as ${activeUser.fullName} (${activeUser.employeeId})`}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {reviewStep ? (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setReviewStep(false)}
                  className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleFinalSubmit}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSaving ? 'Committing...' : 'Confirm & Submit'}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onClose}
                  className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Draft</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleOpenReview}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Review &amp; Submit</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
