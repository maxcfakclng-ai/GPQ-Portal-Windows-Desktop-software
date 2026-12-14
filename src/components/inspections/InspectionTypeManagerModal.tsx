import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit2,
  Plus,
  Power,
  X,
} from 'lucide-react';
import { InspectionStage, InspectionTypeOption } from '../../types/erp';
import { INSPECTION_STAGES } from '../../utils/calculations';

interface InspectionTypeManagerModalProps {
  open: boolean;
  inspectionTypes: InspectionTypeOption[];
  isAdmin: boolean;
  onClose: () => void;
  onCreateType: (payload: {
    name: string;
    dashboardTile?: InspectionStage;
  }) => { ok: boolean; error?: string };
  onUpdateType: (
    id: string,
    payload: { name: string; dashboardTile?: InspectionStage }
  ) => { ok: boolean; error?: string };
  onMoveType: (id: string, direction: 'up' | 'down') => void;
  onToggleActive: (id: string) => void;
}

export const InspectionTypeManagerModal: React.FC<
  InspectionTypeManagerModalProps
> = ({
  open,
  inspectionTypes,
  isAdmin,
  onClose,
  onCreateType,
  onUpdateType,
  onMoveType,
  onToggleActive,
}) => {
  const [newName, setNewName] = React.useState('');
  const [newTile, setNewTile] = React.useState<InspectionStage | ''>('');
  const [feedback, setFeedback] = React.useState<{
    tone: 'error' | 'success';
    text: string;
  } | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState('');
  const [editTile, setEditTile] = React.useState<InspectionStage | ''>('');

  React.useEffect(() => {
    if (open) {
      setNewName('');
      setNewTile('');
      setFeedback(null);
      setEditingId(null);
    }
  }, [open]);

  if (!open) return null;

  const sortedTypes = [...inspectionTypes].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onCreateType({
      name: newName,
      dashboardTile: newTile || undefined,
    });
    if (!res.ok) {
      setFeedback({
        tone: 'error',
        text: res.error || 'Could not add inspection type.',
      });
      return;
    }
    setNewName('');
    setNewTile('');
    setFeedback({
      tone: 'success',
      text: 'Inspection type added and available immediately.',
    });
  };

  const handleSaveEdit = (id: string) => {
    const res = onUpdateType(id, {
      name: editName,
      dashboardTile: editTile || undefined,
    });
    if (!res.ok) {
      setFeedback({
        tone: 'error',
        text: res.error || 'Could not update inspection type.',
      });
      return;
    }
    setEditingId(null);
    setFeedback({
      tone: 'success',
      text: 'Inspection type updated (existing records preserved).',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="insp-type-mgr-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#111824] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2
              id="insp-type-mgr-title"
              className="text-base font-bold text-slate-100"
            >
              Inspection Type Management
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isAdmin
                ? 'Add, rename, reorder, map Dashboard 01 tiles, or deactivate inspection types'
                : 'View active inspection types and Dashboard 01 stage mappings'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close inspection type manager"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {feedback && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                feedback.tone === 'error'
                  ? 'border-red-500/40 bg-red-950/30 text-red-200'
                  : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {isAdmin && (
            <form
              onSubmit={handleAdd}
              className="rounded-xl border border-[#232E40] bg-[#0D131E] p-4"
            >
              <div className="mb-2.5 text-xs font-semibold text-slate-200">
                Add New Inspection Type
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Inspection Type Name (e.g. Lab Audit)"
                  className="sm:col-span-6 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                />
                <select
                  value={newTile}
                  onChange={(e) =>
                    setNewTile(e.target.value as InspectionStage | '')
                  }
                  className="sm:col-span-4 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">No Dashboard Tile Link</option>
                  {INSPECTION_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      Tile: {stage}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {sortedTypes.map((item, idx) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    item.active
                      ? 'border-[#232E40] bg-[#141C2B]'
                      : 'border-[#1B2230] bg-[#0D121B] opacity-65'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="min-w-[180px] flex-1 rounded-lg border border-sky-500 bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
                      />
                      <select
                        value={editTile}
                        onChange={(e) =>
                          setEditTile(e.target.value as InspectionStage | '')
                        }
                        className="rounded-lg border border-[#283549] bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="">No Dashboard Tile</option>
                        {INSPECTION_STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            Tile: {stage}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[#283549] px-3 py-1.5 text-xs text-slate-300 hover:bg-[#192334]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            #{idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-slate-100">
                            {item.name}
                          </span>
                          {item.dashboardTile && (
                            <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                              Dashboard Tile: {item.dashboardTile}
                            </span>
                          )}
                          {!item.active && (
                            <span className="rounded border border-slate-600/40 bg-slate-800/60 px-1.5 py-0.5 text-[10px] text-slate-400">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveType(item.id, 'up')}
                            className="rounded border border-[#283549] bg-[#0B0F17] p-1.5 text-slate-300 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedTypes.length - 1}
                            onClick={() => onMoveType(item.id, 'down')}
                            className="rounded border border-[#283549] bg-[#0B0F17] p-1.5 text-slate-300 hover:border-sky-500/40 hover:text-sky-300 disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditName(item.name);
                              setEditTile(item.dashboardTile || '');
                              setFeedback(null);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#283549] bg-[#0B0F17] px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-500/50 hover:text-sky-300"
                          >
                            <Edit2 className="h-3 w-3" />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleActive(item.id)}
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                              item.active
                                ? 'border-amber-500/35 bg-amber-950/20 text-amber-300 hover:bg-amber-950/40'
                                : 'border-emerald-500/35 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/40'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            <span>
                              {item.active ? 'Deactivate' : 'Activate'}
                            </span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-[#1E2736] bg-[#141C2A] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#2A374C] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#182235]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
