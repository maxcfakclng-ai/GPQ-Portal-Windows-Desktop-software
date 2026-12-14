import { createDemoSeedDatabase } from '../data/demoSeed';
import {
  createDefaultBuyerFollowUpConfig,
  DEFAULT_FOLLOWUP_CATEGORIES,
} from '../data/followUpDefaults';
import {
  createInitialGpqSampleTypes,
  createInitialGpqTestCategories,
  createInitialMonthlyRecognitionRules,
  createInitialMonthlyScoringConfig,
} from '../data/gpqActivityDefaults';
import { DEFAULT_INSPECTION_TYPES } from '../data/inspectionDefaults';
import {
  createInitialBuyerReadinessSeed,
  DEFAULT_READINESS_TYPES,
  ensureBuyerHasLineStartedConfig,
} from '../data/readinessDefaults';
import { PortalDatabase, WorkspaceMode } from '../types/erp';
import { computeReadinessSnapshots } from '../utils/readinessEngine';

const STORAGE_KEY_REAL = 'gpq_portal_database_v1';
const STORAGE_KEY_DEMO = 'gpq_portal_demo_database_v1';
const ACTIVE_WORKSPACE_KEY = 'gpq_portal_active_workspace_v1';
const LOCAL_STORAGE_MAX_CHARS = 1_500_000;
const IDB_NAME = 'gpq_portal_idb_v1';
const IDB_STORE = 'databases';

function openStorageDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIndexedDbRecord(key: string, value: PortalDatabase): Promise<void> {
  const idb = await openStorageDb();
  if (!idb) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => {
        idb.close();
        resolve();
      };
      tx.onerror = () => {
        idb.close();
        resolve();
      };
      tx.onabort = () => {
        idb.close();
        resolve();
      };
    } catch {
      try {
        idb.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

async function readIndexedDbRecord(key: string): Promise<PortalDatabase | null> {
  const idb = await openStorageDb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const result = (req.result as PortalDatabase | undefined) || null;
        idb.close();
        resolve(result);
      };
      req.onerror = () => {
        idb.close();
        resolve(null);
      };
      tx.onabort = () => {
        idb.close();
        resolve(null);
      };
    } catch {
      try {
        idb.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });
}

async function deleteIndexedDbRecord(key: string): Promise<void> {
  const idb = await openStorageDb();
  if (!idb) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => {
        idb.close();
        resolve();
      };
      tx.onerror = () => {
        idb.close();
        resolve();
      };
      tx.onabort = () => {
        idb.close();
        resolve();
      };
    } catch {
      try {
        idb.close();
      } catch {
        // ignore
      }
      resolve();
    }
  });
}

function cacheDatabaseLocally(storageKey: string, data: PortalDatabase): void {
  // Always persist large/full payloads safely in IndexedDB (multi-hundred MB capacity)
  void writeIndexedDbRecord(storageKey, data);

  if (typeof localStorage === 'undefined') return;
  try {
    const serialized = JSON.stringify(data);
    // Keep localStorage lightweight so it never hits the ~5MB browser quota
    if (serialized.length > LOCAL_STORAGE_MAX_CHARS) {
      localStorage.removeItem(storageKey);
      return;
    }
    localStorage.setItem(storageKey, serialized);
  } catch {
    // Quota reached despite size cap: clear oversized Demo localStorage copy (IndexedDB + Server retain full data)
    try {
      localStorage.removeItem(STORAGE_KEY_DEMO);
      if (storageKey === STORAGE_KEY_REAL) {
        const serialized = JSON.stringify(data);
        if (serialized.length <= LOCAL_STORAGE_MAX_CHARS) {
          localStorage.setItem(STORAGE_KEY_REAL, serialized);
        }
      }
    } catch {
      // IndexedDB + backend JSON remain authoritative
    }
  }
}

export function getActiveWorkspaceMode(): WorkspaceMode {
  try {
    const val = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
    return val === 'DEMO' ? 'DEMO' : 'REAL';
  } catch {
    return 'REAL';
  }
}

export function setActiveWorkspaceMode(mode: WorkspaceMode): void {
  try {
    localStorage.setItem(ACTIVE_WORKSPACE_KEY, mode);
  } catch {
    try {
      localStorage.removeItem(STORAGE_KEY_DEMO);
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }
}

function getStorageKey(mode: WorkspaceMode): string {
  return mode === 'DEMO' ? STORAGE_KEY_DEMO : STORAGE_KEY_REAL;
}

function getApiWorkspaceParam(mode: WorkspaceMode): 'demo' | 'real' {
  return mode === 'DEMO' ? 'demo' : 'real';
}

export function createEmptyDemoShellDatabase(): PortalDatabase {
  const now = new Date().toISOString();
  return {
    schemaVersion: 10,
    workspaceMode: 'DEMO',
    workspaceId: 'ws-demo',
    lastSavedAt: now,
    storageFolderLabel: 'Isolated Demo Workspace (Empty)',
    orders: [],
    buyers: [],
    users: [
      {
        id: 'usr-demo-head',
        employeeId: 'GPQ-DEMO-01',
        fullName: 'Marcus Vance (Demo Admin)',
        mobile: '+880 1700-000001',
        role: 'ADMIN_HEAD',
        assignedBuyerIds: [],
        status: 'Active',
        avatarUrl: '',
        designation: 'GPQ Department Head',
        createdAt: now,
        updatedAt: now,
      },
    ],
    activities: [],
    auditLogs: [],
    followUpCategories: DEFAULT_FOLLOWUP_CATEGORIES.map((c) => ({ ...c })),
    buyerFollowUpConfigs: [],
    followUpRecords: [],
    seasonCategories: [],
    productGroupCategories: [],
    productTypeCategories: [],
    inspectionTypes: DEFAULT_INSPECTION_TYPES.map((t) => ({ ...t })),
    standaloneInspections: [],
    readinessTypes: DEFAULT_READINESS_TYPES.map((t) => ({ ...t })),
    buyerReadinessRules: [],
    readinessRuleVersions: [],
    orderReadinessEvaluations: [],
    gpqAttendanceRecords: [],
    gpqDailySubmissions: [],
    gpqActivityEntries: [],
    gpqSampleTypes: createInitialGpqSampleTypes(),
    gpqTestCategories: createInitialGpqTestCategories(),
    gpqInspectionAttempts: [],
    monthlyScoringConfig: createInitialMonthlyScoringConfig(),
    monthlyCalendarSettings: [],
    monthlyRecognitionRules: createInitialMonthlyRecognitionRules(),
    monthlyManagerReviews: [],
    monthlyPerformanceSnapshots: [],
    orderLots: [],
    productionHistoryRecords: [],
  };
}

function migrateDatabaseSchema(parsed: PortalDatabase): PortalDatabase {
  const rawCategories =
    Array.isArray(parsed.followUpCategories) && parsed.followUpCategories.length > 0
      ? parsed.followUpCategories
      : DEFAULT_FOLLOWUP_CATEGORIES.map((c) => ({ ...c }));

  const categories = rawCategories.map((c) =>
    c.id === 'cat-18-line-started' && c.name === 'Line Started'
      ? { ...c, name: 'Line Status' }
      : c
  );

  let existingConfigs = Array.isArray(parsed.buyerFollowUpConfigs)
    ? parsed.buyerFollowUpConfigs.map((cfg) =>
        cfg.categoryId === 'cat-18-line-started' && cfg.name === 'Line Started'
          ? { ...cfg, name: 'Line Status' }
          : cfg
      )
    : [];

  // Ensure every buyer has an initialized independent configuration if missing
  for (const buyer of parsed.buyers) {
    const hasBuyerConfig = existingConfigs.some((c) => c.buyerId === buyer.id);
    if (!hasBuyerConfig) {
      existingConfigs.push(...createDefaultBuyerFollowUpConfig(buyer.id, categories));
    }
  }

  const inspectionTypes =
    Array.isArray(parsed.inspectionTypes) && parsed.inspectionTypes.length > 0
      ? parsed.inspectionTypes
      : DEFAULT_INSPECTION_TYPES.map((t) => ({ ...t }));

  const readinessTypes =
    Array.isArray(parsed.readinessTypes) && parsed.readinessTypes.length > 0
      ? parsed.readinessTypes
      : DEFAULT_READINESS_TYPES.map((t) => ({ ...t }));

  let buyerReadinessRules = Array.isArray(parsed.buyerReadinessRules)
    ? parsed.buyerReadinessRules.map((rule) => ({
        ...rule,
        paths: Array.isArray(rule.paths)
          ? rule.paths.map((p) =>
              p.name === 'Path 2 — Line Started Bypass (Any Color)'
                ? { ...p, name: 'Path 2 — Line Status Bypass (Any Color)' }
                : p.name === 'Path 2 — Bypass Condition (Line Started)'
                ? { ...p, name: 'Path 2 — Bypass Condition (Line Status)' }
                : p
            )
          : [],
      }))
    : [];
  let readinessRuleVersions = Array.isArray(parsed.readinessRuleVersions)
    ? [...parsed.readinessRuleVersions]
    : [];

  // One-time schema v6 -> v7 upgrade: initialize seeded buyer rules without overwriting user-edited rules
  const priorVersion = parsed.schemaVersion || 1;
  if (priorVersion < 7 && buyerReadinessRules.length === 0) {
    if (parsed.buyers.some((b) => b.id === 'buy-nordic')) {
      existingConfigs = ensureBuyerHasLineStartedConfig(
        'buy-nordic',
        existingConfigs
      );
    }
    const seed = createInitialBuyerReadinessSeed(parsed.buyers);
    buyerReadinessRules = seed.rules;
    readinessRuleVersions = seed.versions;
  }

  const followUpRecords = Array.isArray(parsed.followUpRecords)
    ? parsed.followUpRecords.map((r) => ({
        ...r,
        destinations: Array.isArray(r.destinations) ? r.destinations : [],
        history: Array.isArray(r.history) ? r.history : [],
      }))
    : [];

  const orderReadinessEvaluations = computeReadinessSnapshots(
    parsed.orders,
    parsed.buyers,
    readinessTypes,
    buyerReadinessRules,
    existingConfigs,
    followUpRecords
  );

  const gpqSampleTypes = Array.isArray(parsed.gpqSampleTypes)
    ? parsed.gpqSampleTypes
    : createInitialGpqSampleTypes();

  const gpqTestCategories = Array.isArray(parsed.gpqTestCategories)
    ? parsed.gpqTestCategories
    : createInitialGpqTestCategories();

  return {
    ...parsed,
    schemaVersion: Math.max(10, priorVersion),
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    followUpCategories: categories,
    buyerFollowUpConfigs: existingConfigs,
    followUpRecords,
    seasonCategories: Array.isArray(parsed.seasonCategories)
      ? parsed.seasonCategories
      : [],
    productGroupCategories: Array.isArray(parsed.productGroupCategories)
      ? parsed.productGroupCategories
      : [],
    productTypeCategories: Array.isArray(parsed.productTypeCategories)
      ? parsed.productTypeCategories
      : [],
    inspectionTypes,
    standaloneInspections: Array.isArray(parsed.standaloneInspections)
      ? parsed.standaloneInspections
      : [],
    readinessTypes,
    buyerReadinessRules,
    readinessRuleVersions,
    orderReadinessEvaluations,
    gpqAttendanceRecords: Array.isArray(parsed.gpqAttendanceRecords)
      ? parsed.gpqAttendanceRecords
      : [],
    gpqDailySubmissions: Array.isArray(parsed.gpqDailySubmissions)
      ? parsed.gpqDailySubmissions
      : [],
    gpqActivityEntries: Array.isArray(parsed.gpqActivityEntries)
      ? parsed.gpqActivityEntries
      : [],
    gpqSampleTypes,
    gpqTestCategories,
    gpqInspectionAttempts: Array.isArray(parsed.gpqInspectionAttempts)
      ? parsed.gpqInspectionAttempts
      : [],
    monthlyScoringConfig:
      parsed.monthlyScoringConfig &&
      typeof parsed.monthlyScoringConfig === 'object' &&
      Array.isArray(parsed.monthlyScoringConfig.criteria)
        ? parsed.monthlyScoringConfig
        : createInitialMonthlyScoringConfig(),
    monthlyCalendarSettings: Array.isArray(parsed.monthlyCalendarSettings)
      ? parsed.monthlyCalendarSettings
      : [],
    monthlyRecognitionRules:
      Array.isArray(parsed.monthlyRecognitionRules) &&
      parsed.monthlyRecognitionRules.length > 0
        ? parsed.monthlyRecognitionRules
        : createInitialMonthlyRecognitionRules(),
    monthlyManagerReviews: Array.isArray(parsed.monthlyManagerReviews)
      ? parsed.monthlyManagerReviews
      : [],
    monthlyPerformanceSnapshots: Array.isArray(parsed.monthlyPerformanceSnapshots)
      ? parsed.monthlyPerformanceSnapshots
      : [],
    orderLots: Array.isArray(parsed.orderLots)
      ? parsed.orderLots.map((lot) => ({
          ...lot,
          lotStatus: lot.lotStatus || 'ACTIVE',
          history: Array.isArray(lot.history) ? lot.history : [],
        }))
      : [],
    productionHistoryRecords: Array.isArray(parsed.productionHistoryRecords)
      ? parsed.productionHistoryRecords
      : [],
  };
}

// Optional File System Access handle stored in memory for desktop/Chromium local folder sync
let designatedDirHandle: FileSystemDirectoryHandle | null = null;

export function loadDatabase(
  mode: WorkspaceMode = getActiveWorkspaceMode()
): PortalDatabase {
  const storageKey = getStorageKey(mode);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      if (mode === 'DEMO') {
        return createEmptyDemoShellDatabase();
      }
      const seed = createDemoSeedDatabase();
      const taggedReal: PortalDatabase = {
        ...seed,
        workspaceMode: 'REAL',
        workspaceId: 'ws-real',
      };
      saveDatabase(taggedReal, 'REAL');
      return taggedReal;
    }
    const parsed = JSON.parse(raw) as PortalDatabase;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.orders) ||
      !Array.isArray(parsed.buyers) ||
      !Array.isArray(parsed.users)
    ) {
      if (mode === 'DEMO') {
        return createEmptyDemoShellDatabase();
      }
      const seed = createDemoSeedDatabase();
      const taggedReal: PortalDatabase = {
        ...seed,
        workspaceMode: 'REAL',
        workspaceId: 'ws-real',
      };
      saveDatabase(taggedReal, 'REAL');
      return taggedReal;
    }
    const migrated = migrateDatabaseSchema(parsed);
    return {
      ...migrated,
      workspaceMode: mode,
      workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
    };
  } catch {
    if (mode === 'DEMO') {
      return createEmptyDemoShellDatabase();
    }
    return {
      ...createDemoSeedDatabase(),
      workspaceMode: 'REAL',
      workspaceId: 'ws-real',
    };
  }
}

export async function loadDatabaseFromIndexedDb(
  mode: WorkspaceMode = getActiveWorkspaceMode()
): Promise<PortalDatabase | null> {
  const storageKey = getStorageKey(mode);
  const record = await readIndexedDbRecord(storageKey);
  if (
    !record ||
    typeof record !== 'object' ||
    !Array.isArray(record.orders) ||
    !Array.isArray(record.buyers) ||
    !Array.isArray(record.users)
  ) {
    return null;
  }
  const migrated = migrateDatabaseSchema(record);
  return {
    ...migrated,
    workspaceMode: mode,
    workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
  };
}

export function saveDatabase(
  db: PortalDatabase,
  mode: WorkspaceMode = db.workspaceMode || getActiveWorkspaceMode()
): PortalDatabase {
  const storageKey = getStorageKey(mode);
  const updated: PortalDatabase = {
    ...db,
    workspaceMode: mode,
    workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
    lastSavedAt: new Date().toISOString(),
  };
  cacheDatabaseLocally(storageKey, updated);
  // Persist to workspace-partitioned central backend JSON database asynchronously
  void syncDatabaseToServer(updated, mode);
  // Local computer directory backups belong exclusively to REAL workspace
  if (mode === 'REAL' && designatedDirHandle) {
    void writeSnapshotToDesignatedFolder(designatedDirHandle, updated);
  }
  return updated;
}

export async function fetchServerDatabase(
  mode: WorkspaceMode = getActiveWorkspaceMode()
): Promise<{
  exists: boolean;
  data?: PortalDatabase;
}> {
  const storageKey = getStorageKey(mode);
  const wsParam = getApiWorkspaceParam(mode);
  try {
    const res = await fetch(`/api/database?workspace=${wsParam}`);
    if (!res.ok) return { exists: false };
    const json = (await res.json()) as {
      exists?: boolean;
      data?: PortalDatabase;
    };
    if (json.exists && json.data) {
      const migrated = migrateDatabaseSchema(json.data);
      const tagged: PortalDatabase = {
        ...migrated,
        workspaceMode: mode,
        workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
      };
      cacheDatabaseLocally(storageKey, tagged);
      return { exists: true, data: tagged };
    }
    return { exists: false };
  } catch {
    return { exists: false };
  }
}

export async function syncDatabaseToServer(
  db: PortalDatabase,
  mode: WorkspaceMode = db.workspaceMode || getActiveWorkspaceMode()
): Promise<{ ok: boolean; error?: string }> {
  const wsParam = getApiWorkspaceParam(mode);
  const payload: PortalDatabase = {
    ...db,
    workspaceMode: mode,
    workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
  };
  try {
    const res = await fetch(`/api/database?workspace=${wsParam}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        error: errJson.error || `Server returned status ${res.status}`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error syncing database.',
    };
  }
}

export async function resetDemoWorkspaceStore(): Promise<{
  ok: boolean;
  emptyShell: PortalDatabase;
  error?: string;
}> {
  try {
    localStorage.removeItem(STORAGE_KEY_DEMO);
  } catch {
    // ignore storage errors
  }
  await deleteIndexedDbRecord(STORAGE_KEY_DEMO);
  const emptyShell = createEmptyDemoShellDatabase();
  try {
    const res = await fetch('/api/demo/database', { method: 'DELETE' });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        emptyShell,
        error: errJson.error || `Failed to reset server demo DB (${res.status}).`,
      };
    }
    return { ok: true, emptyShell };
  } catch (err) {
    return {
      ok: false,
      emptyShell,
      error: err instanceof Error ? err.message : 'Network error resetting demo database.',
    };
  }
}

export function hasLocalDemoData(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEMO);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<PortalDatabase>;
    return Array.isArray(parsed.orders) && parsed.orders.length > 0;
  } catch {
    return false;
  }
}

export async function commitGpqSubmissionToServer(params: {
  nextDb: PortalDatabase;
  submissionId: string;
  gpqUserId: string;
  activityDate: string;
  submissionStatus: string;
  mode?: WorkspaceMode;
}): Promise<{ ok: boolean; data?: PortalDatabase; error?: string }> {
  const mode = params.mode || params.nextDb.workspaceMode || getActiveWorkspaceMode();
  const storageKey = getStorageKey(mode);
  const wsParam = getApiWorkspaceParam(mode);
  const stampedNextDb: PortalDatabase = {
    ...params.nextDb,
    workspaceMode: mode,
    workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
  };
  try {
    const res = await fetch(`/api/gpq-daily-submissions?workspace=${wsParam}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nextDb: stampedNextDb,
        submissionId: params.submissionId,
        gpqUserId: params.gpqUserId,
        activityDate: params.activityDate,
        submissionStatus: params.submissionStatus,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: PortalDatabase;
      error?: string;
    };
    if (!res.ok || !json.ok || !json.data) {
      return {
        ok: false,
        error: json.error || `Server rejected submission (HTTP ${res.status}).`,
      };
    }
    const migrated = migrateDatabaseSchema(json.data);
    const tagged: PortalDatabase = {
      ...migrated,
      workspaceMode: mode,
      workspaceId: mode === 'DEMO' ? 'ws-demo' : 'ws-real',
    };
    cacheDatabaseLocally(storageKey, tagged);
    if (mode === 'REAL' && designatedDirHandle) {
      void writeSnapshotToDesignatedFolder(designatedDirHandle, tagged);
    }
    return { ok: true, data: tagged };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Server connection failed: ${err.message}`
          : 'Unable to reach central GPQ server.',
    };
  }
}

async function writeSnapshotToDesignatedFolder(
  dirHandle: FileSystemDirectoryHandle,
  db: PortalDatabase
): Promise<void> {
  try {
    const fileHandle = await dirHandle.getFileHandle('gpq-portal-data.json', {
      create: true,
    });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(db, null, 2));
    await writable.close();
  } catch (err) {
    console.warn('Local folder auto-sync skipped:', err);
  }
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function designateLocalFolder(
  currentDb: PortalDatabase
): Promise<{ ok: boolean; folderName?: string; error?: string }> {
  if (!supportsDirectoryPicker()) {
    return {
      ok: false,
      error:
        'Direct folder binding requires Chromium/Edge desktop or Electron shell. Use Download Backup (.json) for portable local storage.',
    };
  }
  try {
    const picker = (
      window as unknown as {
        showDirectoryPicker: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle>;
      }
    ).showDirectoryPicker;
    const handle = await picker({ mode: 'readwrite' });
    designatedDirHandle = handle;
    await writeSnapshotToDesignatedFolder(handle, currentDb);
    return { ok: true, folderName: handle.name };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Folder selection cancelled.' };
    }
    return {
      ok: false,
      error: 'Unable to bind local folder in embedded frame. Use Download Backup (.json).',
    };
  }
}

export function downloadBackupFile(db: PortalDatabase): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `gpq-portal-backup-${dateStamp}.json`;
  const payload = JSON.stringify(db, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return fileName;
}

export function validateBackupPayload(rawText: string): {
  valid: boolean;
  data?: PortalDatabase;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<PortalDatabase>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.schemaVersion !== 'number' ||
      !Array.isArray(parsed.orders) ||
      !Array.isArray(parsed.buyers) ||
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.activities)
    ) {
      return {
        valid: false,
        error: 'Invalid backup structure: missing required GPQ Portal collections.',
      };
    }
    const migrated = migrateDatabaseSchema({
      schemaVersion: parsed.schemaVersion,
      lastSavedAt: new Date().toISOString(),
      storageFolderLabel: parsed.storageFolderLabel || 'Restored Backup',
      orders: parsed.orders,
      buyers: parsed.buyers,
      users: parsed.users,
      activities: parsed.activities,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      followUpCategories: Array.isArray(parsed.followUpCategories)
        ? parsed.followUpCategories
        : [],
      buyerFollowUpConfigs: Array.isArray(parsed.buyerFollowUpConfigs)
        ? parsed.buyerFollowUpConfigs
        : [],
      followUpRecords: Array.isArray(parsed.followUpRecords)
        ? parsed.followUpRecords
        : [],
      seasonCategories: Array.isArray(parsed.seasonCategories)
        ? parsed.seasonCategories
        : [],
      productGroupCategories: Array.isArray(parsed.productGroupCategories)
        ? parsed.productGroupCategories
        : [],
      productTypeCategories: Array.isArray(parsed.productTypeCategories)
        ? parsed.productTypeCategories
        : [],
      inspectionTypes: Array.isArray(parsed.inspectionTypes)
        ? parsed.inspectionTypes
        : [],
      standaloneInspections: Array.isArray(parsed.standaloneInspections)
        ? parsed.standaloneInspections
        : [],
      readinessTypes: Array.isArray(parsed.readinessTypes)
        ? parsed.readinessTypes
        : [],
      buyerReadinessRules: Array.isArray(parsed.buyerReadinessRules)
        ? parsed.buyerReadinessRules
        : [],
      readinessRuleVersions: Array.isArray(parsed.readinessRuleVersions)
        ? parsed.readinessRuleVersions
        : [],
      orderReadinessEvaluations: Array.isArray(parsed.orderReadinessEvaluations)
        ? parsed.orderReadinessEvaluations
        : [],
      gpqAttendanceRecords: Array.isArray(parsed.gpqAttendanceRecords)
        ? parsed.gpqAttendanceRecords
        : [],
      gpqDailySubmissions: Array.isArray(parsed.gpqDailySubmissions)
        ? parsed.gpqDailySubmissions
        : [],
      gpqActivityEntries: Array.isArray(parsed.gpqActivityEntries)
        ? parsed.gpqActivityEntries
        : [],
      gpqSampleTypes: Array.isArray(parsed.gpqSampleTypes)
        ? parsed.gpqSampleTypes
        : createInitialGpqSampleTypes(),
      gpqTestCategories: Array.isArray(parsed.gpqTestCategories)
        ? parsed.gpqTestCategories
        : createInitialGpqTestCategories(),
      gpqInspectionAttempts: Array.isArray(parsed.gpqInspectionAttempts)
        ? parsed.gpqInspectionAttempts
        : [],
      monthlyScoringConfig:
        parsed.monthlyScoringConfig &&
        typeof parsed.monthlyScoringConfig === 'object'
          ? parsed.monthlyScoringConfig
          : createInitialMonthlyScoringConfig(),
      monthlyCalendarSettings: Array.isArray(parsed.monthlyCalendarSettings)
        ? parsed.monthlyCalendarSettings
        : [],
      monthlyRecognitionRules: Array.isArray(parsed.monthlyRecognitionRules)
        ? parsed.monthlyRecognitionRules
        : createInitialMonthlyRecognitionRules(),
      monthlyManagerReviews: Array.isArray(parsed.monthlyManagerReviews)
        ? parsed.monthlyManagerReviews
        : [],
      monthlyPerformanceSnapshots: Array.isArray(parsed.monthlyPerformanceSnapshots)
        ? parsed.monthlyPerformanceSnapshots
        : [],
      orderLots: Array.isArray(parsed.orderLots) ? parsed.orderLots : [],
      productionHistoryRecords: Array.isArray(parsed.productionHistoryRecords)
        ? parsed.productionHistoryRecords
        : [],
    });
    return {
      valid: true,
      data: migrated,
    };
  } catch {
    return {
      valid: false,
      error: 'Backup file is not valid JSON.',
    };
  }
}

export interface DesktopStorageInfo {
  ok: boolean;
  isDesktopMode: boolean;
  storageRoot: string;
  databaseDir: string;
  backupsDir: string;
  uploadsDir: string;
  logsDir: string;
  settingsDir: string;
  realDbBytes: number;
  demoDbBytes: number;
  rollingBackupsCount: number;
  uploadedFilesCount: number;
  recentLogs: string[];
  appVersion?: string;
}

export interface BackupInspectionSummary {
  valid: boolean;
  format?: string;
  exportedAt?: string;
  sourceDir?: string;
  rawBundle?: unknown;
  legacyData?: PortalDatabase;
  summary?: {
    real: { present: boolean; orders: number; buyers: number; users: number };
    demo: { present: boolean; orders: number; buyers: number; users: number };
    uploadFilesCount: number;
  };
  error?: string;
}

export function isDesktopShell(): boolean {
  return typeof window !== 'undefined' && Boolean(window.gpqDesktop?.isElectron);
}

export async function fetchDesktopDiagnostics(): Promise<DesktopStorageInfo | null> {
  try {
    const res = await fetch('/api/desktop/info');
    if (!res.ok) return null;
    const json = (await res.json()) as DesktopStorageInfo;
    if (!json?.ok) return null;
    if (isDesktopShell() && window.gpqDesktop) {
      const appInfo = await window.gpqDesktop.getAppInfo().catch(() => null);
      if (appInfo) {
        return { ...json, appVersion: appInfo.appVersion };
      }
    }
    return json;
  } catch {
    return null;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadAssetFile(
  file: File,
  kind: 'artwork' | 'documents' = 'artwork'
): Promise<{
  ok: boolean;
  url?: string;
  persistedToDisk?: boolean;
  error?: string;
}> {
  try {
    const dataUrl = await readFileAsDataUrl(file);
    try {
      const res = await fetch(`/api/uploads/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          dataUrl,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (res.ok && json.ok && json.url) {
        return { ok: true, url: json.url, persistedToDisk: true };
      }
      // If backend explicitly rejected (e.g. invalid file type / >20MB), report error cleanly
      if (res.status === 400 && json.error) {
        return { ok: false, error: json.error };
      }
    } catch {
      // Offline browser fallback uses inline Data URL so user work is never lost
    }
    return { ok: true, url: dataUrl, persistedToDisk: false };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to read uploaded file.',
    };
  }
}

export async function downloadFullBackupBundle(
  fallbackDb: PortalDatabase,
  includeDemo = true
): Promise<{ fileName: string; includesUploads: boolean }> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  try {
    const res = await fetch(
      `/api/backup/bundle?includeDemo=${includeDemo ? 'true' : 'false'}`
    );
    if (res.ok) {
      const bundle = await res.json();
      const fileName = `gpq-portal-full-backup-${dateStamp}.json`;
      const payload = JSON.stringify(bundle, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return { fileName, includesUploads: true };
    }
  } catch {
    // Fall back to direct single-workspace JSON download
  }
  const fileName = downloadBackupFile(fallbackDb);
  return { fileName, includesUploads: false };
}

export async function exportBackupToDesktopFolder(includeDemo = true): Promise<{
  ok: boolean;
  canceled?: boolean;
  backupFolderPath?: string;
  folderName?: string;
  error?: string;
}> {
  if (!isDesktopShell() || !window.gpqDesktop) {
    return {
      ok: false,
      error: 'Folder backup export requires the GPQ - Portal Windows Desktop app.',
    };
  }
  try {
    const picked = await window.gpqDesktop.selectBackupExportFolder();
    if (picked.canceled || !picked.folderPath) {
      return { ok: false, canceled: true };
    }
    const res = await fetch('/api/backup/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetDir: picked.folderPath, includeDemo }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      backupFolderPath?: string;
      folderName?: string;
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error || `Backup export failed (${res.status}).`,
      };
    }
    return {
      ok: true,
      backupFolderPath: json.backupFolderPath,
      folderName: json.folderName,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to export backup folder.',
    };
  }
}

export async function inspectDesktopBackupFolder(): Promise<
  BackupInspectionSummary & { canceled?: boolean }
> {
  if (!isDesktopShell() || !window.gpqDesktop) {
    return {
      valid: false,
      error: 'Folder restore requires the GPQ - Portal Windows Desktop app.',
    };
  }
  try {
    const picked = await window.gpqDesktop.selectBackupRestoreFolder();
    if (picked.canceled || !picked.folderPath) {
      return { valid: false, canceled: true };
    }
    const res = await fetch('/api/backup/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceDir: picked.folderPath }),
    });
    const json = (await res.json().catch(() => ({}))) as BackupInspectionSummary;
    if (!res.ok || !json.valid) {
      return {
        valid: false,
        error: json.error || 'Selected folder is not a valid GPQ Portal backup.',
      };
    }
    return { ...json, sourceDir: picked.folderPath };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Failed to inspect backup folder.',
    };
  }
}

export async function inspectBackupJsonText(
  rawText: string
): Promise<BackupInspectionSummary> {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    try {
      const res = await fetch('/api/backup/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundle: parsed }),
      });
      const json = (await res.json().catch(() => ({}))) as BackupInspectionSummary;
      if (res.ok && json.valid) {
        return { ...json, rawBundle: parsed };
      }
      if (res.status === 400 && json.error) {
        return { valid: false, error: json.error };
      }
    } catch {
      // Fallback to client-side validator if backend offline
    }
    const legacy = validateBackupPayload(rawText);
    if (!legacy.valid || !legacy.data) {
      return { valid: false, error: legacy.error || 'Invalid backup file.' };
    }
    return {
      valid: true,
      format: 'legacy-single-db',
      exportedAt: legacy.data.lastSavedAt,
      rawBundle: parsed,
      legacyData: legacy.data,
      summary: {
        real: {
          present: true,
          orders: legacy.data.orders.length,
          buyers: legacy.data.buyers.length,
          users: legacy.data.users.length,
        },
        demo: { present: false, orders: 0, buyers: 0, users: 0 },
        uploadFilesCount: 0,
      },
    };
  } catch {
    return { valid: false, error: 'Backup file is not valid JSON.' };
  }
}

export async function executeValidatedBackupRestore(params: {
  sourceDir?: string;
  rawBundle?: unknown;
  targetWorkspace: WorkspaceMode;
}): Promise<{
  ok: boolean;
  safetyBackupPath?: string;
  restoredUploads?: number;
  realDatabase?: PortalDatabase;
  demoDatabase?: PortalDatabase;
  error?: string;
}> {
  const wsParam = getApiWorkspaceParam(params.targetWorkspace);
  try {
    const res = await fetch('/api/backup/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceDir: params.sourceDir,
        bundle: params.rawBundle,
        targetWorkspace: wsParam,
        confirm: true,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      safetyBackupPath?: string;
      restoredUploads?: number;
      realDatabase?: PortalDatabase;
      demoDatabase?: PortalDatabase;
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error || `Restore failed (${res.status}).`,
      };
    }

    let realMigrated: PortalDatabase | undefined;
    let demoMigrated: PortalDatabase | undefined;

    if (json.realDatabase) {
      realMigrated = {
        ...migrateDatabaseSchema(json.realDatabase),
        workspaceMode: 'REAL',
        workspaceId: 'ws-real',
      };
      cacheDatabaseLocally(STORAGE_KEY_REAL, realMigrated);
    }
    if (json.demoDatabase) {
      demoMigrated = {
        ...migrateDatabaseSchema(json.demoDatabase),
        workspaceMode: 'DEMO',
        workspaceId: 'ws-demo',
      };
      cacheDatabaseLocally(STORAGE_KEY_DEMO, demoMigrated);
    }

    return {
      ok: true,
      safetyBackupPath: json.safetyBackupPath,
      restoredUploads: json.restoredUploads || 0,
      realDatabase: realMigrated,
      demoDatabase: demoMigrated,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error restoring backup.',
    };
  }
}

