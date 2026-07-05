# Cline Execution Doc 05: UI Foundation

## Project Context

PulseMarket is an ETF comparison dashboard. Docs 01–04 built the AWS pipeline and Next.js scaffold. `http://localhost:3000/api/market` returns live market data.

**This doc builds:** The global dark theme, design tokens, reusable UI components (GlassCard, TickerBadge), app layout, and utility functions. This is the visual design foundation all other components build on.

## Design Reference

Target aesthetic: wisprflow.ai — very dark background, glass/frosted card surfaces, minimal chrome, premium typography, electric green/red for financial data.

## Prerequisites

- Doc 04 completed: `npm run dev` works and `/api/market` returns data

## Goal

After this doc, `http://localhost:3000` shows a dark shell with a sample GlassCard rendered. The data dump from Doc 04 is replaced with the real layout shell.

---

## Steps

### Step 1: Configure Tailwind with custom design tokens

Replace `frontend/tailwind.config.ts` with:

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#080808",
          secondary: "#0f0f0f",
          card: "rgba(255,255,255,0.03)",
        },
        border: {
          subtle: "rgba(255,255,255,0.06)",
          focus: "rgba(255,255,255,0.12)",
        },
        text: {
          primary: "#f8f8f8",
          secondary: "#a1a1aa",
          muted: "#52525b",
        },
        accent: {
          indigo: "#6366f1",
          green: "#00ff88",
          red: "#ff4d4d",
          amber: "#f59e0b",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      backgroundImage: {
        "gradient-subtle": "linear-gradient(135deg, rgba(99,102,241,0.05) 0%, rgba(0,0,0,0) 50%)",
      },
    },
  },
  plugins: [],
};

export default config;
```

---

### Step 2: Set up global styles and fonts

Replace `frontend/src/app/globals.css` with:

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --bg-primary: #080808;
  --bg-secondary: #0f0f0f;
  --bg-card: rgba(255, 255, 255, 0.03);
  --border-subtle: rgba(255, 255, 255, 0.06);
  --border-focus: rgba(255, 255, 255, 0.12);
  --text-primary: #f8f8f8;
  --text-secondary: #a1a1aa;
  --text-muted: #52525b;
  --accent-indigo: #6366f1;
  --accent-green: #00ff88;
  --accent-red: #ff4d4d;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-family: 'Inter', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

body {
  background-color: var(--bg-primary);
  min-height: 100vh;
}

/* Scrollbar */
::-webkit-scrollbar {
  width: 4px;
  height: 4px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 2px;
}

/* Lightweight-charts canvas override */
canvas {
  display: block;
}
```

---

### Step 3: Create the app layout

Replace `frontend/src/app/layout.tsx` with:

```typescript
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PulseMarket — ETF Comparison",
  description: "Real-time ETF market comparison dashboard powered by AWS data lake",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#080808] text-[#f8f8f8] min-h-screen">
        <header className="border-b border-[rgba(255,255,255,0.06)] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
            <span className="font-semibold tracking-tight text-[#f8f8f8]">PulseMarket</span>
            <span className="text-[#52525b] text-sm">ETF Markets</span>
          </div>
          <span className="text-[#52525b] text-xs font-mono">Daily snapshots · AWS Data Lake</span>
        </header>
        <main className="max-w-[1400px] mx-auto px-6 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
```

---

### Step 4: Create the GlassCard component

**File: `frontend/src/components/ui/GlassCard.tsx`**

```typescript
import { HTMLAttributes } from "react";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  glow?: boolean;
}

export function GlassCard({ children, className = "", hover = false, glow = false, ...props }: GlassCardProps) {
  return (
    <div
      className={[
        "rounded-xl border",
        "bg-[rgba(255,255,255,0.03)]",
        "border-[rgba(255,255,255,0.06)]",
        "backdrop-blur-sm",
        hover && "transition-all duration-200 hover:border-[rgba(255,255,255,0.12)] hover:bg-[rgba(255,255,255,0.05)] cursor-pointer",
        glow && "shadow-[0_0_30px_rgba(99,102,241,0.08)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}
```

---

### Step 5: Create the TickerBadge component

**File: `frontend/src/components/ui/TickerBadge.tsx`**

```typescript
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
```

---

### Step 6: Create utility functions

**File: `frontend/src/lib/utils.ts`**

```typescript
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
```

---

### Step 7: Update home page to use the layout

Replace `frontend/src/app/page.tsx` with:

```typescript
import { GlassCard } from "@/components/ui/GlassCard";
import { TickerBadge } from "@/components/ui/TickerBadge";

export default function Home() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#f8f8f8] mb-1">Market Overview</h1>
        <p className="text-[#a1a1aa] text-sm">Daily ETF performance across global markets</p>
      </div>

      {/* Design preview — replaced in Doc 06 */}
      <GlassCard className="p-6 space-y-4">
        <p className="text-[#a1a1aa] text-sm">Chart loads here in Doc 06</p>
        <div className="flex flex-wrap gap-2">
          {["SPY", "QQQ", "IWM", "EFA", "EEM", "GLD", "TLT"].map((t) => (
            <TickerBadge key={t} ticker={t} />
          ))}
        </div>
      </GlassCard>

      <GlassCard className="p-4">
        <p className="text-[#52525b] text-xs font-mono">ETF grid loads here in Doc 06</p>
      </GlassCard>
    </div>
  );
}
```

---

### Step 8: Verify

With `npm run dev` running, open `http://localhost:3000`.

Expected:
- Black background (`#080808`)
- Header with green pulse dot, "PulseMarket" wordmark
- "Market Overview" heading
- A glass card with colored ticker badges for SPY, QQQ, IWM, etc.
- A second glass card placeholder

---

## Done

UI foundation is in place. Proceed to `06-comparison-dashboard.md`.
