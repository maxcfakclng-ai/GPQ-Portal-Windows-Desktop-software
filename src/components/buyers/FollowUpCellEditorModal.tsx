import React from 'react';
import { AlertCircle, Eraser, History, Plus, X } from 'lucide-react';
import {
  BuyerFollowUpConfigItem,
  FollowUpLevel,
  FollowUpRecord,
  GarmentOrder,
  OrderColorLine,
} from '../../types/erp';
import { formatDateShort, formatNumber } from '../../utils/calculations';

interface FollowUpCellEditorModalProps {
  open: boolean;
  order: GarmentOrder | null;
  colorLine?: OrderColorLine | null;
  configItem: BuyerFollowUpConfigItem | null;
  existingRecord?: FollowUpRecord;
  canEdit: boolean;
  onClose: () => void;
  onSave: (payload: {
    orderId: string;
    buyerId: string;
    categoryId: string;
    colorLineId?: string;
    followUpLevel: FollowUpLevel;
    date: string;
    comment: string;
    secondaryComment?: string;
    destinations: string[];
  }) => void;
  onClear: (
    orderId: string,
    buyerId: string,
    categoryId: string,
    colorLineId?: string
  ) => void;
  onAddDestinationOption: (
    buyerId: string,
    categoryId: string,
    newDestination: string
  ) => void;
}

export const FollowUpCellEditorModal: React.FC<FollowUpCellEditorModalProps> = ({
  open,
  order,
  colorLine,
  configItem,
  existingRecord,
  canEdit,
  onClose,
  onSave,
  onClear,
  onAddDestinationOption,
}) => {
  const [date, setDate] = React.useState('');
  const [comment, setComment] = React.useState('');
  const [secondaryComment, setSecondaryComment] = React.useState('');
  const [destinations, setDestinations] = React.useState<string[]>([]);
  const [newDestInput, setNewDestInput] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState('');
  const [showHistory, setShowHistory] = React.useState(false);

  React.useEffect(() => {
    if (open && configItem) {
      setDate(existingRecord?.date || '');
      setComment(existingRecord?.comment || '');
      setSecondaryComment(existingRecord?.secondaryComment || '');
      setDestinations(
        existingRecord?.destinations ? [...existingRecord.destinations] : []
      );
      setNewDestInput('');
      setErrorMsg('');
      setShowHistory(false);
    }
  }, [open, configItem, existingRecord]);

  if (!open || !order || !configItem) return null;

  const effectiveLevel: FollowUpLevel =
    configItem.followUpLevel === 'COLOR_WISE' ? 'COLOR_WISE' : 'ORDER_WISE';
  const isColorWise = effectiveLevel === 'COLOR_WISE';

  const isMultiCheckbox =
    configItem.selectionType === 'multi-checkbox' || configItem.multipleSelection;
  const isDualSelect = configItem.selectionType === 'dual-select';

  const availableCheckboxes =
    configItem.selectionType === 'multi-checkbox'
      ? configItem.destinationOptions || []
      : configItem.statusOptions || [];

  const toggleCheckbox = (val: string) => {
    setDestinations((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleAddDestination = () => {
    const clean = newDestInput.trim();
    if (!clean) return;
    const exists = availableCheckboxes.some(
      (d) => d.toLowerCase() === clean.toLowerCase()
    );
    if (!exists) {
      onAddDestinationOption(order.buyerId, configItem.categoryId, clean);
    }
    if (!destinations.includes(clean)) {
      setDestinations((prev) => [...prev, clean]);
    }
    setNewDestInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setErrorMsg('');

    if (isColorWise && !colorLine?.id) {
      setErrorMsg('No order color line is selected for this Color-Wise follow-up.');
      return;
    }

    // Validate Step 1: Date (when enabled)
    if (configItem.dateEnabled && !date.trim()) {
      setErrorMsg('Please select a Date before saving this follow-up entry.');
      return;
    }

    // Validate Step 2: Comment / Status / Destinations / Dual selections
    if (isDualSelect) {
      if (!comment.trim() || !secondaryComment.trim()) {
        setErrorMsg(
          'Both First Selection and Second Selection are mandatory to complete this entry.'
        );
        return;
      }
    } else if (isMultiCheckbox) {
      if (destinations.length === 0) {
        setErrorMsg('Please select at least one option/destination.');
        return;
      }
    } else {
      if (!comment.trim()) {
        setErrorMsg('Please select a Comment / Status option.');
        return;
      }
    }

    onSave({
      orderId: order.id,
      buyerId: order.buyerId,
      categoryId: configItem.categoryId,
      colorLineId: isColorWise ? colorLine?.id : undefined,
      followUpLevel: effectiveLevel,
      date: configItem.dateEnabled ? date.trim() : '',
      comment: isMultiCheckbox
        ? destinations.join(', ')
        : comment.trim(),
      secondaryComment: isDualSelect ? secondaryComment.trim() : undefined,
      destinations: isMultiCheckbox ? destinations : [],
    });
    onClose();
  };

  const hasExistingData = Boolean(
    existingRecord &&
      (existingRecord.date ||
        existingRecord.comment ||
        existingRecord.secondaryComment ||
        existingRecord.destinations.length > 0)
  );

  const historyList = existingRecord?.history || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-[#283549] bg-[#121926] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#1E2736] pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-100">
                {configItem.name}
              </h3>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                  isColorWise
                    ? 'border-amber-500/35 bg-amber-950/30 text-amber-300'
                    : 'border-sky-500/35 bg-sky-950/30 text-sky-300'
                }`}
              >
                {isColorWise ? 'Color-Wise' : 'Order-Wise'}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
              {order.orderNumber} · {order.styleCode} · {order.buyerName}
            </p>
            <p className="mt-1 text-[11px] text-slate-300">
              {isColorWise && colorLine
                ? `Color: ${colorLine.colorName} (${formatNumber(colorLine.quantity)} pcs)`
                : `Shared across entire order (${Math.max(1, order.colorLines.length)} color${
                    order.colorLines.length === 1 ? '' : 's'
                  })`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close cell editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="mt-4 space-y-4">
          {/* Step 1: DATE */}
          {configItem.dateEnabled && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                1. Entry Date *
              </label>
              <input
                type="date"
                value={date}
                disabled={!canEdit}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
              />
            </div>
          )}

          {/* Step 2: COMMENT / STATUS */}
          {isDualSelect ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  {configItem.dateEnabled ? '2. ' : ''}First Selection *
                </label>
                <select
                  value={comment}
                  disabled={!canEdit}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
                >
                  <option value="">-- Select --</option>
                  {configItem.statusOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  {configItem.dateEnabled ? '3. ' : ''}Second Selection *
                </label>
                <select
                  value={secondaryComment}
                  disabled={!canEdit}
                  onChange={(e) => setSecondaryComment(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
                >
                  <option value="">-- Select --</option>
                  {(configItem.secondaryOptions || ['Green', 'Yellow', 'Red']).map(
                    (opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          ) : isMultiCheckbox ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                {configItem.dateEnabled ? '2. ' : ''}
                {configItem.selectionType === 'multi-checkbox'
                  ? 'Destination Selection (Multiple Allowed) *'
                  : 'Select Options (Multiple Allowed) *'}
              </label>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#283549] bg-[#0B0F17] p-3">
                {availableCheckboxes.map((dest) => (
                  <label
                    key={dest}
                    className="flex cursor-pointer items-center gap-2 text-xs text-slate-200"
                  >
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={destinations.includes(dest)}
                      onChange={() => toggleCheckbox(dest)}
                      className="h-3.5 w-3.5 accent-sky-500"
                    />
                    <span className="truncate">{dest}</span>
                  </label>
                ))}
              </div>

              {canEdit && (
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={newDestInput}
                    onChange={(e) => setNewDestInput(e.target.value)}
                    placeholder={
                      configItem.selectionType === 'multi-checkbox'
                        ? 'Add other destination (e.g. USA, UK)...'
                        : 'Add option...'
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDestination();
                      }
                    }}
                    className="flex-1 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddDestination}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2C3A50] bg-[#162032] px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                {configItem.dateEnabled ? '2. ' : ''}Comment / Status *
              </label>
              <select
                value={comment}
                disabled={!canEdit}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-60"
              >
                <option value="">-- Select Status --</option>
                {configItem.statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}

          {existingRecord?.updatedAt && (
            <div className="flex items-center justify-between border-t border-[#1E2736] pt-2 text-[11px] text-slate-500">
              <span>
                Last saved by {existingRecord.updatedByUserName} ·{' '}
                {new Date(existingRecord.updatedAt).toLocaleString()}
              </span>
              {historyList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistory((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-medium text-sky-400 hover:underline"
                >
                  <History className="h-3 w-3" />
                  <span>History ({historyList.length})</span>
                </button>
              )}
            </div>
          )}

          {showHistory && historyList.length > 0 && (
            <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-[#232E40] bg-[#0B0F17] p-2.5 text-[11px]">
              {historyList.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-2 border-b border-[#192232] pb-1 last:border-b-0 last:pb-0"
                >
                  <div className="text-slate-300">
                    <span className="font-mono text-slate-400">
                      {h.date ? formatDateShort(h.date) : 'No date'}
                    </span>
                    {' · '}
                    <span className="font-medium">
                      {h.destinations.length > 0
                        ? h.destinations.join(', ')
                        : h.secondaryComment
                        ? `${h.comment} · ${h.secondaryComment}`
                        : h.comment || 'Cleared'}
                    </span>
                  </div>
                  <div className="shrink-0 text-[10px] text-slate-500">
                    {h.updatedByUserName}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          <div>
            {canEdit && hasExistingData && (
              <button
                type="button"
                onClick={() => {
                  onClear(
                    order.id,
                    order.buyerId,
                    configItem.categoryId,
                    isColorWise ? colorLine?.id : undefined
                  );
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-950/20 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-950/40"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear Entry</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#283549] bg-[#172030] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
            >
              Cancel
            </button>
            {canEdit && (
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Save Entry
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
