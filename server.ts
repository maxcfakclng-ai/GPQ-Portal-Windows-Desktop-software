import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';

export type WorkspaceKind = 'real' | 'demo';

export interface StartServerOptions {
  host?: string;
  port?: number;
  dataDir?: string;
  distDir?: string;
  isDesktopMode?: boolean;
  enableViteMiddleware?: boolean;
  appVersion?: string;
}

export interface RunningServerHandle {
  app: express.Express;
  server: http.Server;
  host: string;
  port: number;
  url: string;
  storageRoot: string;
  databaseDir: string;
  uploadsDir: string;
  logsDir: string;
  settingsDir: string;
  close: () => Promise<void>;
}

interface WorkspacePaths {
  kind: WorkspaceKind;
  dbFile: string;
  tmpFile: string;
  bakFile: string;
}

interface StorageLayout {
  isDesktopMode: boolean;
  storageRoot: string;
  databaseDir: string;
  backupsDir: string;
  uploadsDir: string;
  artworkDir: string;
  documentsDir: string;
  logsDir: string;
  settingsDir: string;
  settingsFile: string;
  real: WorkspacePaths;
  demo: WorkspacePaths;
}

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB per uploaded file
const MAX_ROLLING_BACKUPS = 15;
const ROLLING_BACKUP_INTERVAL_MS = 5 * 60 * 1000;

const ALLOWED_ARTWORK_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const ALLOWED_DOCUMENT_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
  '.txt',
  '.csv',
  '.xlsx',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
};

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function resolveModuleDir(): string {
  try {
    if (typeof __dirname === 'string' && __dirname.length > 0) {
      return __dirname;
    }
  } catch {
    // ESM runtime
  }
  if (process.argv[1] && /server\.(ts|js|mjs|cjs)$/i.test(process.argv[1])) {
    return path.dirname(path.resolve(process.argv[1]));
  }
  return process.cwd();
}

function buildStorageLayout(options: StartServerOptions): StorageLayout {
  const baseModuleDir = resolveModuleDir();
  const isDesktopMode = Boolean(options.isDesktopMode);
  const storageRoot = options.dataDir
    ? path.resolve(options.dataDir)
    : path.resolve(baseModuleDir, 'data');

  // In Desktop mode, isolate databases inside `<userData>/database/`;
  // in Web/Dev mode without custom dataDir, preserve `./data/gpq-portal-db.json` path compatibility.
  const databaseDir =
    isDesktopMode || options.dataDir
      ? path.join(storageRoot, 'database')
      : storageRoot;

  const backupsDir = path.join(databaseDir, 'backups');
  const uploadsDir = path.join(storageRoot, 'uploads');
  const artworkDir = path.join(uploadsDir, 'artwork');
  const documentsDir = path.join(uploadsDir, 'documents');
  const logsDir = path.join(storageRoot, 'logs');
  const settingsDir = path.join(storageRoot, 'settings');
  const settingsFile = path.join(settingsDir, 'desktop-settings.json');

  return {
    isDesktopMode,
    storageRoot,
    databaseDir,
    backupsDir,
    uploadsDir,
    artworkDir,
    documentsDir,
    logsDir,
    settingsDir,
    settingsFile,
    real: {
      kind: 'real',
      dbFile: path.join(databaseDir, 'gpq-portal-db.json'),
      tmpFile: path.join(databaseDir, 'gpq-portal-db.json.tmp'),
      bakFile: path.join(databaseDir, 'gpq-portal-db.json.bak'),
    },
    demo: {
      kind: 'demo',
      dbFile: path.join(databaseDir, 'gpq-portal-demo-db.json'),
      tmpFile: path.join(databaseDir, 'gpq-portal-demo-db.json.tmp'),
      bakFile: path.join(databaseDir, 'gpq-portal-demo-db.json.bak'),
    },
  };
}

function ensureStorageDirectories(layout: StorageLayout): void {
  const dirs = [
    layout.storageRoot,
    layout.databaseDir,
    layout.backupsDir,
    layout.uploadsDir,
    layout.artworkDir,
    layout.documentsDir,
    layout.logsDir,
    layout.settingsDir,
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // Safe non-destructive migration if an earlier flat file existed at <storageRoot>/gpq-portal-db.json
  if (layout.databaseDir !== layout.storageRoot) {
    const legacyReal = path.join(layout.storageRoot, 'gpq-portal-db.json');
    if (fs.existsSync(legacyReal) && !fs.existsSync(layout.real.dbFile)) {
      fs.copyFileSync(legacyReal, layout.real.dbFile);
    }
    const legacyDemo = path.join(layout.storageRoot, 'gpq-portal-demo-db.json');
    if (fs.existsSync(legacyDemo) && !fs.existsSync(layout.demo.dbFile)) {
      fs.copyFileSync(legacyDemo, layout.demo.dbFile);
    }
  }
}

function formatFsError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code || '');
    if (code === 'ENOSPC') {
      return 'Insufficient disk space while saving GPQ Portal data. Free disk space and retry.';
    }
    if (code === 'EACCES' || code === 'EPERM') {
      return 'Permission denied while accessing the GPQ Portal storage directory.';
    }
    if (code === 'ENOENT') {
      return 'Target file or directory could not be found.';
    }
  }
  return err instanceof Error ? err.message : fallback;
}

function createServerLogger(layout: StorageLayout) {
  const getLogFilePath = () => {
    const day = new Date().toISOString().slice(0, 10);
    return path.join(layout.logsDir, `gpq-backend-${day}.log`);
  };

  const writeLine = (level: 'INFO' | 'WARN' | 'ERROR', message: string) => {
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    try {
      ensureStorageDirectories(layout);
      fs.appendFileSync(getLogFilePath(), line, 'utf-8');
    } catch {
      // Do not crash on log write failures
    }
    if (level === 'ERROR') {
      console.error(line.trim());
    } else if (level === 'WARN') {
      console.warn(line.trim());
    }
  };

  return {
    info: (msg: string) => writeLine('INFO', msg),
    warn: (msg: string) => writeLine('WARN', msg),
    error: (msg: string) => writeLine('ERROR', msg),
    readRecentLogs: (limitLines = 80): string[] => {
      try {
        const logFile = getLogFilePath();
        if (!fs.existsSync(logFile)) return [];
        const lines = fs
          .readFileSync(logFile, 'utf-8')
          .split(/\r?\n/)
          .filter(Boolean);
        return lines.slice(-limitLines);
      } catch {
        return [];
      }
    },
  };
}

function resolveWorkspacePaths(
  layout: StorageLayout,
  rawWorkspace: unknown
): WorkspacePaths {
  const token = String(rawWorkspace || '').trim().toLowerCase();
  if (token === 'demo') return layout.demo;
  return layout.real;
}

function readDatabaseFromDisk(
  layout: StorageLayout,
  paths: WorkspacePaths
): Record<string, unknown> | null {
  ensureStorageDirectories(layout);
  if (!fs.existsSync(paths.dbFile)) {
    return null;
  }
  const raw = fs.readFileSync(paths.dbFile, 'utf-8');
  if (!raw.trim()) return null;
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') return null;
  return parsed;
}

function formatTimestampForPath(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function pruneAutoBackups(backupsDir: string): void {
  try {
    const entries = fs
      .readdirSync(backupsDir)
      .filter((name) => name.startsWith('auto-real-') && name.endsWith('.json'))
      .sort();
    while (entries.length > MAX_ROLLING_BACKUPS) {
      const oldest = entries.shift();
      if (oldest) {
        fs.unlinkSync(path.join(backupsDir, oldest));
      }
    }
  } catch {
    // Non-fatal cleanup error
  }
}

let lastAutoBackupTs = 0;

function writeDatabaseAtomically(
  layout: StorageLayout,
  payload: Record<string, unknown>,
  paths: WorkspacePaths,
  options?: { forceSnapshot?: boolean }
): void {
  ensureStorageDirectories(layout);
  const serialized = JSON.stringify(payload, null, 2);

  if (fs.existsSync(paths.dbFile)) {
    fs.copyFileSync(paths.dbFile, paths.bakFile);
  }

  try {
    fs.writeFileSync(paths.tmpFile, serialized, 'utf-8');
    fs.renameSync(paths.tmpFile, paths.dbFile);
  } catch (err) {
    if (fs.existsSync(paths.tmpFile)) {
      try {
        fs.unlinkSync(paths.tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
    if (fs.existsSync(paths.bakFile) && !fs.existsSync(paths.dbFile)) {
      fs.copyFileSync(paths.bakFile, paths.dbFile);
    }
    throw err;
  }

  // Maintain rolling safety snapshots exclusively for REAL workspace writes
  if (paths.kind === 'real') {
    const nowMs = Date.now();
    if (options?.forceSnapshot || nowMs - lastAutoBackupTs >= ROLLING_BACKUP_INTERVAL_MS) {
      lastAutoBackupTs = nowMs;
      try {
        const snapName = `auto-real-${formatTimestampForPath()}.json`;
        fs.writeFileSync(path.join(layout.backupsDir, snapName), serialized, 'utf-8');
        pruneAutoBackups(layout.backupsDir);
      } catch {
        // Do not fail primary save if optional rolling backup write fails
      }
    }
  }
}

function deleteDemoDatabaseFromDisk(layout: StorageLayout): void {
  ensureStorageDirectories(layout);
  for (const file of [layout.demo.dbFile, layout.demo.tmpFile, layout.demo.bakFile]) {
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
}

function validateDbStructure(candidate: unknown): candidate is Record<string, unknown> {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return false;
  }
  const rec = candidate as Record<string, unknown>;
  return (
    Array.isArray(rec.orders) &&
    Array.isArray(rec.buyers) &&
    Array.isArray(rec.users)
  );
}

function isConfinedWithin(targetPath: string, rootDir: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedRoot = path.resolve(rootDir);
  return (
    resolvedTarget === resolvedRoot ||
    resolvedTarget.startsWith(resolvedRoot + path.sep)
  );
}

function sanitizeUploadFileName(rawName: string): string {
  const base = path.basename(rawName || 'upload').replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^_+/, '').slice(0, 64);
  return trimmed || 'file';
}

function parseUploadBody(body: {
  fileName?: string;
  dataUrl?: string;
  base64?: string;
  mimeType?: string;
}): { buffer: Buffer; ext: string; mimeType: string } {
  let rawBase64 = typeof body.base64 === 'string' ? body.base64.trim() : '';
  let detectedMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';

  if (typeof body.dataUrl === 'string' && body.dataUrl.trim()) {
    const match = /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/s.exec(body.dataUrl.trim());
    if (!match) {
      throw new Error('Invalid image or file data payload.');
    }
    detectedMime = match[1].toLowerCase();
    rawBase64 = match[2];
  }

  if (!rawBase64) {
    throw new Error('Empty file payload received.');
  }

  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Decoded upload file is empty.');
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Uploaded file exceeds the 20 MB limit.');
  }

  const rawExt = path.extname(body.fileName || '').toLowerCase();
  const ext = MIME_TO_EXT[detectedMime] || rawExt;
  if (!ext) {
    throw new Error('Unsupported or missing file extension.');
  }

  return {
    buffer,
    ext,
    mimeType: detectedMime || EXT_TO_MIME[ext] || 'application/octet-stream',
  };
}

function listFilesRecursive(baseDir: string, currentDir = baseDir): string[] {
  if (!fs.existsSync(currentDir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (!isConfinedWithin(full, baseDir)) continue;
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(baseDir, full));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, full).split(path.sep).join('/'));
    }
  }
  return results;
}

function copyDirContentsSafely(srcDir: string, destDir: string): number {
  if (!fs.existsSync(srcDir)) return 0;
  fs.mkdirSync(destDir, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (!isConfinedWithin(srcPath, srcDir) || !isConfinedWithin(destPath, destDir)) {
      continue;
    }
    if (entry.isDirectory()) {
      count += copyDirContentsSafely(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      count += 1;
    }
  }
  return count;
}

function createSafetySnapshot(layout: StorageLayout, reason: string): string {
  ensureStorageDirectories(layout);
  const stamp = formatTimestampForPath();
  const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 32) || 'safety';
  const snapDir = path.join(layout.backupsDir, `${safeReason}-${stamp}`);
  fs.mkdirSync(snapDir, { recursive: true });

  const dbOutDir = path.join(snapDir, 'database');
  fs.mkdirSync(dbOutDir, { recursive: true });
  if (fs.existsSync(layout.real.dbFile)) {
    fs.copyFileSync(layout.real.dbFile, path.join(dbOutDir, 'gpq-portal-db.json'));
  }
  if (fs.existsSync(layout.demo.dbFile)) {
    fs.copyFileSync(layout.demo.dbFile, path.join(dbOutDir, 'gpq-portal-demo-db.json'));
  }
  copyDirContentsSafely(layout.uploadsDir, path.join(snapDir, 'uploads'));
  copyDirContentsSafely(layout.settingsDir, path.join(snapDir, 'settings'));

  return snapDir;
}

function validateBackupFolder(sourceDir: string): {
  valid: boolean;
  error?: string;
  realDb?: Record<string, unknown> | null;
  demoDb?: Record<string, unknown> | null;
  uploadsDir?: string;
  settingsDir?: string;
  manifest?: Record<string, unknown> | null;
  uploadCount: number;
  exportedAt?: string;
} {
  const resolved = path.resolve(sourceDir);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return { valid: false, error: 'Selected backup path is not a readable folder.', uploadCount: 0 };
  }

  const dbDirCandidate = path.join(resolved, 'database');
  const realCandidate = fs.existsSync(path.join(dbDirCandidate, 'gpq-portal-db.json'))
    ? path.join(dbDirCandidate, 'gpq-portal-db.json')
    : fs.existsSync(path.join(resolved, 'gpq-portal-db.json'))
    ? path.join(resolved, 'gpq-portal-db.json')
    : null;

  const demoCandidate = fs.existsSync(path.join(dbDirCandidate, 'gpq-portal-demo-db.json'))
    ? path.join(dbDirCandidate, 'gpq-portal-demo-db.json')
    : fs.existsSync(path.join(resolved, 'gpq-portal-demo-db.json'))
    ? path.join(resolved, 'gpq-portal-demo-db.json')
    : null;

  let realDb: Record<string, unknown> | null = null;
  let demoDb: Record<string, unknown> | null = null;

  if (realCandidate) {
    if (!isConfinedWithin(realCandidate, resolved)) {
      return { valid: false, error: 'Invalid backup folder layout.', uploadCount: 0 };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(realCandidate, 'utf-8')) as unknown;
      if (!validateDbStructure(parsed)) {
        return {
          valid: false,
          error: 'Backup REAL database is missing required orders/buyers/users collections.',
          uploadCount: 0,
        };
      }
      realDb = parsed;
    } catch {
      return { valid: false, error: 'Backup REAL database JSON is corrupted.', uploadCount: 0 };
    }
  }

  if (demoCandidate) {
    if (!isConfinedWithin(demoCandidate, resolved)) {
      return { valid: false, error: 'Invalid backup folder layout.', uploadCount: 0 };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(demoCandidate, 'utf-8')) as unknown;
      if (!validateDbStructure(parsed)) {
        return {
          valid: false,
          error: 'Backup DEMO database is missing required orders/buyers/users collections.',
          uploadCount: 0,
        };
      }
      demoDb = parsed;
    } catch {
      return { valid: false, error: 'Backup DEMO database JSON is corrupted.', uploadCount: 0 };
    }
  }

  if (!realDb && !demoDb) {
    return {
      valid: false,
      error:
        'Selected folder does not contain a valid GPQ Portal database (gpq-portal-db.json or gpq-portal-demo-db.json).',
      uploadCount: 0,
    };
  }

  const uploadsDir = path.join(resolved, 'uploads');
  const uploadCount = fs.existsSync(uploadsDir) ? listFilesRecursive(uploadsDir).length : 0;
  const settingsDir = path.join(resolved, 'settings');
  let manifest: Record<string, unknown> | null = null;
  const manifestPath = path.join(resolved, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as Record<string, unknown>;
    } catch {
      manifest = null;
    }
  }

  return {
    valid: true,
    realDb,
    demoDb,
    uploadsDir: fs.existsSync(uploadsDir) ? uploadsDir : undefined,
    settingsDir: fs.existsSync(settingsDir) ? settingsDir : undefined,
    manifest,
    uploadCount,
    exportedAt: typeof manifest?.exportedAt === 'string' ? manifest.exportedAt : undefined,
  };
}

function summarizeDb(db: Record<string, unknown> | null | undefined) {
  if (!db) {
    return { present: false, orders: 0, buyers: 0, users: 0 };
  }
  return {
    present: true,
    orders: Array.isArray(db.orders) ? db.orders.length : 0,
    buyers: Array.isArray(db.buyers) ? db.buyers.length : 0,
    users: Array.isArray(db.users) ? db.users.length : 0,
  };
}

function validateBackupBundle(bundle: unknown): {
  valid: boolean;
  format: 'full-bundle-v2' | 'legacy-single-db' | 'invalid';
  error?: string;
  realDb?: Record<string, unknown> | null;
  demoDb?: Record<string, unknown> | null;
  legacyDb?: Record<string, unknown> | null;
  uploads: Array<{ relativePath: string; base64: string }>;
  settings?: Record<string, unknown> | null;
  exportedAt?: string;
} {
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) {
    return {
      valid: false,
      format: 'invalid',
      error: 'Backup payload must be a JSON object.',
      uploads: [],
    };
  }

  const rec = bundle as Record<string, unknown>;

  if (rec.format === 'gpq-portal-full-backup-v2') {
    const realDb = rec.realDatabase ?? null;
    const demoDb = rec.demoDatabase ?? null;

    if (realDb !== null && !validateDbStructure(realDb)) {
      return {
        valid: false,
        format: 'invalid',
        error: 'Full backup bundle contains an invalid REAL database snapshot.',
        uploads: [],
      };
    }
    if (demoDb !== null && !validateDbStructure(demoDb)) {
      return {
        valid: false,
        format: 'invalid',
        error: 'Full backup bundle contains an invalid DEMO database snapshot.',
        uploads: [],
      };
    }
    if (!realDb && !demoDb) {
      return {
        valid: false,
        format: 'invalid',
        error: 'Full backup bundle contains neither REAL nor DEMO database.',
        uploads: [],
      };
    }

    const uploads: Array<{ relativePath: string; base64: string }> = [];
    if (Array.isArray(rec.uploads)) {
      for (const item of rec.uploads) {
        if (!item || typeof item !== 'object') continue;
        const rel = String((item as Record<string, unknown>).relativePath || '')
          .replace(/\\/g, '/')
          .replace(/^\/+/, '');
        const b64 = String((item as Record<string, unknown>).base64 || '');
        if (!rel || !b64 || rel.includes('..')) continue;
        if (!rel.startsWith('artwork/') && !rel.startsWith('documents/')) continue;
        uploads.push({ relativePath: rel, base64: b64 });
      }
    }

    const manifest =
      rec.manifest && typeof rec.manifest === 'object'
        ? (rec.manifest as Record<string, unknown>)
        : null;

    return {
      valid: true,
      format: 'full-bundle-v2',
      realDb: realDb as Record<string, unknown> | null,
      demoDb: demoDb as Record<string, unknown> | null,
      uploads,
      settings:
        rec.settings && typeof rec.settings === 'object'
          ? (rec.settings as Record<string, unknown>)
          : null,
      exportedAt: typeof manifest?.exportedAt === 'string' ? manifest.exportedAt : undefined,
    };
  }

  if (validateDbStructure(rec)) {
    return {
      valid: true,
      format: 'legacy-single-db',
      legacyDb: rec,
      uploads: [],
      exportedAt: typeof rec.lastSavedAt === 'string' ? rec.lastSavedAt : undefined,
    };
  }

  return {
    valid: false,
    format: 'invalid',
    error: 'Invalid backup structure: missing required GPQ Portal collections.',
    uploads: [],
  };
}

function resolveListenTarget(options: StartServerOptions): { port: number; host: string } {
  const args = process.argv.slice(2);
  let cliPort: number | undefined;
  let cliHost: string | undefined;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if ((arg === '--port' || arg === '-p') && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isFinite(parsed) && parsed >= 0) cliPort = parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed >= 0) cliPort = parsed;
    } else if ((arg === '--host' || arg === '-H') && args[i + 1]) {
      cliHost = args[i + 1];
    } else if (arg.startsWith('--host=')) {
      cliHost = arg.slice('--host='.length);
    }
  }

  const envPort = Number(process.env.PORT);
  const defaultPort = options.isDesktopMode ? 0 : 3000;
  const port =
    typeof options.port === 'number'
      ? options.port
      : typeof cliPort === 'number'
      ? cliPort
      : Number.isFinite(envPort) && envPort > 0
      ? envPort
      : defaultPort;

  const host =
    options.host ||
    cliHost ||
    process.env.HOST ||
    (options.isDesktopMode ? '127.0.0.1' : '0.0.0.0');

  return { port, host };
}

export async function startServer(
  options: StartServerOptions = {}
): Promise<RunningServerHandle> {
  const layout = buildStorageLayout(options);
  ensureStorageDirectories(layout);
  const logger = createServerLogger(layout);

  const app = express();
  const { port: requestedPort, host: requestedHost } = resolveListenTarget(options);
  const useVite =
    typeof options.enableViteMiddleware === 'boolean'
      ? options.enableViteMiddleware
      : !options.isDesktopMode && process.env.NODE_ENV !== 'production';

  app.use(express.json({ limit: '60mb' }));

  // Serve persisted uploaded artwork & documents safely
  app.use(
    '/uploads',
    express.static(layout.uploadsDir, {
      dotfiles: 'deny',
      fallthrough: true,
      maxAge: '1h',
    })
  );
  app.use('/uploads', (req, res) => {
    logger.warn(`Missing uploaded file requested: /uploads${req.path}`);
    res.status(404).json({
      ok: false,
      error: 'Uploaded artwork or document file was not found on disk.',
    });
  });

  // -------------------------------------------------------------------------
  // Core GPQ Portal API Endpoints (Preserved 100% Backward Compatible)
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    try {
      const dbExists = fs.existsSync(layout.real.dbFile);
      const demoDbExists = fs.existsSync(layout.demo.dbFile);
      res.json({
        ok: true,
        dbExists,
        demoDbExists,
        mode: layout.isDesktopMode ? 'desktop' : 'web',
        storageRoot: layout.storageRoot,
        databaseDir: layout.databaseDir,
        uploadsDir: layout.uploadsDir,
        logsDir: layout.logsDir,
        appVersion: options.appVersion || '1.0.0',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: formatFsError(err, 'Health check failed.'),
      });
    }
  });

  app.get('/api/database', (req, res) => {
    try {
      const wsPaths = resolveWorkspacePaths(layout, req.query.workspace);
      const data = readDatabaseFromDisk(layout, wsPaths);
      if (!data) {
        res.json({ exists: false, workspace: wsPaths.kind });
        return;
      }
      res.json({ exists: true, workspace: wsPaths.kind, data });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to read database.');
      logger.error(`GET /api/database failed: ${msg}`);
      res.status(500).json({ exists: false, error: msg });
    }
  });

  app.put('/api/database', (req, res) => {
    try {
      const wsPaths = resolveWorkspacePaths(layout, req.query.workspace);
      const nextDb = req.body as unknown;
      if (!validateDbStructure(nextDb)) {
        res.status(400).json({
          ok: false,
          error: 'Invalid database payload: missing required GPQ Portal collections.',
        });
        return;
      }
      const rec = nextDb as Record<string, unknown>;
      if (wsPaths.kind === 'real' && rec.workspaceMode === 'DEMO') {
        res.status(400).json({
          ok: false,
          error: 'Isolation error: DEMO workspace payload cannot be written to REAL database.',
        });
        return;
      }
      writeDatabaseAtomically(layout, nextDb, wsPaths);
      res.json({ ok: true, workspace: wsPaths.kind, data: nextDb });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to persist database.');
      logger.error(`PUT /api/database failed: ${msg}`);
      res.status(500).json({ ok: false, error: msg });
    }
  });

  app.delete('/api/demo/database', (_req, res) => {
    try {
      deleteDemoDatabaseFromDisk(layout);
      logger.info('Deleted isolated DEMO workspace database from disk.');
      res.json({ ok: true, workspace: 'demo' });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to reset demo database.');
      logger.error(`DELETE /api/demo/database failed: ${msg}`);
      res.status(500).json({ ok: false, error: msg });
    }
  });

  app.post('/api/gpq-daily-submissions', (req, res) => {
    try {
      const wsPaths = resolveWorkspacePaths(layout, req.query.workspace);
      const body = req.body as {
        nextDb?: unknown;
        submissionId?: string;
        gpqUserId?: string;
        activityDate?: string;
        submissionStatus?: string;
      };

      if (!validateDbStructure(body?.nextDb)) {
        res.status(400).json({
          ok: false,
          error: 'Transactional payload rejected: invalid database state.',
        });
        return;
      }

      const dbObj = body.nextDb as Record<string, unknown>;
      if (wsPaths.kind === 'real' && dbObj.workspaceMode === 'DEMO') {
        res.status(400).json({
          ok: false,
          error: 'Isolation error: DEMO activity submission cannot write to REAL database.',
        });
        return;
      }

      const submissions = Array.isArray(dbObj.gpqDailySubmissions)
        ? (dbObj.gpqDailySubmissions as Array<Record<string, unknown>>)
        : [];
      const attendance = Array.isArray(dbObj.gpqAttendanceRecords)
        ? (dbObj.gpqAttendanceRecords as Array<Record<string, unknown>>)
        : [];

      const seenAttendance = new Set<string>();
      for (const att of attendance) {
        const key = `${String(att.gpqUserId)}::${String(att.activityDate)}`;
        if (seenAttendance.has(key)) {
          res.status(400).json({
            ok: false,
            error: `Duplicate attendance record detected for ${String(
              att.gpqMemberName || att.gpqUserId
            )} on ${String(att.activityDate)}. Transaction rolled back.`,
          });
          return;
        }
        seenAttendance.add(key);
      }

      if (
        body.submissionId &&
        !submissions.some((s) => s.id === body.submissionId)
      ) {
        res.status(400).json({
          ok: false,
          error: 'Submitted activity record missing from transaction snapshot.',
        });
        return;
      }

      writeDatabaseAtomically(layout, dbObj, wsPaths);
      res.json({
        ok: true,
        workspace: wsPaths.kind,
        submissionId: body.submissionId,
        data: dbObj,
      });
    } catch (err) {
      const msg = formatFsError(err, 'Database transaction failed and rolled back.');
      logger.error(`POST /api/gpq-daily-submissions failed: ${msg}`);
      res.status(500).json({
        ok: false,
        error: `Database write failed and rolled back: ${msg}`,
      });
    }
  });

  // -------------------------------------------------------------------------
  // Persistent File Uploads (Artwork / Avatars / Documents)
  // -------------------------------------------------------------------------
  app.post('/api/uploads/check', (req, res) => {
    try {
      const paths = Array.isArray(req.body?.paths) ? (req.body.paths as unknown[]) : [];
      const missing: string[] = [];
      for (const raw of paths) {
        const val = String(raw || '').trim();
        if (!val.startsWith('/uploads/')) continue;
        const rel = val.slice('/uploads/'.length);
        const resolved = path.resolve(layout.uploadsDir, rel);
        if (!isConfinedWithin(resolved, layout.uploadsDir) || !fs.existsSync(resolved)) {
          missing.push(val);
        }
      }
      res.json({ ok: true, missing });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: formatFsError(err, 'Failed to check upload files.'),
      });
    }
  });

  app.post('/api/uploads/:kind', (req, res) => {
    try {
      const kind = String(req.params.kind || '').toLowerCase();
      if (kind !== 'artwork' && kind !== 'documents') {
        res.status(400).json({ ok: false, error: 'Invalid upload category.' });
        return;
      }

      const body = (req.body || {}) as {
        fileName?: string;
        dataUrl?: string;
        base64?: string;
        mimeType?: string;
      };
      const { buffer, ext, mimeType } = parseUploadBody(body);
      const allowedExts = kind === 'artwork' ? ALLOWED_ARTWORK_EXTS : ALLOWED_DOCUMENT_EXTS;
      if (!allowedExts.has(ext)) {
        res.status(400).json({
          ok: false,
          error: `Unsupported file type "${ext}" for ${kind} upload.`,
        });
        return;
      }

      const targetDir = kind === 'artwork' ? layout.artworkDir : layout.documentsDir;
      ensureStorageDirectories(layout);

      const safeStem = sanitizeUploadFileName(
        path.basename(body.fileName || 'asset', path.extname(body.fileName || ''))
      );
      const uniqueToken = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const finalName = `${uniqueToken}-${safeStem}${ext}`;
      const targetPath = path.resolve(targetDir, finalName);

      if (!isConfinedWithin(targetPath, targetDir)) {
        res.status(400).json({ ok: false, error: 'Unsafe upload path rejected.' });
        return;
      }

      fs.writeFileSync(targetPath, buffer);
      const url = `/uploads/${kind}/${finalName}`;
      logger.info(`Saved uploaded ${kind} file: ${url} (${buffer.length} bytes)`);

      res.json({
        ok: true,
        url,
        relativePath: `${kind}/${finalName}`,
        fileName: finalName,
        mimeType,
        sizeBytes: buffer.length,
      });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to store uploaded file.');
      logger.error(`POST /api/uploads/${req.params.kind} failed: ${msg}`);
      res.status(400).json({ ok: false, error: msg });
    }
  });

  // -------------------------------------------------------------------------
  // Full Backup Export, Validation & Safe Restore (REAL + DEMO + Uploads + Settings)
  // -------------------------------------------------------------------------
  app.get('/api/backup/bundle', (req, res) => {
    try {
      ensureStorageDirectories(layout);
      const includeDemo = String(req.query.includeDemo ?? 'true').toLowerCase() !== 'false';
      const realDatabase = readDatabaseFromDisk(layout, layout.real);
      const demoDatabase = includeDemo ? readDatabaseFromDisk(layout, layout.demo) : null;

      let settings: Record<string, unknown> | null = null;
      if (fs.existsSync(layout.settingsFile)) {
        try {
          settings = JSON.parse(fs.readFileSync(layout.settingsFile, 'utf-8')) as Record<
            string,
            unknown
          >;
        } catch {
          settings = null;
        }
      }

      const uploadFiles = listFilesRecursive(layout.uploadsDir);
      const uploads = uploadFiles.map((rel) => {
        const full = path.resolve(layout.uploadsDir, rel);
        const ext = path.extname(rel).toLowerCase();
        return {
          relativePath: rel,
          mimeType: EXT_TO_MIME[ext] || 'application/octet-stream',
          base64: fs.readFileSync(full).toString('base64'),
        };
      });

      const exportedAt = new Date().toISOString();
      const manifest = {
        exportedAt,
        appVersion: options.appVersion || '1.0.0',
        includesReal: Boolean(realDatabase),
        includesDemo: Boolean(demoDatabase),
        realSummary: summarizeDb(realDatabase),
        demoSummary: summarizeDb(demoDatabase),
        uploadFilesCount: uploads.length,
      };

      res.json({
        format: 'gpq-portal-full-backup-v2',
        manifest,
        realDatabase,
        demoDatabase,
        settings,
        uploads,
      });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to export backup bundle.');
      logger.error(`GET /api/backup/bundle failed: ${msg}`);
      res.status(500).json({ ok: false, error: msg });
    }
  });

  app.post('/api/backup/export', (req, res) => {
    try {
      ensureStorageDirectories(layout);
      const targetDir = String(req.body?.targetDir || '').trim();
      const includeDemo = req.body?.includeDemo !== false;

      if (!targetDir) {
        res.status(400).json({ ok: false, error: 'Target backup folder path is required.' });
        return;
      }

      const resolvedTarget = path.resolve(targetDir);
      if (!fs.existsSync(resolvedTarget) || !fs.statSync(resolvedTarget).isDirectory()) {
        res.status(400).json({
          ok: false,
          error: 'Selected destination is not a valid folder.',
        });
        return;
      }

      const folderName = `GPQ-Portal-Backup-${formatTimestampForPath()}`;
      const backupFolderPath = path.join(resolvedTarget, folderName);
      fs.mkdirSync(backupFolderPath, { recursive: true });

      const dbOutDir = path.join(backupFolderPath, 'database');
      fs.mkdirSync(dbOutDir, { recursive: true });

      const realDb = readDatabaseFromDisk(layout, layout.real);
      const demoDb = includeDemo ? readDatabaseFromDisk(layout, layout.demo) : null;

      if (realDb) {
        fs.writeFileSync(
          path.join(dbOutDir, 'gpq-portal-db.json'),
          JSON.stringify(realDb, null, 2),
          'utf-8'
        );
      }
      if (demoDb) {
        fs.writeFileSync(
          path.join(dbOutDir, 'gpq-portal-demo-db.json'),
          JSON.stringify(demoDb, null, 2),
          'utf-8'
        );
      }

      const uploadCount = copyDirContentsSafely(
        layout.uploadsDir,
        path.join(backupFolderPath, 'uploads')
      );
      copyDirContentsSafely(
        layout.settingsDir,
        path.join(backupFolderPath, 'settings')
      );

      const manifest = {
        format: 'gpq-portal-folder-backup-v2',
        exportedAt: new Date().toISOString(),
        appVersion: options.appVersion || '1.0.0',
        includesReal: Boolean(realDb),
        includesDemo: Boolean(demoDb),
        realSummary: summarizeDb(realDb),
        demoSummary: summarizeDb(demoDb),
        uploadFilesCount: uploadCount,
      };
      fs.writeFileSync(
        path.join(backupFolderPath, 'manifest.json'),
        JSON.stringify(manifest, null, 2),
        'utf-8'
      );

      logger.info(`Exported full backup folder to ${backupFolderPath}`);
      res.json({
        ok: true,
        backupFolderPath,
        folderName,
        manifest,
      });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to export backup folder.');
      logger.error(`POST /api/backup/export failed: ${msg}`);
      res.status(500).json({ ok: false, error: msg });
    }
  });

  app.post('/api/backup/validate', (req, res) => {
    try {
      const sourceDir = typeof req.body?.sourceDir === 'string' ? req.body.sourceDir.trim() : '';
      if (sourceDir) {
        const folderCheck = validateBackupFolder(sourceDir);
        if (!folderCheck.valid) {
          res.status(400).json({ valid: false, error: folderCheck.error });
          return;
        }
        res.json({
          valid: true,
          format: 'folder-v2',
          exportedAt: folderCheck.exportedAt,
          summary: {
            real: summarizeDb(folderCheck.realDb),
            demo: summarizeDb(folderCheck.demoDb),
            uploadFilesCount: folderCheck.uploadCount,
          },
        });
        return;
      }

      const bundleCheck = validateBackupBundle(req.body?.bundle);
      if (!bundleCheck.valid) {
        res.status(400).json({ valid: false, error: bundleCheck.error });
        return;
      }
      res.json({
        valid: true,
        format: bundleCheck.format,
        exportedAt: bundleCheck.exportedAt,
        summary: {
          real: summarizeDb(bundleCheck.realDb || bundleCheck.legacyDb),
          demo: summarizeDb(bundleCheck.demoDb),
          uploadFilesCount: bundleCheck.uploads.length,
        },
      });
    } catch (err) {
      res.status(400).json({
        valid: false,
        error: formatFsError(err, 'Failed to validate backup source.'),
      });
    }
  });

  app.post('/api/backup/restore', (req, res) => {
    try {
      ensureStorageDirectories(layout);
      const confirm = req.body?.confirm === true;
      if (!confirm) {
        res.status(400).json({
          ok: false,
          error: 'Explicit confirmation is required before restoring a backup.',
        });
        return;
      }

      const sourceDir = typeof req.body?.sourceDir === 'string' ? req.body.sourceDir.trim() : '';
      const targetWorkspace = resolveWorkspacePaths(layout, req.body?.targetWorkspace);

      if (sourceDir) {
        const check = validateBackupFolder(sourceDir);
        if (!check.valid) {
          res.status(400).json({ ok: false, error: check.error });
          return;
        }

        const safetyBackupPath = createSafetySnapshot(layout, 'pre-restore');

        if (check.realDb) {
          const stampedReal = {
            ...check.realDb,
            workspaceMode: 'REAL',
            workspaceId: 'ws-real',
            lastSavedAt: new Date().toISOString(),
          };
          writeDatabaseAtomically(layout, stampedReal, layout.real, { forceSnapshot: true });
        }
        if (check.demoDb) {
          const stampedDemo = {
            ...check.demoDb,
            workspaceMode: 'DEMO',
            workspaceId: 'ws-demo',
            lastSavedAt: new Date().toISOString(),
          };
          writeDatabaseAtomically(layout, stampedDemo, layout.demo);
        }
        let restoredUploads = 0;
        if (check.uploadsDir) {
          restoredUploads = copyDirContentsSafely(check.uploadsDir, layout.uploadsDir);
        }
        if (check.settingsDir) {
          copyDirContentsSafely(check.settingsDir, layout.settingsDir);
        }

        logger.info(`Restored full backup folder from ${sourceDir} (safety snapshot: ${safetyBackupPath})`);
        res.json({
          ok: true,
          safetyBackupPath,
          restoredUploads,
          realDatabase: readDatabaseFromDisk(layout, layout.real),
          demoDatabase: readDatabaseFromDisk(layout, layout.demo),
        });
        return;
      }

      const bundleCheck = validateBackupBundle(req.body?.bundle);
      if (!bundleCheck.valid) {
        res.status(400).json({ ok: false, error: bundleCheck.error });
        return;
      }

      const safetyBackupPath = createSafetySnapshot(layout, 'pre-restore');
      let restoredUploads = 0;

      if (bundleCheck.format === 'full-bundle-v2') {
        if (bundleCheck.realDb) {
          writeDatabaseAtomically(
            layout,
            {
              ...bundleCheck.realDb,
              workspaceMode: 'REAL',
              workspaceId: 'ws-real',
              lastSavedAt: new Date().toISOString(),
            },
            layout.real,
            { forceSnapshot: true }
          );
        }
        if (bundleCheck.demoDb) {
          writeDatabaseAtomically(
            layout,
            {
              ...bundleCheck.demoDb,
              workspaceMode: 'DEMO',
              workspaceId: 'ws-demo',
              lastSavedAt: new Date().toISOString(),
            },
            layout.demo
          );
        }
        for (const item of bundleCheck.uploads) {
          const targetFile = path.resolve(layout.uploadsDir, item.relativePath);
          if (!isConfinedWithin(targetFile, layout.uploadsDir)) continue;
          fs.mkdirSync(path.dirname(targetFile), { recursive: true });
          fs.writeFileSync(targetFile, Buffer.from(item.base64, 'base64'));
          restoredUploads += 1;
        }
        if (bundleCheck.settings) {
          fs.writeFileSync(
            layout.settingsFile,
            JSON.stringify(bundleCheck.settings, null, 2),
            'utf-8'
          );
        }
      } else if (bundleCheck.legacyDb) {
        writeDatabaseAtomically(
          layout,
          {
            ...bundleCheck.legacyDb,
            workspaceMode: targetWorkspace.kind === 'demo' ? 'DEMO' : 'REAL',
            workspaceId: targetWorkspace.kind === 'demo' ? 'ws-demo' : 'ws-real',
            lastSavedAt: new Date().toISOString(),
          },
          targetWorkspace,
          { forceSnapshot: targetWorkspace.kind === 'real' }
        );
      }

      logger.info(`Restored ${bundleCheck.format} backup (safety snapshot: ${safetyBackupPath})`);
      res.json({
        ok: true,
        safetyBackupPath,
        restoredUploads,
        realDatabase: readDatabaseFromDisk(layout, layout.real),
        demoDatabase: readDatabaseFromDisk(layout, layout.demo),
      });
    } catch (err) {
      const msg = formatFsError(err, 'Failed to restore backup.');
      logger.error(`POST /api/backup/restore failed: ${msg}`);
      res.status(500).json({ ok: false, error: msg });
    }
  });

  // -------------------------------------------------------------------------
  // Desktop Diagnostics & Local Settings
  // -------------------------------------------------------------------------
  app.get('/api/desktop/info', (_req, res) => {
    try {
      ensureStorageDirectories(layout);
      const realSize = fs.existsSync(layout.real.dbFile)
        ? fs.statSync(layout.real.dbFile).size
        : 0;
      const demoSize = fs.existsSync(layout.demo.dbFile)
        ? fs.statSync(layout.demo.dbFile).size
        : 0;
      const rollingBackups = fs
        .readdirSync(layout.backupsDir)
        .filter((f) => f.startsWith('auto-real-') || f.startsWith('pre-restore-')).length;
      const uploadedFilesCount = listFilesRecursive(layout.uploadsDir).length;

      res.json({
        ok: true,
        isDesktopMode: layout.isDesktopMode,
        storageRoot: layout.storageRoot,
        databaseDir: layout.databaseDir,
        backupsDir: layout.backupsDir,
        uploadsDir: layout.uploadsDir,
        logsDir: layout.logsDir,
        settingsDir: layout.settingsDir,
        realDbBytes: realSize,
        demoDbBytes: demoSize,
        rollingBackupsCount: rollingBackups,
        uploadedFilesCount,
        recentLogs: logger.readRecentLogs(40),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: formatFsError(err, 'Failed to read desktop diagnostics.'),
      });
    }
  });

  app.get('/api/desktop/settings', (_req, res) => {
    try {
      ensureStorageDirectories(layout);
      if (!fs.existsSync(layout.settingsFile)) {
        res.json({ ok: true, settings: {} });
        return;
      }
      const parsed = JSON.parse(fs.readFileSync(layout.settingsFile, 'utf-8'));
      res.json({ ok: true, settings: parsed });
    } catch {
      res.json({ ok: true, settings: {} });
    }
  });

  app.put('/api/desktop/settings', (req, res) => {
    try {
      ensureStorageDirectories(layout);
      const settings =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? req.body
          : {};
      const tmp = `${layout.settingsFile}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf-8');
      fs.renameSync(tmp, layout.settingsFile);
      res.json({ ok: true, settings });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: formatFsError(err, 'Failed to save desktop settings.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // Frontend Serving (Vite dev middleware OR production built dist/)
  // -------------------------------------------------------------------------
  if (useVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const resolvedDist = options.distDir
      ? path.resolve(options.distDir)
      : path.resolve(resolveModuleDir(), 'dist');

    if (!fs.existsSync(path.join(resolvedDist, 'index.html'))) {
      throw new Error(
        `Frontend production build missing at "${resolvedDist}". Run "npm run build" first.`
      );
    }

    app.use(express.static(resolvedDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.join(resolvedDist, 'index.html'));
    });
  }

  return new Promise<RunningServerHandle>((resolve, reject) => {
    const server = app.listen(requestedPort, requestedHost, () => {
      const addr = server.address();
      const assignedPort =
        addr && typeof addr === 'object' ? addr.port : requestedPort;
      const displayHost =
        requestedHost === '0.0.0.0' ? '127.0.0.1' : requestedHost;
      const url = `http://${displayHost}:${assignedPort}`;

      logger.info(
        `GPQ - Portal server listening on ${url} (mode=${
          layout.isDesktopMode ? 'desktop' : 'web'
        }, storage=${layout.storageRoot})`
      );

      resolve({
        app,
        server,
        host: requestedHost,
        port: assignedPort,
        url,
        storageRoot: layout.storageRoot,
        databaseDir: layout.databaseDir,
        uploadsDir: layout.uploadsDir,
        logsDir: layout.logsDir,
        settingsDir: layout.settingsDir,
        close: () =>
          new Promise<void>((resolveClose) => {
            logger.info('Shutting down GPQ - Portal server...');
            server.close(() => {
              resolveClose();
            });
            setTimeout(resolveClose, 2000).unref();
          }),
      });
    });

    server.on('error', (err) => {
      logger.error(`GPQ - Portal server listen error: ${formatFsError(err, 'Listen failed')}`);
      reject(err);
    });
  });
}

// Auto-start ONLY when executed directly as CLI entrypoint (never when required by Electron)
const invokedDirectly =
  (typeof require !== 'undefined' &&
    typeof module !== 'undefined' &&
    require.main === module) ||
  (Array.isArray(process.argv) &&
    Boolean(process.argv[1]) &&
    /server\.(ts|js|mjs|cjs)$/i.test(process.argv[1]) &&
    process.env.GPQ_NO_AUTO_START !== 'true');

if (invokedDirectly) {
  startServer()
    .then((handle) => {
      console.log(`GPQ - Portal server listening on http://${handle.host}:${handle.port}`);
    })
    .catch((err) => {
      console.error('Failed to start GPQ - Portal server:', err);
      process.exit(1);
    });
}
