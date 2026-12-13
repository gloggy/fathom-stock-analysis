# Deploying Fathom

This guide takes you from local dev to a real public URL you can send to friends.

## Stack at a glance

- **Frontend:** Vite-built static SPA → **Vercel** (free)
- **Backend:** FastAPI + SQLite → **Render** (free tier; sleeps after 15 min idle, ~30 s cold start)
- **DB:** SQLite file on the Render persistent disk (or upgrade to Postgres via `DATABASE_URL`)

Estimated time end-to-end: **30–45 min** first time.

---

## 1. Pre-flight (do once, locally)

### Generate a real JWT secret
A leaked secret lets anyone forge logins. Generate one and **never commit it**:

```powershell
.\backend\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Copy the output. You'll paste it into Render's environment variables (NOT into a file you push to GitHub).

### Make sure your repo is on GitHub
Both Vercel and Render deploy from a Git repo.

```cmd
cd /d path\to\stockscope
git init
git add .
git commit -m "Fathom MVP"
```

The `.gitignore` already excludes `.env`, all `*.db`, and `node_modules` — you're safe to push.

Create an empty repo at https://github.com/new called `fathom` (Private is fine), then:

```cmd
git remote add origin https://github.com/YOUR_USERNAME/fathom.git
git branch -M main
git push -u origin main
```

---

## 2. Deploy the backend to Render

1. Go to https://render.com, sign in with GitHub, **New +** → **Web Service**.
2. Pick your `fathom` repo. Settings:
   - **Name:** `fathom-api`
   - **Region:** closest to you
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Plan:** Free
3. Under **Environment** → **Add Environment Variable**:
   - `JWT_SECRET` = the long string you generated above
   - `CORS_ORIGINS` = `https://your-app.vercel.app` *(you'll know the real URL after step 3; come back and update this)*
4. (Optional but recommended) Under **Disks** → **Add Disk**:
   - Mount path: `/var/data` · Size: 1 GB
   - Add another env var: `DATABASE_URL` = `sqlite:////var/data/fathom.db`
   - Without a persistent disk, the SQLite file is wiped on every redeploy — fine for testing, **not for real users**.
5. Click **Create Web Service**. First build takes 3–5 min. When done, copy the URL (e.g. `https://your-api.onrender.com`) and verify it works:
   ```
   https://your-api.onrender.com/api/health  → {"status":"ok"}
   ```

---

## 3. Deploy the frontend to Vercel

The frontend's dev `/api/*` proxy goes to `localhost:8000`. In production it needs to hit your Render URL. Add a tiny env-driven base:

If you haven't yet, add this line to `frontend/src/api/client.ts` near the top:
```ts
const API_BASE = import.meta.env.VITE_API_BASE ?? ''   // empty = same origin / vite proxy
```
…and prefix the fetch calls (`fetch(\`${API_BASE}/api${path}\`, …)`). Do the same in `frontend/src/auth.tsx`.

> If you'd like, ask me to make this change for you — it's a 5-line edit but it's important to get right.

Then:

1. Go to https://vercel.com, **Add New… → Project**, import your `fathom` repo.
2. **Root Directory:** `frontend`
3. **Framework Preset:** Vite (auto-detected)
4. Under **Environment Variables**:
   - `VITE_API_BASE` = `https://your-api.onrender.com` (your Render URL from step 2)
5. **Deploy.** Two minutes later you'll have something like `https://your-app.vercel.app`.
6. **Go back to Render** and update `CORS_ORIGINS` to that Vercel URL (Render → your service → Environment → Save → it auto-redeploys).

---

## 4. Smoke-test from your phone

1. Open the Vercel URL on your phone (not your laptop — confirms it's truly public).
2. Sign up with a real email.
3. Add AAPL to your watchlist.
4. Log out, log back in, watchlist still there. ✅

---

## 5. Send it to your friends

Just share the Vercel URL. They sign up themselves; nothing for you to provision.

**Heads-up about the free tier:** Render free spins down after 15 minutes idle, so the first request after a while takes ~30 s while it cold-starts. For zero-cold-start, upgrade Render to **Starter ($7/mo)**.

---

## What's still missing for a polished launch

The MVP is shippable but I'd add these before a wider audience:

- **Forgot password** (Phase 5) — without it, you have to reset friends' passwords by hand in the DB
- **Privacy / Terms / Disclaimer pages** (Phase 7) — important since the site shows financial data
- A custom domain (Vercel lets you map one for free; Render too)

---

## Quick reference: environment variables

| Var | Where | Example | Required? |
|---|---|---|---|
| `JWT_SECRET` | Render | (48-char random) | **Yes** in prod |
| `DATABASE_URL` | Render | `sqlite:////var/data/fathom.db` | Recommended |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Render | `10080` (7 days) | No (default 7 d) |
| `CORS_ORIGINS` | Render | `https://your-app.vercel.app` | **Yes** in prod |
| `VITE_API_BASE` | Vercel | `https://your-api.onrender.com` | **Yes** in prod |
