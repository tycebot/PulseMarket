"use client";

import { useEffect, useRef } from "react";
import type { IChartApi, Time } from "lightweight-charts";
import { ETFHistory } from "@/lib/types";

interface CandlestickChartProps {
  history: ETFHistory[];
  ticker: string;
}

export function CandlestickChart({ history, ticker }: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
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
          time: row.date as Time,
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