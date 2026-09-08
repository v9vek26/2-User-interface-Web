@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo.
echo =====================================================
echo   ANVIVV - Our Little World - Local Development
echo =====================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found.
  echo Install Node.js 20 or newer, then run this file again.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found.
  echo Reinstall Node.js with npm included.
  pause
  exit /b 1
)

echo [1/5] Preparing private local environment...
node scripts\setup-local-env.cjs
if errorlevel 1 (
  echo [ERROR] Unable to prepare server\.env.
  pause
  exit /b 1
)

echo [2/5] Checking MongoDB on 127.0.0.1:27017...
powershell -NoProfile -Command "$ok=(Test-NetConnection 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue).TcpTestSucceeded; if($ok){exit 0}else{exit 1}" >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] MongoDB is not running on port 27017.
  echo Open Windows Services and start the MongoDB service, then try again.
  echo.
  pause
  exit /b 1
)

echo [3/5] Checking dependencies...
if not exist "node_modules\" (
  echo First launch detected. Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and the error above.
    pause
    exit /b 1
  )
) else (
  echo Dependencies are already installed.
)

echo [4/5] Starting frontend + backend...
echo Frontend: http://localhost:5173
echo API:      http://localhost:5000/api/v1/health
echo.
echo Keep this window open while using ANVIVV.
echo Press Ctrl+C to stop the app.
echo.

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 4; Start-Process 'http://localhost:5173'"

echo [5/5] ANVIVV is starting...
call npm run dev
if errorlevel 1 (
  echo.
  echo [ERROR] ANVIVV stopped because a development server failed.
  echo Read the error above. If this is the first run, try: npm install
  pause
)
