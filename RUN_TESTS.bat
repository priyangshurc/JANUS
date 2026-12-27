@echo off
setlocal
cd /d "%~dp0"
node.exe scripts/launch-setup.mjs --test
if errorlevel 1 (
  echo Check the test output and verify that Node.js 22.12+ and npm are installed.
  pause
  exit /b 1
)
