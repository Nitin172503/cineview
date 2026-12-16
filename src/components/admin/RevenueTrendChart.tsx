// Same single-hue bar treatment as RevenueBarChart, laid out as a day-by-day
// trend instead of a ranked list -- see dataviz skill, choosing-a-form.
const BAR_COLOR = "#338ced";

export default function RevenueTrendChart({
  data,
}: {
  data: { day: string; revenue: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.revenue));

  return (
    <div className="flex h-32 items-end gap-1.5 rounded-xl border border-black/10 bg-zinc-100 p-4 dark:border-white/10 dark:bg-neutral-900">
      {data.map((d) => (
        <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
          <div
            title={`${d.day}: $${d.revenue}`}
            style={{
              height: `${Math.max((d.revenue / max) * 100, 2)}%`,
              backgroundColor: BAR_COLOR,
            }}
            className="w-full rounded-t-[4px] transition-[filter] hover:brightness-110"
          />
          <span className="text-[9px] text-zinc-500 dark:text-zinc-500">
            {d.day.slice(5)}
          </span>
        </div>
      ))}
    </div>
  );
}
