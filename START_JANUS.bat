@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.12+ for web mode or open the portable desktop edition.
  pause
  exit /b 1
)
node.exe scripts/launch.mjs --latest --open %*
if errorlevel 1 (
  pause
  exit /b 1
)
