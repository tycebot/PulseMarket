export function ChartSkeleton() {
  return (
    <div className="w-full rounded-lg bg-[rgba(255,255,255,0.02)] animate-pulse" style={{ height: 380 }} />
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-4 space-y-3 animate-pulse">
      <div className="h-5 w-12 bg-[rgba(255,255,255,0.05)] rounded" />
      <div className="h-3 w-20 bg-[rgba(255,255,255,0.04)] rounded" />
      <div className="h-6 w-24 bg-[rgba(255,255,255,0.05)] rounded" />
      <div className="h-3 w-16 bg-[rgba(255,255,255,0.04)] rounded" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="h-8 w-48 bg-[rgba(255,255,255,0.05)] rounded animate-pulse" />
        <div className="h-4 w-64 bg-[rgba(255,255,255,0.03)] rounded animate-pulse" />
      </div>
      <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-4">
        <ChartSkeleton />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {Array.from({ length: 15 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <div className="h-4 w-16 bg-[rgba(255,255,255,0.04)] rounded animate-pulse" />
        <div className="h-8 w-32 bg-[rgba(255,255,255,0.05)] rounded animate-pulse" />
      </div>
      <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-5">
        <div className="grid grid-cols-4 lg:grid-cols-8 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-1">
              <div className="h-3 w-8 bg-[rgba(255,255,255,0.04)] rounded animate-pulse" />
              <div className="h-4 w-16 bg-[rgba(255,255,255,0.05)] rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] p-4">
        <div className="w-full rounded-lg bg-[rgba(255,255,255,0.02)] animate-pulse" style={{ height: 440 }} />
      </div>
    </div>
  );
}