export function LoadingSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading page content">
      <div className="space-y-6 animate-pulse">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="h-10 w-2/3 rounded bg-slate-200" />
        <div className="h-5 w-1/2 rounded bg-slate-100" />
        <div className="grid gap-6 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-56 rounded-lg border border-slate-200 bg-slate-50" />
          <div className="h-56 rounded-lg border border-slate-200 bg-slate-50" />
          <div className="h-56 rounded-lg border border-slate-200 bg-slate-50" />
        </div>
      </div>
    </div>
  );
}
