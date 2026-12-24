@echo off
cd /d "%~dp0"
title Scan 2 Print - Install
echo.
echo   SCAN 2 PRINT - UNANG INSTALL
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Ini-install ang Node.js...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set "PATH=%PATH%;%ProgramFiles%\nodejs"
)
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Hindi na-install ang Node.js. I-download sa https://nodejs.org tapos patakbuhin ulit ito.
  pause
  exit /b 1
)
echo Ini-install ang mga kailangan ng app...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo May error sa install. Tingnan ang internet at subukan ulit.
  pause
  exit /b 1
)
echo.
choice /c YN /m "I-install ang cloudflared, para gumana ang QR kahit naka-mobile data"
if not errorlevel 2 winget install -e --id Cloudflare.cloudflared --accept-source-agreements --accept-package-agreements
echo.
choice /c YN /m "I-install ang LibreOffice? Kailangan lang kung walang Microsoft Word ang PC"
if not errorlevel 2 winget install -e --id TheDocumentFoundation.LibreOffice --accept-source-agreements --accept-package-agreements
echo.
echo Tapos na. I-double click ang START.bat para magsimula.
pause
