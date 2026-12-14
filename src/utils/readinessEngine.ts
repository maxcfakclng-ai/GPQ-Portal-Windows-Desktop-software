import { isFollowUpRecordPopulated } from '../data/followUpDefaults';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  BuyerReadinessRule,
  FollowUpRecord,
  GarmentOrder,
  OrderReadinessSnapshot,
  OrderReadinessStatus,
  ReadinessCondition,
  ReadinessConditionField,
  ReadinessConditionGroup,
  ReadinessEvaluationScope,
  ReadinessPath,
  ReadinessTypeDefinition,
} from '../types/erp';

export interface ReadinessConditionEvaluation {
  conditionId: string;
  categoryId: string;
  categoryName: string;
  field: ReadinessConditionField;
  operator: ReadinessCondition['operator'];
  acceptedValues: string[];
  scope: ReadinessEvaluationScope;
  specificColorName?: string;
  satisfied: boolean;
  missingCategory: boolean;
  observedValues: string[];
  matchedColors: string[];
  unsatisfiedColors: string[];
  detailMessage: string;
}

export interface ReadinessGroupEvaluation {
  groupId: string;
  name: string;
  logic: 'AND' | 'OR';
  satisfied: boolean;
  conditionResults: ReadinessConditionEvaluation[];
  groupResults: ReadinessGroupEvaluation[];
}

export interface ReadinessPathEvaluation {
  pathId: string;
  name: string;
  isBypass: boolean;
  logic: 'AND' | 'OR';
  satisfied: boolean;
  conditionResults: ReadinessConditionEvaluation[];
  groupResults: ReadinessGroupEvaluation[];
  satisfiedConditions: ReadinessConditionEvaluation[];
  unsatisfiedConditions: ReadinessConditionEvaluation[];
  matchedColors: string[];
  missingCategoryCount: number;
}

export interface OrderReadinessEvaluation {
  orderId: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  readinessTypeId: string;
  readinessTypeName: string;
  status: OrderReadinessStatus;
  statusLabel: string;
  ruleId?: string;
  ruleVersion?: number;
  ruleActive: boolean;
  achievedViaBypass: boolean;
  winningPath: ReadinessPathEvaluation | null;
  pathEvaluations: ReadinessPathEvaluation[];
  matchedColors: string[];
  satisfiedConditions: ReadinessConditionEvaluation[];
  unsatisfiedConditions: ReadinessConditionEvaluation[];
  missingCategories: string[];
  summaryReason: string;
  evaluatedAt: string;
}

export interface RuleValidationIssue {
  pathId?: string;
  conditionId?: string;
  message: string;
}

function normalizeToken(val: string): string {
  const trimmed = val.trim().toLowerCase();
  // Normalize common status verb tense difference (Pass <-> Passed)
  if (trimmed === 'passed') return 'pass';
  return trimmed;
}

function extractFieldValues(
  rec: FollowUpRecord | undefined,
  field: ReadinessConditionField
): string[] {
  if (!rec) return [];
  if (field === 'status') {
    return rec.comment?.trim() ? [rec.comment.trim()] : [];
  }
  if (field === 'secondaryStatus') {
    return rec.secondaryComment?.trim() ? [rec.secondaryComment.trim()] : [];
  }
  if (field === 'date') {
    return rec.date?.trim() ? [rec.date.trim()] : [];
  }
  if (field === 'destinations') {
    return (rec.destinations || []).map((d) => d.trim()).filter(Boolean);
  }
  if (field === 'anyPopulated') {
    return isFollowUpRecordPopulated(rec) ? ['Populated'] : [];
  }
  return [];
}

function doesRecordMatchCondition(
  values: string[],
  condition: ReadinessCondition
): boolean {
  if (condition.operator === 'IS_POPULATED') {
    return values.length > 0;
  }
  if (condition.operator === 'IS_EMPTY') {
    return values.length === 0;
  }

  const acceptedNormalized = new Set(
    condition.acceptedValues.map(normalizeToken).filter(Boolean)
  );
  if (acceptedNormalized.size === 0) return false;

  if (condition.operator === 'IN') {
    return values.some((v) => acceptedNormalized.has(normalizeToken(v)));
  }

  if (condition.operator === 'NOT_IN') {
    return (
      values.length > 0 &&
      !values.some((v) => acceptedNormalized.has(normalizeToken(v)))
    );
  }

  return false;
}

function evaluateSingleCondition(
  condition: ReadinessCondition,
  order: GarmentOrder,
  buyerConfigMap: Map<string, BuyerFollowUpConfigItem>,
  orderRecordsByCategory: Map<string, FollowUpRecord[]>
): ReadinessConditionEvaluation {
  const cfg = buyerConfigMap.get(condition.categoryId);
  const categoryName = cfg?.name || condition.categoryId;

  if (!cfg || cfg.archived) {
    return {
      conditionId: condition.id,
      categoryId: condition.categoryId,
      categoryName,
      field: condition.field,
      operator: condition.operator,
      acceptedValues: condition.acceptedValues,
      scope: condition.scope,
      specificColorName: condition.specificColorName,
      satisfied: false,
      missingCategory: true,
      observedValues: [],
      matchedColors: [],
      unsatisfiedColors: [],
      detailMessage: !cfg
        ? `Follow-up category (${categoryName}) is not configured for this buyer.`
        : `Follow-up category "${categoryName}" is currently archived/inactive.`,
    };
  }

  // Strictly read records belonging ONLY to this order & buyer & category
  const catRecords = orderRecordsByCategory.get(condition.categoryId) || [];

  if (condition.scope === 'ORDER_WISE') {
    const orderRec = catRecords.find(
      (r) => !r.colorLineId && r.followUpLevel !== 'COLOR_WISE'
    );
    const values = extractFieldValues(orderRec, condition.field);
    const satisfied = doesRecordMatchCondition(values, condition);

    return {
      conditionId: condition.id,
      categoryId: condition.categoryId,
      categoryName,
      field: condition.field,
      operator: condition.operator,
      acceptedValues: condition.acceptedValues,
      scope: condition.scope,
      satisfied,
      missingCategory: false,
      observedValues: values,
      matchedColors: [],
      unsatisfiedColors: [],
      detailMessage: satisfied
        ? `${categoryName}: ${values.join(', ') || 'Populated'}`
        : values.length === 0
        ? `${categoryName}: Blank / Not entered`
        : `${categoryName}: "${values.join(', ')}" does not match [${condition.acceptedValues.join(', ')}]`,
    };
  }

  // Color-wise scopes: evaluate strictly against this order's colorLines
  const lines = order.colorLines || [];
  if (lines.length === 0) {
    return {
      conditionId: condition.id,
      categoryId: condition.categoryId,
      categoryName,
      field: condition.field,
      operator: condition.operator,
      acceptedValues: condition.acceptedValues,
      scope: condition.scope,
      specificColorName: condition.specificColorName,
      satisfied: false,
      missingCategory: false,
      observedValues: [],
      matchedColors: [],
      unsatisfiedColors: [],
      detailMessage: `${categoryName}: Order has no color lines to evaluate.`,
    };
  }

  const targetLines =
    condition.scope === 'SPECIFIC_COLOR'
      ? lines.filter(
          (l) =>
            l.colorName.trim().toLowerCase() ===
            (condition.specificColorName || '').trim().toLowerCase()
        )
      : lines;

  if (condition.scope === 'SPECIFIC_COLOR' && targetLines.length === 0) {
    return {
      conditionId: condition.id,
      categoryId: condition.categoryId,
      categoryName,
      field: condition.field,
      operator: condition.operator,
      acceptedValues: condition.acceptedValues,
      scope: condition.scope,
      specificColorName: condition.specificColorName,
      satisfied: false,
      missingCategory: false,
      observedValues: [],
      matchedColors: [],
      unsatisfiedColors: [condition.specificColorName || 'Specified Color'],
      detailMessage: `Color "${condition.specificColorName || ''}" is not present on this order.`,
    };
  }

  const matchedColors: string[] = [];
  const unsatisfiedColors: string[] = [];
  const observedSet = new Set<string>();

  for (const line of targetLines) {
    // Prefer Color-Wise record; if category is configured as Order-Wise, fall back only if scope was mistakenly set
    const colorRec =
      catRecords.find((r) => r.colorLineId === line.id) ||
      (cfg.followUpLevel !== 'COLOR_WISE'
        ? catRecords.find(
            (r) => !r.colorLineId && r.followUpLevel !== 'COLOR_WISE'
          )
        : undefined);
    const values = extractFieldValues(colorRec, condition.field);
    for (const v of values) observedSet.add(`${line.colorName}: ${v}`);

    if (doesRecordMatchCondition(values, condition)) {
      matchedColors.push(line.colorName);
    } else {
      unsatisfiedColors.push(line.colorName);
    }
  }

  const satisfied =
    condition.scope === 'ANY_COLOR'
      ? matchedColors.length > 0
      : matchedColors.length === targetLines.length && targetLines.length > 0;

  return {
    conditionId: condition.id,
    categoryId: condition.categoryId,
    categoryName,
    field: condition.field,
    operator: condition.operator,
    acceptedValues: condition.acceptedValues,
    scope: condition.scope,
    specificColorName: condition.specificColorName,
    satisfied,
    missingCategory: false,
    observedValues: Array.from(observedSet),
    matchedColors,
    unsatisfiedColors,
    detailMessage: satisfied
      ? `${categoryName} satisfied on ${matchedColors.join(', ')}`
      : condition.scope === 'ANY_COLOR'
      ? `${categoryName}: No color matched [${condition.acceptedValues.join(', ')}]`
      : `${categoryName}: Incomplete for ${unsatisfiedColors.join(', ')}`,
  };
}

function collectConditionsFromGroup(
  groupEval: ReadinessGroupEvaluation,
  outSatisfied: ReadinessConditionEvaluation[],
  outUnsatisfied: ReadinessConditionEvaluation[],
  outColors: Set<string>,
  outMissingCount: { count: number }
) {
  for (const c of groupEval.conditionResults) {
    if (c.satisfied) {
      outSatisfied.push(c);
      for (const col of c.matchedColors) outColors.add(col);
    } else {
      outUnsatisfied.push(c);
    }
    if (c.missingCategory) outMissingCount.count += 1;
  }
  for (const sub of groupEval.groupResults) {
    collectConditionsFromGroup(
      sub,
      outSatisfied,
      outUnsatisfied,
      outColors,
      outMissingCount
    );
  }
}

function evaluateGroup(
  group: ReadinessConditionGroup,
  order: GarmentOrder,
  buyerConfigMap: Map<string, BuyerFollowUpConfigItem>,
  orderRecordsByCategory: Map<string, FollowUpRecord[]>
): ReadinessGroupEvaluation {
  const activeConditions = group.conditions.filter((c) => c.active !== false);
  const activeSubGroups = (group.groups || []).filter((g) => g.active !== false);

  const conditionResults = activeConditions.map((cond) =>
    evaluateSingleCondition(cond, order, buyerConfigMap, orderRecordsByCategory)
  );
  const groupResults = activeSubGroups.map((sub) =>
    evaluateGroup(sub, order, buyerConfigMap, orderRecordsByCategory)
  );

  const combinedOutcomes = [
    ...conditionResults.map((r) => r.satisfied),
    ...groupResults.map((r) => r.satisfied),
  ];

  const satisfied =
    combinedOutcomes.length === 0
      ? false
      : group.logic === 'AND'
      ? combinedOutcomes.every(Boolean)
      : combinedOutcomes.some(Boolean);

  return {
    groupId: group.id,
    name: group.name,
    logic: group.logic,
    satisfied,
    conditionResults,
    groupResults,
  };
}

function evaluatePath(
  path: ReadinessPath,
  order: GarmentOrder,
  buyerConfigMap: Map<string, BuyerFollowUpConfigItem>,
  orderRecordsByCategory: Map<string, FollowUpRecord[]>
): ReadinessPathEvaluation {
  const activeConditions = path.conditions.filter((c) => c.active !== false);
  const activeSubGroups = (path.groups || []).filter((g) => g.active !== false);

  const conditionResults = activeConditions.map((cond) =>
    evaluateSingleCondition(cond, order, buyerConfigMap, orderRecordsByCategory)
  );
  const groupResults = activeSubGroups.map((sub) =>
    evaluateGroup(sub, order, buyerConfigMap, orderRecordsByCategory)
  );

  const combinedOutcomes = [
    ...conditionResults.map((r) => r.satisfied),
    ...groupResults.map((r) => r.satisfied),
  ];

  const satisfied =
    combinedOutcomes.length === 0
      ? false
      : path.logic === 'AND'
      ? combinedOutcomes.every(Boolean)
      : combinedOutcomes.some(Boolean);

  const satisfiedConditions: ReadinessConditionEvaluation[] = [];
  const unsatisfiedConditions: ReadinessConditionEvaluation[] = [];
  const colorSet = new Set<string>();
  const missingCounter = { count: 0 };

  for (const c of conditionResults) {
    if (c.satisfied) {
      satisfiedConditions.push(c);
      for (const col of c.matchedColors) colorSet.add(col);
    } else {
      unsatisfiedConditions.push(c);
    }
    if (c.missingCategory) missingCounter.count += 1;
  }
  for (const g of groupResults) {
    collectConditionsFromGroup(
      g,
      satisfiedConditions,
      unsatisfiedConditions,
      colorSet,
      missingCounter
    );
  }

  return {
    pathId: path.id,
    name: path.name,
    isBypass: path.isBypass,
    logic: path.logic,
    satisfied,
    conditionResults,
    groupResults,
    satisfiedConditions,
    unsatisfiedConditions,
    matchedColors: Array.from(colorSet),
    missingCategoryCount: missingCounter.count,
  };
}

export function evaluateOrderReadiness(
  order: GarmentOrder,
  buyer: Buyer | undefined,
  readinessType: ReadinessTypeDefinition,
  rule: BuyerReadinessRule | undefined,
  buyerConfigs: BuyerFollowUpConfigItem[],
  followUpRecords: FollowUpRecord[]
): OrderReadinessEvaluation {
  const now = new Date().toISOString();
  const buyerName = buyer?.buyerName || order.buyerName;

  if (!rule || !rule.active || rule.publicationStatus !== 'PUBLISHED') {
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      buyerId: order.buyerId,
      buyerName,
      readinessTypeId: readinessType.id,
      readinessTypeName: readinessType.name,
      status: 'NOT_CONFIGURED',
      statusLabel: 'Rule Not Configured',
      ruleId: rule?.id,
      ruleVersion: rule?.currentVersion,
      ruleActive: false,
      achievedViaBypass: false,
      winningPath: null,
      pathEvaluations: [],
      matchedColors: [],
      satisfiedConditions: [],
      unsatisfiedConditions: [],
      missingCategories: [],
      summaryReason: rule && !rule.active
        ? `The "${readinessType.name}" rule for ${buyerName} is currently deactivated.`
        : `No published "${readinessType.name}" rule exists for ${buyerName}.`,
      evaluatedAt: now,
    };
  }

  const activePaths = [...rule.paths]
    .filter((p) => p.active !== false)
    .sort((a, b) => a.order - b.order);

  if (activePaths.length === 0) {
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      buyerId: order.buyerId,
      buyerName,
      readinessTypeId: readinessType.id,
      readinessTypeName: readinessType.name,
      status: 'NOT_CONFIGURED',
      statusLabel: 'Rule Not Configured',
      ruleId: rule.id,
      ruleVersion: rule.currentVersion,
      ruleActive: false,
      achievedViaBypass: false,
      winningPath: null,
      pathEvaluations: [],
      matchedColors: [],
      satisfiedConditions: [],
      unsatisfiedConditions: [],
      missingCategories: [],
      summaryReason: `Rule v${rule.currentVersion} for ${buyerName} has no active paths.`,
      evaluatedAt: now,
    };
  }

  const buyerConfigMap = new Map<string, BuyerFollowUpConfigItem>();
  for (const cfg of buyerConfigs) {
    if (cfg.buyerId === order.buyerId) {
      buyerConfigMap.set(cfg.categoryId, cfg);
    }
  }

  // Strictly scope records to this order + buyer
  const orderRecordsByCategory = new Map<string, FollowUpRecord[]>();
  for (const rec of followUpRecords) {
    if (rec.orderId === order.id && rec.buyerId === order.buyerId) {
      const arr = orderRecordsByCategory.get(rec.categoryId);
      if (arr) arr.push(rec);
      else orderRecordsByCategory.set(rec.categoryId, [rec]);
    }
  }

  const pathEvaluations = activePaths.map((path) =>
    evaluatePath(path, order, buyerConfigMap, orderRecordsByCategory)
  );

  // Prefer satisfied normal path if complete; otherwise satisfied bypass path (or first satisfied path)
  const satisfiedNormal = pathEvaluations.find((p) => p.satisfied && !p.isBypass);
  const satisfiedBypass = pathEvaluations.find((p) => p.satisfied && p.isBypass);
  const winningPath = satisfiedNormal || satisfiedBypass || null;

  const isReady = Boolean(winningPath);
  const achievedViaBypass = Boolean(
    winningPath && winningPath.isBypass && !satisfiedNormal
  );

  const allSatisfied: ReadinessConditionEvaluation[] = [];
  const allUnsatisfied: ReadinessConditionEvaluation[] = [];
  const missingCatSet = new Set<string>();
  const matchedColorSet = new Set<string>();

  for (const pEval of pathEvaluations) {
    for (const c of pEval.satisfiedConditions) {
      allSatisfied.push(c);
      for (const col of c.matchedColors) matchedColorSet.add(col);
    }
    for (const c of pEval.unsatisfiedConditions) {
      allUnsatisfied.push(c);
      if (c.missingCategory) missingCatSet.add(c.categoryName);
    }
  }

  let summaryReason = '';
  if (winningPath) {
    if (achievedViaBypass) {
      const colorPart =
        winningPath.matchedColors.length > 0
          ? ` (Color: ${winningPath.matchedColors.join(', ')})`
          : '';
      summaryReason = `${winningPath.name} satisfied${colorPart}. Mandatory conditions in other paths were bypassed.`;
    } else {
      summaryReason = `${winningPath.name} satisfied (${winningPath.satisfiedConditions.length} condition${
        winningPath.satisfiedConditions.length === 1 ? '' : 's'
      } met).`;
    }
  } else {
    const firstPath = pathEvaluations[0];
    const pendingNames = firstPath.unsatisfiedConditions
      .slice(0, 3)
      .map((c) => c.categoryName)
      .join(', ');
    summaryReason = `${firstPath.unsatisfiedConditions.length} incomplete condition(s) in ${firstPath.name}${
      pendingNames ? ` (${pendingNames})` : ''
    }.`;
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    buyerId: order.buyerId,
    buyerName,
    readinessTypeId: readinessType.id,
    readinessTypeName: readinessType.name,
    status: isReady ? 'READY' : 'NOT_READY',
    statusLabel: isReady
      ? readinessType.readyLabel
      : readinessType.notReadyLabel,
    ruleId: rule.id,
    ruleVersion: rule.currentVersion,
    ruleActive: true,
    achievedViaBypass,
    winningPath,
    pathEvaluations,
    matchedColors: winningPath ? winningPath.matchedColors : Array.from(matchedColorSet),
    satisfiedConditions: allSatisfied,
    unsatisfiedConditions: allUnsatisfied,
    missingCategories: Array.from(missingCatSet),
    summaryReason,
    evaluatedAt: now,
  };
}

export function evaluateAllReadinessForOrder(
  order: GarmentOrder,
  buyers: Buyer[],
  readinessTypes: ReadinessTypeDefinition[],
  rules: BuyerReadinessRule[],
  buyerConfigs: BuyerFollowUpConfigItem[],
  followUpRecords: FollowUpRecord[]
): OrderReadinessEvaluation[] {
  const buyer = buyers.find((b) => b.id === order.buyerId);
  const activeTypes = [...readinessTypes]
    .filter((t) => t.active)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return activeTypes.map((rt) => {
    const rule = rules.find(
      (r) => r.buyerId === order.buyerId && r.readinessTypeId === rt.id
    );
    return evaluateOrderReadiness(
      order,
      buyer,
      rt,
      rule,
      buyerConfigs,
      followUpRecords
    );
  });
}

export function computeReadinessSnapshots(
  orders: GarmentOrder[],
  buyers: Buyer[],
  readinessTypes: ReadinessTypeDefinition[],
  rules: BuyerReadinessRule[],
  buyerConfigs: BuyerFollowUpConfigItem[],
  followUpRecords: FollowUpRecord[]
): OrderReadinessSnapshot[] {
  const snapshots: OrderReadinessSnapshot[] = [];

  for (const order of orders) {
    const evals = evaluateAllReadinessForOrder(
      order,
      buyers,
      readinessTypes,
      rules,
      buyerConfigs,
      followUpRecords
    );
    for (const ev of evals) {
      snapshots.push({
        id: `snap-${order.id}-${ev.readinessTypeId}`,
        orderId: order.id,
        buyerId: order.buyerId,
        readinessTypeId: ev.readinessTypeId,
        ruleId: ev.ruleId,
        ruleVersion: ev.ruleVersion,
        status: ev.status,
        achievedViaBypass: ev.achievedViaBypass,
        winningPathId: ev.winningPath?.pathId,
        winningPathName: ev.winningPath?.name,
        matchedColors: ev.matchedColors,
        evaluatedAt: ev.evaluatedAt,
      });
    }
  }

  return snapshots;
}

function validateConditionItem(
  cond: ReadinessCondition,
  pathLabel: string,
  buyerConfigMap: Map<string, BuyerFollowUpConfigItem>,
  issues: RuleValidationIssue[]
) {
  if (cond.active === false) return;
  if (!cond.categoryId) {
    issues.push({
      conditionId: cond.id,
      message: `${pathLabel}: Every active condition must select a Follow-Up Category.`,
    });
    return;
  }
  const cfg = buyerConfigMap.get(cond.categoryId);
  if (!cfg || cfg.archived) {
    issues.push({
      conditionId: cond.id,
      message: `${pathLabel}: Selected Follow-Up Category "${
        cfg?.name || cond.categoryId
      }" is missing or inactive for this buyer.`,
    });
  }
  if (
    (cond.operator === 'IN' || cond.operator === 'NOT_IN') &&
    cond.acceptedValues.filter((v) => v.trim()).length === 0
  ) {
    issues.push({
      conditionId: cond.id,
      message: `${pathLabel} (${cfg?.name || cond.categoryId}): Specify at least one accepted value.`,
    });
  }
  if (
    cond.scope === 'SPECIFIC_COLOR' &&
    !(cond.specificColorName || '').trim()
  ) {
    issues.push({
      conditionId: cond.id,
      message: `${pathLabel} (${cfg?.name || cond.categoryId}): Specify a Color Name for Specific Color scope.`,
    });
  }
}

function validateGroupItem(
  group: ReadinessConditionGroup,
  pathLabel: string,
  buyerConfigMap: Map<string, BuyerFollowUpConfigItem>,
  issues: RuleValidationIssue[]
) {
  if (group.active === false) return;
  const activeConds = group.conditions.filter((c) => c.active !== false);
  const activeSub = (group.groups || []).filter((g) => g.active !== false);
  if (activeConds.length === 0 && activeSub.length === 0) {
    issues.push({
      message: `${pathLabel} → Group "${group.name || 'Nested Group'}": Must contain at least one active condition.`,
    });
    return;
  }
  for (const cond of activeConds) {
    validateConditionItem(cond, `${pathLabel} → ${group.name}`, buyerConfigMap, issues);
  }
  for (const sub of activeSub) {
    validateGroupItem(sub, `${pathLabel} → ${group.name}`, buyerConfigMap, issues);
  }
}

export function validateBuyerReadinessRule(
  paths: ReadinessPath[],
  buyerId: string,
  buyerConfigs: BuyerFollowUpConfigItem[]
): RuleValidationIssue[] {
  const issues: RuleValidationIssue[] = [];
  const activePaths = paths.filter((p) => p.active !== false);

  if (activePaths.length === 0) {
    issues.push({
      message: 'At least one active evaluation path is required before publishing.',
    });
    return issues;
  }

  const buyerConfigMap = new Map<string, BuyerFollowUpConfigItem>();
  for (const cfg of buyerConfigs) {
    if (cfg.buyerId === buyerId) {
      buyerConfigMap.set(cfg.categoryId, cfg);
    }
  }

  for (const path of activePaths) {
    const pathLabel = path.name.trim() || `Path #${path.order}`;
    const activeConds = path.conditions.filter((c) => c.active !== false);
    const activeGroups = (path.groups || []).filter((g) => g.active !== false);

    if (activeConds.length === 0 && activeGroups.length === 0) {
      issues.push({
        pathId: path.id,
        message: `${pathLabel}: Must include at least one active condition or nested group.`,
      });
      continue;
    }

    for (const cond of activeConds) {
      validateConditionItem(cond, pathLabel, buyerConfigMap, issues);
    }
    for (const grp of activeGroups) {
      validateGroupItem(grp, pathLabel, buyerConfigMap, issues);
    }
  }

  return issues;
}
