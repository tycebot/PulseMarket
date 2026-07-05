# PulseMarket Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build PulseMarket — a daily ETF comparison dashboard backed by an AWS data lake (S3 + Athena) with a polished Next.js frontend deployed to Vercel.

**Architecture:** EventBridge Scheduler → Step Functions → Ingest Lambda (yfinance → S3 Parquet) → Materialize Lambda (Athena → S3 JSON) → Next.js API route reads pre-built JSON → Vercel-hosted frontend.

**Tech Stack:** Python 3.12, AWS SAM, Next.js 14 App Router, TypeScript, Tailwind CSS, lightweight-charts v4, @aws-sdk/client-s3 v3

## Global Constraints

- Project root: `C:\Scripts\pulse-market\`
- Infrastructure code: `infrastructure/`
- Frontend (Next.js app): `frontend/`
- Cline execution docs: `docs/superpowers/plans/cline/`
- AWS region: `us-east-1`
- S3 bucket: `pulsemarket-lake` (append account ID suffix if name conflict)
- ETFs (15): SPY, QQQ, IWM, DIA, EFA, EEM, FXI, XLK, XLF, XLE, XLV, TLT, HYG, GLD, USO
- No auth, no real-time data, daily snapshots only
- Each Cline doc is fully self-contained — execute one per Cline session, in order

---

### Task 1: AWS Infrastructure
**Cline doc:** `docs/superpowers/plans/cline/01-aws-infrastructure.md`

**Files:**
- Create: `infrastructure/template.yaml`
- Create: `infrastructure/samconfig.toml`
- Create: `infrastructure/functions/ingest/handler.py` (placeholder)
- Create: `infrastructure/functions/materialize/handler.py` (placeholder)

- [ ] Follow `docs/superpowers/plans/cline/01-aws-infrastructure.md`
- [ ] Verify: `aws s3 ls | grep pulsemarket` shows both buckets

---

### Task 2: Ingest Lambda
**Cline doc:** `docs/superpowers/plans/cline/02-ingest-lambda.md`

**Files:**
- Replace: `infrastructure/functions/ingest/handler.py`
- Create: `infrastructure/functions/ingest/requirements.txt`
- Create: `infrastructure/scripts/backfill.py`
- Modify: `infrastructure/template.yaml` (add Lambda layer)

- [ ] Follow `docs/superpowers/plans/cline/02-ingest-lambda.md`
- [ ] Verify: `aws s3 ls s3://pulsemarket-lake/raw/` shows date-partitioned folders

---

### Task 3: Materialize Lambda
**Cline doc:** `docs/superpowers/plans/cline/03-materialize-lambda.md`

**Files:**
- Replace: `infrastructure/functions/materialize/handler.py`
- Modify: `infrastructure/template.yaml` (no new deps needed)

- [ ] Follow `docs/superpowers/plans/cline/03-materialize-lambda.md`
- [ ] Verify: `aws s3 cp s3://pulsemarket-lake/materialized/latest.json -` prints JSON

---

### Task 4: Next.js Setup + API Route
**Cline doc:** `docs/superpowers/plans/cline/04-nextjs-setup.md`

**Files:**
- Create: `frontend/` (Next.js 14 App Router scaffold)
- Create: `frontend/src/app/api/market/route.ts`
- Create: `frontend/src/lib/types.ts`
- Create: `frontend/.env.local`

- [ ] Follow `docs/superpowers/plans/cline/04-nextjs-setup.md`
- [ ] Verify: `GET http://localhost:3000/api/market` returns JSON with snapshot + history

---

### Task 5: UI Foundation
**Cline doc:** `docs/superpowers/plans/cline/05-ui-foundation.md`

**Files:**
- Modify: `frontend/src/app/globals.css`
- Replace: `frontend/src/app/layout.tsx`
- Create: `frontend/src/components/ui/GlassCard.tsx`
- Create: `frontend/src/components/ui/TickerBadge.tsx`
- Create: `frontend/src/lib/utils.ts`

- [ ] Follow `docs/superpowers/plans/cline/05-ui-foundation.md`
- [ ] Verify: `http://localhost:3000` shows dark background, glass card demo visible

---

### Task 6: Comparison Dashboard
**Cline doc:** `docs/superpowers/plans/cline/06-comparison-dashboard.md`

**Files:**
- Replace: `frontend/src/app/page.tsx`
- Create: `frontend/src/components/charts/MultiLineChart.tsx`
- Create: `frontend/src/components/dashboard/ETFCard.tsx`
- Create: `frontend/src/components/dashboard/TimeRangeSelector.tsx`
- Create: `frontend/src/components/dashboard/ETFGrid.tsx`

- [ ] Follow `docs/superpowers/plans/cline/06-comparison-dashboard.md`
- [ ] Verify: Home page shows multi-line chart + 15 ETF cards below

---

### Task 7: ETF Detail View
**Cline doc:** `docs/superpowers/plans/cline/07-etf-detail-view.md`

**Files:**
- Create: `frontend/src/app/etf/[ticker]/page.tsx`
- Create: `frontend/src/components/charts/CandlestickChart.tsx`
- Create: `frontend/src/components/detail/StatsBar.tsx`

- [ ] Follow `docs/superpowers/plans/cline/07-etf-detail-view.md`
- [ ] Verify: `/etf/SPY` shows candlestick chart + stats bar

---

### Task 8: Polish + Deploy
**Cline doc:** `docs/superpowers/plans/cline/08-polish-and-deploy.md`

**Files:**
- Create: `frontend/src/components/ui/LoadingSkeleton.tsx`
- Create: `frontend/src/components/ui/ErrorState.tsx`
- Create: `frontend/vercel.json`
- Modify: `frontend/src/app/page.tsx` (add Suspense + error boundary)
- Modify: `frontend/src/app/etf/[ticker]/page.tsx` (add Suspense + error boundary)

- [ ] Follow `docs/superpowers/plans/cline/08-polish-and-deploy.md`
- [ ] Verify: `vercel --prod` deploys and live URL loads under 500ms
