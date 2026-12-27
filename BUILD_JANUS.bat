@echo off
setlocal
cd /d "%~dp0"
node.exe scripts/launch-setup.mjs --build
if errorlevel 1 (
  echo Check the build output and verify that Node.js 22.12+ and npm are installed.
  pause
  exit /b 1
)
if /i "%~1"=="desktop" (
  node.exe scripts/desktop.mjs --verify
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
