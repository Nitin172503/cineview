export default function MovieGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-[2/3] rounded-xl bg-neutral-900" />
          <div className="mt-2 h-3.5 w-3/4 rounded bg-neutral-900" />
          <div className="mt-1.5 h-3 w-1/3 rounded bg-neutral-900" />
        </div>
      ))}
    </div>
  );
}
