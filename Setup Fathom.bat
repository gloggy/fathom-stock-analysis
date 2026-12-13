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
echo   [3/3] Creating the "Fathom" desktop shortcut...
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Fathom.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%~dp0Fathom.vbs\"'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0fathom.ico'; $s.Description='Open / close Fathom'; $s.Save()" >nul 2>&1

echo.
echo   Done!
echo.
echo   ===========================================
echo     Setup complete.
echo     Use the "Fathom" icon on your desktop: click to open, click again to close.
echo   ===========================================
echo.
pause
exit /b 0
