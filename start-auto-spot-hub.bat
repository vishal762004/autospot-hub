@echo off
setlocal
cd /d "%~dp0"
title Auto Spot Hub - Local Launcher

echo.
echo ========================================
echo          AUTO SPOT HUB
echo ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22.12 or newer, then run this file again.
  echo Download: https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js with npm included, then try again.
  pause
  exit /b 1
)

node -e "const [major,minor]=process.versions.node.split('.').map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)" >nul 2>nul
if errorlevel 1 (
  echo This project requires Node.js 22.12 or newer.
  echo Your installed version is:
  node --version
  pause
  exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
  echo First run: installing project dependencies. Internet access is required.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo Dependency installation failed. Check your internet connection and run this file again.
    pause
    exit /b 1
  )
)

echo.
echo Starting Auto Spot Hub at http://localhost:3000/
echo Keep this window open while using the website.
echo Stop the server with Ctrl+C.
echo.
call npm run dev -- --open
if errorlevel 1 (
  echo.
  echo Auto Spot Hub stopped with an error. Read the message above.
  pause
)
endlocal
