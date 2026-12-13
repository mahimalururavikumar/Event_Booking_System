export function SkeletonList({
  count = 3,
  layout = 'grid',
  testId = 'loading-skeleton',
}: {
  count?: number;
  layout?: 'grid' | 'stack';
  testId?: string;
}) {
  const containerClass =
    layout === 'grid'
      ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
      : 'space-y-4';

  return (
    <div
      data-testid={testId}
      aria-busy="true"
      aria-label="Loading content"
      className={containerClass}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex justify-between gap-2">
            <div className="h-5 w-20 rounded bg-slate-200" />
            <div className="h-5 w-16 rounded-full bg-slate-200" />
          </div>
          <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
          <div className="mt-4 space-y-2">
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-5/6 rounded bg-slate-100" />
            <div className="h-4 w-2/3 rounded bg-slate-100" />
          </div>
          <div className="mt-5 h-9 w-full rounded-md bg-slate-200" />
        </div>
      ))}
    </div>
  );
}
