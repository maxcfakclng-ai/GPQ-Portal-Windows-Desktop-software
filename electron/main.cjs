'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

// Enforce Single-Instance Desktop Application Lock
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let serverHandle = null;
let isQuitting = false;

function appendMainLog(level, message) {
  try {
    const userData = app.getPath('userData');
    const logsDir = path.join(userData, 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
    const day = new Date().toISOString().slice(0, 10);
    const logFile = path.join(logsDir, `gpq-desktop-main-${day}.log`);
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    fs.appendFileSync(logFile, line, 'utf-8');
  } catch {
    // Ignore logging errors during early bootstrap or shutdown
  }
}

process.on('uncaughtException', (err) => {
  const details = err && err.stack ? err.stack : String(err);
  appendMainLog('ERROR', `Uncaught Exception: ${details}`);
  if (app.isReady()) {
    dialog.showErrorBox(
      'GPQ - Portal Unexpected Error',
      `An unexpected desktop error occurred.\n\n${err?.message || String(err)}\n\nDetails were saved to the application logs folder.`
    );
  }
});

process.on('unhandledRejection', (reason) => {
  const details = reason && reason.stack ? reason.stack : String(reason);
  appendMainLog('ERROR', `Unhandled Promise Rejection: ${details}`);
});

function resolveAppPaths() {
  const appRoot = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');
  const distDir = path.join(appRoot, 'dist');
  const serverBundlePath = path.join(appRoot, 'dist-electron', 'server.cjs');

  const iconIco = path.join(appRoot, 'electron', 'assets', 'icon.ico');
  const iconPng = path.join(appRoot, 'electron', 'assets', 'icon.png');
  const legacyIco = path.join(appRoot, 'build', 'icon.ico');
  const legacyPng = path.join(appRoot, 'build', 'icon.png');
  const publicPng = path.join(appRoot, 'public', 'assets', 'gpq-app-icon.png');

  let windowIcon = undefined;
  if (process.platform === 'win32' && fs.existsSync(iconIco)) {
    windowIcon = iconIco;
  } else if (process.platform === 'win32' && fs.existsSync(legacyIco)) {
    windowIcon = legacyIco;
  } else if (fs.existsSync(iconPng)) {
    windowIcon = iconPng;
  } else if (fs.existsSync(legacyPng)) {
    windowIcon = legacyPng;
  } else if (fs.existsSync(publicPng)) {
    windowIcon = publicPng;
  }

  return { appRoot, distDir, serverBundlePath, windowIcon };
}

function waitForBackendHealth(baseUrl, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;

  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(`${baseUrl}/api/health`, (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              const parsed = JSON.parse(raw);
              if (parsed && parsed.ok) {
                resolve(parsed);
                return;
              }
            } catch {
              // retry until deadline
            }
          }
          retry();
        });
      });

      req.on('error', () => retry());
      req.setTimeout(1500, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() >= deadline) {
        reject(new Error('Local GPQ backend health check timed out.'));
        return;
      }
      setTimeout(attempt, 120);
    };

    attempt();
  });
}

function buildDesktopMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Print Current View',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.print({ silent: false, printBackground: true });
            }
          },
        },
        { type: 'separator' },
        { role: 'quit', label: 'Exit GPQ - Portal' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
  ];

  if (process.env.GPQ_DESKTOP_DEV === '1') {
    template[2].submenu.push({ type: 'separator' }, { role: 'toggleDevTools' });
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIpcHandlers() {
  ipcMain.handle('gpq:get-app-info', () => {
    const userDataPath = app.getPath('userData');
    return {
      isElectron: true,
      appVersion: app.getVersion(),
      userDataPath,
      storageRoot: serverHandle ? serverHandle.storageRoot : userDataPath,
      databaseDir: serverHandle ? serverHandle.databaseDir : path.join(userDataPath, 'database'),
      uploadsDir: serverHandle ? serverHandle.uploadsDir : path.join(userDataPath, 'uploads'),
      logsDir: serverHandle ? serverHandle.logsDir : path.join(userDataPath, 'logs'),
      settingsDir: serverHandle ? serverHandle.settingsDir : path.join(userDataPath, 'settings'),
      serverUrl: serverHandle ? serverHandle.url : null,
    };
  });

  ipcMain.handle('gpq:select-backup-export-folder', async () => {
    const targetWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
    const result = await dialog.showOpenDialog(targetWin, {
      title: 'Select Destination Folder for GPQ Portal Full Backup',
      buttonLabel: 'Export Backup Here',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }
    return { canceled: false, folderPath: result.filePaths[0] };
  });

  ipcMain.handle('gpq:select-backup-restore-folder', async () => {
    const targetWin = mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined;
    const result = await dialog.showOpenDialog(targetWin, {
      title: 'Select GPQ Portal Backup Folder to Restore',
      buttonLabel: 'Inspect Backup Folder',
      properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }
    return { canceled: false, folderPath: result.filePaths[0] };
  });

  ipcMain.handle('gpq:open-data-folder', async (_event, targetKey) => {
    if (!serverHandle) {
      return { ok: false, error: 'Backend storage paths are not initialized.' };
    }
    const targetMap = {
      storageRoot: serverHandle.storageRoot,
      backups: path.join(serverHandle.databaseDir, 'backups'),
      logs: serverHandle.logsDir,
      uploads: serverHandle.uploadsDir,
    };
    const resolved = targetMap[targetKey];
    if (!resolved || !fs.existsSync(resolved)) {
      return { ok: false, error: 'Requested folder does not exist yet.' };
    }
    const openError = await shell.openPath(resolved);
    if (openError) {
      return { ok: false, error: openError };
    }
    return { ok: true };
  });

  ipcMain.handle('gpq:print-window', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { ok: false };
    }
    mainWindow.webContents.print({ silent: false, printBackground: true });
    return { ok: true };
  });
}

async function startDesktopBackend() {
  const { distDir, serverBundlePath } = resolveAppPaths();

  if (!fs.existsSync(serverBundlePath)) {
    throw new Error(
      `Desktop backend bundle was not found at:\n${serverBundlePath}\n\nRun "npm run build:desktop" before launching Electron.`
    );
  }
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(
      `Frontend production build was not found at:\n${distDir}\n\nRun "npm run build" before launching Electron.`
    );
  }

  process.env.GPQ_NO_AUTO_START = 'true';
  process.env.NODE_ENV = 'production';

  const { startServer } = require(serverBundlePath);
  const userDataDir = app.getPath('userData');
  appendMainLog('INFO', `Starting offline backend with userData=${userDataDir}`);

  serverHandle = await startServer({
    host: '127.0.0.1',
    port: 0,
    dataDir: userDataDir,
    distDir,
    isDesktopMode: true,
    enableViteMiddleware: false,
    appVersion: app.getVersion(),
  });

  await waitForBackendHealth(serverHandle.url);
  appendMainLog('INFO', `Offline backend ready at ${serverHandle.url}`);
  return serverHandle;
}

function createMainWindow(startUrl) {
  const { windowIcon } = resolveAppPaths();

  mainWindow = new BrowserWindow({
    title: 'GPQ - Portal',
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0B0F17',
    show: false,
    icon: windowIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  const allowedOrigin = new URL(startUrl).origin;

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        if (parsed.origin !== allowedOrigin) {
          void shell.openExternal(url);
        }
      }
    } catch {
      // Ignore malformed URLs
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl);
      if (parsed.origin !== allowedOrigin) {
        event.preventDefault();
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          void shell.openExternal(navigationUrl);
        }
      }
    } catch {
      event.preventDefault();
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(startUrl);
}

app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  try {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.gpq.portal.desktop');
    }
    buildDesktopMenu();
    registerIpcHandlers();
    const handle = await startDesktopBackend();
    createMainWindow(handle.url);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendMainLog('ERROR', `Startup failed: ${msg}`);
    dialog.showErrorBox(
      'GPQ - Portal Failed to Start',
      `The GPQ - Portal offline desktop service could not initialize.\n\n${msg}`
    );
    app.quit();
  }
});

async function shutdownBackendAndQuit() {
  if (isQuitting) return;
  isQuitting = true;
  if (serverHandle) {
    try {
      await serverHandle.close();
      appendMainLog('INFO', 'Offline backend closed cleanly.');
    } catch (err) {
      appendMainLog('WARN', `Backend close warning: ${err?.message || String(err)}`);
    } finally {
      serverHandle = null;
    }
  }
}

app.on('before-quit', (event) => {
  if (serverHandle && !isQuitting) {
    event.preventDefault();
    void shutdownBackendAndQuit().then(() => {
      app.quit();
    });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0 && serverHandle) {
    createMainWindow(serverHandle.url);
  }
});
