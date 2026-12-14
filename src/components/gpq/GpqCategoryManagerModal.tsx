import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Plus,
  Power,
  X,
} from 'lucide-react';
import {
  GpqSampleTypeCategory,
  GpqTestCategory,
} from '../../types/erp';

interface GpqCategoryManagerModalProps {
  open: boolean;
  isAdmin: boolean;
  initialTab?: 'sampleTypes' | 'testCategories';
  sampleTypes: GpqSampleTypeCategory[];
  testCategories: GpqTestCategory[];
  onClose: () => void;
  onCreateCategory: (
    kind: 'sampleTypes' | 'testCategories',
    name: string
  ) => { ok: boolean; error?: string };
  onRenameCategory: (
    kind: 'sampleTypes' | 'testCategories',
    id: string,
    newName: string
  ) => { ok: boolean; error?: string };
  onMoveCategory: (
    kind: 'sampleTypes' | 'testCategories',
    id: string,
    direction: 'up' | 'down'
  ) => void;
  onToggleCategoryActive: (
    kind: 'sampleTypes' | 'testCategories',
    id: string
  ) => void;
}

export const GpqCategoryManagerModal: React.FC<GpqCategoryManagerModalProps> = ({
  open,
  isAdmin,
  initialTab = 'sampleTypes',
  sampleTypes,
  testCategories,
  onClose,
  onCreateCategory,
  onRenameCategory,
  onMoveCategory,
  onToggleCategoryActive,
}) => {
  const [activeTab, setActiveTab] = React.useState<'sampleTypes' | 'testCategories'>(
    initialTab
  );
  const [newName, setNewName] = React.useState('');
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setNewName('');
      setEditingId(null);
      setEditingName('');
      setErrorMsg('');
    }
  }, [open, initialTab]);

  if (!open) return null;

  const items = [
    ...(activeTab === 'sampleTypes' ? sampleTypes : testCategories),
  ].sort((a, b) => a.displayOrder - b.displayOrder);

  const tabLabel =
    activeTab === 'sampleTypes' ? 'Sample Type' : 'Test Garment Category';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = onCreateCategory(activeTab, newName);
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to add category.');
      return;
    }
    setNewName('');
  };

  const handleSaveRename = (id: string) => {
    setErrorMsg('');
    const res = onRenameCategory(activeTab, id, editingName);
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to rename category.');
      return;
    }
    setEditingId(null);
    setEditingName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="GPQ Activity Category Manager"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#283549] bg-[#121926] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1E2736] bg-[#151E2E] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Admin Activity Category Settings
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Manage dynamic dropdown categories for Sample Checking and Test Garment Checking
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Close category manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 border-b border-[#1E2736] bg-[#0F1520] px-6 py-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('sampleTypes');
              setEditingId(null);
              setErrorMsg('');
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'sampleTypes'
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Sample Types ({sampleTypes.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('testCategories');
              setEditingId(null);
              setErrorMsg('');
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'testCategories'
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Test Garment Categories ({testCategories.length})
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {!isAdmin && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-200">
              View-only mode. Switch to Department Head (Admin) to add, rename, reorder, or toggle categories.
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Create Form */}
          {isAdmin && (
            <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={`New ${tabLabel} name...`}
                className="min-w-0 flex-1 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add {tabLabel}</span>
              </button>
            </form>
          )}

          {/* List */}
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#263244] bg-[#0B0F17] p-6 text-center text-xs text-slate-400">
              No {tabLabel.toLowerCase()} records configured yet. Add one above to populate the form dropdown.
            </div>
          ) : (
            <div className="divide-y divide-[#1E2736] rounded-xl border border-[#232E40] bg-[#0D131E]">
              {items.map((item, idx) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="font-mono text-xs text-slate-500 tabular-nums w-6">
                        #{idx + 1}
                      </span>
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="min-w-0 flex-1 rounded-md border border-sky-500/60 bg-[#0B0F17] px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(item.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditingName('');
                            }}
                            className="rounded-md border border-[#283549] px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <div
                            className={`truncate text-xs font-semibold ${
                              item.active ? 'text-slate-100' : 'text-slate-500 line-through'
                            }`}
                          >
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.active ? 'Active in form dropdown' : 'Inactive (historical records preserved)'}
                          </div>
                        </div>
                      )}
                    </div>

                    {isAdmin && !isEditing && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveCategory(activeTab, item.id, 'up')}
                          className="rounded-md border border-[#283549] bg-[#141C2B] p-1.5 text-slate-300 hover:border-sky-500/50 disabled:opacity-35"
                          title="Move Up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => onMoveCategory(activeTab, item.id, 'down')}
                          className="rounded-md border border-[#283549] bg-[#141C2B] p-1.5 text-slate-300 hover:border-sky-500/50 disabled:opacity-35"
                          title="Move Down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingName(item.name);
                          }}
                          className="rounded-md border border-[#283549] bg-[#141C2B] p-1.5 text-slate-300 hover:border-sky-500/50 hover:text-sky-300"
                          title="Rename"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleCategoryActive(activeTab, item.id)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium ${
                            item.active
                              ? 'border-amber-500/35 bg-amber-950/20 text-amber-300 hover:bg-amber-950/35'
                              : 'border-emerald-500/35 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/35'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{item.active ? 'Deactivate' : 'Activate'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[#1E2736] bg-[#151E2E] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#283549] bg-[#172030] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#1E2A3F]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
