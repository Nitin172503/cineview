"use client";

import { buildIcsFile, downloadIcsFile, parseDurationMinutes } from "@/lib/calendar";

export default function AddToCalendar({
  movieTitle,
  duration,
  date,
  time,
  theaterName,
  bookingId,
  className,
}: {
  movieTitle: string;
  duration: string;
  date: string;
  time: string;
  theaterName?: string;
  bookingId: string;
  className?: string;
}) {
  function handleClick() {
    const ics = buildIcsFile({
      title: `${movieTitle} — CineView`,
      date,
      time,
      durationMinutes: parseDurationMinutes(duration),
      location: theaterName,
      description: `Your CineView booking ${bookingId}.`,
      uid: bookingId,
    });
    downloadIcsFile(`${bookingId}.ics`, ics);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={
        className ??
        "inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
      }
    >
      📅 Add to calendar
    </button>
  );
}
