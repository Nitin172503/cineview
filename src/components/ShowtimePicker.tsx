"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Movie } from "@/lib/types";
import { TOTAL_SEATS } from "@/lib/seatLayout";

const FORMAT_BADGE: Record<string, string> = {
  "2D": "bg-zinc-800 text-zinc-300",
  "3D": "bg-sky-900/60 text-sky-300",
  IMAX: "bg-amber-900/50 text-amber-300",
};

// A showtime at or above this fraction booked shows an "Almost sold out"
// nudge instead of just its plain time.
const ALMOST_SOLD_OUT_THRESHOLD = 0.85;

export default function ShowtimePicker({
  movie,
  availability = {},
  initialTheaterId,
}: {
  movie: Movie;
  availability?: Record<string, number>;
  initialTheaterId?: string;
}) {
  const theaters = useMemo(() => {
    const map = new Map<string, { id: string; name: string; city: string }>();
    for (const s of movie.showtimes) {
      if (s.theater) map.set(s.theater.id, s.theater);
    }
    return Array.from(map.values());
  }, [movie.showtimes]);
  const [selectedTheater, setSelectedTheater] = useState<string | "all">(
    initialTheaterId && theaters.some((t) => t.id === initialTheaterId)
      ? initialTheaterId
      : "all",
  );

  const theaterFiltered = movie.showtimes.filter(
    (s) => selectedTheater === "all" || s.theaterId === selectedTheater,
  );

  const dates = useMemo(
    () => Array.from(new Set(theaterFiltered.map((s) => s.date))).sort(),
    [theaterFiltered],
  );
  const [selectedDate, setSelectedDate] = useState(dates[0]);
  const activeDate = dates.includes(selectedDate ?? "") ? selectedDate : dates[0];

  const showtimesForDate = theaterFiltered.filter((s) => s.date === activeDate);

  return (
    <div>
      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wider text-zinc-400">
        Showtimes
      </h2>

      {theaters.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedTheater("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedTheater === "all"
                ? "bg-zinc-900 text-white dark:bg-white dark:text-neutral-950"
                : "border border-black/10 text-zinc-500 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/30 dark:hover:text-white"
            }`}
          >
            All theaters
          </button>
          {theaters.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTheater(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedTheater === t.id
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-neutral-950"
                  : "border border-black/10 text-zinc-500 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/30 dark:hover:text-white"
              }`}
            >
              {t.name} · {t.city}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {dates.map((date) => (
          <button
            key={date}
            type="button"
            onClick={() => setSelectedDate(date)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              date === activeDate
                ? "bg-rose-500 text-white"
                : "border border-black/10 text-zinc-500 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/30 dark:hover:text-white"
            }`}
          >
            {formatDateLabel(date)}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        {showtimesForDate.map((st) => {
          const booked = availability[st.id] ?? 0;
          const almostSoldOut = booked / TOTAL_SEATS >= ALMOST_SOLD_OUT_THRESHOLD;
          return (
            <Link
              key={st.id}
              href={`/movie/${movie.id}/seats?showtime=${st.id}`}
              className="group relative flex min-w-[96px] flex-col items-center gap-1 rounded-lg border border-black/10 bg-zinc-100 px-4 py-3 transition-colors hover:border-rose-400/60 hover:bg-zinc-200 dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              {almostSoldOut && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-orange-500 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                  Almost sold out
                </span>
              )}
              <span className="text-sm font-semibold text-zinc-900 group-hover:text-rose-500 dark:text-zinc-100 dark:group-hover:text-white">
                {st.time}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${FORMAT_BADGE[st.format]}`}
              >
                {st.format}
              </span>
              <span className="text-[11px] text-zinc-500">{st.hall}</span>
              {selectedTheater === "all" && st.theater && (
                <span className="text-[10px] text-zinc-400 dark:text-zinc-600">{st.theater.name}</span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function formatDateLabel(dateISO: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const formatted = new Date(`${dateISO}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  if (dateISO === today) return `Today · ${formatted}`;
  if (dateISO === tomorrow) return `Tomorrow · ${formatted}`;
  return formatted;
}
