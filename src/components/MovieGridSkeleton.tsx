export default function MovieGridSkeleton() {
  return (
    <div>
      <div className="mb-10 h-56 animate-pulse rounded-2xl border border-black/10 bg-zinc-200 dark:border-white/10 dark:bg-neutral-900 sm:h-64" />
      <div className="mb-5 flex items-center justify-between">
        <div className="h-9 w-full max-w-xs animate-pulse rounded-lg bg-zinc-200 dark:bg-neutral-900" />
      </div>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="aspect-[2/3] rounded-xl bg-zinc-200 dark:bg-neutral-900" />
            <div className="mt-2 h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-neutral-900" />
            <div className="mt-1.5 h-3 w-1/3 rounded bg-zinc-200 dark:bg-neutral-900" />
          </div>
        ))}
      </div>
    </div>
  );
}
