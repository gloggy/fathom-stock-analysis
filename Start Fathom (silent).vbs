' ============================================================
'   Fathom - silent launcher
'   Starts the backend + frontend with NO visible terminal
'   windows, then opens the app in your browser.
'   To stop the app later, run "Stop Fathom.bat".
' ============================================================
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Folder this script lives in
proj = fso.GetParentFolderName(WScript.ScriptFullName)

' Safety check: dependencies installed?
If Not fso.FileExists(proj & "\backend\.venv\Scripts\python.exe") Then
    MsgBox "Backend not set up yet." & vbCrLf & _
           "Please run 'Setup Fathom.bat' once first.", vbExclamation, "Fathom"
    WScript.Quit
End If
If Not fso.FolderExists(proj & "\frontend\node_modules") Then
    MsgBox "Frontend not set up yet." & vbCrLf & _
           "Please run 'Setup Fathom.bat' once first.", vbExclamation, "Fathom"
    WScript.Quit
End If

' Free ports 8000 (backend) and 5173 (frontend) from any stale instance first.
' The frontend is pinned to 5173 (strictPort) so login persists across launches;
' clearing it guarantees a clean, consistent origin every time.
sh.Run "powershell -NoProfile -WindowStyle Hidden -Command ""foreach($p in 8000,5173){$c=Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; if($c){$c.OwningProcess|Sort-Object -Unique|ForEach-Object{Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue}}}""", 0, True

' 0 = hidden window, False = don't wait.
' FATHOM_AUTOSTOP=1 arms the watchdog: once every Fathom tab is closed, the
' backend shuts itself down and stops the frontend too.
sh.Run "cmd /c cd /d """ & proj & "\backend"" && set FATHOM_AUTOSTOP=1 && .venv\Scripts\python.exe -m uvicorn app.main:app --port 8000", 0, False
sh.Run "cmd /c cd /d """ & proj & "\frontend"" && npm run dev", 0, False

' Give the servers time to start, then open the browser
WScript.Sleep 6000
sh.Run "http://localhost:5173"
