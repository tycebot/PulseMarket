import { ETFHistory } from "./types";

export function formatPrice(value: number | null | undefined): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPct(value: number | null | undefined): string {
  if (value == null) return "—";
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatVolume(value: number | null | undefined): string {
  if (value == null) return "—";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return value.toString();
}

export function pctColor(value: number | null | undefined): string {
  if (value == null) return "#a1a1aa";
  if (value > 0) return "#00ff88";
  if (value < 0) return "#ff4d4d";
  return "#a1a1aa";
}

/** Filter history rows to the last N calendar days */
export function filterHistoryByDays(history: ETFHistory[], days: number): ETFHistory[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split("T")[0];
  return history.filter((row) => row.date >= cutoffStr);
}

/** Normalize an array of close prices to % return from first value */
export function normalizeToReturn(closes: number[]): number[] {
  if (closes.length === 0) return [];
  const base = closes[0];
  if (base === 0) return closes.map(() => 0);
  return closes.map((c) => parseFloat(((c / base - 1) * 100).toFixed(2)));
}