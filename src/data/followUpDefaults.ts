import {
  BuyerFollowUpConfigItem,
  FollowUpCategory,
  FollowUpRecord,
  GarmentOrder,
  InspectionStage,
} from '../types/erp';

export const DEFAULT_FOLLOWUP_CATEGORIES: FollowUpCategory[] = [
  {
    id: 'cat-01-approve-sample',
    defaultOrder: 1,
    name: 'Approve Sample',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['In-Hand'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-02-sample-comments',
    defaultOrder: 2,
    name: 'Sample Comments',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Approved'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-03-component-test-3p',
    defaultOrder: 3,
    name: 'Component Test Result (3rd Party)',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail', 'Commercial', 'Permission'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-04-component-test-int',
    defaultOrder: 4,
    name: 'Component Test Result (Internal)',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail', 'Commercial', 'Permission'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-05-fabric-approval',
    defaultOrder: 5,
    name: 'Fabric Approval',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Received'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-06-print-approval',
    defaultOrder: 6,
    name: 'Print Approval',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Received'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-07-trim-card',
    defaultOrder: 7,
    name: 'Trim Card',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Received'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-08-size-set-pp',
    defaultOrder: 8,
    name: 'Size Set & PP Meeting',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Done'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-09-gs-test-garments',
    defaultOrder: 9,
    name: 'GS Test Garments',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Sent'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-10-gs-top-submission',
    defaultOrder: 10,
    name: 'GS / TOP Sample Submission Status',
    dateEnabled: true,
    selectionType: 'multi-checkbox',
    multipleSelection: true,
    statusOptions: [],
    destinationOptions: ['BD', 'TR', 'Dubai'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-11-sewing-inline',
    defaultOrder: 11,
    name: 'Sewing Inline',
    dateEnabled: true,
    selectionType: 'dual-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail'],
    secondaryOptions: ['Green', 'Yellow', 'Red'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-12-packing-inline',
    defaultOrder: 12,
    name: 'Packing Inline',
    dateEnabled: true,
    selectionType: 'dual-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail'],
    secondaryOptions: ['Green', 'Yellow', 'Red'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-13-gs-test-report',
    defaultOrder: 13,
    name: 'GS Test Report Status',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail', 'Commercial', 'Permission'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-14-packing-list',
    defaultOrder: 14,
    name: 'Packing List Receive',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Received'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-15-pre-final',
    defaultOrder: 15,
    name: 'Pre-Final Inspection',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-16-final-inspection',
    defaultOrder: 16,
    name: 'Final Inspection',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-17-port-dc',
    defaultOrder: 17,
    name: 'Port / DC Inspection',
    dateEnabled: true,
    selectionType: 'single-select',
    multipleSelection: false,
    statusOptions: ['Pass', 'Fail'],
    isCustom: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const CATEGORY_TO_INSPECTION_STAGE: Record<string, InspectionStage> = {
  'cat-11-sewing-inline': 'Sewing Inline',
  'cat-12-packing-inline': 'Packing Inline',
  'cat-15-pre-final': 'Pre-Final',
  'cat-16-final-inspection': 'Final',
  'cat-17-port-dc': 'Port / DC',
};

export function createDefaultBuyerFollowUpConfig(
  buyerId: string,
  categories: FollowUpCategory[] = DEFAULT_FOLLOWUP_CATEGORIES
): BuyerFollowUpConfigItem[] {
  const now = new Date().toISOString();
  return categories.map((cat, index) => ({
    id: `cfg-${buyerId}-${cat.id}`,
    buyerId,
    categoryId: cat.id,
    position: index + 1,
    name: cat.name,
    followUpLevel: cat.followUpLevel,
    dateEnabled: cat.dateEnabled,
    selectionType: cat.selectionType,
    multipleSelection: cat.multipleSelection,
    statusOptions: [...cat.statusOptions],
    secondaryOptions: cat.secondaryOptions ? [...cat.secondaryOptions] : undefined,
    destinationOptions: cat.destinationOptions
      ? [...cat.destinationOptions]
      : undefined,
    archived: false,
    updatedAt: now,
  }));
}

/**
 * Generates strictly EMPTY follow-up records for a newly created order.
 * Mandatory requirement: never auto-populate dates, Pass/Fail, Pending, or default comments.
 */
export function createBlankFollowUpRecordsForOrder(
  order: GarmentOrder,
  buyerConfigs: BuyerFollowUpConfigItem[]
): FollowUpRecord[] {
  const activeConfigs = buyerConfigs.filter(
    (c) => c.buyerId === order.buyerId && !c.archived
  );

  const records: FollowUpRecord[] = [];
  for (const cfg of activeConfigs) {
    if (cfg.followUpLevel === 'COLOR_WISE') {
      for (const line of order.colorLines) {
        records.push({
          id: `fur-${order.id}-${cfg.categoryId}-${line.id}`,
          buyerId: order.buyerId,
          orderId: order.id,
          colorLineId: line.id,
          categoryId: cfg.categoryId,
          followUpLevel: 'COLOR_WISE',
          date: '',
          comment: '',
          secondaryComment: '',
          destinations: [],
          updatedByUserId: '',
          updatedByUserName: '',
          updatedAt: '',
          history: [],
        });
      }
    } else {
      records.push({
        id: `fur-${order.id}-${cfg.categoryId}`,
        buyerId: order.buyerId,
        orderId: order.id,
        categoryId: cfg.categoryId,
        followUpLevel: cfg.followUpLevel,
        date: '',
        comment: '',
        secondaryComment: '',
        destinations: [],
        updatedByUserId: '',
        updatedByUserName: '',
        updatedAt: '',
        history: [],
      });
    }
  }

  return records;
}

export function isFollowUpRecordPopulated(record?: FollowUpRecord): boolean {
  if (!record) return false;
  return Boolean(
    record.date.trim() ||
      record.comment.trim() ||
      record.secondaryComment?.trim() ||
      record.destinations.length > 0
  );
}
