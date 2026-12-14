'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const VALID_OPEN_TARGETS = new Set(['storageRoot', 'backups', 'logs', 'uploads']);

contextBridge.exposeInMainWorld('gpqDesktop', {
  isElectron: true,
  platform: process.platform,
  getAppInfo: () => ipcRenderer.invoke('gpq:get-app-info'),
  selectBackupExportFolder: () => ipcRenderer.invoke('gpq:select-backup-export-folder'),
  selectBackupRestoreFolder: () => ipcRenderer.invoke('gpq:select-backup-restore-folder'),
  openDataFolder: (target) => {
    if (!VALID_OPEN_TARGETS.has(target)) {
      return Promise.resolve({ ok: false, error: 'Invalid folder target.' });
    }
    return ipcRenderer.invoke('gpq:open-data-folder', target);
  },
  printCurrentView: () => ipcRenderer.invoke('gpq:print-window'),
});
