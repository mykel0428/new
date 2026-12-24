@echo off
cd /d "%~dp0"
title Scan 2 Print - Install
echo.
echo   SCAN 2 PRINT - FIRST INSTALL
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Installing Node.js...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set "PATH=%PATH%;%ProgramFiles%\nodejs"
)
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js was not installed. Download it from https://nodejs.org and run this again.
  pause
  exit /b 1
)
echo Installing the app...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo The install failed. Check the internet and try again.
  pause
  exit /b 1
)
echo.
choice /c YN /m "Install cloudflared, so the QR also works on mobile data"
if not errorlevel 2 winget install -e --id Cloudflare.cloudflared --accept-source-agreements --accept-package-agreements
echo.
choice /c YN /m "Install LibreOffice? Needed only if this PC has no Microsoft Word"
if not errorlevel 2 winget install -e --id TheDocumentFoundation.LibreOffice --accept-source-agreements --accept-package-agreements
echo.
echo Done. Double-click START.bat to begin.
pause
