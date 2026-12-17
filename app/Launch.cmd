@echo off
setlocal
cd /d "%~dp0"
if /I not "%~1"=="--offline" powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Check-AppUpdate.ps1"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-BuildAssist.ps1"
if errorlevel 1 (
  echo Setup failed. See setup.log in this folder for details.
  pause
)
