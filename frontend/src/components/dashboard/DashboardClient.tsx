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