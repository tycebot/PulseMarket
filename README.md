# PulseMarket

A daily ETF comparison dashboard backed by a serverless AWS data lake.

**Live demo:** https://pulse-market-gw5ppj5oe-trelly1.vercel.app/

## Overview

PulseMarket tracks 15 major ETFs (SPY, QQQ, IWM, DIA, EFA, EEM, FXI, XLK, XLF, XLE, XLV, TLT, HYG, GLD, USO) with daily OHLCV snapshots. A nightly pipeline ingests fresh market data, pre-computes returns, and materializes everything into a single JSON file — so the frontend serves sub-500ms page loads without ever running a live query against the data lake.

## Architecture

```
EventBridge Scheduler
        │
        ▼
Step Functions
        │
   ┌────┴────┐
   ▼         ▼
Ingest    Materialize
Lambda    Lambda
   │         │
   ▼         ▼
S3 (raw    Athena query →
 Parquet)  S3 (materialized
           JSON)
                │
                ▼
        Next.js API route
                │
                ▼
        Vercel-hosted frontend
```

1. **Ingest Lambda** pulls the latest daily OHLCV bars via `yfinance` and writes them to S3 as date-partitioned Parquet.
2. **Materialize Lambda** runs Athena queries against the Parquet data (via a Glue Data Catalog table with partition projection), computing 1D/1W/1M/1Y returns and 1-year history per ticker, and writes the result as a single `materialized/latest.json` object.
3. The **Next.js frontend** reads that JSON directly from S3 (no live Athena queries at request time) and renders it with ISR caching (1-hour revalidation).

## Tech Stack

**Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, [lightweight-charts](https://github.com/tradingview/lightweight-charts), `@aws-sdk/client-s3`

**Infrastructure:** AWS SAM, Python 3.12, S3, Glue, Athena, Lambda, Step Functions, EventBridge Scheduler

## Features

- Multi-line comparison chart normalizing all tracked ETFs to % return over a selectable time range (1W/1M/3M/1Y)
- Toggle individual tickers on/off directly from the market grid
- Per-ETF detail view with a full year of daily candlesticks and a key-stats bar (price, returns, 52-week high/low, volume)
- Loading skeletons and error boundaries throughout
- Dark, glass-panel UI

## Project Structure

```
├── docs/                   Implementation plan and design spec
├── frontend/                Next.js application (deployed to Vercel)
│   └── src/
│       ├── app/              Routes: home dashboard, /etf/[ticker] detail
│       ├── components/       Charts, dashboard, detail, and UI primitives
│       └── lib/               Shared types, S3 data-fetching, formatting utils
└── infrastructure/           AWS SAM template + Lambda source
    ├── functions/             Ingest and Materialize Lambda handlers
    ├── layers/                 Shared Python dependencies (yfinance, pandas, pyarrow)
    └── scripts/                One-off backfill script
```

## Getting Started

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Requires a `.env.local` with AWS credentials scoped to read `materialized/latest.json` from the data lake bucket:

```
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=us-east-1
S3_BUCKET_NAME=pulsemarket-lake
```

### Infrastructure

```bash
cd infrastructure
sam build --use-container
sam deploy
```

Deploys the S3 buckets, Glue database/table, Athena workgroup, both Lambdas, the Step Functions state machine, and the EventBridge schedule (weekdays at 5pm ET).
