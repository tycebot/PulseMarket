import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { DashboardSkeleton } from "@/components/ui/LoadingSkeleton";
import { getMarketData } from "@/lib/market-data";

export const revalidate = 3600;

async function Dashboard() {
  const data = await getMarketData();
  return <DashboardClient data={data} />;
}

export default function Home() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}