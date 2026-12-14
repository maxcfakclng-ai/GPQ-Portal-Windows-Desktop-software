@echo off
setlocal enabledelayedexpansion

echo ============================================================
echo   GPQ - Portal :: Windows Offline Installer Builder
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found on PATH.
  echo Please install Node.js 22 LTS from https://nodejs.org/ and re-run this script.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found on PATH.
  pause
  exit /b 1
)

echo [1/4] Installing dependencies...
if exist package-lock.json (
  call npm ci
) else (
  call npm install
)
if errorlevel 1 (
  echo [ERROR] Dependency installation failed.
  pause
  exit /b 1
)

echo.
echo [2/4] Running TypeScript verification...
call npm run typecheck
if errorlevel 1 (
  echo [ERROR] TypeScript typecheck failed.
  pause
  exit /b 1
)

echo.
echo [3/4] Building offline frontend and desktop backend bundle...
call npm run build:desktop
if errorlevel 1 (
  echo [ERROR] Desktop bundle build failed.
  pause
  exit /b 1
)

echo.
echo [4/4] Packaging Windows NSIS Installer (.exe)...
call npm run dist:win
if errorlevel 1 (
  echo [ERROR] Windows installer packaging failed.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo   SUCCESS! Installer generated inside the "release" folder:
dir /b release\*.exe 2>nul
echo ============================================================
echo Note: Unsigned installer — if Windows SmartScreen prompts on
echo first launch, click "More info" -^> "Run anyway".
echo.
pause
