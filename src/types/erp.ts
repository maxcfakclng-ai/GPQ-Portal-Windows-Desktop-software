export type UserRole = 'ADMIN_HEAD' | 'GPQ_MEMBER';
export type AccountStatus = 'Active' | 'Inactive';
export type WorkspaceMode = 'REAL' | 'DEMO';

export type InspectionStage =
  | 'Sewing Inline'
  | 'Packing Inline'
  | 'Pre-Final'
  | 'Final'
  | 'Port / DC';

export type InspectionResult = 'PASS' | 'FAIL' | 'PENDING';

export interface GpqUser {
  id: string;
  employeeId: string;
  fullName: string;
  mobile: string;
  role: UserRole;
  assignedBuyerIds: string[];
  status: AccountStatus;
  avatarUrl: string;
  designation: string;
  createdAt: string;
  updatedAt: string;
}

export interface Buyer {
  id: string;
  buyerCode: string;
  buyerName: string;
  logoUrl?: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  country: string;
  assignedGpqId: string;
  followUpSummary: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderColorLine {
  id: string;
  colorName: string;
  pcsPerPack: number;
  quantity: number;
  shippedQty: number;
  artworkUrl?: string;
  readyForPP: boolean;
  readyForFinal: boolean;
}

export interface InspectionRecord {
  id: string;
  stage: InspectionStage;
  colorLineId: string;
  colorName: string;
  result: InspectionResult;
  failReason?: string;
  inspectorId: string;
  inspectedAt: string;
}

export interface GarmentOrder {
  id: string;
  merchandiserName: string;
  buyerId: string;
  buyerName: string;
  customer: string;
  orderNumber: string;
  styleCode: string;
  styleDescription: string;
  season: string;
  productGroup: string;
  productTypeId?: string;
  productType?: string;
  shipDatePO: string;
  shipDateRevised: string;
  comboMainColorCode: string;
  productImageUrl?: string;
  colorLines: OrderColorLine[];
  inspections: InspectionRecord[];
  followUpRemarks?: string;
  assignedGpqId?: string;
  isDemo?: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityStatus = 'Completed' | 'In Progress' | 'Action Required';

export interface DailyActivity {
  id: string;
  date: string;
  gpqUserId: string;
  buyerId: string;
  orderId?: string;
  activityType: string;
  remarks: string;
  status: ActivityStatus;
  isDemo?: boolean;
  createdAt: string;
}

export interface OrderCategoryOption {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionTypeOption {
  id: string;
  name: string;
  dashboardTile?: InspectionStage;
  displayOrder: number;
  active: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StandaloneInspectionRecord {
  id: string;
  merchandiserName: string;
  assignedGpqId: string;
  assignedGpqName: string;
  buyerId: string;
  buyerName: string;
  customer: string;
  orderId?: string;
  orderNumber: string;
  lotNumber: string;
  styleId?: string;
  styleCode: string;
  styleDescription: string;
  season: string;
  productGroup: string;
  productTypeId?: string;
  productType?: string;
  shipDatePO: string;
  shipDateRevised: string;
  comboMainColorCode: string;
  totalOrderQty: number;
  totalShippedQty: number;
  shippedOverrideReason?: string;
  inspectionTypeId: string;
  inspectionTypeName: string;
  inspectionResult: InspectionResult;
  inspectionDate: string;
  failReason?: string;
  isDemo?: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'ARCHIVE'
  | 'BACKUP'
  | 'RESTORE';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  action: AuditAction;
  entityType:
    | 'Order'
    | 'Buyer'
    | 'Activity'
    | 'User'
    | 'Database'
    | 'FollowUpConfig'
    | 'FollowUpRecord'
    | 'OrderCategory'
    | 'InspectionRecord'
    | 'InspectionType'
    | 'ReadinessRule'
    | 'ReadinessType'
    | 'GpqDailyActivity'
    | 'GpqCategory'
    | 'MonthlyScoringConfig'
    | 'MonthlyRecognitionRule'
    | 'MonthlyCalendar'
    | 'MonthlyReview'
    | 'MonthlySnapshot'
    | 'OrderLot'
    | 'ProductionHistory'
    | 'DemoEnvironment';
  entityLabel: string;
  details: string;
}

export type GpqAttendanceStatus =
  | 'Present'
  | 'Leave'
  | 'Absent'
  | 'Official Outside Work';

export type GpqSubmissionStatus = 'DRAFT' | 'SUBMITTED';

export type GpqActivityCategoryType =
  | 'GPQ_INLINE'
  | 'PRE_FINAL'
  | 'FINAL'
  | 'PP_MEETING'
  | 'SAMPLE_CHECK'
  | 'TEST_GARMENT_CHECK'
  | 'AWARENESS_POST'
  | 'OUTSIDE_WORK';

export interface GpqAttendanceRecord {
  id: string;
  gpqUserId: string;
  employeeId: string;
  gpqMemberName: string;
  activityDate: string;
  status: GpqAttendanceStatus;
  reason?: string;
  outsideWorkNote?: string;
  submissionStatus: GpqSubmissionStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface GpqDailySubmission {
  id: string;
  gpqUserId: string;
  employeeId: string;
  gpqMemberName: string;
  activityDate: string;
  assignedBuyerFilterId?: string;
  attendanceId: string;
  awarenessPostCount: number;
  submissionStatus: GpqSubmissionStatus;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface GpqActivityEntry {
  id: string;
  submissionId: string;
  gpqUserId: string;
  employeeId: string;
  gpqMemberName: string;
  activityDate: string;
  buyerId?: string;
  buyerName?: string;
  orderId?: string;
  orderNumber?: string;
  styleDescription?: string;
  colorLineId?: string;
  colorName?: string;
  activityType: GpqActivityCategoryType;
  source: 'GPQ_DAILY_ACTIVITY';
  activityDetails: string;
  result?: 'PASS' | 'FAIL' | 'MIXED' | 'LOGGED';
  // GPQ Inline Inspection (isolated personal performance only)
  inlineConducted?: number;
  inlinePassed?: number;
  inlineFailed?: number;
  garmentsChecked?: number;
  defectsFound?: number;
  failureReasons?: string[];
  // Pre-Final & Final Inspection (integrated with Buyer Follow-Up & Order Tracker)
  inspectionResult?: 'PASS' | 'FAIL';
  failureReason?: string;
  inspectionNotes?: string;
  // PP Meeting Conducted Today
  ppMeetingNote?: string;
  // Sample Checking (Admin-managed Sample Type)
  sampleTypeId?: string;
  sampleTypeName?: string;
  // Test Garment Checking (Admin-managed Test Category)
  testCategoryId?: string;
  testCategoryName?: string;
  quantityChecked?: number;
  // Awareness Post
  awarenessCount?: number;
  // Official Outside Work Note
  outsideWorkPurpose?: string;
  outsideWorkNote?: string;
  outsideWorkDuration?: string;
  submissionStatus: GpqSubmissionStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface GpqSampleTypeCategory {
  id: string;
  name: string;
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GpqTestCategory {
  id: string;
  name: string;
  displayOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GpqInspectionAttemptRecord {
  id: string;
  sourceEntryId: string;
  stage: 'Pre-Final' | 'Final';
  buyerId: string;
  orderId: string;
  orderNumber: string;
  colorLineId: string;
  colorName: string;
  result: 'PASS' | 'FAIL';
  failureReason?: string;
  inspectionNotes?: string;
  gpqUserId: string;
  gpqMemberName: string;
  activityDate: string;
  createdAt: string;
}

export type FollowUpSelectionType =
  | 'single-select'
  | 'multi-checkbox'
  | 'dual-select';

export type FollowUpLevel = 'ORDER_WISE' | 'COLOR_WISE';

export interface FollowUpCategory {
  id: string;
  defaultOrder?: number;
  name: string;
  followUpLevel?: FollowUpLevel;
  dateEnabled: boolean;
  selectionType: FollowUpSelectionType;
  multipleSelection: boolean;
  statusOptions: string[];
  secondaryOptions?: string[];
  destinationOptions?: string[];
  isCustom: boolean;
  createdAt: string;
}

export interface BuyerFollowUpConfigItem {
  id: string;
  buyerId: string;
  categoryId: string;
  position: number;
  name: string;
  followUpLevel?: FollowUpLevel;
  dateEnabled: boolean;
  selectionType: FollowUpSelectionType;
  multipleSelection: boolean;
  statusOptions: string[];
  secondaryOptions?: string[];
  destinationOptions?: string[];
  archived: boolean;
  updatedAt: string;
}

export interface FollowUpHistoryEntry {
  id: string;
  updatedAt: string;
  updatedByUserId: string;
  updatedByUserName: string;
  date: string;
  comment: string;
  secondaryComment?: string;
  destinations: string[];
  level: FollowUpLevel;
  colorLineId?: string;
  colorName?: string;
}

export interface FollowUpRecord {
  id: string;
  buyerId: string;
  orderId: string;
  colorLineId?: string;
  categoryId: string;
  followUpLevel?: FollowUpLevel;
  date: string;
  comment: string;
  secondaryComment?: string;
  destinations: string[];
  updatedByUserId: string;
  updatedByUserName: string;
  updatedAt: string;
  history?: FollowUpHistoryEntry[];
}

export type ReadinessEvaluationScope =
  | 'ORDER_WISE'
  | 'ANY_COLOR'
  | 'ALL_COLORS'
  | 'SPECIFIC_COLOR';

export type ReadinessConditionField =
  | 'status'
  | 'secondaryStatus'
  | 'date'
  | 'destinations'
  | 'anyPopulated';

export type ReadinessMatchOperator =
  | 'IN'
  | 'NOT_IN'
  | 'IS_POPULATED'
  | 'IS_EMPTY';

export interface ReadinessCondition {
  id: string;
  categoryId: string;
  field: ReadinessConditionField;
  operator: ReadinessMatchOperator;
  acceptedValues: string[];
  scope: ReadinessEvaluationScope;
  specificColorName?: string;
  active: boolean;
}

export interface ReadinessConditionGroup {
  id: string;
  name: string;
  logic: 'AND' | 'OR';
  conditions: ReadinessCondition[];
  groups?: ReadinessConditionGroup[];
  active: boolean;
}

export interface ReadinessPath {
  id: string;
  name: string;
  isBypass: boolean;
  active: boolean;
  order: number;
  logic: 'AND' | 'OR';
  conditions: ReadinessCondition[];
  groups: ReadinessConditionGroup[];
}

export type RulePublicationStatus = 'DRAFT' | 'PUBLISHED' | 'INACTIVE';

export interface ReadinessTypeDefinition {
  id: string;
  code: string;
  name: string;
  readyLabel: string;
  notReadyLabel: string;
  description: string;
  isSystemDefault: boolean;
  active: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BuyerReadinessRule {
  id: string;
  buyerId: string;
  readinessTypeId: string;
  currentVersion: number;
  publicationStatus: RulePublicationStatus;
  active: boolean;
  paths: ReadinessPath[];
  createdByUserId: string;
  createdByUserName: string;
  createdAt: string;
  updatedByUserId: string;
  updatedByUserName: string;
  updatedAt: string;
}

export interface ReadinessRuleVersion {
  id: string;
  ruleId: string;
  buyerId: string;
  readinessTypeId: string;
  version: number;
  publicationStatus: RulePublicationStatus;
  previousConfigSnapshot: ReadinessPath[] | null;
  newConfigSnapshot: ReadinessPath[];
  changeSummary: string;
  createdByUserId: string;
  createdByUserName: string;
  modifiedByUserId: string;
  modifiedByUserName: string;
  createdAt: string;
}

export type OrderReadinessStatus = 'READY' | 'NOT_READY' | 'NOT_CONFIGURED';

export interface OrderReadinessSnapshot {
  id: string;
  orderId: string;
  buyerId: string;
  readinessTypeId: string;
  ruleId?: string;
  ruleVersion?: number;
  status: OrderReadinessStatus;
  achievedViaBypass: boolean;
  winningPathId?: string;
  winningPathName?: string;
  matchedColors: string[];
  evaluatedAt: string;
}

export type MonthlyScoringCriterionKey =
  | 'productivity'
  | 'inspection_quality'
  | 'attendance'
  | 'assigned_workload'
  | 'pp_meeting_contribution'
  | 'awareness_and_testing';

export interface MonthlyScoringCriterion {
  id: string;
  key: MonthlyScoringCriterionKey;
  label: string;
  description: string;
  calculationMethod: string;
  weight: number;
  active: boolean;
  monthlyTarget?: number;
}

export interface MonthlyGradeBand {
  id: string;
  label: string;
  minScore: number;
  tone: 'gold' | 'green' | 'sky' | 'amber' | 'red';
}

export interface MonthlyScoringConfig {
  id: string;
  approved: boolean;
  version: number;
  criteria: MonthlyScoringCriterion[];
  gradeBands: MonthlyGradeBand[];
  enableAdminRanking: boolean;
  approvedByUserId?: string;
  approvedByUserName?: string;
  approvedAt?: string;
  updatedAt: string;
}

export interface MonthlyCalendarSetting {
  id: string;
  year: number;
  month: number;
  workingDays: number;
  countOfficialOutsideWorkAsPresent: boolean;
  countApprovedLeaveAsExcused: boolean;
  notes?: string;
  configuredByUserName: string;
  updatedAt: string;
}

export type MonthlyRecognitionLabel =
  | 'Consistent Performer'
  | 'Quality Focus'
  | 'Productivity Achievement'
  | 'Best Improvement'
  | 'Strong Inspection Contribution'
  | 'PP Meeting Contribution'
  | 'Attendance Consistency';

export type MonthlyRecognitionMetricKey =
  | 'total_sessions'
  | 'inline_pass_rate'
  | 'prefinal_final_pass_rate'
  | 'pp_meetings'
  | 'present_days'
  | 'month_over_month_delta'
  | 'attendance_pct';

export interface MonthlyRecognitionRule {
  id: string;
  label: MonthlyRecognitionLabel;
  active: boolean;
  metricKey: MonthlyRecognitionMetricKey;
  operator: '>=' | '<=';
  threshold: number;
  description: string;
  updatedByUserName?: string;
  updatedAt: string;
}

export interface MonthlyReviewHistoryEntry {
  id: string;
  editedAt: string;
  editedByUserId: string;
  editedByUserName: string;
  keyAchievements: string;
  areasForImprovement: string;
  managerComments: string;
  nextMonthFocus: string;
  nextMonthTarget: string;
  recognitionNote?: string;
}

export interface MonthlyManagerReview {
  id: string;
  gpqUserId: string;
  year: number;
  month: number;
  keyAchievements: string;
  areasForImprovement: string;
  managerComments: string;
  nextMonthFocus: string;
  nextMonthTarget: string;
  recognitionNote?: string;
  approvedBadges?: MonthlyRecognitionLabel[];
  reviewedByUserId: string;
  reviewedByUserName: string;
  reviewDate: string;
  updatedAt: string;
  history: MonthlyReviewHistoryEntry[];
}

export interface MonthlyScoreBreakdownItem {
  criterionId: string;
  key: MonthlyScoringCriterionKey;
  label: string;
  configuredWeight: number;
  effectiveWeight: number;
  rawScore: number | null;
  weightedPoints: number;
  applicable: boolean;
  explanation: string;
}

export interface MonthlyScoreEvaluation {
  configured: boolean;
  totalScore: number | null;
  gradeLabel: string | null;
  gradeTone: 'gold' | 'green' | 'sky' | 'amber' | 'red' | null;
  formulaVersion: number | null;
  breakdown: MonthlyScoreBreakdownItem[];
}

export interface MonthlySnapshotRevision {
  id: string;
  revisedAt: string;
  revisedByUserId: string;
  revisedByUserName: string;
  reason: string;
  previousFinalizedAt: string;
  previousFinalizedByUserName: string;
  previousScore: number | null;
  previousMetricsJson: string;
}

export interface MonthlyPerformanceSnapshot {
  id: string;
  gpqUserId: string;
  employeeId: string;
  gpqMemberName: string;
  year: number;
  month: number;
  status: 'FINALIZED';
  finalizedAt: string;
  finalizedByUserId: string;
  finalizedByUserName: string;
  closingNotes?: string;
  missingEntryDaysAtClose: number;
  metricsJson: string;
  revisions: MonthlySnapshotRevision[];
}

export interface PortalDatabase {
  schemaVersion: number;
  workspaceMode?: WorkspaceMode;
  workspaceId?: string;
  lastSavedAt: string;
  storageFolderLabel: string;
  orders: GarmentOrder[];
  buyers: Buyer[];
  users: GpqUser[];
  activities: DailyActivity[];
  auditLogs: AuditLogEntry[];
  followUpCategories: FollowUpCategory[];
  buyerFollowUpConfigs: BuyerFollowUpConfigItem[];
  followUpRecords: FollowUpRecord[];
  seasonCategories: OrderCategoryOption[];
  productGroupCategories: OrderCategoryOption[];
  productTypeCategories: OrderCategoryOption[];
  inspectionTypes: InspectionTypeOption[];
  standaloneInspections: StandaloneInspectionRecord[];
  readinessTypes: ReadinessTypeDefinition[];
  buyerReadinessRules: BuyerReadinessRule[];
  readinessRuleVersions: ReadinessRuleVersion[];
  orderReadinessEvaluations: OrderReadinessSnapshot[];
  gpqAttendanceRecords: GpqAttendanceRecord[];
  gpqDailySubmissions: GpqDailySubmission[];
  gpqActivityEntries: GpqActivityEntry[];
  gpqSampleTypes: GpqSampleTypeCategory[];
  gpqTestCategories: GpqTestCategory[];
  gpqInspectionAttempts: GpqInspectionAttemptRecord[];
  monthlyScoringConfig: MonthlyScoringConfig;
  monthlyCalendarSettings: MonthlyCalendarSetting[];
  monthlyRecognitionRules: MonthlyRecognitionRule[];
  monthlyManagerReviews: MonthlyManagerReview[];
  monthlyPerformanceSnapshots: MonthlyPerformanceSnapshot[];
  orderLots: OrderLot[];
  productionHistoryRecords: ProductionHistoryRecord[];
}

export type LotFinalInspectionSource =
  | 'ORDER_INSPECTION'
  | 'FOLLOW_UP'
  | 'STANDALONE_INSPECTION'
  | 'GPQ_ACTIVITY'
  | 'LOT_ENTRY';

export interface OrderLotRevision {
  id: string;
  revisedAt: string;
  revisedByUserId: string;
  revisedByName: string;
  previousLotNumber: string;
  previousLotQty: number;
  previousShipDatePO?: string;
  previousShipDateRevised?: string;
  previousNotes?: string;
  changeSummary: string;
}

export interface OrderLot {
  id: string;
  buyerId: string;
  orderId: string;
  orderNumber: string;
  styleCode: string;
  lotNumber: string;
  lotQty: number;
  shipDatePO?: string;
  shipDateRevised?: string;
  colorLineIds?: string[];
  finalInspectionCompleted: boolean;
  finalInspectionResult?: InspectionResult;
  finalInspectionDate?: string;
  finalInspectionSource?: LotFinalInspectionSource;
  finalInspectionRecordId?: string;
  physicalShippedQty: number;
  gpqUserId?: string;
  notes?: string;
  lotStatus?: 'ACTIVE' | 'ARCHIVED';
  archivedAt?: string;
  archivedByUserName?: string;
  archiveReason?: string;
  history?: OrderLotRevision[];
  isDemo?: boolean;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionHistoryManualInputs {
  cuttingQty: number;
  cuttingRejection: number;
  totalInput: number;
  output: number;
  sampleAndTest: number;
  incompleteRejection: number;
  completeGmtsRejection: number;
  finishingReceived: number;
  packedPcs: number;
  shippedQty: number;
  finishingRejection: number;
  othersSample: number;
}

export interface ProductionHistoryCalculatedMetrics {
  panelRejectionPct: number | null;
  totalRejection: number;
  rejectionPct: number | null;
  lineWip: number;
  shippedVariancePct: number | null;
  leftoverQty: number;
}

export interface ProductionHistoryRevision {
  id: string;
  revisionNumber: number;
  updatedAt: string;
  updatedByUserId: string;
  updatedByName: string;
  correctionReason: string;
  previousInputs: ProductionHistoryManualInputs;
  previousCalculated: ProductionHistoryCalculatedMetrics;
  previousProductionClosingDate: string;
  previousFinalInspectionDate: string;
  previousRemarks?: string;
}

export interface ProductionHistoryRecord {
  id: string;
  buyerId: string;
  buyerName: string;
  orderId: string;
  orderNumber: string;
  styleCode: string;
  styleDescription: string;
  season: string;
  productGroup: string;
  productType?: string;
  merchandiserName: string;
  gpqUserId?: string;
  gpqMemberName?: string;
  lotId: string;
  lotNumber: string;
  lotQty: number;
  orderQty: number;
  finalInspectionDate: string;
  productionClosingDate: string;
  entryDate: string;
  enteredByUserId: string;
  enteredByName: string;
  inputs: ProductionHistoryManualInputs;
  calculated: ProductionHistoryCalculatedMetrics;
  overShipmentConfirmed?: boolean;
  overShipmentNote?: string;
  remarks?: string;
  status: 'ACTIVE' | 'ARCHIVED';
  archivedAt?: string;
  archivedByUserName?: string;
  archiveReason?: string;
  revisionNumber: number;
  revisions: ProductionHistoryRevision[];
  isDemo?: boolean;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  updatedByUserId: string;
  updatedByName: string;
  updatedAt: string;
}

export interface DemoValidationCheck {
  id: string;
  category: 'Volume' | 'Coverage' | 'Integrity' | 'Consistency' | 'Isolation';
  label: string;
  expected: string;
  actual: string;
  passed: boolean;
  details?: string;
}

export interface DemoValidationReport {
  validatedAt: string;
  overallPassed: boolean;
  passedCount: number;
  failedCount: number;
  summaryCounts: {
    buyers: number;
    gpqMembers: number;
    merchandisers: number;
    orders: number;
    colorLines: number;
    followUpRecords: number;
    buyerQcInlineRecords: number;
    gpqInlineSessions: number;
    preFinalRecords: number;
    finalRecords: number;
    ppMeetingRecords: number;
    standaloneInspections: number;
    dailySubmissions: number;
    attendanceRecords: number;
    dateRangeStart: string;
    dateRangeEnd: string;
    coveredMonths: number;
  };
  checks: DemoValidationCheck[];
}

export interface OrderFilters {
  buyerId: string;
  orderNumber: string;
  color: string;
  styleCode: string;
  styleDetails: string;
  productGroup: string;
  merchandiserName: string;
  assignedGpqId?: string;
  lotNumber?: string;
  lotShipDate?: string;
  lotFinalInspectionDate?: string;
}

export type ActiveNavSection =
  | 'dashboard-order-tracker'
  | 'dashboard-gpq-performance'
  | 'dashboard-monthly-card'
  | 'dashboard-production-history'
  | 'buyer-list'
  | 'inspection-entry'
  | 'readiness-rules'
  | 'user-profile';
