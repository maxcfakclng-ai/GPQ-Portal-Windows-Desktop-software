import React from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FolderOpen,
  FolderSync,
  HardDrive,
  History,
  ImagePlus,
  Plus,
  RefreshCw,
  Shield,
  Upload,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  DesktopStorageInfo,
  fetchDesktopDiagnostics,
  isDesktopShell,
  uploadAssetFile,
} from '../../services/storageAdapter';
import {
  AccountStatus,
  AuditLogEntry,
  Buyer,
  DemoValidationReport,
  GpqUser,
  PortalDatabase,
  UserRole,
  WorkspaceMode,
} from '../../types/erp';
import { DemoDataManagementPanel } from '../admin/DemoDataManagementPanel';
import { SafeImage } from '../common/SafeImage';

interface UserProfileViewProps {
  users: GpqUser[];
  buyers: Buyer[];
  activeUser: GpqUser;
  auditLogs: AuditLogEntry[];
  storageFolderLabel: string;
  lastSavedAt: string;
  workspaceMode: WorkspaceMode;
  demoDbSnapshot: PortalDatabase | null;
  demoExists: boolean;
  demoValidationReport: DemoValidationReport | null;
  demoBusy: boolean;
  onEnterDemoMode: () => void;
  onReturnToRealMode: () => void;
  onGenerateDemoData: () => void;
  onRegenerateDemoData: () => void;
  onValidateDemoData: () => void;
  onResetDemoData: () => void;
  onSwitchUser: (userId: string) => void;
  onSaveUser: (user: GpqUser, isNew: boolean) => void;
  onToggleUserStatus: (user: GpqUser) => void;
  onDesignateLocalFolder: () => Promise<void>;
  onDownloadBackup: () => Promise<void> | void;
  onRestoreBackupFile: (file: File) => void;
  onExportDesktopBackupFolder: () => Promise<void>;
  onRestoreDesktopBackupFolder: () => Promise<void>;
  onClearDemoData: () => void;
  onRestoreDemoSeed: () => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  users,
  buyers,
  activeUser,
  auditLogs,
  storageFolderLabel,
  lastSavedAt,
  workspaceMode,
  demoDbSnapshot,
  demoExists,
  demoValidationReport,
  demoBusy,
  onEnterDemoMode,
  onReturnToRealMode,
  onGenerateDemoData,
  onRegenerateDemoData,
  onValidateDemoData,
  onResetDemoData,
  onSwitchUser,
  onSaveUser,
  onToggleUserStatus,
  onDesignateLocalFolder,
  onDownloadBackup,
  onRestoreBackupFile,
  onExportDesktopBackupFolder,
  onRestoreDesktopBackupFolder,
  onClearDemoData,
  onRestoreDemoSeed,
}) => {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<GpqUser | null>(null);

  const [fullName, setFullName] = React.useState('');
  const [employeeId, setEmployeeId] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [designation, setDesignation] = React.useState('');
  const [role, setRole] = React.useState<UserRole>('GPQ_MEMBER');
  const [status, setStatus] = React.useState<AccountStatus>('Active');
  const [assignedBuyerIds, setAssignedBuyerIds] = React.useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = React.useState('');
  const [formError, setFormError] = React.useState('');
  const [desktopInfo, setDesktopInfo] = React.useState<DesktopStorageInfo | null>(null);
  const runningDesktop = isDesktopShell();

  const refreshDiagnostics = React.useCallback(async () => {
    const info = await fetchDesktopDiagnostics();
    if (info) setDesktopInfo(info);
  }, []);

  React.useEffect(() => {
    void refreshDiagnostics();
  }, [lastSavedAt, refreshDiagnostics]);

  const isAdmin = activeUser.role === 'ADMIN_HEAD';
  const buyerMap = React.useMemo(
    () => new Map(buyers.map((b) => [b.id, b])),
    [buyers]
  );

  const openCreateModal = () => {
    setEditingUser(null);
    setFullName('');
    setEmployeeId('');
    setMobile('');
    setDesignation('GPQ Quality Executive');
    setRole('GPQ_MEMBER');
    setStatus('Active');
    setAssignedBuyerIds([]);
    setAvatarUrl('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (user: GpqUser) => {
    setEditingUser(user);
    setFullName(user.fullName);
    setEmployeeId(user.employeeId);
    setMobile(user.mobile);
    setDesignation(user.designation);
    setRole(user.role);
    setStatus(user.status);
    setAssignedBuyerIds(user.assignedBuyerIds);
    setAvatarUrl(user.avatarUrl);
    setFormError('');
    setModalOpen(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploaded = await uploadAssetFile(file, 'artwork');
    if (uploaded.ok && uploaded.url) {
      setAvatarUrl(uploaded.url);
    } else if (uploaded.error) {
      setFormError(uploaded.error);
    }
  };

  const toggleBuyerAssign = (buyerId: string) => {
    setAssignedBuyerIds((prev) =>
      prev.includes(buyerId)
        ? prev.filter((id) => id !== buyerId)
        : [...prev, buyerId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !employeeId.trim() || !mobile.trim()) {
      setFormError('Full Name, Employee ID, and Mobile Number are required.');
      return;
    }
    const dupId = users.find(
      (u) =>
        u.employeeId.toLowerCase() === employeeId.trim().toLowerCase() &&
        u.id !== editingUser?.id
    );
    if (dupId) {
      setFormError(`Employee ID "${employeeId.trim()}" is already registered.`);
      return;
    }

    const now = new Date().toISOString();
    const payload: GpqUser = {
      id: editingUser?.id || `usr-${Date.now()}`,
      fullName: fullName.trim(),
      employeeId: employeeId.trim().toUpperCase(),
      mobile: mobile.trim(),
      designation: designation.trim() || 'GPQ Team Member',
      role,
      status,
      assignedBuyerIds,
      avatarUrl,
      createdAt: editingUser?.createdAt || now,
      updatedAt: now,
    };

    onSaveUser(payload, !editingUser);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-100">
            User Profiles, RBAC & Data Recovery
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Manage GPQ team credentials, buyer assignments, local storage folder, and backups
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Create GPQ Profile</span>
          </button>
        )}
      </div>

      {/* GPQ User Directory */}
      <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2736] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              GPQ Team Accounts ({users.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {isAdmin
                ? 'Department Head privileges active: create, edit, assign buyers, and deactivate accounts.'
                : 'GPQ Member view: switch to Department Head in the header to manage accounts.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {users.map((user) => {
            const isCurrent = user.id === activeUser.id;
            return (
              <div
                key={user.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-sky-500/45 bg-sky-500/5'
                    : 'border-[#1E2736] bg-[#0D131E]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {user.avatarUrl ? (
                      <SafeImage
                        src={user.avatarUrl}
                        alt={user.fullName}
                        className="h-12 w-12 rounded-lg object-cover border border-[#283549]"
                        fallback={
                          <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#283549] bg-[#162032] font-semibold text-sm text-sky-300">
                            {user.fullName
                              .split(' ')
                              .map((p) => p[0])
                              .join('')
                              .slice(0, 2)}
                          </div>
                        }
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#283549] bg-[#162032] font-semibold text-sm text-sky-300">
                        {user.fullName
                          .split(' ')
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)}
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          {user.fullName}
                        </span>
                        {isCurrent && (
                          <span className="font-mono text-[10px] font-semibold text-sky-400">
                            · ACTIVE SESSION
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {user.designation} ·{' '}
                        <span className="font-mono text-slate-300">
                          {user.employeeId}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {user.mobile}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                        user.status === 'Active'
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {user.status === 'Active' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <UserX className="h-3.5 w-3.5" />
                      )}
                      {user.status}
                    </span>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {user.role === 'ADMIN_HEAD' ? 'Admin / Head' : 'GPQ Member'}
                    </div>
                  </div>
                </div>

                {/* Assigned Buyers */}
                <div className="mt-3 border-t border-[#1E2736] pt-3 text-xs">
                  <span className="text-slate-400">Assigned Buyers: </span>
                  <span className="text-slate-200">
                    {user.assignedBuyerIds.length === 0
                      ? 'None'
                      : user.assignedBuyerIds
                          .map((bid) => buyerMap.get(bid)?.buyerName || bid)
                          .join(', ')}
                  </span>
                </div>

                {/* Actions */}
                <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
                  {!isCurrent && user.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => onSwitchUser(user.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#131A26] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                    >
                      <UserCheck className="h-3 w-3" />
                      <span>Switch Session</span>
                    </button>
                  )}

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(user)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#283549] bg-[#131A26] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-300"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>

                      {user.id !== activeUser.id && (
                        <button
                          type="button"
                          onClick={() => onToggleUserStatus(user)}
                          className="rounded-lg border border-[#283549] bg-[#131A26] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-amber-500/40 hover:text-amber-300"
                        >
                          {user.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Admin-Only Demo Data Management (200+ Orders & 2+ Months Sandbox) */}
      {isAdmin && (
        <DemoDataManagementPanel
          workspaceMode={workspaceMode}
          demoDb={demoDbSnapshot}
          demoExists={demoExists}
          validationReport={demoValidationReport}
          isBusy={demoBusy}
          onEnterDemoMode={onEnterDemoMode}
          onReturnToRealMode={onReturnToRealMode}
          onGenerateDemoData={onGenerateDemoData}
          onRegenerateDemoData={onRegenerateDemoData}
          onValidateDemoData={onValidateDemoData}
          onResetDemoData={onResetDemoData}
        />
      )}

      {/* Centralized Data Storage, Local Folder & Backup / Recovery */}
      <section className="rounded-xl border border-[#232E40] bg-[#131A26] p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4 border-b border-[#1E2736] pb-3">
          <div className="flex items-start gap-3">
            <HardDrive className="mt-0.5 h-5 w-5 text-sky-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Centralized Data Storage, Local Folder & Recovery ({workspaceMode} Workspace)
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Current Store: <span className="text-slate-200">{storageFolderLabel}</span> ·
                Last Auto-Save:{' '}
                <span className="font-mono text-slate-300">
                  {new Date(lastSavedAt).toLocaleString()}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-400">
            <Shield className="h-3.5 w-3.5" />
            <span>Auto-Save Protected</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {runningDesktop && (
            <>
              <button
                type="button"
                onClick={() => void onExportDesktopBackupFolder()}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <FolderSync className="h-4 w-4" />
                <span>Export Full Backup Folder</span>
              </button>

              <button
                type="button"
                onClick={() => void onRestoreDesktopBackupFolder()}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/45 bg-emerald-950/20 px-4 py-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-950/40"
              >
                <FolderOpen className="h-4 w-4" />
                <span>Restore From Backup Folder</span>
              </button>
            </>
          )}

          {!runningDesktop && workspaceMode === 'REAL' && (
            <button
              type="button"
              onClick={() => void onDesignateLocalFolder()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#2C3A50] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-300"
            >
              <FolderOpen className="h-4 w-4 text-sky-400" />
              <span>Designate Local Computer Folder</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void onDownloadBackup()}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              runningDesktop
                ? 'border border-[#2C3A50] bg-[#0D131E] text-slate-200 hover:border-sky-500/50 hover:text-sky-300'
                : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
            }`}
          >
            <Download className="h-4 w-4" />
            <span>Download Full Backup (.json)</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#2C3A50] bg-[#0D131E] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-emerald-500/50 hover:text-emerald-300">
            <Upload className="h-4 w-4 text-emerald-400" />
            <span>Restore From Backup (.json)</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onRestoreBackupFile(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>

          {isAdmin && workspaceMode === 'REAL' && (
            <>
              <button
                type="button"
                onClick={onClearDemoData}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-950/20 px-3.5 py-2 text-xs font-medium text-amber-300 hover:bg-amber-950/35"
              >
                <span>Clear Legacy Seed Records</span>
              </button>

              <button
                type="button"
                onClick={onRestoreDemoSeed}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#283549] bg-[#0D131E] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-slate-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reload Starter Seed</span>
              </button>
            </>
          )}
        </div>

        {desktopInfo && (
          <div className="mt-4 rounded-lg border border-[#1E2736] bg-[#0D131E] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium text-slate-200">
                Permanent Local Storage Vault ({desktopInfo.isDesktopMode ? 'Windows Desktop UserData' : 'Local Server Data'})
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                <span>Rolling Backups: {desktopInfo.rollingBackupsCount}</span>
                <span>·</span>
                <span>Uploaded Files: {desktopInfo.uploadedFilesCount}</span>
              </div>
            </div>
            <div className="mt-1.5 break-all font-mono text-[11px] text-slate-400">
              Location: <span className="text-slate-200">{desktopInfo.storageRoot}</span>
            </div>
            {runningDesktop && window.gpqDesktop && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void window.gpqDesktop?.openDataFolder('storageRoot')}
                  className="rounded-md border border-[#283549] bg-[#131A26] px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                >
                  Open Data Folder
                </button>
                <button
                  type="button"
                  onClick={() => void window.gpqDesktop?.openDataFolder('backups')}
                  className="rounded-md border border-[#283549] bg-[#131A26] px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                >
                  Open Safety Backups
                </button>
                <button
                  type="button"
                  onClick={() => void window.gpqDesktop?.openDataFolder('logs')}
                  className="rounded-md border border-[#283549] bg-[#131A26] px-2.5 py-1 text-[11px] text-slate-300 hover:border-sky-500/40 hover:text-sky-300"
                >
                  Open Logs
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Traceable Audit Log */}
      <section className="overflow-hidden rounded-xl border border-[#232E40] bg-[#131A26]">
        <div className="flex items-center gap-2 border-b border-[#232E40] bg-[#161F2E] px-5 py-3.5">
          <History className="h-4 w-4 text-slate-300" />
          <h3 className="text-sm font-semibold text-slate-100">
            Modification & Recovery Audit Log
          </h3>
        </div>

        <div className="max-h-72 overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#232E40] bg-[#0F1520] text-slate-300">
                <th className="border-r border-[#1E2736] px-4 py-2 font-semibold whitespace-nowrap">
                  Timestamp
                </th>
                <th className="border-r border-[#1E2736] px-4 py-2 font-semibold whitespace-nowrap">
                  Operator
                </th>
                <th className="border-r border-[#1E2736] px-4 py-2 font-semibold whitespace-nowrap">
                  Action
                </th>
                <th className="border-r border-[#1E2736] px-4 py-2 font-semibold whitespace-nowrap">
                  Target
                </th>
                <th className="px-4 py-2 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2736]">
              {auditLogs.slice(0, 30).map((log) => (
                <tr key={log.id} className="hover:bg-[#182131]">
                  <td className="border-r border-[#1E2736] px-4 py-2 font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2 text-slate-200 whitespace-nowrap">
                    {log.actorName}
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2 font-mono text-[11px] font-semibold whitespace-nowrap">
                    <span
                      className={
                        log.action === 'DELETE' || log.action === 'ARCHIVE'
                          ? 'text-red-400'
                          : log.action === 'CREATE'
                          ? 'text-emerald-400'
                          : log.action === 'RESTORE' || log.action === 'BACKUP'
                          ? 'text-sky-400'
                          : 'text-amber-400'
                      }
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="border-r border-[#1E2736] px-4 py-2 font-mono text-slate-300 whitespace-nowrap">
                    {log.entityType}: {log.entityLabel}
                  </td>
                  <td className="px-4 py-2 text-slate-400">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create / Edit GPQ User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-[#283549] bg-[#121926] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E2736] pb-3">
              <h3 className="text-base font-semibold text-slate-100">
                {editingUser
                  ? `Edit GPQ Profile · ${editingUser.employeeId}`
                  : 'Create GPQ Profile'}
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

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Employee ID Number *
                </label>
                <input
                  type="text"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="e.g. GPQ-1088"
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Mobile Number *
                </label>
                <input
                  type="text"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Designation
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="GPQ_MEMBER">GPQ Team Member</option>
                  <option value="ADMIN_HEAD">Administrator / Department Head</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Account Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AccountStatus)}
                  className="w-full rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Assigned Buyer(s)
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#283549] bg-[#0B0F17] p-2.5">
                  {buyers.map((b) => (
                    <label
                      key={b.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={assignedBuyerIds.includes(b.id)}
                        onChange={() => toggleBuyerAssign(b.id)}
                        className="h-3.5 w-3.5 accent-sky-500"
                      />
                      <span className="truncate">{b.buyerName}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#283549] bg-[#0B0F17] px-3 py-2 text-xs text-slate-300 hover:border-sky-500/40">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{avatarUrl ? 'Change Profile Picture' : 'Upload Profile Picture'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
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
                Save GPQ Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
