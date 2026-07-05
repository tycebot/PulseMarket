# Cline Execution Doc 06: Comparison Dashboard

## Project Context

PulseMarket is an ETF comparison dashboard. Doc 05 built the UI foundation: dark theme, GlassCard, TickerBadge, layout shell, and utility functions. The home page currently shows placeholder content.

**This doc builds:** The main comparison dashboard — a multi-line normalized performance chart for all 15 ETFs, a time range selector, and an ETF card grid showing current price and returns.

## Prerequisites

- Doc 05 completed: `http://localhost:3000` shows dark shell with glass cards
- `npm run dev` running in the `frontend/` directory

## Key Technical Notes

- `lightweight-charts` is a browser-only library (uses DOM/canvas). Import it via `dynamic(() => import(...), { ssr: false })` — never import it at the top level in Next.js
- The comparison chart normalizes all ETFs to % return from the start of the selected period, making wildly different price scales comparable
- Market data is fetched once server-side in `page.tsx` and passed down as props
- **Installed version is `lightweight-charts@5.2.0`.** v5 removed the per-type `chart.addLineSeries(options)` method. Series are now created via `chart.addSeries(LineSeries, options)`, where `LineSeries` is a series-definition value imported from `"lightweight-charts"` alongside `createChart`. The MultiLineChart code below already reflects the v5 API — do not revert to `addLineSeries`.

## File Structure After This Doc

```
frontend/src/
├── app/
│   └── page.tsx                              (replaced — full dashboard)
└── components/
    ├── charts/
    │   └── MultiLineChart.tsx                (new)
    └── dashboard/
        ├── ETFCard.tsx                       (new)
        ├── ETFGrid.tsx                       (new)
        └── TimeRangeSelector.tsx             (new)
```

---

## Steps

### Step 1: Create the TimeRangeSelector component

**File: `frontend/src/components/dashboard/TimeRangeSelector.tsx`**

```typescript
"use client";

export type TimeRange = "1W" | "1M" | "3M" | "1Y";

interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

const RANGES: TimeRange[] = ["1W", "1M", "3M", "1Y"];

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  return (
    <div className="flex items-center gap-1 bg-[rgba(255,255,255,0.04)] rounded-lg p-1">
      {RANGES.map((range) => (
        <button
          key={range}
          onClick={() => onChange(range)}
          className={[
            "px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150",
            value === range
              ? "bg-[rgba(255,255,255,0.1)] text-[#f8f8f8]"
              : "text-[#a1a1aa] hover:text-[#f8f8f8]",
          ].join(" ")}
        >
          {range}
        </button>
      ))}
    </div>
  );
}

export function rangeToDays(range: TimeRange): number {
  switch (range) {
    case "1W": return 7;
    case "1M": return 30;
    case "3M": return 90;
    case "1Y": return 365;
  }
}
```

---

### Step 2: Create the MultiLineChart component

**File: `frontend/src/components/charts/MultiLineChart.tsx`**

```typescript
"use client";

import { useEffect, useRef } from "react";
import { ETFHistory, ETF_COLORS } from "@/lib/types";
import { filterHistoryByDays, normalizeToReturn } from "@/lib/utils";
import { TimeRange, rangeToDays } from "@/components/dashboard/TimeRangeSelector";

interface MultiLineChartProps {
  history: ETFHistory[];
  activeTickers: string[];
  timeRange: TimeRange;
}

export function MultiLineChart({ history, activeTickers, timeRange }: MultiLineChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const seriesRef = useRef<Record<string, any>>({});
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Dynamically import lightweight-charts (browser only)
    import("lightweight-charts").then(({ createChart, ColorType, LineStyle, LineSeries }) => {
      if (!containerRef.current) return;

      // Destroy previous chart if re-mounting
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = {};
      }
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
          vertLine: { color: "rgba(255,255,255,0.2)", style: LineStyle.Dashed },
          horzLine: { color: "rgba(255,255,255,0.2)", style: LineStyle.Dashed },
        },
        rightPriceScale: {
          borderColor: "rgba(255,255,255,0.06)",
        },
        timeScale: {
          borderColor: "rgba(255,255,255,0.06)",
          timeVisible: true,
        },
        width: containerRef.current.clientWidth,
        height: 380,
      });

      chartRef.current = chart;

      // Build normalized data per ticker
      const days = rangeToDays(timeRange);
      const filtered = filterHistoryByDays(history, days);

      activeTickers.forEach((ticker) => {
        const tickerData = filtered
          .filter((row) => row.ticker === ticker)
          .sort((a, b) => a.date.localeCompare(b.date));

        if (tickerData.length === 0) return;

        const closes = tickerData.map((r) => r.close);
        const normalized = normalizeToReturn(closes);

        const series = chart.addSeries(LineSeries, {
          color: ETF_COLORS[ticker] ?? "#6366f1",
          lineWidth: 1.5,
          priceFormat: {
            type: "custom",
            formatter: (price: number) => `${price >= 0 ? "+" : ""}${price.toFixed(2)}%`,
            minMove: 0.01,
          },
          lastValueVisible: true,
          priceLineVisible: false,
          crosshairMarkerVisible: true,
          crosshairMarkerRadius: 4,
          title: ticker,
        });

        series.setData(
          tickerData.map((row, i) => ({
            time: row.date as any,
            value: normalized[i],
          }))
        );

        seriesRef.current[ticker] = series;
      });

      chart.timeScale().fitContent();

      observerRef.current = new ResizeObserver(() => {
        if (containerRef.current && chartRef.current) {
          chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        }
      });
      observerRef.current.observe(containerRef.current);
    });

    return () => {
      observerRef.current?.disconnect();
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = {};
      }
    };
  }, [history, activeTickers, timeRange]);

  return (
    <div
      ref={containerRef}
      className="w-full"
      style={{ height: 380 }}
    />
  );
}
```

---

### Step 3: Create the ETFCard component

**File: `frontend/src/components/dashboard/ETFCard.tsx`**

```typescript
"use client";

import { useRouter } from "next/navigation";
import { ETFSnapshot, ETF_NAMES, ETF_COLORS } from "@/lib/types";
import { GlassCard } from "@/components/ui/GlassCard";
import { TickerBadge } from "@/components/ui/TickerBadge";
import { formatPrice, formatPct, pctColor } from "@/lib/utils";

interface ETFCardProps {
  snapshot: ETFSnapshot;
  isActive: boolean;
  onToggle: (ticker: string) => void;
}

export function ETFCard({ snapshot, isActive, onToggle }: ETFCardProps) {
  const router = useRouter();
  const color = ETF_COLORS[snapshot.ticker] ?? "#6366f1";
  const returnColor = pctColor(snapshot.pct_1d);

  return (
    <GlassCard
      hover
      className={[
        "p-4 space-y-3 relative overflow-hidden",
        isActive ? `ring-1 ring-[${color}40]` : "",
      ].join(" ")}
      style={isActive ? { boxShadow: `0 0 20px ${color}15` } : undefined}
    >
      {/* Active indicator line */}
      {isActive && (
        <div
          className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: color }}
        />
      )}

      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <TickerBadge ticker={snapshot.ticker} size="sm" />
          <p className="text-[#52525b] text-xs">{ETF_NAMES[snapshot.ticker] ?? snapshot.ticker}</p>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle(snapshot.ticker);
          }}
          className={[
            "text-xs px-2 py-1 rounded-md transition-colors",
            isActive
              ? "bg-[rgba(99,102,241,0.2)] text-[#6366f1]"
              : "bg-[rgba(255,255,255,0.04)] text-[#52525b] hover:text-[#a1a1aa]",
          ].join(" ")}
        >
          {isActive ? "On" : "Off"}
        </button>
      </div>

      <div
        className="cursor-pointer"
        onClick={() => router.push(`/etf/${snapshot.ticker}`)}
      >
        <p className="font-mono text-lg font-medium text-[#f8f8f8]">
          {formatPrice(snapshot.close)}
        </p>
        <p
          className="font-mono text-sm font-medium mt-0.5"
          style={{ color: returnColor }}
        >
          {formatPct(snapshot.pct_1d)} today
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[rgba(255,255,255,0.04)]">
        {[
          { label: "1W", value: snapshot.pct_1w },
          { label: "1M", value: snapshot.pct_1m },
          { label: "1Y", value: snapshot.pct_1y },
        ].map(({ label, value }) => (
          <div key={label} className="text-center">
            <p className="text-[#52525b] text-[10px] mb-0.5">{label}</p>
            <p
              className="font-mono text-xs font-medium"
              style={{ color: pctColor(value) }}
            >
              {formatPct(value)}
            </p>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
```

---

### Step 4: Create the ETFGrid component

**File: `frontend/src/components/dashboard/ETFGrid.tsx`**

```typescript
"use client";

import { ETFSnapshot } from "@/lib/types";
import { ETFCard } from "./ETFCard";

interface ETFGridProps {
  snapshots: ETFSnapshot[];
  activeTickers: string[];
  onToggle: (ticker: string) => void;
}

export function ETFGrid({ snapshots, activeTickers, onToggle }: ETFGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
      {snapshots.map((snapshot) => (
        <ETFCard
          key={snapshot.ticker}
          snapshot={snapshot}
          isActive={activeTickers.includes(snapshot.ticker)}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
}
```

---

### Step 5: Create the full dashboard page

Replace `frontend/src/app/page.tsx` with:

```typescript
import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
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

export default async function Home() {
  const data = await getMarketData();

  return (
    <Suspense fallback={<div className="text-[#52525b]">Loading...</div>}>
      <DashboardClient data={data} />
    </Suspense>
  );
}
```

---

### Step 6: Create the DashboardClient component

**File: `frontend/src/components/dashboard/DashboardClient.tsx`**

```typescript
"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { MarketData } from "@/lib/types";
import { GlassCard } from "@/components/ui/GlassCard";
import { ETFGrid } from "./ETFGrid";
import { TimeRangeSelector, TimeRange } from "./TimeRangeSelector";

const MultiLineChart = dynamic(
  () => import("@/components/charts/MultiLineChart").then((m) => m.MultiLineChart),
  { ssr: false, loading: () => <div style={{ height: 380 }} className="bg-[rgba(255,255,255,0.02)] rounded-lg animate-pulse" /> }
);

const ALL_TICKERS = [
  "SPY", "QQQ", "IWM", "DIA",
  "EFA", "EEM", "FXI",
  "XLK", "XLF", "XLE", "XLV",
  "TLT", "HYG",
  "GLD", "USO",
];

interface DashboardClientProps {
  data: MarketData;
}

export function DashboardClient({ data }: DashboardClientProps) {
  const [timeRange, setTimeRange] = useState<TimeRange>("3M");
  const [activeTickers, setActiveTickers] = useState<string[]>(
    ["SPY", "QQQ", "EEM", "TLT", "GLD"]
  );

  function toggleTicker(ticker: string) {
    setActiveTickers((prev) =>
      prev.includes(ticker)
        ? prev.filter((t) => t !== ticker)
        : [...prev, ticker]
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f8f8f8] mb-1">Market Overview</h1>
          <p className="text-[#a1a1aa] text-sm">
            Updated {data.updated_at} · {data.snapshot.length} markets tracked
          </p>
        </div>
        <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
      </div>

      <GlassCard glow className="p-4">
        <MultiLineChart
          history={data.history}
          activeTickers={activeTickers}
          timeRange={timeRange}
        />
      </GlassCard>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-[#a1a1aa]">
            All Markets
          </h2>
          <span className="text-xs text-[#52525b]">
            {activeTickers.length} shown on chart · click to toggle
          </span>
        </div>
        <ETFGrid
          snapshots={data.snapshot}
          activeTickers={activeTickers}
          onToggle={toggleTicker}
        />
      </div>
    </div>
  );
}
```

---

### Step 7: Verify

With `npm run dev` running, open `http://localhost:3000`.

Expected:
- "Market Overview" heading with updated date
- Time range tabs: 1W | 1M | 3M | 1Y
- A glass card with a multi-line chart showing 5 ETFs (SPY, QQQ, EEM, TLT, GLD) as % return lines
- Below the chart: 15 ETF cards in a grid, each showing ticker, price, 1D return (green/red), and 1W/1M/1Y returns
- Clicking "On/Off" on a card toggles that ETF's line on the chart
- Clicking a card's price area navigates to `/etf/TICKER` (404 until Doc 07)

---

## Done

The comparison dashboard is complete. Proceed to `07-etf-detail-view.md`.
