@echo off
cd /d "%~dp0"
title Scan 2 Print - Reset owner password
echo Close the Scan 2 Print window first. This removes the owner password.
choice /c YN /m "Continue"
if errorlevel 2 exit /b
node server.js --reset-owner
pause
