@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo.
echo ==============================================
echo   ANVIVV - Final Windows Verification
echo ==============================================
echo.
where node >nul 2>nul || (echo [ERROR] Node.js is required. & pause & exit /b 1)
where npm >nul 2>nul || (echo [ERROR] npm is required. & pause & exit /b 1)

echo [1/4] Installing clean platform-correct dependencies from package-lock...
call npm ci
if errorlevel 1 goto :fail

echo [2/4] TypeScript checks...
call npm run typecheck
if errorlevel 1 goto :fail

echo [3/4] Production build...
set VITE_API_URL=/api/v1
call npm run build
if errorlevel 1 goto :fail

echo [4/4] Verification complete.
echo.
echo SUCCESS: ANVIVV source and production builds passed on this Windows machine.
echo You can now use start-local.cmd for local testing or proceed to deployment.
pause
exit /b 0

:fail
echo.
echo [FAILED] Read the error above. No deployment should be done until this check passes.
pause
exit /b 1
