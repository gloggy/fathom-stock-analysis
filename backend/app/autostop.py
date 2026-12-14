"""Auto-stop watchdog.

When the app is launched in "app mode" (env var FATHOM_AUTOSTOP=1, set by the
Fathom.vbs launcher), the browser sends a heartbeat every few seconds. If no
heartbeat arrives for AUTOSTOP_TIMEOUT seconds -- i.e. the user closed every
Fathom tab -- this watchdog shuts the backend down *and* kills the frontend
dev server, so nothing is left running in the background.

It does nothing unless FATHOM_AUTOSTOP is set, so normal/manual `uvicorn`
sessions are never affected.
"""
import logging
import os
import subprocess
import threading
import time

log = logging.getLogger("fathom.autostop")

AUTOSTOP_TIMEOUT = 20  # seconds with no heartbeat before shutting down
_CHECK_EVERY = 3       # seconds between watchdog checks
_FRONTEND_PORT = 5173
_BACKEND_PORT = 8000

_last_beat: float | None = None
_lock = threading.Lock()


def enabled() -> bool:
    return os.environ.get("FATHOM_AUTOSTOP") == "1"


def heartbeat() -> None:
    """Called by the /api/heartbeat endpoint each time a tab pings."""
    global _last_beat
    with _lock:
        _last_beat = time.time()


def _kill_frontend() -> None:
    """Stop the Vite dev server, and the uvicorn reloader process if there is
    one (with --reload it owns port 8000 and would otherwise outlive us)."""
    me = os.getpid()
    try:
        subprocess.run(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                (
                    f"foreach($p in {_FRONTEND_PORT},{_BACKEND_PORT}){{"
                    "$c=Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; "
                    "if($c){ $c.OwningProcess | Sort-Object -Unique | "
                    f"Where-Object {{ $_ -ne {me} }} | "
                    "ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue } } }"
                ),
            ],
            timeout=10,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except Exception as exc:  # pragma: no cover - best effort
        log.warning("Could not stop frontend: %s", exc)


def _watch() -> None:
    # Wait for the first heartbeat before we start counting, so we never shut
    # down during the few seconds before the browser has opened.
    while True:
        with _lock:
            started = _last_beat is not None
        if started:
            break
        time.sleep(_CHECK_EVERY)

    while True:
        time.sleep(_CHECK_EVERY)
        with _lock:
            idle = time.time() - _last_beat if _last_beat else 0
        if idle > AUTOSTOP_TIMEOUT:
            log.info("No heartbeat for %.0fs - shutting Fathom down.", idle)
            _kill_frontend()
            os._exit(0)  # hard-exit uvicorn (and its reloader, if any)


def start() -> None:
    if not enabled():
        return
    threading.Thread(target=_watch, daemon=True, name="fathom-autostop").start()
    log.info("Auto-stop watchdog armed (timeout %ss).", AUTOSTOP_TIMEOUT)
