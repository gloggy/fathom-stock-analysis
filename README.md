# Fathom — fundamental stock analysis (FastAPI + React)

A full-stack web app for fundamental analysis of US stocks: company dashboards,
financial-statement charts, ratios, valuation, financial-health scores, a
screener, watchlists and portfolio tracking. Built entirely on free data
sources behind a caching layer, in English and Hebrew.

**Stack:** Python · FastAPI · SQLAlchemy · SQLite/Postgres · JWT auth ·
React 19 · TypeScript · Vite · Recharts

## Features

- **Company analysis:** price chart with ranges, key metrics, income / balance /
  cash-flow statements (annual + quarterly, absolute + growth), expandable charts.
- **Ratios & valuation:** computed P/E, D/E, current ratio and more; a
  multiples / reverse-projection valuation calculator.
- **Scores:** Piotroski F-Score (9 criteria) and Altman Z-Score with a full
  per-component breakdown, computed from SEC EDGAR annual filings.
- **Insights:** a deterministic, rule-based bull/bear summary synthesised from
  fundamentals, scores, growth and analyst estimates (no LLM).
- **Estimates:** revenue / EPS estimates, price targets and earnings-surprise history.
- **Compare:** up to 4 tickers side by side with overlaid charts.
- **Markets & macro:** market overview, macro indicators, Fear & Greed index, news.
- **Screener**, plus a per-user **watchlist** and **portfolio** (cost basis, P/L).
- **Auth:** sign-up / login with bcrypt-hashed passwords and JWT tokens.
- **Bilingual UI** (English / Hebrew) and light / dark themes.

## Architecture

```
frontend/ (React + Vite)  ──/api──►  backend/ (FastAPI)
                                       routers/    HTTP endpoints (stock, markets, screener,
                                                   watchlist, portfolio, auth, admin)
                                       services/   domain logic: metrics, ratios, scores,
                                                   insights, macro, news
                                       providers/  data sources: yfinance, SEC EDGAR, others
                                       cache.py    TTL cache in SQLite, keeps usage inside
                                                   free API rate limits
```

Each data type has its own cache lifetime (quotes minutes, statements days), so
repeat visits are fast and the free sources are not hammered.

## Run locally

See [RUN.md](RUN.md). In short:

```bash
# backend (port 8000)
cd backend
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # Windows
cp .env.example .env            # set JWT_SECRET
.venv/Scripts/python -m uvicorn app.main:app --port 8000 --reload

# frontend (port 5173, proxies /api to :8000)
cd frontend
npm install
npm run dev
```

On Windows, run `Setup Fathom.bat` once, then `Fathom.vbs` is a single button: click to open the app, click again to close it (closing all its tabs also stops it).
Deployment (Vercel + Render) is described in [DEPLOY.md](DEPLOY.md).

## Notes

- Data comes from free public sources and may be delayed or incomplete. This is
  a learning project, not investment advice.
- Never commit `backend/.env` or the `*.db` files (both are gitignored).
