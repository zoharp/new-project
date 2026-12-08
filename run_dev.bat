@echo off
REM Development environment startup script
REM Generated: 2026-06-09T21:42:35.363Z

echo Starting development environment...

REM Free port 3000 only (don't kill other Node apps)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000 " ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1

REM Create .env from .env.example if it doesn't exist
if not exist .env (
  echo Creating .env file...
  copy .env.example .env
  echo Please update .env with your configuration
)

REM Install dependencies if node_modules doesn't exist
if not exist node_modules (
  echo Installing dependencies...
  npm install --legacy-peer-deps
)

REM Start the app (Vite serves the UI and the local SQLite API; data in data\coldcall.db)
echo Starting app...
start "Cold Call Guide" npm run dev

REM Wait for the app to start
timeout /t 3 /nobreak

REM Open browser
echo Opening browser...
timeout /t 2 /nobreak
start http://localhost:3000

echo.
echo ✓ Development environment started!
echo.
echo Press Ctrl+C in this window to stop, or close the "Cold Call Guide" window.
echo.
