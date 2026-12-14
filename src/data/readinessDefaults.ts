import {
  Buyer,
  BuyerFollowUpConfigItem,
  BuyerReadinessRule,
  FollowUpCategory,
  ReadinessTypeDefinition,
  ReadinessRuleVersion,
} from '../types/erp';

export const DEFAULT_READINESS_TYPES: ReadinessTypeDefinition[] = [
  {
    id: 'rt-pp-meeting',
    code: 'PP_MEETING',
    name: 'Ready for PP Meeting',
    readyLabel: 'Ready for PP Meeting',
    notReadyLabel: 'Not Ready for PP Meeting',
    description:
      'Determines whether pre-production samples, comments, and component testing (or line-start bypass) meet buyer requirements for PP Meeting.',
    isSystemDefault: true,
    active: true,
    displayOrder: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rt-final-inspection',
    code: 'FINAL_INSPECTION',
    name: 'Ready for Final Inspection',
    readyLabel: 'Ready for Final Inspection',
    notReadyLabel: 'Not Ready for Final Inspection',
    description:
      'Determines whether Garment Spec test reports or packing list receipt satisfy buyer requirements for Final Inspection.',
    isSystemDefault: true,
    active: true,
    displayOrder: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const LINE_STARTED_CATEGORY: FollowUpCategory = {
  id: 'cat-18-line-started',
  defaultOrder: 18,
  name: 'Line Status',
  followUpLevel: 'COLOR_WISE',
  dateEnabled: true,
  selectionType: 'single-select',
  multipleSelection: false,
  statusOptions: ['Yes', 'No', 'Started'],
  isCustom: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function ensureBuyerHasLineStartedConfig(
  buyerId: string,
  configs: BuyerFollowUpConfigItem[]
): BuyerFollowUpConfigItem[] {
  const exists = configs.some(
    (c) =>
      c.buyerId === buyerId && c.categoryId === LINE_STARTED_CATEGORY.id
  );
  if (exists) return configs;

  const activeCount = configs.filter(
    (c) => c.buyerId === buyerId && !c.archived
  ).length;
  const now = new Date().toISOString();

  return [
    ...configs,
    {
      id: `cfg-${buyerId}-${LINE_STARTED_CATEGORY.id}`,
      buyerId,
      categoryId: LINE_STARTED_CATEGORY.id,
      position: activeCount + 1,
      name: LINE_STARTED_CATEGORY.name,
      followUpLevel: 'COLOR_WISE',
      dateEnabled: true,
      selectionType: 'single-select',
      multipleSelection: false,
      statusOptions: [...LINE_STARTED_CATEGORY.statusOptions],
      archived: false,
      updatedAt: now,
    },
  ];
}

/**
 * Seeds initial database-stored readiness rules ONLY for initial demo buyers
 * (`buy-nordic` as primary configured Buyer A and `buy-kestrel` as distinct Buyer B).
 * Newly added buyers (`isDemo !== true`) never automatically inherit rules.
 */
export function createInitialBuyerReadinessSeed(
  buyers: Buyer[],
  actorUser: { id: string; fullName: string } = {
    id: 'usr-head-01',
    fullName: 'Marcus Vance',
  }
): {
  rules: BuyerReadinessRule[];
  versions: ReadinessRuleVersion[];
} {
  const now = '2026-01-05T09:00:00.000Z';
  const rules: BuyerReadinessRule[] = [];
  const versions: ReadinessRuleVersion[] = [];

  const hasNordic = buyers.some((b) => b.id === 'buy-nordic');
  if (hasNordic) {
    // 1. Nordic Loom Co. — Ready for PP Meeting
    const ppRuleId = 'rule-buy-nordic-rt-pp-meeting';
    const ppPaths: BuyerReadinessRule['paths'] = [
      {
        id: 'path-nordic-pp-1',
        name: 'Path 1 — Mandatory Criteria',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'cond-nordic-pp-1',
            categoryId: 'cat-01-approve-sample',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['In-Hand'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'cond-nordic-pp-2',
            categoryId: 'cat-02-sample-comments',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Approved'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'cond-nordic-pp-3',
            categoryId: 'cat-03-component-test-3p',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'cond-nordic-pp-4',
            categoryId: 'cat-04-component-test-int',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
      {
        id: 'path-nordic-pp-2',
        name: 'Path 2 — Bypass Condition (Line Status)',
        isBypass: true,
        active: true,
        order: 2,
        logic: 'AND',
        conditions: [
          {
            id: 'cond-nordic-pp-bypass-1',
            categoryId: 'cat-18-line-started',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Yes', 'Started'],
            scope: 'ANY_COLOR',
            active: true,
          },
        ],
        groups: [],
      },
    ];

    rules.push({
      id: ppRuleId,
      buyerId: 'buy-nordic',
      readinessTypeId: 'rt-pp-meeting',
      currentVersion: 1,
      publicationStatus: 'PUBLISHED',
      active: true,
      paths: ppPaths,
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      createdAt: now,
      updatedByUserId: actorUser.id,
      updatedByUserName: actorUser.fullName,
      updatedAt: now,
    });

    versions.push({
      id: 'ver-nordic-pp-v1',
      ruleId: ppRuleId,
      buyerId: 'buy-nordic',
      readinessTypeId: 'rt-pp-meeting',
      version: 1,
      publicationStatus: 'PUBLISHED',
      previousConfigSnapshot: null,
      newConfigSnapshot: ppPaths,
      changeSummary:
        'Initial configuration: 4 mandatory pre-production criteria OR Any Color Line Status bypass',
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      modifiedByUserId: actorUser.id,
      modifiedByUserName: actorUser.fullName,
      createdAt: now,
    });

    // 2. Nordic Loom Co. — Ready for Final Inspection
    const finalRuleId = 'rule-buy-nordic-rt-final-inspection';
    const finalPaths: BuyerReadinessRule['paths'] = [
      {
        id: 'path-nordic-final-1',
        name: 'Path 1 — Main Criteria (GS Test Report)',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'cond-nordic-final-1',
            categoryId: 'cat-13-gs-test-report',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
      {
        id: 'path-nordic-final-2',
        name: 'Path 2 — Bypass Condition (Packing List Receive)',
        isBypass: true,
        active: true,
        order: 2,
        logic: 'AND',
        conditions: [
          {
            id: 'cond-nordic-final-bypass-1',
            categoryId: 'cat-14-packing-list',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Received'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
    ];

    rules.push({
      id: finalRuleId,
      buyerId: 'buy-nordic',
      readinessTypeId: 'rt-final-inspection',
      currentVersion: 1,
      publicationStatus: 'PUBLISHED',
      active: true,
      paths: finalPaths,
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      createdAt: now,
      updatedByUserId: actorUser.id,
      updatedByUserName: actorUser.fullName,
      updatedAt: now,
    });

    versions.push({
      id: 'ver-nordic-final-v1',
      ruleId: finalRuleId,
      buyerId: 'buy-nordic',
      readinessTypeId: 'rt-final-inspection',
      version: 1,
      publicationStatus: 'PUBLISHED',
      previousConfigSnapshot: null,
      newConfigSnapshot: finalPaths,
      changeSummary:
        'Initial configuration: GS Test Report (Passed/Commercial/Permission) OR Packing List Received bypass',
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      modifiedByUserId: actorUser.id,
      modifiedByUserName: actorUser.fullName,
      createdAt: now,
    });
  }

  // Distinct Buyer B configuration (Kestrel Apparel Group) to verify independent per-buyer rules
  const hasKestrel = buyers.some((b) => b.id === 'buy-kestrel');
  if (hasKestrel) {
    const kPpRuleId = 'rule-buy-kestrel-rt-pp-meeting';
    const kPpPaths: BuyerReadinessRule['paths'] = [
      {
        id: 'path-kestrel-pp-1',
        name: 'Path 1 — Kestrel Pre-Production Gate',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'cond-kestrel-pp-1',
            categoryId: 'cat-08-size-set-pp',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Done'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'cond-kestrel-pp-2',
            categoryId: 'cat-05-fabric-approval',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Received'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
    ];

    rules.push({
      id: kPpRuleId,
      buyerId: 'buy-kestrel',
      readinessTypeId: 'rt-pp-meeting',
      currentVersion: 1,
      publicationStatus: 'PUBLISHED',
      active: true,
      paths: kPpPaths,
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      createdAt: now,
      updatedByUserId: actorUser.id,
      updatedByUserName: actorUser.fullName,
      updatedAt: now,
    });

    versions.push({
      id: 'ver-kestrel-pp-v1',
      ruleId: kPpRuleId,
      buyerId: 'buy-kestrel',
      readinessTypeId: 'rt-pp-meeting',
      version: 1,
      publicationStatus: 'PUBLISHED',
      previousConfigSnapshot: null,
      newConfigSnapshot: kPpPaths,
      changeSummary:
        'Initial Kestrel configuration: Size Set & PP Meeting = Done AND Fabric Approval = Received',
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      modifiedByUserId: actorUser.id,
      modifiedByUserName: actorUser.fullName,
      createdAt: now,
    });

    const kFinalRuleId = 'rule-buy-kestrel-rt-final-inspection';
    const kFinalPaths: BuyerReadinessRule['paths'] = [
      {
        id: 'path-kestrel-final-1',
        name: 'Path 1 — Kestrel Pre-Final + GS Report Gate',
        isBypass: false,
        active: true,
        order: 1,
        logic: 'AND',
        conditions: [
          {
            id: 'cond-kestrel-final-1',
            categoryId: 'cat-15-pre-final',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed'],
            scope: 'ORDER_WISE',
            active: true,
          },
          {
            id: 'cond-kestrel-final-2',
            categoryId: 'cat-13-gs-test-report',
            field: 'status',
            operator: 'IN',
            acceptedValues: ['Pass', 'Passed', 'Commercial', 'Permission'],
            scope: 'ORDER_WISE',
            active: true,
          },
        ],
        groups: [],
      },
    ];

    rules.push({
      id: kFinalRuleId,
      buyerId: 'buy-kestrel',
      readinessTypeId: 'rt-final-inspection',
      currentVersion: 1,
      publicationStatus: 'PUBLISHED',
      active: true,
      paths: kFinalPaths,
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      createdAt: now,
      updatedByUserId: actorUser.id,
      updatedByUserName: actorUser.fullName,
      updatedAt: now,
    });

    versions.push({
      id: 'ver-kestrel-final-v1',
      ruleId: kFinalRuleId,
      buyerId: 'buy-kestrel',
      readinessTypeId: 'rt-final-inspection',
      version: 1,
      publicationStatus: 'PUBLISHED',
      previousConfigSnapshot: null,
      newConfigSnapshot: kFinalPaths,
      changeSummary:
        'Initial Kestrel configuration: Pre-Final Pass AND GS Test Report (Passed/Commercial/Permission)',
      createdByUserId: actorUser.id,
      createdByUserName: actorUser.fullName,
      modifiedByUserId: actorUser.id,
      modifiedByUserName: actorUser.fullName,
      createdAt: now,
    });
  }

  return { rules, versions };
}
