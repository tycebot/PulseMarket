"use client";

import { useEffect, useRef } from "react";
import type { IChartApi, ISeriesApi, Time } from "lightweight-charts";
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
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<Record<string, ISeriesApi<"Line">>>({});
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
            time: row.date as Time,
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