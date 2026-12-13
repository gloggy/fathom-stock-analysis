@echo off
REM ============================================================
REM   Fathom - one-time setup
REM   Creates the Python virtual environment, installs backend
REM   dependencies, and installs frontend packages.
REM   You only need to run this ONCE (or after pulling updates).
REM ============================================================
title Fathom Setup
cd /d "%~dp0"

echo.
echo   ===========================================
echo            Fathom - First-time Setup
echo   ===========================================
echo.

REM --- Backend: create venv if missing ---
echo   [1/3] Setting up Python backend...
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
    echo        Creating virtual environment...
    python -m venv .venv
    if errorlevel 1 (
        echo   [!] Could not create venv. Is Python installed and on PATH?
        echo       Download it from https://www.python.org/downloads/
        pause
        exit /b 1
    )
)

echo        Installing backend packages...
.venv\Scripts\python.exe -m pip install --upgrade pip >nul
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 (
    echo   [!] Backend package install failed.
    pause
    exit /b 1
)

REM --- Frontend: npm install ---
echo.
echo   [2/3] Setting up frontend...
cd /d "%~dp0frontend"
call npm install
if errorlevel 1 (
    echo   [!] Frontend install failed. Is Node.js installed?
    echo       Download it from https://nodejs.org/
    pause
    exit /b 1
)

echo.
echo   [3/3] Done!
echo.
echo   ===========================================
echo     Setup complete.
echo     Now run "Start Fathom.bat" to launch the app.
echo   ===========================================
echo.
pause
exit /b 0
