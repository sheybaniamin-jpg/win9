@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required to run the local game server.
  echo Install Node.js 22.12 or newer, then double-click this file again.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo This source archive does not contain a production build.
  echo In this folder run: npm ci
  echo Then run: npm run dev
  echo Open http://localhost:5173 and keep the terminal open.
  pause
  exit /b 1
)
node scripts\serve-built.mjs --open
if errorlevel 1 pause
