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