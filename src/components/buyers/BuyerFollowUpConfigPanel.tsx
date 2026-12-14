import React from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  Layers,
  Plus,
  Power,
  RotateCcw,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { isFollowUpRecordPopulated } from '../../data/followUpDefaults';
import {
  Buyer,
  BuyerFollowUpConfigItem,
  FollowUpLevel,
  FollowUpRecord,
  FollowUpSelectionType,
} from '../../types/erp';

interface CategorySavePayload {
  name: string;
  followUpLevel: FollowUpLevel;
  dateEnabled: boolean;
  selectionType: FollowUpSelectionType;
  multipleSelection: boolean;
  statusOptions: string[];
  secondaryOptions?: string[];
  destinationOptions?: string[];
  targetPosition: number;
  active: boolean;
  seedColorsFromOrderRecord?: boolean;
}

interface BuyerFollowUpConfigPanelProps {
  buyer: Buyer;
  configs: BuyerFollowUpConfigItem[];
  followUpRecords: FollowUpRecord[];
  isAdmin: boolean;
  onAddCategory: (
    buyerId: string,
    payload: {
      name: string;
      followUpLevel: FollowUpLevel;
      dateEnabled: boolean;
      selectionType: FollowUpSelectionType;
      multipleSelection: boolean;
      statusOptions: string[];
      secondaryOptions?: string[];
      destinationOptions?: string[];
      insertPosition: number;
    }
  ) => void;
  onUpdateCategory: (configId: string, payload: CategorySavePayload) => void;
  onMoveCategory: (buyerId: string, configId: string, newPosition: number) => void;
  onDeleteOrArchiveCategory: (
    item: BuyerFollowUpConfigItem,
    hasRecords: boolean
  ) => void;
  onRestoreArchivedCategory: (configId: string) => void;
  onSyncDefaultCategories: (buyerId: string) => void;
}

export const BuyerFollowUpConfigPanel: React.FC<BuyerFollowUpConfigPanelProps> = ({
  buyer,
  configs,
  followUpRecords,
  isAdmin,
  onAddCategory,
  onUpdateCategory,
  onMoveCategory,
  onDeleteOrArchiveCategory,
  onRestoreArchivedCategory,
  onSyncDefaultCategories,
}) => {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] =
    React.useState<BuyerFollowUpConfigItem | null>(null);

  const [name, setName] = React.useState('');
  const [followUpLevel, setFollowUpLevel] =
    React.useState<FollowUpLevel>('ORDER_WISE');
  const [dateEnabled, setDateEnabled] = React.useState(true);
  const [selectionType, setSelectionType] =
    React.useState<FollowUpSelectionType>('single-select');
  const [multipleSelection, setMultipleSelection] = React.useState(false);
  const [optionsText, setOptionsText] = React.useState('');
  const [secondaryText, setSecondaryText] = React.useState('Green, Yellow, Red');
  const [targetPosition, setTargetPosition] = React.useState<number>(1);
  const [isActive, setIsActive] = React.useState(true);
  const [formError, setFormError] = React.useState('');

  // Pending level-change confirmation when existing records exist
  const [pendingLevelConfirm, setPendingLevelConfirm] = React.useState<{
    configItem: BuyerFollowUpConfigItem;
    nextLevel: FollowUpLevel;
    savedOrderCount: number;
    savedColorCount: number;
    pendingPayload?: CategorySavePayload;
  } | null>(null);

  const buyerConfigs = React.useMemo(
    () =>
      configs
        .filter((c) => c.buyerId === buyer.id && !c.archived)
        .sort((a, b) => a.position - b.position),
    [configs, buyer.id]
  );

  const inactiveConfigs = React.useMemo(
    () =>
      configs
        .filter((c) => c.buyerId === buyer.id && c.archived)
        .sort((a, b) => a.position - b.position),
    [configs, buyer.id]
  );

  const unconfiguredLegacyCount = React.useMemo(
    () => buyerConfigs.filter((c) => !c.followUpLevel).length,
    [buyerConfigs]
  );

  const getRecordStatsForCategory = React.useCallback(
    (categoryId: string) => {
      let orderLevelCount = 0;
      let colorLevelCount = 0;
      for (const r of followUpRecords) {
        if (
          r.buyerId === buyer.id &&
          r.categoryId === categoryId &&
          isFollowUpRecordPopulated(r)
        ) {
          if (r.colorLineId || r.followUpLevel === 'COLOR_WISE') {
            colorLevelCount += 1;
          } else {
            orderLevelCount += 1;
          }
        }
      }
      return {
        total: orderLevelCount + colorLevelCount,
        orderLevelCount,
        colorLevelCount,
      };
    },
    [followUpRecords, buyer.id]
  );

  const openAddModal = () => {
    setEditingItem(null);
    setName('');
    setFollowUpLevel('ORDER_WISE');
    setDateEnabled(true);
    setSelectionType('single-select');
    setMultipleSelection(false);
    setOptionsText('Approved, Pending, Revised');
    setSecondaryText('Green, Yellow, Red');
    setTargetPosition(buyerConfigs.length + 1);
    setIsActive(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: BuyerFollowUpConfigItem) => {
    setEditingItem(item);
    setName(item.name);
    setFollowUpLevel(item.followUpLevel || 'ORDER_WISE');
    setDateEnabled(item.dateEnabled);
    setSelectionType(item.selectionType);
    setMultipleSelection(item.multipleSelection);
    setOptionsText(
      item.selectionType === 'multi-checkbox'
        ? (item.destinationOptions || []).join(', ')
        : item.statusOptions.join(', ')
    );
    setSecondaryText((item.secondaryOptions || ['Green', 'Yellow', 'Red']).join(', '));
    setTargetPosition(item.position);
    setIsActive(!item.archived);
    setFormError('');
    setModalOpen(true);
  };

  const handleQuickLevelChange = (
    item: BuyerFollowUpConfigItem,
    nextLevel: FollowUpLevel
  ) => {
    if (!isAdmin) return;
    if (item.followUpLevel === nextLevel) return;

    const stats = getRecordStatsForCategory(item.categoryId);
    const hasRelevantData =
      (nextLevel === 'COLOR_WISE' && stats.orderLevelCount > 0) ||
      (nextLevel === 'ORDER_WISE' && stats.colorLevelCount > 0);

    if (hasRelevantData) {
      setPendingLevelConfirm({
        configItem: item,
        nextLevel,
        savedOrderCount: stats.orderLevelCount,
        savedColorCount: stats.colorLevelCount,
      });
      return;
    }

    onUpdateCategory(item.id, {
      name: item.name,
      followUpLevel: nextLevel,
      dateEnabled: item.dateEnabled,
      selectionType: item.selectionType,
      multipleSelection: item.multipleSelection,
      statusOptions: item.statusOptions,
      secondaryOptions: item.secondaryOptions,
      destinationOptions: item.destinationOptions,
      targetPosition: item.position,
      active: !item.archived,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Category Name is required.');
      return;
    }

    const parsedPrimary = optionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsedPrimary.length === 0) {
      setFormError('Please enter at least one Comment / Status / Destination option.');
      return;
    }

    const parsedSecondary = secondaryText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (selectionType === 'dual-select' && parsedSecondary.length === 0) {
      setFormError('Dual Selection requires at least one Secondary option.');
      return;
    }

    const basePayload = {
      name: name.trim(),
      followUpLevel,
      dateEnabled,
      selectionType,
      multipleSelection:
        selectionType === 'multi-checkbox' ? true : multipleSelection,
      statusOptions: selectionType === 'multi-checkbox' ? [] : parsedPrimary,
      secondaryOptions:
        selectionType === 'dual-select' ? parsedSecondary : undefined,
      destinationOptions:
        selectionType === 'multi-checkbox' ? parsedPrimary : undefined,
    };

    if (editingItem) {
      const fullPayload: CategorySavePayload = {
        ...basePayload,
        targetPosition,
        active: isActive,
      };
      const prevEffectiveLevel = editingItem.followUpLevel || 'ORDER_WISE';
      const stats = getRecordStatsForCategory(editingItem.categoryId);
      const levelChanged = prevEffectiveLevel !== followUpLevel;

      if (
        levelChanged &&
        ((followUpLevel === 'COLOR_WISE' && stats.orderLevelCount > 0) ||
          (followUpLevel === 'ORDER_WISE' && stats.colorLevelCount > 0))
      ) {
        setModalOpen(false);
        setPendingLevelConfirm({
          configItem: editingItem,
          nextLevel: followUpLevel,
          savedOrderCount: stats.orderLevelCount,
          savedColorCount: stats.colorLevelCount,
          pendingPayload: fullPayload,
        });
        return;
      }

      onUpdateCategory(editingItem.id, fullPayload);
    } else {
      onAddCategory(buyer.id, {
        ...basePayload,
        insertPosition: targetPosition,
      });
    }
    setModalOpen(false);
  };

  const confirmPendingLevelSwitch = (seedColorsFromOrderRecord: boolean) => {
    if (!pendingLevelConfirm) return;
    const { configItem, nextLevel, pendingPayload } = pendingLevelConfirm;
    if (pendingPayload) {
      onUpdateCategory(configItem.id, {
        ...pendingPayload,
        seedColorsFromOrderRecord,
      });
    } else {
      onUpdateCategory(configItem.id, {
        name: configItem.name,
        followUpLevel: nextLevel,
        dateEnabled: configItem.dateEnabled,
        selectionType: configItem.selectionType,
        multipleSelection: configItem.multipleSelection,
        statusOptions: configItem.statusOptions,
        secondaryOptions: configItem.secondaryOptions,
        destinationOptions: configItem.destinationOptions,
        targetPosition: configItem.position,
        active: !configItem.archived,
        seedColorsFromOrderRecord,
      });
    }
    setPendingLevelConfirm(null);
  };

  return (
    <section className="space-y-4 rounded-xl border border-[#232E40] bg-[#131A26] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3.5">
        <div className="flex items-start gap-2.5">
          <Settings2 className="mt-0.5 h-4 w-4 text-sky-400" />
          <div>
            <h4 className="text-sm font-semibold text-slate-100">
              {buyer.buyerName} — Follow-Up Sheet Configuration
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Configure each category independently as Color-Wise or Order-Wise, manage sequence, and control active status without altering saved history.
            </p>
          </div>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSyncDefaultCategories(buyer.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0D131E] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Missing Defaults</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Add Custom Category</span>
            </button>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 px-4 py-2.5 text-xs text-amber-300">
          Only the Administrator / Department Head can modify buyer follow-up sheet configurations.
        </div>
      )}

      {isAdmin && unconfiguredLegacyCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/30 bg-sky-950/20 px-4 py-2.5 text-xs text-sky-200">
          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <span className="font-semibold">
              {unconfiguredLegacyCount} existing categories retain legacy order-level behavior.
            </span>{' '}
            Select <span className="font-semibold text-amber-300">Color-Wise</span> or{' '}
            <span className="font-semibold text-sky-300">Order-Wise</span> per category below whenever you are ready — existing dates and comments stay intact.
          </div>
        </div>
      )}

      {/* Active Categories Sequence Table */}
      <div className="overflow-x-auto rounded-lg border border-[#232E40]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#232E40] bg-[#0F1520] text-slate-300">
              <th className="border-r border-[#1E2736] px-3 py-2.5 text-center font-semibold w-14">
                Pos
              </th>
              <th className="border-r border-[#1E2736] px-3.5 py-2.5 font-semibold min-w-[190px]">
                Category Name
              </th>
              <th className="border-r border-[#1E2736] px-3 py-2.5 text-center font-semibold min-w-[165px]">
                Follow-Up Level
              </th>
              <th className="border-r border-[#1E2736] px-3 py-2.5 text-center font-semibold whitespace-nowrap">
                Date Field
              </th>
              <th className="border-r border-[#1E2736] px-3 py-2.5 font-semibold whitespace-nowrap">
                Selection Mode
              </th>
              <th className="border-r border-[#1E2736] px-3.5 py-2.5 font-semibold min-w-[190px]">
                Configured Options
              </th>
              <th className="border-r border-[#1E2736] px-3 py-2.5 text-center font-semibold whitespace-nowrap">
                Status
              </th>
              <th className="border-r border-[#1E2736] px-3 py-2.5 text-center font-semibold whitespace-nowrap">
                Saved Data
              </th>
              {isAdmin && (
                <th className="px-3.5 py-2.5 text-right font-semibold whitespace-nowrap">
                  Sequence &amp; Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2736] bg-[#0B0F17]">
            {buyerConfigs.map((item, idx) => {
              const stats = getRecordStatsForCategory(item.categoryId);
              const optsDisplay =
                item.selectionType === 'multi-checkbox'
                  ? (item.destinationOptions || []).join(', ')
                  : item.selectionType === 'dual-select'
                  ? `[${item.statusOptions.join('/')}] + [${(
                      item.secondaryOptions || []
                    ).join('/')}]`
                  : item.statusOptions.join(', ');

              return (
                <tr key={item.id} className="hover:bg-[#131B29]">
                  <td className="border-r border-[#1E2736] px-3 py-2.5 text-center font-mono text-slate-300 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border-r border-[#1E2736] px-3.5 py-2.5 font-medium text-slate-100">
                    {item.name}
                  </td>
                  <td className="border-r border-[#1E2736] px-3 py-2 text-center">
                    {isAdmin ? (
                      <select
                        value={item.followUpLevel || ''}
                        onChange={(e) => {
                          const val = e.target.value as FollowUpLevel | '';
                          if (val) handleQuickLevelChange(item, val);
                        }}
                        aria-label={`Follow-up level for ${item.name}`}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold focus:border-sky-500 focus:outline-none ${
                          item.followUpLevel === 'COLOR_WISE'
                            ? 'border-amber-500/40 bg-amber-950/25 text-amber-300'
                            : item.followUpLevel === 'ORDER_WISE'
                            ? 'border-sky-500/40 bg-sky-950/25 text-sky-300'
                            : 'border-[#2D3B52] bg-[#131A26] text-slate-300'
                        }`}
                      >
                        {!item.followUpLevel && (
                          <option value="">Default (Order-Level)</option>
                        )}
                        <option value="ORDER_WISE">Order-Wise</option>
                        <option value="COLOR_WISE">Color-Wise</option>
                      </select>
                    ) : (
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${
                          item.followUpLevel === 'COLOR_WISE'
                            ? 'border-amber-500/35 bg-amber-950/25 text-amber-300'
                            : 'border-sky-500/35 bg-sky-950/25 text-sky-300'
                        }`}
                      >
                        {item.followUpLevel === 'COLOR_WISE'
                          ? 'Color-Wise'
                          : item.followUpLevel === 'ORDER_WISE'
                          ? 'Order-Wise'
                          : 'Default (Order-Level)'}
                      </span>
                    )}
                  </td>
                  <td className="border-r border-[#1E2736] px-3 py-2.5 text-center font-mono text-[11px]">
                    {item.dateEnabled ? (
                      <span className="text-emerald-400">Enabled</span>
                    ) : (
                      <span className="text-slate-500">Disabled</span>
                    )}
                  </td>
                  <td className="border-r border-[#1E2736] px-3 py-2.5 text-slate-300 whitespace-nowrap">
                    {item.selectionType === 'dual-select'
                      ? 'Dual Selection'
                      : item.selectionType === 'multi-checkbox' ||
                        item.multipleSelection
                      ? 'Multiple Checkboxes'
                      : 'Single Dropdown'}
                  </td>
                  <td className="border-r border-[#1E2736] px-3.5 py-2.5 text-slate-400">
                    {optsDisplay}
                  </td>
                  <td className="border-r border-[#1E2736] px-3 py-2.5 text-center font-mono text-[11px]">
                    <span className="rounded border border-emerald-500/35 bg-emerald-950/25 px-2 py-0.5 font-semibold text-emerald-300">
                      Active
                    </span>
                  </td>
                  <td className="border-r border-[#1E2736] px-3 py-2.5 text-center font-mono text-slate-300 tabular-nums">
                    {stats.total}
                  </td>
                  {isAdmin && (
                    <td className="px-3.5 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            onMoveCategory(buyer.id, item.id, idx)
                          }
                          className="rounded border border-[#283549] bg-[#131A26] p-1 text-slate-300 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === buyerConfigs.length - 1}
                          onClick={() =>
                            onMoveCategory(buyer.id, item.id, idx + 2)
                          }
                          className="rounded border border-[#283549] bg-[#131A26] p-1 text-slate-300 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="rounded border border-[#283549] bg-[#131A26] p-1 text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                          title="Edit / Rename / Reposition"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteOrArchiveCategory(item, stats.total > 0)
                          }
                          className="rounded border border-[#283549] bg-[#131A26] p-1 text-slate-400 hover:border-red-500/40 hover:text-red-400"
                          title={
                            stats.total > 0
                              ? 'Deactivate / Archive category (preserves saved records)'
                              : 'Delete unused category'
                          }
                        >
                          {stats.total > 0 ? (
                            <Archive className="h-3.5 w-3.5" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inactive / Archived Categories Section */}
      {inactiveConfigs.length > 0 && (
        <div className="rounded-lg border border-[#232E40] bg-[#0D131E] p-3.5">
          <div className="mb-2 text-xs font-semibold text-slate-300">
            Inactive / Archived Categories ({inactiveConfigs.length}) — Historical records preserved
          </div>
          <div className="flex flex-wrap gap-2">
            {inactiveConfigs.map((arch) => (
              <div
                key={arch.id}
                className="inline-flex items-center gap-2 rounded-lg border border-[#283549] bg-[#131A26] px-3 py-1.5 text-xs text-slate-300"
              >
                <span>{arch.name}</span>
                <span className="font-mono text-[10px] text-slate-500">
                  ({arch.followUpLevel === 'COLOR_WISE' ? 'Color-Wise' : 'Order-Wise'})
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onRestoreArchivedCategory(arch.id)}
                    className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:underline"
                  >
                    <Power className="h-3 w-3" />
                    <span>Activate</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#283549] bg-[#121926] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
              <h3 className="text-base font-semibold text-slate-100">
                {editingItem
                  ? `Edit Category · ${editingItem.name}`
                  : `Add Follow-Up Category for ${buyer.buyerName}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
                {formError}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Lab Dip Submission"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* Follow-Up Level Selector (Color-Wise vs Order-Wise) */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Follow-Up Level *
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setFollowUpLevel('COLOR_WISE')}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      followUpLevel === 'COLOR_WISE'
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-[#283549] bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      A. Color-Wise Follow-Up
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      Separate cell &amp; independent status for each color row
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFollowUpLevel('ORDER_WISE')}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      followUpLevel === 'ORDER_WISE'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                        : 'border-[#283549] bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      B. Order-Wise Follow-Up
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      One vertically merged cell shared across the entire order
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Date Field
                  </label>
                  <select
                    value={dateEnabled ? 'enabled' : 'disabled'}
                    onChange={(e) => setDateEnabled(e.target.value === 'enabled')}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="enabled">Enabled (DATE → Comment)</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Selection Type
                  </label>
                  <select
                    value={selectionType}
                    onChange={(e) =>
                      setSelectionType(e.target.value as FollowUpSelectionType)
                    }
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="single-select">Single Dropdown</option>
                    <option value="multi-checkbox">Multiple Checkboxes</option>
                    <option value="dual-select">Dual Selection (Inline)</option>
                  </select>
                </div>
              </div>

              {selectionType === 'single-select' && (
                <div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={multipleSelection}
                      onChange={(e) => setMultipleSelection(e.target.checked)}
                      className="h-3.5 w-3.5 accent-sky-500"
                    />
                    <span>Enable Multiple Selection Checkboxes</span>
                  </label>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  {selectionType === 'multi-checkbox'
                    ? 'Destination / Checkbox Options (comma-separated) *'
                    : 'Comment / Status Options (comma-separated) *'}
                </label>
                <input
                  type="text"
                  required
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  placeholder="e.g. Pass, Fail, Commercial, Permission"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {selectionType === 'dual-select' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Second Selection Options (comma-separated) *
                  </label>
                  <input
                    type="text"
                    required
                    value={secondaryText}
                    onChange={(e) => setSecondaryText(e.target.value)}
                    placeholder="e.g. Green, Yellow, Red"
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Category Position in Sheet
                  </label>
                  <select
                    value={targetPosition}
                    onChange={(e) => setTargetPosition(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    <option value={1}>Position 1 (At Beginning)</option>
                    {buyerConfigs
                      .filter((c) => c.id !== editingItem?.id)
                      .map((cat, idx) => {
                        const posValue = idx + 2;
                        return (
                          <option key={cat.id} value={posValue}>
                            Position {posValue} — After "{cat.name}"
                          </option>
                        );
                      })}
                  </select>
                </div>

                {editingItem && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Active Status
                    </label>
                    <select
                      value={isActive ? 'active' : 'inactive'}
                      onChange={(e) => setIsActive(e.target.value === 'active')}
                      className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value="active">Active (Visible in Sheet)</option>
                      <option value="inactive">Inactive (Hidden, Data Preserved)</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                {editingItem ? 'Save Category Changes' : 'Save Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Explicit Confirmation Step When Changing Follow-Up Level With Existing Saved Records */}
      {pendingLevelConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-amber-500/40 bg-[#121926] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Confirm Follow-Up Level Change · {pendingLevelConfirm.configItem.name}
                </h3>
                <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  {pendingLevelConfirm.nextLevel === 'COLOR_WISE'
                    ? `This category has ${pendingLevelConfirm.savedOrderCount} existing order-level record(s). All existing records will remain safely preserved in the database.`
                    : `This category has ${pendingLevelConfirm.savedColorCount} existing color-wise record(s). All color-wise records will remain safely preserved in the database history.`}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {pendingLevelConfirm.nextLevel === 'COLOR_WISE' ? (
                <>
                  <button
                    type="button"
                    onClick={() => confirmPendingLevelSwitch(false)}
                    className="w-full rounded-lg border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-left text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    Switch to Color-Wise &amp; Start Color Cells Blank
                    <div className="mt-0.5 font-normal text-[11px] text-slate-300">
                      Existing order-level history stays intact; enter each color independently.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmPendingLevelSwitch(true)}
                    className="w-full rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-left text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    Switch to Color-Wise &amp; Copy Order Value to Existing Colors
                    <div className="mt-0.5 font-normal text-[11px] text-slate-300">
                      Seeds each color with the current order entry while preserving original history.
                    </div>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => confirmPendingLevelSwitch(false)}
                  className="w-full rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  Confirm Switch to Order-Wise
                </button>
              )}

              <button
                type="button"
                onClick={() => setPendingLevelConfirm(null)}
                className="w-full rounded-lg border border-[#283549] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-[#172030]"
              >
                Cancel (Keep Current Configuration)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
