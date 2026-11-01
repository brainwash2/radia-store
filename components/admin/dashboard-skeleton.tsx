export function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-10" aria-hidden="true">
      <div className="h-4 w-72 rounded bg-secondary" />
      <div className="space-y-3">
        <div className="h-5 w-24 rounded bg-secondary" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-md border border-border bg-card p-4 shadow-sm" />
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-5 w-24 rounded bg-secondary" />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-md border border-border bg-card p-4 shadow-sm" />
          ))}
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="h-80 rounded-md border border-border bg-card p-4 shadow-sm md:p-6" />
        <div className="h-80 rounded-md border border-border bg-card p-4 shadow-sm md:p-6" />
      </div>
      <div className="h-48 rounded-md border border-border bg-card p-4 shadow-sm md:p-6" />
    </div>
  );
}
