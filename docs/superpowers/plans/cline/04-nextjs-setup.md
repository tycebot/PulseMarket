# Cline Execution Doc 04: Next.js Setup + API Route

## Project Context

PulseMarket is an ETF comparison dashboard. Docs 01–03 built the AWS data lake pipeline. `s3://pulsemarket-lake/materialized/latest.json` exists and contains ETF snapshot + history data.

**This doc builds:** The Next.js 14 frontend project scaffold, Tailwind config, font setup, shared TypeScript types, and the `/api/market` API route that reads `latest.json` from S3.

## Prerequisites

- Node.js 18+ installed
- Doc 03 completed: `aws s3 cp s3://pulsemarket-lake/materialized/latest.json -` prints valid JSON
- AWS credentials configured (`aws configure`)

## Goal

After this doc, `http://localhost:3000/api/market` returns the full market JSON. The home page renders a plain `<pre>` dump of the data (UI comes in Doc 05).

## Project Structure After This Doc

```
frontend/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── market/
│   │   │       └── route.ts
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx          (temporary data dump)
│   └── lib/
│       └── types.ts
├── .env.local
├── next.config.ts
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## Steps

### Step 1: Scaffold the Next.js app

Run from `C:\Scripts\pulse-market\`:

```bash
cd C:\Scripts\pulse-market
npx create-next-app@14 frontend \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --no-git
```

When prompted, accept all defaults.

---

### Step 2: Install dependencies

```bash
cd frontend
npm install @aws-sdk/client-s3
npm install lightweight-charts
```

---

### Step 3: Create .env.local

**File: `frontend/.env.local`**

```bash
# AWS credentials for reading S3
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
AWS_REGION=us-east-1
S3_BUCKET_NAME=pulsemarket-lake
```

Replace `your_access_key_here` and `your_secret_key_here` with your actual AWS credentials.

To get your credentials: `aws configure list` shows the profile. If using a credentials file, find them at `~/.aws/credentials`.

---

### Step 4: Create shared TypeScript types

**File: `frontend/src/lib/types.ts`**

```typescript
export interface ETFSnapshot {
  ticker: string;
  last_updated: string;
  close: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  pct_1d: number | null;
  pct_1w: number | null;
  pct_1m: number | null;
  pct_1y: number | null;
}

export interface ETFHistory {
  ticker: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketData {
  updated_at: string;
  snapshot: ETFSnapshot[];
  history: ETFHistory[];
}

export const ETF_NAMES: Record<string, string> = {
  SPY: "S&P 500",
  QQQ: "NASDAQ 100",
  IWM: "Russell 2000",
  DIA: "Dow Jones",
  EFA: "Intl Developed",
  EEM: "Emerging Markets",
  FXI: "China Large Cap",
  XLK: "Technology",
  XLF: "Financials",
  XLE: "Energy",
  XLV: "Health Care",
  TLT: "Long-Term Bonds",
  HYG: "High Yield Bonds",
  GLD: "Gold",
  USO: "Oil",
};

export const ETF_COLORS: Record<string, string> = {
  SPY: "#6366f1",
  QQQ: "#00ff88",
  IWM: "#f59e0b",
  DIA: "#3b82f6",
  EFA: "#ec4899",
  EEM: "#10b981",
  FXI: "#f97316",
  XLK: "#8b5cf6",
  XLF: "#06b6d4",
  XLE: "#ef4444",
  XLV: "#84cc16",
  TLT: "#a855f7",
  HYG: "#14b8a6",
  GLD: "#fb923c",
  USO: "#e879f9",
};
```

---

### Step 5: Create the API route

**File: `frontend/src/app/api/market/route.ts`**

```typescript
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { MarketData } from "@/lib/types";

const s3 = new S3Client({
  region: process.env.AWS_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.S3_BUCKET_NAME ?? "pulsemarket-lake";
const KEY = "materialized/latest.json";

async function fetchMarketData(): Promise<MarketData> {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: KEY });
  const response = await s3.send(command);
  const body = await response.Body!.transformToString();
  return JSON.parse(body) as MarketData;
}

export async function GET() {
  try {
    const data = await fetchMarketData();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("Failed to fetch market data from S3:", error);
    return NextResponse.json(
      { error: "Failed to load market data" },
      { status: 500 }
    );
  }
}
```

---

### Step 6: Create temporary home page to verify data

Replace `frontend/src/app/page.tsx` with:

```typescript
import { MarketData } from "@/lib/types";

async function getMarketData(): Promise<MarketData> {
  const res = await fetch("http://localhost:3000/api/market", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch");
  return res.json();
}

export default async function Home() {
  const data = await getMarketData();
  return (
    <main style={{ padding: "2rem", fontFamily: "monospace", background: "#080808", color: "#fff", minHeight: "100vh" }}>
      <h1>PulseMarket — Data Check</h1>
      <p>Updated: {data.updated_at}</p>
      <p>Snapshot rows: {data.snapshot.length}</p>
      <p>History rows: {data.history.length}</p>
      <pre style={{ fontSize: "0.75rem", overflow: "auto" }}>
        {JSON.stringify(data.snapshot.slice(0, 3), null, 2)}
      </pre>
    </main>
  );
}
```

---

### Step 7: Run the dev server

```bash
cd frontend
npm run dev
```

---

### Step 8: Verify

Open `http://localhost:3000/api/market` in a browser.

Expected: JSON response with `updated_at`, `snapshot` (15 items), `history` (~7500 items).

Open `http://localhost:3000`.

Expected: Dark page showing "PulseMarket — Data Check" with 15 snapshot rows and the first 3 ETFs printed as JSON.

---

## Done

Next.js is scaffolded and wired to S3. Proceed to `05-ui-foundation.md`.
