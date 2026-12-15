// Meter list: a name, an aligned bar, and a figure per row -- the right form
// for "several ratios, each against its own whole" (dataviz skill,
// choosing-a-form). Second sequential context on this page, so it takes the
// next categorical slot's hue (orange) rather than reusing the revenue
// chart's blue. Track is the same hue at low opacity, per the Meter spec
// ("unfilled track is a lighter step of the same ramp").
const METER_COLOR = "#e76624";

export default function OccupancyMeterList({
  data,
}: {
  data: {
    id: string;
    movieTitle: string;
    date: string;
    time: string;
    occupancyPct: number;
  }[];
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-black/10 bg-zinc-100 p-4 dark:border-white/10 dark:bg-neutral-900">
      {data.map((d) => (
        <div key={d.id} className="flex items-center gap-3">
          <span className="w-40 shrink-0 truncate text-sm text-zinc-700 dark:text-zinc-300 sm:w-56">
            {d.movieTitle} · {d.date} {d.time}
          </span>
          <div
            className="h-5 flex-1 rounded-[4px]"
            style={{ backgroundColor: `${METER_COLOR}26` }}
          >
            <div
              title={`${d.occupancyPct}%`}
              style={{ width: `${d.occupancyPct}%`, backgroundColor: METER_COLOR }}
              className="h-full rounded-r-[4px] transition-[filter] hover:brightness-110"
            />
          </div>
          <span className="w-10 shrink-0 text-right text-sm font-medium tabular-nums text-zinc-800 dark:text-zinc-200">
            {d.occupancyPct}%
          </span>
        </div>
      ))}
    </div>
  );
}
