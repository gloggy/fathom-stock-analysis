@echo off
REM ============================================================
REM   Fathom - stop the silently-running servers.
REM   Kills whatever is listening on ports 8000 (backend)
REM   and 5173 (frontend).
REM ============================================================
title Stop Fathom
echo.
echo   Stopping Fathom servers...

powershell -NoProfile -Command ^
  "$ports=8000,5173; $pids=@(); foreach($p in $ports){ try { $pids += (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction Stop).OwningProcess } catch {} }; $pids = $pids | Sort-Object -Unique; if($pids){ foreach($id in $pids){ try { Stop-Process -Id $id -Force -ErrorAction Stop; Write-Host ('   Stopped process ' + $id) } catch {} } } else { Write-Host '   Nothing was running on ports 8000 / 5173.' }"

echo.
echo   Done. Fathom has been stopped.
timeout /t 3 /nobreak >nul
exit /b 0
