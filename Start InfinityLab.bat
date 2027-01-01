@echo off
title InfinityLab
cd /d "%~dp0"
set "ENV="
if not exist "local\server.py" (
  echo.
  echo  Please extract the ZIP first: right-click it, choose "Extract All",
  echo  then open "Start InfinityLab" in the new folder.
  echo.
  pause
  exit /b
)
rem Uses the VoxCPM2 that is already on this computer, if there is one.
for %%P in ("%~dp0engine-files\.venv" "%USERPROFILE%\VoxCPM-main\.venv" "%USERPROFILE%\VoxCPM\.venv" "%USERPROFILE%\Downloads\VoxCPM-main\.venv" "%USERPROFILE%\Desktop\VoxCPM-main\.venv") do (
  if exist "%%~P\Scripts\python.exe" (
    "%%~P\Scripts\python.exe" -c "import importlib.util as u,sys;sys.exit(0 if u.find_spec('voxcpm') and u.find_spec('torch') else 1)" >nul 2>&1 && set "ENV=%%~P"
  )
  if defined ENV goto run
)
echo.
echo  First time setup. This downloads several GB, so please use Wi-Fi and wait.
echo.
if not exist "engine-files" mkdir "engine-files"
set "UV=%USERPROFILE%\.local\bin\uv.exe"
if exist "%UV%" goto install
set "UV=%~dp0engine-files\uv.exe"
if exist "%UV%" goto install
curl -L --fail -o "engine-files\uv.zip" "https://github.com/astral-sh/uv/releases/latest/download/uv-x86_64-pc-windows-msvc.zip" || goto failed
tar -xf "engine-files\uv.zip" -C "engine-files" || goto failed
:install
"%UV%" venv --python 3.12 "engine-files\.venv" || goto failed
"%UV%" pip install --python "engine-files\.venv\Scripts\python.exe" --torch-backend=auto voxcpm==2.0.3 || goto failed
set "ENV=%~dp0engine-files\.venv"
:run
echo  Opening InfinityLab in your browser...
if exist "%ENV%\Scripts\pythonw.exe" (
  start "" "%ENV%\Scripts\pythonw.exe" "%~dp0local\server.py"
) else (
  start "InfinityLab" /min "%ENV%\Scripts\python.exe" "%~dp0local\server.py"
)
timeout /t 4 >nul
exit /b
:failed
echo.
echo  Setup did not finish. Check the internet connection, then open this file again.
echo  If it fails again, send a picture of this window.
echo.
pause
