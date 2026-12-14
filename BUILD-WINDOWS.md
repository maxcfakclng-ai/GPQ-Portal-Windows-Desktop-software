# GPQ - Portal · Windows Offline Desktop Build & Deployment Guide

## 1. Overview
**GPQ - Portal** runs as a self-contained, 100% offline Windows desktop application powered by **Electron**, **React 19**, **Vite 8**, and an embedded **Express** local backend bound strictly to `127.0.0.1` on an ephemeral dynamic port.

All business data, demo sandboxes, uploaded artwork images, logs, and settings are persisted permanently in the Windows User Data directory (`%APPDATA%\GPQ - Portal\`), completely outside the installation directory so application updates never overwrite your records.

---

## 2. Option A — Build the Windows Installer (`.exe`) on Windows 10/11

### Prerequisites
- Windows 10 or Windows 11 (64-bit)
- **Node.js 20 LTS or 22 LTS** installed from `https://nodejs.org/`
- Internet connection **only once** during `npm ci` / `electron-builder` setup (the packaged `.exe` runs 100% offline afterward)

### Automated One-Click Build
1. Extract `GPQ-Portal-Windows-Desktop-Source.zip` to a local folder (e.g., `C:\GPQ-Portal-Desktop`).
2. Double-click **`build-windows.bat`** (or run the commands below in Command Prompt / PowerShell):
   ```cmd
   npm ci
   npm run typecheck
   npm run dist:win
   ```
3. When finished, the installer is saved at:
   ```text
   release\GPQ-Portal-Setup-1.0.0.exe
   ```

### Installer Behavior
- **Installer Type:** Windows NSIS (`x64`) with selectable install path (`allowToChangeInstallationDirectory: true`).
- **Shortcuts Created:** Desktop shortcut (`GPQ - Portal`) and Start Menu shortcut (`GPQ - Portal`).
- **Upgrades & Uninstalls:** `deleteAppDataOnUninstall: false` preserves `%APPDATA%\GPQ - Portal\` during upgrades and normal uninstalls so user data is never lost.

---

## 3. Option B — Build Automatically Using GitHub Actions (No Local Build Machine Needed)

1. Push the project folder to a GitHub repository.
2. Open the **Actions** tab in GitHub and select **"Build Windows Installer (.exe)"**.
3. Click **Run workflow** (or push to `main`).
4. Once completed, download **`GPQ-Portal-Windows-Setup`** from the workflow run's **Artifacts** section.

---

## 4. Code Signing & Windows SmartScreen Notice

The packaged installer is **currently unsigned** (no paid Authenticode EV/OV certificate is embedded).
- When launching `GPQ-Portal-Setup-1.0.0.exe` for the first time, Windows SmartScreen may display **"Windows protected your PC"**.
- Click **"More info"** and then click **"Run anyway"** to proceed with installation.
- To eliminate this prompt for organization-wide deployment, provide a valid `.pfx` code-signing certificate via `CSC_LINK` and `CSC_KEY_PASSWORD` environment variables before running `npm run dist:win`.

---

## 5. Offline Data Directory Structure (`%APPDATA%\GPQ - Portal\`)

```text
%APPDATA%\GPQ - Portal\
├── database\
│   ├── gpq-portal-db.json          # REAL production database (atomic .tmp/.bak protected)
│   ├── gpq-portal-demo-db.json     # Isolated DEMO sandbox database
│   └── backups\
│       ├── auto-real-*.json        # Rolling automatic safety snapshots (latest 15 kept)
│       └── pre-restore-*\          # Automatic full snapshot created before every restore
├── uploads\
│   ├── artwork\                    # Persistent uploaded garment artwork, avatars & buyer logos
│   └── documents\                  # Persistent uploaded documents
├── logs\
│   ├── gpq-desktop-main-*.log      # Electron main-process & crash logs
│   └── gpq-backend-*.log           # Embedded local server logs
└── settings\
    └── desktop-settings.json       # Desktop configuration preferences
```

---

## 6. Backup & Restore Instructions

Open **User Profile** in the left navigation drawer and scroll to **Centralized Data Storage, Local Folder & Recovery**:

- **Export Full Backup Folder (Desktop):** Opens a Windows folder picker and exports a timestamped `GPQ-Portal-Backup-<timestamp>\` folder containing `database\` (both REAL and DEMO), `uploads\`, `settings\`, and `manifest.json`.
- **Download Full Backup (.json):** Exports a single portable JSON bundle containing REAL DB, DEMO DB, uploaded artwork/files, and settings.
- **Restore From Backup Folder / (.json):**
  1. Validates the selected folder or `.json` file structure before changing any live data.
  2. Prompts for explicit confirmation showing the detected record & upload counts.
  3. Automatically writes a full pre-restore safety snapshot inside `database\backups\pre-restore-*\` before restoring.

---

## 7. Quick NPM Commands Reference

- `npm run dev` — Run web development server on port `3000`
- `npm run build` — Build Vite frontend into `dist/`
- `npm run build:desktop` — Build frontend (`dist/`) and bundled desktop Express backend (`dist-electron/server.cjs`)
- `npm run desktop` — Launch the Electron desktop app locally (Linux/Windows with display)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run dist:win` — Build Windows NSIS `.exe` installer into `release/`
