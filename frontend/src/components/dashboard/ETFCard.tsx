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