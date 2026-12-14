import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  GitBranch,
  History,
  Layers,
  Lock,
  Plus,
  Power,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  BuyerReadinessRule,
  FollowUpCategory,
  GpqUser,
  ReadinessCondition,
  ReadinessConditionField,
  ReadinessConditionGroup,
  ReadinessEvaluationScope,
  ReadinessMatchOperator,
  ReadinessPath,
  ReadinessRuleVersion,
  ReadinessTypeDefinition,
} from '../../types/erp';
import { LINE_STARTED_CATEGORY } from '../../data/readinessDefaults';
import { validateBuyerReadinessRule } from '../../utils/readinessEngine';

interface ReadinessRuleConfigViewProps {
  buyers: Buyer[];
  readinessTypes: ReadinessTypeDefinition[];
  buyerReadinessRules: BuyerReadinessRule[];
  readinessRuleVersions: ReadinessRuleVersion[];
  buyerFollowUpConfigs: BuyerFollowUpConfigItem[];
  followUpCategories: FollowUpCategory[];
  activeUser: GpqUser;
  initialBuyerId?: string;
  initialReadinessTypeId?: string;
  onSaveRule: (payload: {
    buyerId: string;
    readinessTypeId: string;
    paths: ReadinessPath[];
    changeSummary: string;
    activateOnSave: boolean;
  }) => { ok: boolean; error?: string };
  onToggleRuleActive: (ruleId: string, nextActive: boolean) => void;
  onCreateReadinessType: (payload: {
    name: string;
    readyLabel: string;
    notReadyLabel: string;
    description: string;
  }) => { ok: boolean; item?: ReadinessTypeDefinition; error?: string };
  onCopyRulesFromBuyer: (
    sourceBuyerId: string,
    targetBuyerId: string,
    overwriteExisting: boolean
  ) => { ok: boolean; copiedCount: number; error?: string };
  onRestoreVersion: (version: ReadinessRuleVersion) => void;
  onAddMissingCategoryToBuyer: (
    buyerId: string,
    category: FollowUpCategory
  ) => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function clonePaths(paths: ReadinessPath[]): ReadinessPath[] {
  return JSON.parse(JSON.stringify(paths));
}

export const ReadinessRuleConfigView: React.FC<ReadinessRuleConfigViewProps> = ({
  buyers,
  readinessTypes,
  buyerReadinessRules,
  readinessRuleVersions,
  buyerFollowUpConfigs,
  followUpCategories,
  activeUser,
  initialBuyerId,
  initialReadinessTypeId,
  onSaveRule,
  onToggleRuleActive,
  onCreateReadinessType,
  onCopyRulesFromBuyer,
  onRestoreVersion,
  onAddMissingCategoryToBuyer,
}) => {
  const isAdmin = activeUser.role === 'ADMIN_HEAD';

  const [selectedBuyerId, setSelectedBuyerId] = React.useState<string>(
    () => initialBuyerId || buyers[0]?.id || ''
  );
  const [selectedTypeId, setSelectedTypeId] = React.useState<string>(
    () => initialReadinessTypeId || readinessTypes[0]?.id || ''
  );

  React.useEffect(() => {
    if (initialBuyerId && buyers.some((b) => b.id === initialBuyerId)) {
      setSelectedBuyerId(initialBuyerId);
    }
  }, [initialBuyerId, buyers]);

  React.useEffect(() => {
    if (
      initialReadinessTypeId &&
      readinessTypes.some((t) => t.id === initialReadinessTypeId)
    ) {
      setSelectedTypeId(initialReadinessTypeId);
    }
  }, [initialReadinessTypeId, readinessTypes]);

  const selectedBuyer = buyers.find((b) => b.id === selectedBuyerId) || buyers[0];
  const selectedType =
    readinessTypes.find((t) => t.id === selectedTypeId) || readinessTypes[0];

  const existingRule = React.useMemo(
    () =>
      buyerReadinessRules.find(
        (r) =>
          r.buyerId === selectedBuyer?.id && r.readinessTypeId === selectedType?.id
      ),
    [buyerReadinessRules, selectedBuyer?.id, selectedType?.id]
  );

  // Strictly load Follow-Up Categories from the selected buyer's active follow-up configuration
  const buyerActiveCategories = React.useMemo(() => {
    if (!selectedBuyer) return [];
    return buyerFollowUpConfigs
      .filter((c) => c.buyerId === selectedBuyer.id && !c.archived)
      .sort((a, b) => a.position - b.position);
  }, [buyerFollowUpConfigs, selectedBuyer]);

  const buyerAllConfigMap = React.useMemo(() => {
    const map = new Map<string, BuyerFollowUpConfigItem>();
    if (!selectedBuyer) return map;
    for (const cfg of buyerFollowUpConfigs) {
      if (cfg.buyerId === selectedBuyer.id) {
        map.set(cfg.categoryId, cfg);
      }
    }
    return map;
  }, [buyerFollowUpConfigs, selectedBuyer]);

  const [draftPaths, setDraftPaths] = React.useState<ReadinessPath[]>([]);
  const [changeSummary, setChangeSummary] = React.useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = React.useState(false);
  const [validationErrors, setValidationErrors] = React.useState<string[]>([]);
  const [customValueInputs, setCustomValueInputs] = React.useState<
    Record<string, string>
  >({});

  // Modals / Drawers
  const [showVersionHistory, setShowVersionHistory] = React.useState(false);
  const [showNewTypeModal, setShowNewTypeModal] = React.useState(false);
  const [newTypeName, setNewTypeName] = React.useState('');
  const [newTypeReadyLabel, setNewTypeReadyLabel] = React.useState('');
  const [newTypeNotReadyLabel, setNewTypeNotReadyLabel] = React.useState('');
  const [newTypeDescription, setNewTypeDescription] = React.useState('');
  const [newTypeError, setNewTypeError] = React.useState('');

  const [showCopyModal, setShowCopyModal] = React.useState(false);
  const [copySourceBuyerId, setCopySourceBuyerId] = React.useState('');
  const [copyOverwrite, setCopyOverwrite] = React.useState(false);
  const [copyStatusMessage, setCopyStatusMessage] = React.useState('');

  // Sync draft editor when buyer, type, or stored rule version changes
  React.useEffect(() => {
    setDraftPaths(existingRule ? clonePaths(existingRule.paths) : []);
    setChangeSummary('');
    setHasUnsavedChanges(false);
    setValidationErrors([]);
  }, [
    selectedBuyer?.id,
    selectedType?.id,
    existingRule?.currentVersion,
    existingRule?.updatedAt,
  ]);

  const mutatePaths = (updater: (prev: ReadinessPath[]) => ReadinessPath[]) => {
    setDraftPaths((prev) => updater(clonePaths(prev)));
    setHasUnsavedChanges(true);
    setValidationErrors([]);
  };

  const makeBlankCondition = (): ReadinessCondition => {
    const firstCat = buyerActiveCategories[0];
    return {
      id: uid('cond'),
      categoryId: firstCat?.categoryId || '',
      field: 'status',
      operator: 'IN',
      acceptedValues: firstCat?.statusOptions?.slice(0, 1) || [],
      scope: firstCat?.followUpLevel === 'COLOR_WISE' ? 'ANY_COLOR' : 'ORDER_WISE',
      active: true,
    };
  };

  const handleAddPath = (isBypass: boolean) => {
    const nextOrder = draftPaths.length + 1;
    const newPath: ReadinessPath = {
      id: uid('path'),
      name: isBypass
        ? `Path ${nextOrder} — Bypass / Override Rule`
        : `Path ${nextOrder} — ${nextOrder === 1 ? 'Mandatory Criteria' : 'Alternative Path'}`,
      isBypass,
      active: true,
      order: nextOrder,
      logic: 'AND',
      conditions: [makeBlankCondition()],
      groups: [],
    };
    mutatePaths((prev) => [...prev, newPath]);
  };

  const handleMovePath = (pathIndex: number, dir: -1 | 1) => {
    mutatePaths((prev) => {
      const target = pathIndex + dir;
      if (target < 0 || target >= prev.length) return prev;
      const [moved] = prev.splice(pathIndex, 1);
      prev.splice(target, 0, moved);
      return prev.map((p, idx) => ({ ...p, order: idx + 1 }));
    });
  };

  const handleUpdateCondition = (
    pathId: string,
    condId: string,
    groupId: string | null,
    updater: (c: ReadinessCondition) => ReadinessCondition
  ) => {
    const mapGroup = (g: ReadinessConditionGroup): ReadinessConditionGroup => {
      if (g.id === groupId) {
        return {
          ...g,
          conditions: g.conditions.map((c) => (c.id === condId ? updater(c) : c)),
        };
      }
      return {
        ...g,
        groups: (g.groups || []).map(mapGroup),
      };
    };

    mutatePaths((prev) =>
      prev.map((p) => {
        if (p.id !== pathId) return p;
        if (!groupId) {
          return {
            ...p,
            conditions: p.conditions.map((c) => (c.id === condId ? updater(c) : c)),
          };
        }
        return {
          ...p,
          groups: (p.groups || []).map(mapGroup),
        };
      })
    );
  };

  const handleDeleteCondition = (
    pathId: string,
    condId: string,
    groupId: string | null
  ) => {
    const mapGroup = (g: ReadinessConditionGroup): ReadinessConditionGroup => {
      if (g.id === groupId) {
        return {
          ...g,
          conditions: g.conditions.filter((c) => c.id !== condId),
        };
      }
      return {
        ...g,
        groups: (g.groups || []).map(mapGroup),
      };
    };

    mutatePaths((prev) =>
      prev.map((p) => {
        if (p.id !== pathId) return p;
        if (!groupId) {
          return {
            ...p,
            conditions: p.conditions.filter((c) => c.id !== condId),
          };
        }
        return {
          ...p,
          groups: (p.groups || []).map(mapGroup),
        };
      })
    );
  };

  const handleAddConditionToTarget = (pathId: string, groupId: string | null) => {
    const newCond = makeBlankCondition();
    const mapGroup = (g: ReadinessConditionGroup): ReadinessConditionGroup => {
      if (g.id === groupId) {
        return { ...g, conditions: [...g.conditions, newCond] };
      }
      return { ...g, groups: (g.groups || []).map(mapGroup) };
    };

    mutatePaths((prev) =>
      prev.map((p) => {
        if (p.id !== pathId) return p;
        if (!groupId) {
          return { ...p, conditions: [...p.conditions, newCond] };
        }
        return { ...p, groups: (p.groups || []).map(mapGroup) };
      })
    );
  };

  const handleAddGroup = (pathId: string) => {
    const newGrp: ReadinessConditionGroup = {
      id: uid('grp'),
      name: 'Nested Condition Group',
      logic: 'OR',
      conditions: [makeBlankCondition()],
      groups: [],
      active: true,
    };
    mutatePaths((prev) =>
      prev.map((p) =>
        p.id === pathId ? { ...p, groups: [...(p.groups || []), newGrp] } : p
      )
    );
  };

  const handlePublish = () => {
    if (!selectedBuyer || !selectedType || !isAdmin) return;
    const issues = validateBuyerReadinessRule(
      draftPaths,
      selectedBuyer.id,
      buyerFollowUpConfigs
    );
    if (issues.length > 0) {
      setValidationErrors(issues.map((i) => i.message));
      return;
    }

    const res = onSaveRule({
      buyerId: selectedBuyer.id,
      readinessTypeId: selectedType.id,
      paths: draftPaths,
      changeSummary:
        changeSummary.trim() ||
        (existingRule
          ? `Updated ${selectedType.name} rule (v${existingRule.currentVersion + 1})`
          : `Created initial ${selectedType.name} rule`),
      activateOnSave: true,
    });
    if (!res.ok && res.error) {
      setValidationErrors([res.error]);
      return;
    }
    setHasUnsavedChanges(false);
    setChangeSummary('');
  };

  const handleCreateTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newTypeName.trim();
    if (!cleanName) {
      setNewTypeError('Readiness Type Name is required.');
      return;
    }
    const res = onCreateReadinessType({
      name: cleanName,
      readyLabel: newTypeReadyLabel.trim() || cleanName,
      notReadyLabel:
        newTypeNotReadyLabel.trim() ||
        `Not ${cleanName.replace(/^Ready for\s+/i, 'Ready for ')}`,
      description:
        newTypeDescription.trim() || `Buyer-configurable readiness rule for ${cleanName}.`,
    });
    if (!res.ok) {
      setNewTypeError(res.error || 'Could not create readiness type.');
      return;
    }
    if (res.item) {
      setSelectedTypeId(res.item.id);
    }
    setNewTypeName('');
    setNewTypeReadyLabel('');
    setNewTypeNotReadyLabel('');
    setNewTypeDescription('');
    setNewTypeError('');
    setShowNewTypeModal(false);
  };

  const ruleHistory = React.useMemo(() => {
    if (!selectedBuyer || !selectedType) return [];
    return readinessRuleVersions
      .filter(
        (v) =>
          v.buyerId === selectedBuyer.id && v.readinessTypeId === selectedType.id
      )
      .sort((a, b) => b.version - a.version);
  }, [readinessRuleVersions, selectedBuyer, selectedType]);

  const missingLineStarted =
    selectedBuyer && !buyerActiveCategories.some((c) => c.categoryId === LINE_STARTED_CATEGORY.id);

  const renderConditionEditor = (
    path: ReadinessPath,
    cond: ReadinessCondition,
    groupId: string | null
  ) => {
    const selectedCfg = buyerAllConfigMap.get(cond.categoryId);
    const isMissingOrArchived = !selectedCfg || selectedCfg.archived;
    const knownGlobalCat =
      followUpCategories.find((fc) => fc.id === cond.categoryId) ||
      (cond.categoryId === LINE_STARTED_CATEGORY.id
        ? LINE_STARTED_CATEGORY
        : undefined);

    const suggestedValues: string[] = [];
    if (selectedCfg) {
      if (cond.field === 'status') {
        suggestedValues.push(...selectedCfg.statusOptions);
        if (selectedCfg.statusOptions.includes('Pass') && !selectedCfg.statusOptions.includes('Passed')) {
          suggestedValues.push('Passed');
        }
      } else if (cond.field === 'secondaryStatus' && selectedCfg.secondaryOptions) {
        suggestedValues.push(...selectedCfg.secondaryOptions);
      } else if (cond.field === 'destinations' && selectedCfg.destinationOptions) {
        suggestedValues.push(...selectedCfg.destinationOptions);
      }
    }

    const customInputKey = `${path.id}-${groupId || 'root'}-${cond.id}`;
    const customInputVal = customValueInputs[customInputKey] || '';

    const toggleAcceptedValue = (val: string) => {
      if (!isAdmin) return;
      handleUpdateCondition(path.id, cond.id, groupId, (prev) => {
        const exists = prev.acceptedValues.some(
          (v) => v.toLowerCase() === val.toLowerCase()
        );
        return {
          ...prev,
          acceptedValues: exists
            ? prev.acceptedValues.filter((v) => v.toLowerCase() !== val.toLowerCase())
            : [...prev.acceptedValues, val],
        };
      });
    };

    const addCustomAcceptedValue = () => {
      const clean = customInputVal.trim();
      if (!clean || !isAdmin) return;
      handleUpdateCondition(path.id, cond.id, groupId, (prev) => {
        if (prev.acceptedValues.some((v) => v.toLowerCase() === clean.toLowerCase())) {
          return prev;
        }
        return {
          ...prev,
          acceptedValues: [...prev.acceptedValues, clean],
        };
      });
      setCustomValueInputs((p) => ({ ...p, [customInputKey]: '' }));
    };

    return (
      <div
        key={cond.id}
        className={`rounded-xl border p-3.5 ${
          isMissingOrArchived && cond.categoryId
            ? 'border-amber-500/45 bg-amber-950/20'
            : cond.active === false
            ? 'border-[#232E40] bg-[#0D131D] opacity-65'
            : 'border-[#273549] bg-[#0F1622]'
        }`}
      >
        {isMissingOrArchived && cond.categoryId && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Category{' '}
                <strong>
                  {selectedCfg?.name || knownGlobalCat?.name || cond.categoryId}
                </strong>{' '}
                is {selectedCfg?.archived ? 'archived' : 'not configured'} on{' '}
                {selectedBuyer?.buyerName}&apos;s follow-up sheet.
              </span>
            </span>
            {isAdmin && selectedBuyer && knownGlobalCat && !selectedCfg && (
              <button
                type="button"
                onClick={() =>
                  onAddMissingCategoryToBuyer(selectedBuyer.id, knownGlobalCat)
                }
                className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
              >
                + Add &quot;{knownGlobalCat.name}&quot; to Buyer Sheet
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Follow-Up Category */}
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Follow-Up Category (Buyer Sheet)
            </label>
            <select
              disabled={!isAdmin}
              value={cond.categoryId}
              onChange={(e) => {
                const nextCatId = e.target.value;
                const nextCfg = buyerActiveCategories.find(
                  (c) => c.categoryId === nextCatId
                );
                handleUpdateCondition(path.id, cond.id, groupId, (prev) => ({
                  ...prev,
                  categoryId: nextCatId,
                  acceptedValues: nextCfg?.statusOptions?.slice(0, 1) || [],
                  scope:
                    nextCfg?.followUpLevel === 'COLOR_WISE'
                      ? 'ANY_COLOR'
                      : 'ORDER_WISE',
                }));
              }}
              className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
            >
              <option value="">Select Category...</option>
              {buyerActiveCategories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  #{c.position} {c.name} ({c.followUpLevel === 'COLOR_WISE' ? 'Color-Wise' : 'Order-Wise'})
                </option>
              ))}
              {isMissingOrArchived && cond.categoryId && (
                <option value={cond.categoryId}>
                  [Missing/Archived] {selectedCfg?.name || knownGlobalCat?.name || cond.categoryId}
                </option>
              )}
            </select>
          </div>

          {/* Field */}
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Field
            </label>
            <select
              disabled={!isAdmin}
              value={cond.field}
              onChange={(e) =>
                handleUpdateCondition(path.id, cond.id, groupId, (prev) => ({
                  ...prev,
                  field: e.target.value as ReadinessConditionField,
                }))
              }
              className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
            >
              <option value="status">Status / Comment</option>
              <option value="secondaryStatus">Secondary Status</option>
              <option value="date">Date</option>
              <option value="destinations">Destinations</option>
              <option value="anyPopulated">Any Entry Populated</option>
            </select>
          </div>

          {/* Operator */}
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Operator
            </label>
            <select
              disabled={!isAdmin}
              value={cond.operator}
              onChange={(e) =>
                handleUpdateCondition(path.id, cond.id, groupId, (prev) => ({
                  ...prev,
                  operator: e.target.value as ReadinessMatchOperator,
                }))
              }
              className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
            >
              <option value="IN">Matches Any (IN)</option>
              <option value="NOT_IN">Excludes (NOT IN)</option>
              <option value="IS_POPULATED">Is Populated</option>
              <option value="IS_EMPTY">Is Empty</option>
            </select>
          </div>

          {/* Evaluation Scope */}
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Evaluation Scope
            </label>
            <select
              disabled={!isAdmin}
              value={cond.scope}
              onChange={(e) =>
                handleUpdateCondition(path.id, cond.id, groupId, (prev) => ({
                  ...prev,
                  scope: e.target.value as ReadinessEvaluationScope,
                }))
              }
              className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
            >
              <option value="ORDER_WISE">Order-Wise</option>
              <option value="ANY_COLOR">Color-Wise · Any Color</option>
              <option value="ALL_COLORS">Color-Wise · All Colors</option>
              <option value="SPECIFIC_COLOR">Color-Wise · Specific Color</option>
            </select>
          </div>

          {/* Controls */}
          <div className="flex items-end justify-end gap-1.5 md:col-span-1">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateCondition(path.id, cond.id, groupId, (prev) => ({
                      ...prev,
                      active: prev.active === false ? true : false,
                    }))
                  }
                  title={cond.active === false ? 'Enable condition' : 'Disable condition'}
                  className={`rounded-lg border p-2 transition-colors ${
                    cond.active === false
                      ? 'border-slate-700 bg-[#141C2B] text-slate-500'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCondition(path.id, cond.id, groupId)}
                  title="Remove condition"
                  className="rounded-lg border border-[#2B374B] bg-[#141C2B] p-2 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Specific Color Name Input */}
        {cond.scope === 'SPECIFIC_COLOR' && (
          <div className="mt-3">
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Specific Color Name
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={cond.specificColorName || ''}
              onChange={(e) =>
                handleUpdateCondition(path.id, cond.id, groupId, (prev) => ({
                  ...prev,
                  specificColorName: e.target.value,
                }))
              }
              placeholder="e.g. Midnight Navy"
              className="w-full max-w-xs rounded-lg border border-[#28364A] bg-[#090D14] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
        )}

        {/* Accepted Values */}
        {(cond.operator === 'IN' || cond.operator === 'NOT_IN') && (
          <div className="mt-3 border-t border-white/5 pt-3">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-400">
                Accepted Values (click options from buyer category or add custom):
              </span>
              <span className="font-mono text-[11px] text-sky-300">
                {cond.acceptedValues.length} selected
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {Array.from(new Set([...suggestedValues, ...cond.acceptedValues])).map(
                (val) => {
                  const selected = cond.acceptedValues.some(
                    (v) => v.toLowerCase() === val.toLowerCase()
                  );
                  return (
                    <button
                      key={val}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => toggleAcceptedValue(val)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                          : 'border-[#273448] bg-[#131B29] text-slate-400 hover:border-[#394C68] hover:text-slate-200'
                      } disabled:cursor-default`}
                    >
                      {selected ? '✓ ' : ''}
                      {val}
                    </button>
                  );
                }
              )}

              {isAdmin && (
                <div className="ml-1 flex items-center gap-1">
                  <input
                    type="text"
                    value={customInputVal}
                    onChange={(e) =>
                      setCustomValueInputs((p) => ({
                        ...p,
                        [customInputKey]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomAcceptedValue();
                      }
                    }}
                    placeholder="Add custom value..."
                    className="w-36 rounded-md border border-[#28364A] bg-[#090D14] px-2 py-1 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomAcceptedValue}
                    className="rounded-md border border-[#2E3F58] bg-[#182334] px-2 py-1 text-xs font-medium text-sky-300 hover:border-sky-500/50"
                  >
                    + Add
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            Admin Settings · Readiness Rule Configuration
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Database-driven, buyer-independent AND / OR / Bypass rule builder for Order Readiness
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-950/30 px-3 py-2 text-xs text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              Read-Only (Admin / Department Head required to edit)
            </span>
          )}

          {isAdmin && selectedBuyer && (
            <>
              <button
                type="button"
                onClick={() => {
                  setCopySourceBuyerId(
                    buyers.find((b) => b.id !== selectedBuyer.id)?.id || ''
                  );
                  setCopyStatusMessage('');
                  setShowCopyModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#141D2C] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 whitespace-nowrap"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Rules From Buyer</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNewTypeModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#141D2C] px-3 py-2 text-xs font-medium text-sky-300 hover:border-sky-500/50 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Readiness Type</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Buyer & Readiness Type Selector Bar */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#232E40] bg-[#131A26] p-4 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            1. Select Buyer (Independent Configuration)
          </label>
          <select
            value={selectedBuyer?.id || ''}
            onChange={(e) => setSelectedBuyerId(e.target.value)}
            className="w-full rounded-lg border border-[#28364A] bg-[#0B0F17] px-3 py-2.5 text-sm font-medium text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            {buyers.map((b) => {
              const activeRuleCount = buyerReadinessRules.filter(
                (r) => r.buyerId === b.id && r.active && r.publicationStatus === 'PUBLISHED'
              ).length;
              return (
                <option key={b.id} value={b.id}>
                  {b.buyerName} ({b.buyerCode}) —{' '}
                  {activeRuleCount > 0
                    ? `${activeRuleCount} active rule(s)`
                    : 'Not Configured'}
                </option>
              );
            })}
          </select>
        </div>

        <div className="lg:col-span-7">
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            2. Select Readiness Type
          </label>
          <div className="flex flex-wrap gap-2">
            {readinessTypes.map((rt) => {
              const ruleForRt = buyerReadinessRules.find(
                (r) => r.buyerId === selectedBuyer?.id && r.readinessTypeId === rt.id
              );
              const isSelected = selectedType?.id === rt.id;
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setSelectedTypeId(rt.id)}
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
                      : 'border-[#273448] bg-[#0B0F17] text-slate-300 hover:border-[#394C68]'
                  }`}
                >
                  <span>{rt.name}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      !ruleForRt
                        ? 'bg-slate-800 text-slate-400'
                        : ruleForRt.active
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {!ruleForRt
                      ? 'UNCONFIGURED'
                      : ruleForRt.active
                      ? `ACTIVE v${ruleForRt.currentVersion}`
                      : `INACTIVE v${ruleForRt.currentVersion}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Rule Status & Action Header */}
      {selectedBuyer && selectedType && (
        <div className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
          <div className="flex flex-col gap-4 border-b border-[#1E2736] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-sky-400" />
                <h3 className="text-base font-bold text-slate-100">
                  {selectedBuyer.buyerName} · {selectedType.name}
                </h3>
                {existingRule ? (
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      existingRule.active
                        ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                        : 'border border-amber-500/35 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {existingRule.active ? 'PUBLISHED · ACTIVE' : 'DEACTIVATED'} · v
                    {existingRule.currentVersion}
                  </span>
                ) : (
                  <span className="rounded border border-slate-700 bg-slate-800/70 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    RULE NOT CONFIGURED
                  </span>
                )}
                {hasUnsavedChanges && (
                  <span className="rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                    Unsaved Draft Changes
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {selectedType.description}
                {existingRule && (
                  <span className="ml-2 text-slate-500">
                    · Last updated by {existingRule.updatedByUserName}
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {existingRule && (
                <button
                  type="button"
                  onClick={() => setShowVersionHistory((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#0F1622] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/50"
                >
                  <History className="h-3.5 w-3.5 text-sky-400" />
                  <span>Version History ({ruleHistory.length})</span>
                </button>
              )}

              {isAdmin && existingRule && (
                <button
                  type="button"
                  onClick={() =>
                    onToggleRuleActive(existingRule.id, !existingRule.active)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                    existingRule.active
                      ? 'border-amber-500/40 bg-amber-950/25 text-amber-300 hover:bg-amber-950/40'
                      : 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300 hover:bg-emerald-950/40'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{existingRule.active ? 'Deactivate Rule' : 'Reactivate Rule'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Optional Helper if Buyer lacks Line Status category */}
          {isAdmin && missingLineStarted && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#253247] bg-[#0F1622] px-4 py-2.5 text-xs text-slate-300">
              <span>
                Need a <strong className="text-slate-100">Line Status</strong> (Color-Wise)
                follow-up column for {selectedBuyer.buyerName}? It is not in this buyer&apos;s
                follow-up sheet yet.
              </span>
              <button
                type="button"
                onClick={() =>
                  onAddMissingCategoryToBuyer(selectedBuyer.id, LINE_STARTED_CATEGORY)
                }
                className="rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
              >
                + Add &quot;Line Status&quot; to {selectedBuyer.buyerName}&apos;s Sheet
              </button>
            </div>
          )}

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/25 p-4 text-xs text-red-200">
              <div className="font-semibold text-red-300">
                Please resolve the following before publishing:
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Version History Panel */}
          {showVersionHistory && ruleHistory.length > 0 && (
            <div className="mt-4 rounded-xl border border-[#263244] bg-[#0D131D] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Rule Audit & Version History
                </h4>
                <button
                  type="button"
                  onClick={() => setShowVersionHistory(false)}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  Close
                </button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {ruleHistory.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E2736] bg-[#121926] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sky-400">
                          v{ver.version}
                        </span>
                        <span className="font-medium text-slate-100">
                          {ver.changeSummary}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Modified by {ver.modifiedByUserName} ·{' '}
                        {new Date(ver.createdAt).toLocaleString()} ·{' '}
                        {ver.newConfigSnapshot.length} path(s)
                      </div>
                    </div>
                    {isAdmin && ver.version !== existingRule?.currentVersion && (
                      <button
                        type="button"
                        onClick={() => onRestoreVersion(ver)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2D3B52] bg-[#182233] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Restore v{ver.version}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Paths Builder */}
          <div className="mt-5 space-y-4">
            {draftPaths.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#2C3A50] bg-[#0D131D] p-8 text-center">
                <GitBranch className="mx-auto h-8 w-8 text-slate-500" />
                <h4 className="mt-3 text-sm font-semibold text-slate-200">
                  No Readiness Rule Configured for {selectedBuyer.buyerName}
                </h4>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                  Orders for this buyer currently display{' '}
                  <strong className="text-amber-300">Rule Not Configured</strong> for{' '}
                  {selectedType.name}. Add a Mandatory Path or Bypass Path to define readiness.
                </p>
                {isAdmin && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddPath(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Mandatory Path</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddPath(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Add Bypass Path</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              draftPaths.map((path, pathIdx) => (
                <React.Fragment key={path.id}>
                  {pathIdx > 0 && (
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-[#222E42]" />
                      <span className="rounded border border-sky-500/40 bg-[#111A28] px-3 py-1 font-mono text-xs font-bold text-sky-400">
                        OR (Alternative / Bypass Evaluation)
                      </span>
                      <div className="h-px flex-1 bg-[#222E42]" />
                    </div>
                  )}

                  <div
                    className={`rounded-xl border p-4 ${
                      path.active === false
                        ? 'border-[#232E40] bg-[#0D131D] opacity-65'
                        : path.isBypass
                        ? 'border-sky-500/40 bg-[#101A28]'
                        : 'border-[#29374D] bg-[#111825]'
                    }`}
                  >
                    {/* Path Header */}
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3">
                      <div className="flex flex-1 flex-wrap items-center gap-2.5">
                        <GitBranch
                          className={`h-4 w-4 shrink-0 ${
                            path.isBypass ? 'text-sky-400' : 'text-emerald-400'
                          }`}
                        />
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={path.name}
                          onChange={(e) =>
                            mutatePaths((prev) =>
                              prev.map((p) =>
                                p.id === path.id ? { ...p, name: e.target.value } : p
                              )
                            )
                          }
                          className="min-w-[220px] flex-1 max-w-md rounded-lg border border-[#273549] bg-[#090D14] px-3 py-1.5 text-xs font-semibold text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-75"
                        />

                        <select
                          disabled={!isAdmin}
                          value={path.logic}
                          onChange={(e) =>
                            mutatePaths((prev) =>
                              prev.map((p) =>
                                p.id === path.id
                                  ? { ...p, logic: e.target.value as 'AND' | 'OR' }
                                  : p
                              )
                            )
                          }
                          className="rounded-lg border border-[#273549] bg-[#090D14] px-2.5 py-1.5 font-mono text-xs font-semibold text-sky-300 focus:border-sky-500 focus:outline-none"
                        >
                          <option value="AND">Match ALL (AND)</option>
                          <option value="OR">Match ANY (OR)</option>
                        </select>

                        <button
                          type="button"
                          disabled={!isAdmin}
                          onClick={() =>
                            mutatePaths((prev) =>
                              prev.map((p) =>
                                p.id === path.id
                                  ? { ...p, isBypass: !p.isBypass }
                                  : p
                              )
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                            path.isBypass
                              ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                              : 'border-[#2A374C] bg-[#0D131D] text-slate-300'
                          }`}
                        >
                          {path.isBypass ? 'Bypass / Override Path' : 'Standard / Mandatory Path'}
                        </button>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMovePath(pathIdx, -1)}
                            disabled={pathIdx === 0}
                            className="rounded-md border border-[#283549] bg-[#0D131D] p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-35"
                            title="Move path up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMovePath(pathIdx, 1)}
                            disabled={pathIdx === draftPaths.length - 1}
                            className="rounded-md border border-[#283549] bg-[#0D131D] p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-35"
                            title="Move path down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              mutatePaths((prev) =>
                                prev.map((p) =>
                                  p.id === path.id
                                    ? { ...p, active: p.active === false ? true : false }
                                    : p
                                )
                              )
                            }
                            className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                              path.active === false
                                ? 'border-slate-700 bg-[#141C2B] text-slate-400'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {path.active === false ? 'Inactive' : 'Active'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              mutatePaths((prev) =>
                                prev
                                  .filter((p) => p.id !== path.id)
                                  .map((p, idx) => ({ ...p, order: idx + 1 }))
                              )
                            }
                            className="rounded-md border border-[#283549] bg-[#0D131D] p-1.5 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                            title="Remove path"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Conditions in Path */}
                    <div className="space-y-2.5">
                      {path.conditions.map((cond) =>
                        renderConditionEditor(path, cond, null)
                      )}

                      {/* Nested Groups */}
                      {(path.groups || []).map((grp) => (
                        <div
                          key={grp.id}
                          className="rounded-xl border border-indigo-500/30 bg-[#0B111C] p-3.5"
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Layers className="h-4 w-4 text-indigo-400" />
                              <input
                                type="text"
                                disabled={!isAdmin}
                                value={grp.name}
                                onChange={(e) =>
                                  mutatePaths((prev) =>
                                    prev.map((p) =>
                                      p.id === path.id
                                        ? {
                                            ...p,
                                            groups: (p.groups || []).map((g) =>
                                              g.id === grp.id
                                                ? { ...g, name: e.target.value }
                                                : g
                                            ),
                                          }
                                        : p
                                    )
                                  )
                                }
                                className="rounded-md border border-[#283549] bg-[#090D14] px-2.5 py-1 text-xs font-semibold text-slate-100"
                              />
                              <select
                                disabled={!isAdmin}
                                value={grp.logic}
                                onChange={(e) =>
                                  mutatePaths((prev) =>
                                    prev.map((p) =>
                                      p.id === path.id
                                        ? {
                                            ...p,
                                            groups: (p.groups || []).map((g) =>
                                              g.id === grp.id
                                                ? {
                                                    ...g,
                                                    logic: e.target.value as 'AND' | 'OR',
                                                  }
                                                : g
                                            ),
                                          }
                                        : p
                                    )
                                  )
                                }
                                className="rounded-md border border-[#283549] bg-[#090D14] px-2 py-1 font-mono text-xs text-indigo-300"
                              >
                                <option value="AND">AND</option>
                                <option value="OR">OR</option>
                              </select>
                            </div>

                            {isAdmin && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleAddConditionToTarget(path.id, grp.id)}
                                  className="rounded-md border border-[#2C3A50] bg-[#141D2C] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-500/50"
                                >
                                  + Add Condition
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutatePaths((prev) =>
                                      prev.map((p) =>
                                        p.id === path.id
                                          ? {
                                              ...p,
                                              groups: (p.groups || []).filter(
                                                (g) => g.id !== grp.id
                                              ),
                                            }
                                          : p
                                      )
                                    )
                                  }
                                  className="rounded-md border border-[#283549] bg-[#141C2B] p-1 text-slate-400 hover:text-red-400"
                                  title="Remove group"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="space-y-2">
                            {grp.conditions.map((cond) =>
                              renderConditionEditor(path, cond, grp.id)
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {isAdmin && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleAddConditionToTarget(path.id, null)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#151F30] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Condition</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddGroup(path.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#151F30] px-3 py-1.5 text-xs font-medium text-indigo-300 hover:border-indigo-400/50"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>Add Nested Group</span>
                        </button>
                      </div>
                    )}
                  </div>
                </React.Fragment>
              ))
            )}

            {/* Add Path Buttons + Publish Bar */}
            {isAdmin && draftPaths.length > 0 && (
              <div className="flex flex-col gap-4 border-t border-[#1E2736] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddPath(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3A50] bg-[#141D2C] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Alternative Path (OR)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPath(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Add Bypass / Override Path</span>
                  </button>
                </div>

                <div className="flex flex-col gap-3 rounded-xl border border-[#253247] bg-[#0D131D] p-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex-1">
                    <label className="mb-1 block text-[11px] font-medium text-slate-400">
                      Version Change Summary (for Audit History)
                    </label>
                    <input
                      type="text"
                      value={changeSummary}
                      onChange={(e) => setChangeSummary(e.target.value)}
                      placeholder="Describe what changed in this rule version..."
                      className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {hasUnsavedChanges && existingRule && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftPaths(clonePaths(existingRule.paths));
                          setHasUnsavedChanges(false);
                          setValidationErrors([]);
                        }}
                        className="rounded-lg border border-[#2C3A50] bg-[#141D2C] px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:text-slate-100"
                      >
                        Discard Draft
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                    >
                      <Save className="h-4 w-4" />
                      <span>
                        {existingRule
                          ? `Publish New Version (v${existingRule.currentVersion + 1})`
                          : 'Publish Rule (v1)'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Readiness Type */}
      {showNewTypeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateTypeSubmit}
            className="w-full max-w-md rounded-2xl border border-[#263244] bg-[#0F1520] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100">
                Create New Readiness Type
              </h3>
              <button
                type="button"
                onClick={() => setShowNewTypeModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {newTypeError && (
              <div className="mb-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
                {newTypeError}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-300">
                  Readiness Type Name *
                </label>
                <input
                  type="text"
                  required
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder="e.g. Ready for Ex-Factory Shipment"
                  className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-3 py-2 text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-300">
                    Ready Label
                  </label>
                  <input
                    type="text"
                    value={newTypeReadyLabel}
                    onChange={(e) => setNewTypeReadyLabel(e.target.value)}
                    placeholder="Defaults to Name"
                    className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-3 py-2 text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-300">
                    Not Ready Label
                  </label>
                  <input
                    type="text"
                    value={newTypeNotReadyLabel}
                    onChange={(e) => setNewTypeNotReadyLabel(e.target.value)}
                    placeholder="e.g. Not Ready for Shipment"
                    className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-3 py-2 text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newTypeDescription}
                  onChange={(e) => setNewTypeDescription(e.target.value)}
                  placeholder="Optional operational description..."
                  className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-3 py-2 text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewTypeModal(false)}
                className="rounded-lg border border-[#2C3A50] bg-[#141D2C] px-4 py-2 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Create Readiness Type
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Explicit Copy Rules From Another Buyer */}
      {showCopyModal && selectedBuyer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#263244] bg-[#0F1520] p-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100">
                Copy Rules to {selectedBuyer.buyerName}
              </h3>
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Buyers never inherit rules automatically. Use this tool only when you explicitly
              want to duplicate another buyer&apos;s published readiness rules as a starting
              template for <strong className="text-slate-200">{selectedBuyer.buyerName}</strong>.
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-300">
                  Source Buyer
                </label>
                <select
                  value={copySourceBuyerId}
                  onChange={(e) => setCopySourceBuyerId(e.target.value)}
                  className="w-full rounded-lg border border-[#28364A] bg-[#090D14] px-3 py-2 text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Select source buyer...</option>
                  {buyers
                    .filter((b) => b.id !== selectedBuyer.id)
                    .map((b) => {
                      const count = buyerReadinessRules.filter(
                        (r) => r.buyerId === b.id
                      ).length;
                      return (
                        <option key={b.id} value={b.id}>
                          {b.buyerName} ({count} configured rule{count === 1 ? '' : 's'})
                        </option>
                      );
                    })}
                </select>
              </div>

              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={copyOverwrite}
                  onChange={(e) => setCopyOverwrite(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900"
                />
                <span>Overwrite existing rules on {selectedBuyer.buyerName}</span>
              </label>

              {copyStatusMessage && (
                <div className="flex items-center gap-2 rounded-lg border border-sky-500/35 bg-sky-950/30 px-3 py-2 text-sky-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-400" />
                  <span>{copyStatusMessage}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="rounded-lg border border-[#2C3A50] bg-[#141D2C] px-4 py-2 text-xs font-medium text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!copySourceBuyerId}
                onClick={() => {
                  const res = onCopyRulesFromBuyer(
                    copySourceBuyerId,
                    selectedBuyer.id,
                    copyOverwrite
                  );
                  if (!res.ok) {
                    setCopyStatusMessage(res.error || 'Could not copy rules.');
                  } else {
                    setCopyStatusMessage(
                      `Copied ${res.copiedCount} readiness rule(s) to ${selectedBuyer.buyerName}.`
                    );
                  }
                }}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-45"
              >
                Copy Rules Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
