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