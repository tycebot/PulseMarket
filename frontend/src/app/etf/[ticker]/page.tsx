import dynamic from "next/dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ETF_NAMES } from "@/lib/types";
import { getMarketData } from "@/lib/market-data";
import { GlassCard } from "@/components/ui/GlassCard";
import { TickerBadge } from "@/components/ui/TickerBadge";
import { StatsBar } from "@/components/detail/StatsBar";
import { DetailSkeleton } from "@/components/ui/LoadingSkeleton";

export const revalidate = 3600;

const CandlestickChart = dynamic(
  () => import("@/components/charts/CandlestickChart").then((m) => m.CandlestickChart),
  {
    ssr: false,
    loading: () => (
      <div style={{ height: 440 }} className="bg-[rgba(255,255,255,0.02)] rounded-lg animate-pulse" />
    ),
  }
);

interface Props {
  params: { ticker: string };
}

const VALID_TICKERS = new Set([
  "SPY", "QQQ", "IWM", "DIA",
  "EFA", "EEM", "FXI",
  "XLK", "XLF", "XLE", "XLV",
  "TLT", "HYG",
  "GLD", "USO",
]);

export async function generateStaticParams() {
  return Array.from(VALID_TICKERS).map((ticker) => ({ ticker }));
}

async function DetailContent({ ticker }: { ticker: string }) {
  const data = await getMarketData();
  const snapshot = data.snapshot.find((s) => s.ticker === ticker);

  if (!snapshot) notFound();

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/" className="text-[#52525b] hover:text-[#a1a1aa] transition-colors text-sm">
          ← Markets
        </Link>
        <div className="flex items-center gap-3">
          <TickerBadge ticker={ticker} size="md" />
          <div>
            <h1 className="text-xl font-semibold text-[#f8f8f8]">
              {ETF_NAMES[ticker] ?? ticker}
            </h1>
            <p className="text-[#52525b] text-xs">Updated {snapshot.last_updated}</p>
          </div>
        </div>
      </div>

      <GlassCard className="p-5">
        <StatsBar snapshot={snapshot} history={data.history} />
      </GlassCard>

      <GlassCard glow className="p-4">
        <p className="text-sm text-[#a1a1aa] mb-4">1 Year · Daily OHLCV</p>
        <CandlestickChart history={data.history} ticker={ticker} />
      </GlassCard>
    </div>
  );
}

export default function ETFDetailPage({ params }: Props) {
  const ticker = params.ticker.toUpperCase();
  if (!VALID_TICKERS.has(ticker)) notFound();

  return (
    <Suspense fallback={<DetailSkeleton />}>
      <DetailContent ticker={ticker} />
    </Suspense>
  );
}