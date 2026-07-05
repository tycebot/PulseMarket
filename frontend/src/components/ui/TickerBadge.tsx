import { ETF_COLORS } from "@/lib/types";

interface TickerBadgeProps {
  ticker: string;
  size?: "sm" | "md";
}

export function TickerBadge({ ticker, size = "md" }: TickerBadgeProps) {
  const color = ETF_COLORS[ticker] ?? "#6366f1";

  return (
    <span
      className={[
        "inline-flex items-center font-mono font-medium rounded-md px-2",
        size === "sm" ? "text-xs py-0.5" : "text-sm py-1",
      ].join(" ")}
      style={{
        color,
        backgroundColor: `${color}18`,
        border: `1px solid ${color}30`,
      }}
    >
      {ticker}
    </span>
  );
}