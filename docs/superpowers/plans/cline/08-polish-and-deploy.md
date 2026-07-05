# Cline Execution Doc 08: Polish + Deploy

## Project Context

PulseMarket is an ETF comparison dashboard backed by an AWS data lake. Docs 01–07 built the full pipeline and frontend. The app is functionally complete. This doc adds loading states, error handling, and deploys to Vercel.

## Prerequisites

- Doc 07 completed: `/etf/SPY` shows candlestick chart + stats bar
- Vercel CLI installed: `npm i -g vercel`
- Vercel account created at vercel.com

## Goal

After this doc, PulseMarket is live on a Vercel URL with:
- Skeleton loading states while data fetches
- A graceful error state if S3 is unreachable
- Sub-500ms page loads (data is cached on CDN edge for 1 hour)

---

## Steps

### Step 1: Create the LoadingSkeleton component

**File: `frontend/src/components/ui/LoadingSkeleton.tsx`**

```typescript
export function ChartSkeleton() {
  return (
    <div className="w-full rounded-lg bg-[rgba(255,255,255,0.02)] animate-pulse" style={{ height: 380 }} />
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-4 space-y-3 animate-pulse">
      <div className="h-5 w-12 bg-[rgba(255,255,255,0.05)] rounded" />
      <div className="h-3 w-20 bg-[rgba(255,255,255,0.04)] rounded" />
      <div className="h-6 w-24 bg-[rgba(255,255,255,0.05)] rounded" />
      <div className="h-3 w-16 bg-[rgba(255,255,255,0.04)] rounded" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="h-8 w-48 bg-[rgba(255,255,255,0.05)] rounded animate-pulse" />
        <div className="h-4 w-64 bg-[rgba(255,255,255,0.03)] rounded animate-pulse" />
      </div>
      <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-4">
        <ChartSkeleton />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {Array.from({ length: 15 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <div className="h-4 w-16 bg-[rgba(255,255,255,0.04)] rounded animate-pulse" />
        <div className="h-8 w-32 bg-[rgba(255,255,255,0.05)] rounded animate-pulse" />
      </div>
      <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-5">
        <div className="grid grid-cols-4 lg:grid-cols-8 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-1">
              <div className="h-3 w-8 bg-[rgba(255,255,255,0.04)] rounded animate-pulse" />
              <div className="h-4 w-16 bg-[rgba(255,255,255,0.05)] rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-4">
        <div className="w-full rounded-lg bg-[rgba(255,255,255,0.02)] animate-pulse" style={{ height: 440 }} />
      </div>
    </div>
  );
}
```

---

### Step 2: Create the ErrorState component

**File: `frontend/src/components/ui/ErrorState.tsx`**

```typescript
interface ErrorStateProps {
  message?: string;
}

export function ErrorState({ message = "Failed to load market data. Please try again." }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24 space-y-4">
      <div className="w-12 h-12 rounded-full border border-[#ff4d4d30] bg-[#ff4d4d10] flex items-center justify-center">
        <span className="text-[#ff4d4d] text-xl">!</span>
      </div>
      <p className="text-[#a1a1aa] text-sm">{message}</p>
      <button
        onClick={() => window.location.reload()}
        className="text-xs px-4 py-2 rounded-lg bg-[rgba(255,255,255,0.05)] text-[#a1a1aa] hover:text-[#f8f8f8] transition-colors"
      >
        Reload
      </button>
    </div>
  );
}
```

---

### Step 3: Add error boundary to the home page

Replace `frontend/src/app/page.tsx` with:

```typescript
import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { DashboardSkeleton } from "@/components/ui/LoadingSkeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { MarketData } from "@/lib/types";

async function getMarketData(): Promise<MarketData> {
  const baseUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

  const res = await fetch(`${baseUrl}/api/market`, {
    next: { revalidate: 3600 },
  });

  if (!res.ok) throw new Error("Failed to fetch market data");
  return res.json();
}

async function Dashboard() {
  const data = await getMarketData();
  return <DashboardClient data={data} />;
}

export default function Home() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
```

---

### Step 4: Add error boundary to the detail page

Replace the top section of `frontend/src/app/etf/[ticker]/page.tsx`. Find the `getMarketData` function and update the full page to wrap with error handling. Replace the entire `page.tsx` file:

```typescript
import dynamic from "next/dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MarketData, ETF_NAMES } from "@/lib/types";
import { GlassCard } from "@/components/ui/GlassCard";
import { TickerBadge } from "@/components/ui/TickerBadge";
import { StatsBar } from "@/components/detail/StatsBar";
import { DetailSkeleton } from "@/components/ui/LoadingSkeleton";

const CandlestickChart = dynamic(
  () => import("@/components/charts/CandlestickChart").then((m) => m.CandlestickChart),
  {
    ssr: false,
    loading: () => (
      <div style={{ height: 440 }} className="bg-[rgba(255,255,255,0.02)] rounded-lg animate-pulse" />
    ),
  }
);

async function getMarketData(): Promise<MarketData> {
  const baseUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

  const res = await fetch(`${baseUrl}/api/market`, {
    next: { revalidate: 3600 },
  });

  if (!res.ok) throw new Error("Failed to fetch market data");
  return res.json();
}

interface Props {
  params: { ticker: string };
}

const VALID_TICKERS = new Set([
  "SPY", "QQQ", "IWM", "DIA",
  "EFA", "EEM", "FXI",
  "XLK", "XLF", "XLE", "XLV",
  "TLT", "HYG",
  "GLD", "USO",
]);

export async function generateStaticParams() {
  return Array.from(VALID_TICKERS).map((ticker) => ({ ticker }));
}

async function DetailContent({ ticker }: { ticker: string }) {
  const data = await getMarketData();
  const snapshot = data.snapshot.find((s) => s.ticker === ticker);

  if (!snapshot) notFound();

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/" className="text-[#52525b] hover:text-[#a1a1aa] transition-colors text-sm">
          ← Markets
        </Link>
        <div className="flex items-center gap-3">
          <TickerBadge ticker={ticker} size="md" />
          <div>
            <h1 className="text-xl font-semibold text-[#f8f8f8]">
              {ETF_NAMES[ticker] ?? ticker}
            </h1>
            <p className="text-[#52525b] text-xs">Updated {snapshot.last_updated}</p>
          </div>
        </div>
      </div>

      <GlassCard className="p-5">
        <StatsBar snapshot={snapshot} history={data.history} />
      </GlassCard>

      <GlassCard glow className="p-4">
        <p className="text-sm text-[#a1a1aa] mb-4">1 Year · Daily OHLCV</p>
        <CandlestickChart history={data.history} ticker={ticker} />
      </GlassCard>
    </div>
  );
}

export default function ETFDetailPage({ params }: Props) {
  const ticker = params.ticker.toUpperCase();
  if (!VALID_TICKERS.has(ticker)) notFound();

  return (
    <Suspense fallback={<DetailSkeleton />}>
      <DetailContent ticker={ticker} />
    </Suspense>
  );
}
```

---

### Step 5: Create vercel.json

**File: `frontend/vercel.json`**

```json
{
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "outputDirectory": ".next",
  "env": {
    "AWS_REGION": "us-east-1"
  }
}
```

---

### Step 6: Add environment variables to Vercel

Before deploying, you need to add AWS credentials to Vercel. Each command below must be run as a single line (the shell does not carry `cd` over between separate commands — see `AGENTS.md`).

```bash
cd frontend; vercel env add AWS_ACCESS_KEY_ID
```

Paste your AWS access key when prompted. Set environment: Production, Preview, Development.

```bash
cd frontend; vercel env add AWS_SECRET_ACCESS_KEY
```

Paste your AWS secret key.

```bash
cd frontend; vercel env add S3_BUCKET_NAME
```

Enter: `pulsemarket-lake`

---

### Step 7: Deploy

```bash
cd frontend; vercel --prod
```

First time: follow prompts to link your Vercel account. Accept all defaults for project settings.

Expected output:
```
✓ Deployed to production.
🔍  Inspect: https://vercel.com/your-username/pulse-market/...
✅  Production: https://pulse-market-xxx.vercel.app
```

---

### Step 8: Verify production

Open the production URL.

Expected:
- Dark page loads in under 500ms (data cached at CDN edge)
- Comparison chart renders with 5 default ETF lines
- ETF cards show live prices and returns
- Clicking a card goes to the detail view
- Candlestick chart renders on detail view
- No console errors

---

### Step 9: Final smoke test checklist

- [ ] Home page loads under 500ms (check Network tab in DevTools)
- [ ] Time range tabs (1W / 1M / 3M / 1Y) change the chart
- [ ] Toggling ETF cards on/off updates the chart
- [ ] `/etf/SPY` shows candlestick chart
- [ ] `/etf/GLD` shows candlestick chart
- [ ] Stats bar shows 8 metrics
- [ ] "← Markets" link returns to home
- [ ] No layout breaks on mobile (375px viewport)

---

## Done

PulseMarket is live. Share the Vercel URL on your resume/portfolio.

**Resume bullet points:**
- "Built a serverless data lake on AWS (S3, Glue, Athena) with a nightly ETF ingestion pipeline via Lambda + EventBridge + Step Functions"
- "Designed and implemented a financial market comparison dashboard with TradingView-grade charts in Next.js + TypeScript, deployed to Vercel"
- "Architected a pre-materialization pattern to serve sub-100ms API responses from a data lake without query-time Athena costs"
