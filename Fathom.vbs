' ============================================================
'   Fathom - one button to open and close the app
'
'   Not running  -> starts the backend + frontend with no
'                   terminal windows and opens the browser.
'   Running      -> stops both servers.
'
'   Code changes load by themselves while it runs (backend
'   --reload, frontend hot reload), so no restart is needed.
'
'   Closing every Fathom tab also stops it automatically after
'   about 20 seconds, so you rarely need the second click.
'   Pin a shortcut to this file (icon: fathom.ico).
' ============================================================
Option Explicit
Dim sh, fso, proj, running
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
proj = fso.GetParentFolderName(WScript.ScriptFullName)

Const PORTS = "8000,5173"

' Exit code 0 when something is listening on the backend port.
Function IsRunning()
    IsRunning = (sh.Run("powershell -NoProfile -WindowStyle Hidden -Command " & _
        """if(Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue){exit 0}else{exit 1}""", 0, True) = 0)
End Function

Sub StopServers()
    sh.Run "powershell -NoProfile -WindowStyle Hidden -Command ""foreach($p in " & PORTS & _
        "){$c=Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; " & _
        "if($c){$c.OwningProcess|Sort-Object -Unique|ForEach-Object{Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue}}}""", 0, True
End Sub

' Small message that closes itself after a few seconds.
Sub Toast(text, seconds)
    sh.Popup text, seconds, "Fathom", 64
End Sub

If IsRunning() Then
    StopServers
    Toast "Fathom stopped.", 2
    WScript.Quit
End If

' ---- start ----
If Not fso.FileExists(proj & "\backend\.venv\Scripts\python.exe") Or _
   Not fso.FolderExists(proj & "\frontend\node_modules") Then
    MsgBox "Fathom is not set up yet." & vbCrLf & _
           "Run 'Setup Fathom.bat' once first.", vbExclamation, "Fathom"
    WScript.Quit
End If

StopServers   ' clear a half-dead instance holding the frontend port

' FATHOM_AUTOSTOP=1 arms the watchdog: once every Fathom tab is closed, the
' backend shuts itself down and stops the frontend too.
sh.Run "cmd /c cd /d """ & proj & "\backend"" && set FATHOM_AUTOSTOP=1 && .venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --reload --reload-dir app", 0, False
sh.Run "cmd /c cd /d """ & proj & "\frontend"" && npm run dev", 0, False

' Open the browser as soon as the frontend answers (max ~20 s).
Dim http, i, ready, st
ready = False
For i = 1 To 40
    WScript.Sleep 500
    On Error Resume Next
    Set http = CreateObject("MSXML2.XMLHTTP")
    http.Open "GET", "http://localhost:5173/", False
    http.Send
    st = 0
    st = http.Status
    If Err.Number = 0 And st = 200 Then ready = True
    Err.Clear
    On Error GoTo 0
    If ready Then Exit For
Next
sh.Run "http://localhost:5173"
