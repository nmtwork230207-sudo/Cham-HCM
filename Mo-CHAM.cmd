@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Máy cần Node.js 22.15 trở lên. Xem hướng dẫn trong README.md.
  pause
  exit /b 1
)
if not exist "node_modules\music-metadata\package.json" (
  echo Đang chuẩn bị CHẠM cho lần mở đầu tiên...
  call npm ci --omit=dev
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Giữ cửa sổ này mở trong khi dùng CHẠM. Nhấn Ctrl+C để dừng.
node server/start.mjs --open
if errorlevel 1 pause
