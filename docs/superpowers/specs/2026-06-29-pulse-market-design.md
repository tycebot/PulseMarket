# PulseMarket — Design Spec
**Date:** 2026-06-29
**Project root:** `C:\Scripts\pulse-market`

---

## Overview

PulseMarket is a portfolio project demonstrating a production-style AWS data lake pipeline feeding a polished Next.js market dashboard. It tracks ~15 ETFs representing global markets, allowing users to compare their performance over time. No authentication required — public-facing demo.

**Resume story:** "Built a scheduled data lake pipeline (EventBridge → Lambda → S3 Parquet → Athena) feeding a real-time ETF comparison dashboard with a TradingView-grade charting UI."

---

## Architecture

```
[EventBridge cron: 5pm ET weekdays]
        ↓
[Lambda: Ingest (Python)]
  - Fetches OHLCV for 15 ETFs via yfinance
  - Writes Parquet to S3: raw/date=YYYY-MM-DD/etfs.parquet
        ↓
[Lambda: Materialize (Python)]  ← triggered by Step Functions after Ingest
  - Runs 2 Athena queries via Glue catalog
  - Writes merged JSON to S3: materialized/latest.json
        ↓
[Next.js API Route: GET /api/market]
  - Reads latest.json from S3 via AWS SDK
  - Returns to client (sub-100ms)
        ↓
[Next.js Frontend — Vercel]
  - Comparison Dashboard (home)
  - ETF Detail View (/etf/[ticker])
```

---

## ETFs Tracked (15)

| Category | Tickers |
|----------|---------|
| US Equity | SPY, QQQ, IWM, DIA |
| International | EFA, EEM, FXI |
| Sectors | XLK, XLF, XLE, XLV |
| Fixed Income | TLT, HYG |
| Commodities | GLD, USO |

---

## AWS Infrastructure

- **S3 bucket:** `pulsemarket-lake`
  - `raw/date=YYYY-MM-DD/etfs.parquet` — daily OHLCV snapshots
  - `materialized/latest.json` — pre-built query results consumed by frontend
- **Glue Data Catalog:** database `pulsemarket_db`, table `etf_ohlcv` partitioned by `date`
- **Athena:** queries via Glue catalog, results written to `s3://pulsemarket-lake/athena-results/`
- **Step Functions:** sequential state machine — Ingest → Materialize
- **EventBridge:** triggers Step Functions at `cron(0 21 ? * MON-FRI *)` (5pm ET weekdays)
- **IAM:** least-privilege roles for each Lambda
- **Infrastructure-as-code:** AWS SAM (`template.yaml`)

---

## Data Pipeline

### Ingest Lambda
- **Runtime:** Python 3.12
- **Dependencies:** `yfinance`, `pandas`, `pyarrow` (Lambda layer)
- **Logic:**
  1. Fetch OHLCV for all 15 tickers via `yf.download(tickers, period="1d", interval="1d")`
  2. Reshape to long format: columns `[ticker, date, open, high, low, close, volume]`
  3. Write as Parquet to `s3://pulsemarket-lake/raw/date=<today>/etfs.parquet`
  4. Run Athena `MSCK REPAIR TABLE` to register new partition

### Materialize Lambda
- **Runtime:** Python 3.12
- **Dependencies:** `boto3` (built-in)
- **Athena Query 1 — `latest_snapshot`:**
  ```sql
  WITH ranked AS (
    SELECT ticker, date, close,
      LAG(close, 1)   OVER (PARTITION BY ticker ORDER BY date) AS prev_1d,
      LAG(close, 5)   OVER (PARTITION BY ticker ORDER BY date) AS prev_7d,
      LAG(close, 21)  OVER (PARTITION BY ticker ORDER BY date) AS prev_30d,
      LAG(close, 252) OVER (PARTITION BY ticker ORDER BY date) AS prev_1y
    FROM etf_ohlcv
  )
  SELECT ticker, date, close,
    ROUND((close - prev_1d) / prev_1d * 100, 2) AS pct_1d,    -- 1 trading day
    ROUND((close - prev_7d) / prev_7d * 100, 2) AS pct_1w,    -- ~5 trading days = 1 week
    ROUND((close - prev_30d) / prev_30d * 100, 2) AS pct_1m,  -- ~21 trading days = 1 month
    ROUND((close - prev_1y) / prev_1y * 100, 2) AS pct_1y     -- ~252 trading days = 1 year
  FROM ranked
  WHERE date = (SELECT MAX(date) FROM etf_ohlcv)
  ```
- **Athena Query 2 — `history`:**
  ```sql
  SELECT ticker, date, close, volume
  FROM etf_ohlcv
  WHERE date >= DATE_ADD('day', -365, CURRENT_DATE)
  ORDER BY ticker, date
  ```
- **Output:** merges both results into `latest.json`:
  ```json
  {
    "updated_at": "2026-06-29",
    "snapshot": [ { "ticker": "SPY", "close": 542.10, "pct_1d": 0.42, ... } ],
    "history": [ { "ticker": "SPY", "date": "2025-06-29", "close": 498.20, "volume": 72000000 } ]
  }
  ```

---

## Frontend

### Stack
- **Framework:** Next.js 14 (App Router)
- **Styling:** Tailwind CSS
- **Charts:** `lightweight-charts` v4 (TradingView's open-source library)
- **Fonts:** Inter (UI), JetBrains Mono (numbers/tickers)
- **Deployment:** Vercel (AWS credentials as env vars)

### Visual Design
- Background: `#080808`
- Glass cards: `background: rgba(255,255,255,0.03)`, `border: 1px solid rgba(255,255,255,0.06)`
- Positive returns: `#00ff88` (electric green)
- Negative returns: `#ff4d4d` (red)
- Neutral/accent: `#6366f1` (indigo)
- Typography: clean, minimal — no sidebars, no clutter

### Views

**Comparison Dashboard (`/`)**
- Top bar: time range tabs (1W | 1M | 3M | 1Y) + "Normalize" toggle
- Full-width multi-line chart: all 15 ETFs as % return from common baseline when normalized; absolute price when not
- ETF card grid below: ticker, full name, current price, 1D % change (colored), sparkline
- Clicking a card routes to `/etf/[ticker]`

**ETF Detail View (`/etf/[ticker]`)**
- Full-width candlestick chart (1 year daily OHLCV, via lightweight-charts)
- Stats bar: current price, 1D / 7D / 30D / 1Y % return, 52W high/low
- "Add to comparison" button that appends ticker to comparison chart

### API Route
- `GET /api/market` — reads `s3://pulsemarket-lake/materialized/latest.json` via `@aws-sdk/client-s3`, returns parsed JSON

---

## Cline Execution Documents

The implementation is split into 8 documents, each executable independently in a Cline session with Qwen 3 Coder 30b. Each document is fully self-contained with all context needed.

| # | File | Scope |
|---|------|-------|
| 1 | `01-aws-infrastructure.md` | S3, Glue DB/table, IAM roles, SAM template.yaml |
| 2 | `02-ingest-lambda.md` | Python ingest Lambda + Lambda layer + EventBridge |
| 3 | `03-materialize-lambda.md` | Python materialize Lambda + Step Functions state machine |
| 4 | `04-nextjs-setup.md` | Next.js 14 scaffold, Tailwind, fonts, `/api/market` route |
| 5 | `05-ui-foundation.md` | Global styles, dark theme tokens, glass card component, layout shell |
| 6 | `06-comparison-dashboard.md` | Multi-line normalized chart, ETF card grid, time range selector |
| 7 | `07-etf-detail-view.md` | Candlestick chart, stats bar, compare button, `/etf/[ticker]` route |
| 8 | `08-polish-and-deploy.md` | Loading skeletons, error states, Vercel config, env vars, README |

---

## Key Constraints

- **No auth** — fully public demo
- **No real-time data** — daily snapshots only; frontend reads pre-built JSON
- **Free data source** — `yfinance` requires no API key
- **AWS free tier** — S3, Lambda, Athena, Glue, Step Functions, EventBridge all have generous free tiers; small dataset keeps costs near zero
- **Qwen 3 Coder compatibility** — each execution doc is self-contained, scoped small enough for a single Cline session; no document depends on memory from a previous chat

---

## Success Criteria

1. Nightly pipeline runs without errors and `latest.json` is updated
2. Comparison dashboard loads in under 500ms
3. All 15 ETFs visible on the chart with correct normalized % returns
4. Detail view shows a full year of candlestick data
5. UI is visually impressive — dark, clean, glass cards, green/red returns, TradingView-quality charts
6. Deployable to Vercel with a single `vercel --prod` command
