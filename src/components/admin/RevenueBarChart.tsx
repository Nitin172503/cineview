// Ranked horizontal bars: the right form for "compare these parts, largest
// first" (see dataviz skill, choosing-a-form). Single series, so one fixed
// hue and no legend -- the heading already says what's plotted. Hex is the
// dark-mode categorical slot 1 (blue) from the validated reference palette.
const BAR_COLOR = "#338ced";

export default function RevenueBarChart({
  data,
}: {
  data: { id: string; title: string; revenue: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.revenue));

  return (
    <div className="space-y-2.5 rounded-xl border border-black/10 bg-zinc-100 p-4 dark:border-white/10 dark:bg-neutral-900">
      {data.map((d) => (
        <div key={d.id} className="flex items-center gap-3">
          <span className="w-32 shrink-0 truncate text-sm text-zinc-700 dark:text-zinc-300 sm:w-44">
            {d.title}
          </span>
          <div className="h-6 flex-1">
            <div
              title={`$${d.revenue}`}
              style={{ width: `${(d.revenue / max) * 100}%`, backgroundColor: BAR_COLOR }}
              className="h-full rounded-r-[4px] transition-[filter] hover:brightness-110"
            />
          </div>
          <span className="w-14 shrink-0 text-right text-sm font-medium tabular-nums text-zinc-800 dark:text-zinc-200">
            ${d.revenue}
          </span>
        </div>
      ))}
    </div>
  );
}
