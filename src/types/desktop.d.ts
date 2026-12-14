export interface DesktopAppInfo {
  isElectron: boolean;
  appVersion: string;
  userDataPath: string;
  storageRoot: string;
  databaseDir: string;
  uploadsDir: string;
  logsDir: string;
  settingsDir: string;
  serverUrl: string | null;
}

export interface GpqDesktopBridge {
  isElectron: boolean;
  platform: string;
  getAppInfo: () => Promise<DesktopAppInfo>;
  selectBackupExportFolder: () => Promise<{ canceled: boolean; folderPath?: string }>;
  selectBackupRestoreFolder: () => Promise<{ canceled: boolean; folderPath?: string }>;
  openDataFolder: (
    target: 'storageRoot' | 'backups' | 'logs' | 'uploads'
  ) => Promise<{ ok: boolean; error?: string }>;
  printCurrentView: () => Promise<{ ok: boolean }>;
}

declare global {
  interface Window {
    gpqDesktop?: GpqDesktopBridge;
  }
}

export {};
