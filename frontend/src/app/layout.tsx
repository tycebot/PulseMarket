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
