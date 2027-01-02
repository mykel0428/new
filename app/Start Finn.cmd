@echo off
setlocal
rem Starts Finn: the tray icon near the clock, the floating orb and the Finn window.
rem   "Start Finn.cmd"            start (the first time, it asks for your AI key; you can skip)
rem   "Start Finn.cmd" --setup    change your AI, keys and extras
rem   "Start Finn.cmd" --no-start setup and checks only
rem   "Start Finn.cmd" --shortcut add the Desktop and Start Menu shortcuts
rem This window says what is wrong if Finn can't start, and stays open so you can read it.
title Finn
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo [X] Finn isn't installed in this folder yet: the .venv folder is missing.
  echo.
  echo     Install it with uv ^(https://docs.astral.sh/uv/^), in this folder:
  echo       uv sync --extra desktop --extra voice --extra ultron-desktop --extra browser
  echo       cd frontend
  echo       npx -y npm@11.19.0 install
  echo.
  pause
  exit /b 1
)

".venv\Scripts\python.exe" -m ultron.launcher %*
if errorlevel 1 (
  echo.
  pause
  exit /b 1
)
rem Started: leave the message up for a moment, then close.
timeout /t 6 >nul
exit /b 0
