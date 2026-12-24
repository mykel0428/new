@echo off
cd /d "%~dp0"
title Scan 2 Print - huwag isara
where node >nul 2>nul
if errorlevel 1 set "PATH=%PATH%;%ProgramFiles%\nodejs"
if not exist node_modules (
  echo Patakbuhin muna ang INSTALL.bat
  pause
  exit /b 1
)
node server.js
pause
