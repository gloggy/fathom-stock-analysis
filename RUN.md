# Running Fathom locally

The app has two parts that both need to be running. Open **two terminals**.

## 1. Backend (FastAPI, port 8000)
```powershell
cd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --reload
```

## 2. Frontend (Vite + React, port 5173)
```powershell
cd frontend
npm run dev
```

Then open **http://localhost:5173** in your browser.

## Notes
- The frontend proxies `/api/*` to the backend on :8000, so **both must be running**.
- "This site can't be reached / ERR_CONNECTION_REFUSED" almost always means the
  Vite dev server (5173) isn't running — start it with step 2.
- First load of a ticker is slower (fetches + caches data); subsequent loads are fast.
- User data (watchlist, portfolio) lives in `backend/stockscope_user.db`.
  Cached market data lives in `backend/stockscope.db` (safe to delete to force a refresh).
