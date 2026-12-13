@echo off
REM ============================================================
REM   Fathom - one-click launcher
REM   Starts the backend (FastAPI) and frontend (Vite) in two
REM   separate windows, then opens the app in your browser.
REM ============================================================
title Fathom Launcher
cd /d "%~dp0"

echo.
echo   ===========================================
echo            Starting Fathom...
echo   ===========================================
echo.

REM --- Check that dependencies were installed ---
if not exist "backend\.venv\Scripts\python.exe" (
    echo   [!] Backend not set up yet.
    echo       Please run "Setup Fathom.bat" once first.
    echo.
    pause
    exit /b 1
)
if not exist "frontend\node_modules" (
    echo   [!] Frontend not set up yet.
    echo       Please run "Setup Fathom.bat" once first.
    echo.
    pause
    exit /b 1
)

REM --- Free ports 8000/5173 from any stale instance (5173 is pinned) ---
powershell -NoProfile -Command "foreach($p in 8000,5173){$c=Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; if($c){$c.OwningProcess|Sort-Object -Unique|ForEach-Object{Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue}}}" >nul 2>&1

REM --- Launch backend in its own window ---
echo   Starting backend on http://localhost:8000 ...
start "Fathom Backend" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"

REM --- Launch frontend in its own window ---
echo   Starting frontend on http://localhost:5173 ...
start "Fathom Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

REM --- Give the servers a moment, then open the browser ---
echo.
echo   Waiting for servers to warm up...
timeout /t 6 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo   ===========================================
echo     Fathom is running.
echo     Browser: http://localhost:5173
echo.
echo     Two server windows opened. To STOP the app,
echo     just close those two windows (Backend + Frontend).
echo   ===========================================
echo.
echo   You can close THIS window now.
timeout /t 4 /nobreak >nul
exit /b 0
