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