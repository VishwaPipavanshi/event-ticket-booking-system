export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 py-14 text-slate-600"
    >
      <div className="relative h-10 w-10">
        <div className="absolute inset-0 rounded-full border-4 border-indigo-100" />
        <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-indigo-600" />
      </div>
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EventSkeletonGrid() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm"
        >
          <div className="animate-shimmer h-5 w-24 rounded-full" />
          <div className="animate-shimmer mt-4 h-7 w-3/4 rounded-xl" />
          <div className="animate-shimmer mt-3 h-4 w-1/2 rounded-lg" />
          <div className="animate-shimmer mt-6 h-2.5 w-full rounded-full" />
          <div className="animate-shimmer mt-6 h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}
