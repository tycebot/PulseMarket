# Cline Execution Doc 07: ETF Detail View

## Project Context

PulseMarket is an ETF comparison dashboard. Doc 06 built the main comparison dashboard with a multi-line chart and ETF card grid. Clicking an ETF card navigates to `/etf/[ticker]` which currently returns a 404.

**This doc builds:** The ETF detail view — a full-width candlestick chart for 1 year of OHLCV data, a stats bar showing key metrics, and a back button.

## Prerequisites

- Doc 06 completed: home page shows comparison chart + ETF card grid
- `npm run dev` running in `frontend/`

## Key Technical Notes

- **Installed version is `lightweight-charts@5.2.0`.** v5 removed `chart.addCandlestickSeries(options)`. Series are created via `chart.addSeries(CandlestickSeries, options)`, where `CandlestickSeries` is a series-definition value imported from `"lightweight-charts"` alongside `createChart`. The CandlestickChart code below already reflects the v5 API — do not revert to `addCandlestickSeries`.

## File Structure After This Doc

```
frontend/src/
├── app/
│   └── etf/
│       └── [ticker]/
│           └── page.tsx           (new)
└── components/
    ├── charts/
    │   └── CandlestickChart.tsx   (new)
    └── detail/
        └── StatsBar.tsx           (new)
```

---

## Steps

### Step 1: Create the CandlestickChart component

**File: `frontend/src/components/charts/CandlestickChart.tsx`**

```typescript
"use client";

import { useEffect, useRef } from "react";
import { ETFHistory } from "@/lib/types";

interface CandlestickChartProps {
  history: ETFHistory[];
  ticker: string;
}

export function CandlestickChart({ history, ticker }: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (!containerRef.current || history.length === 0) return;

    import("lightweight-charts").then(({ createChart, ColorType, CandlestickSeries }) => {
      if (!containerRef.current) return;

      chartRef.current?.remove();
      observerRef.current?.disconnect();

      const chart = createChart(containerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: "#a1a1aa",
        },
        grid: {
          vertLines: { color: "rgba(255,255,255,0.04)" },
          horzLines: { color: "rgba(255,255,255,0.04)" },
        },
        crosshair: {
          mode: 1,
        },
        rightPriceScale: {
          borderColor: "rgba(255,255,255,0.06)",
        },
        timeScale: {
          borderColor: "rgba(255,255,255,0.06)",
          timeVisible: true,
        },
        width: containerRef.current.clientWidth,
        height: 440,
      });

      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: "#00ff88",
        downColor: "#ff4d4d",
        borderUpColor: "#00ff88",
        borderDownColor: "#ff4d4d",
        wickUpColor: "#00ff8870",
        wickDownColor: "#ff4d4d70",
      });

      const data = history
        .filter((row) => row.ticker === ticker)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((row) => ({
          time: row.date as any,
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
        }));

      candleSeries.setData(data);
      chart.timeScale().fitContent();

      chartRef.current = chart;
      observerRef.current = new ResizeObserver(() => {
        if (containerRef.current && chartRef.current) {
          chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        }
      });
      observerRef.current.observe(containerRef.current);
    });

    return () => {
      observerRef.current?.disconnect();
      chartRef.current?.remove();
      chartRef.current = null;
    };
  }, [history, ticker]);

  return <div ref={containerRef} className="w-full" style={{ height: 440 }} />;
}
```

---

### Step 2: Create the StatsBar component

**File: `frontend/src/components/detail/StatsBar.tsx`**

```typescript
import { ETFSnapshot, ETFHistory } from "@/lib/types";
import { formatPrice, formatPct, formatVolume, pctColor } from "@/lib/utils";

interface StatsBarProps {
  snapshot: ETFSnapshot;
  history: ETFHistory[];
}

function StatItem({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[#52525b] text-xs">{label}</span>
      <span
        className="font-mono text-sm font-medium"
        style={{ color: color ?? "#f8f8f8" }}
      >
        {value}
      </span>
    </div>
  );
}

export function StatsBar({ snapshot, history }: StatsBarProps) {
  const tickerHistory = history.filter((row) => row.ticker === snapshot.ticker);
  const closes = tickerHistory.map((r) => r.close);
  const high52w = closes.length > 0 ? Math.max(...closes) : null;
  const low52w = closes.length > 0 ? Math.min(...closes) : null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
      <StatItem label="Price" value={formatPrice(snapshot.close)} />
      <StatItem
        label="1D"
        value={formatPct(snapshot.pct_1d)}
        color={pctColor(snapshot.pct_1d)}
      />
      <StatItem
        label="1W"
        value={formatPct(snapshot.pct_1w)}
        color={pctColor(snapshot.pct_1w)}
      />
      <StatItem
        label="1M"
        value={formatPct(snapshot.pct_1m)}
        color={pctColor(snapshot.pct_1m)}
      />
      <StatItem
        label="1Y"
        value={formatPct(snapshot.pct_1y)}
        color={pctColor(snapshot.pct_1y)}
      />
      <StatItem label="52W High" value={formatPrice(high52w)} />
      <StatItem label="52W Low" value={formatPrice(low52w)} />
      <StatItem label="Volume" value={formatVolume(snapshot.volume)} />
    </div>
  );
}
```

---

### Step 3: Create the ETF detail page

**File: `frontend/src/app/etf/[ticker]/page.tsx`**

```typescript
import dynamic from "next/dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketData, ETF_NAMES } from "@/lib/types";
import { GlassCard } from "@/components/ui/GlassCard";
import { TickerBadge } from "@/components/ui/TickerBadge";
import { StatsBar } from "@/components/detail/StatsBar";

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

export default async function ETFDetailPage({ params }: Props) {
  const ticker = params.ticker.toUpperCase();

  if (!VALID_TICKERS.has(ticker)) {
    notFound();
  }

  const data = await getMarketData();
  const snapshot = data.snapshot.find((s) => s.ticker === ticker);

  if (!snapshot) {
    notFound();
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/"
          className="text-[#52525b] hover:text-[#a1a1aa] transition-colors text-sm"
        >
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

      {/* Stats */}
      <GlassCard className="p-5">
        <StatsBar snapshot={snapshot} history={data.history} />
      </GlassCard>

      {/* Candlestick chart */}
      <GlassCard glow className="p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-[#a1a1aa]">1 Year · Daily OHLCV</p>
        </div>
        <CandlestickChart history={data.history} ticker={ticker} />
      </GlassCard>
    </div>
  );
}
```

---

### Step 4: Verify

With `npm run dev` running, click any ETF card on the home page (or navigate to `http://localhost:3000/etf/SPY`).

Expected:
- "← Markets" back link
- Ticker badge + full ETF name ("S&P 500") + date
- Stats bar: Price, 1D, 1W, 1M, 1Y, 52W High, 52W Low, Volume
- Full-width candlestick chart (1 year of daily OHLCV, green up candles / red down candles)
- Clicking "← Markets" returns to home

Also test a few other tickers: `/etf/GLD`, `/etf/EEM`, `/etf/TLT`.

---

## Done

The ETF detail view is complete. Proceed to `08-polish-and-deploy.md`.
