@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Cần cài Node.js từ 22.15 trở lên.
  pause
  exit /b 1
)
if not exist "node_modules\@modelcontextprotocol\sdk\package.json" (
  call npm ci --omit=dev
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node scripts/connect.mjs
pause
