import { notFound } from "next/navigation";
import Link from "next/link";
import { getGiftBookingView } from "@/db/queries";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { SeatClassId } from "@/lib/types";
import MoviePoster from "@/components/MoviePoster";

export const instant = false;

export default async function GiftTicketPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  const result = await getGiftBookingView(bookingId);
  if (!result || !result.movie || !result.showtime) notFound();

  const { booking, seats, movie, showtime } = result;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/15 text-2xl ring-1 ring-rose-400/40">
          🎁
        </span>
        <h1 className="mt-3 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          You&apos;ve got tickets, {booking.giftRecipientName ?? "friend"}!
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {booking.customerName} sent you these for {movie.title}.
        </p>
      </div>

      {booking.giftMessage && (
        <p className="mx-auto mb-6 max-w-md rounded-xl border border-black/10 bg-zinc-100 p-4 text-center text-sm italic text-zinc-600 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-300">
          “{booking.giftMessage}”
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-black/10 bg-zinc-100 dark:border-white/10 dark:bg-neutral-900">
        <div className="grid grid-cols-[96px_1fr] gap-0 sm:grid-cols-[150px_1fr]">
          <MoviePoster movie={movie} className="rounded-none" />
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
              {booking.id}
            </p>
            <h2 className="mt-1 text-xl font-bold text-zinc-900 dark:text-zinc-100">
              {movie.title}
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {showtime.date} · {showtime.time} · {showtime.format} · {showtime.hall}
              {showtime.theater && ` · ${showtime.theater.name}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {seats.map((seat) => (
                <span
                  key={seat.seatId}
                  className={`rounded px-2 py-1 text-xs font-semibold ${SEAT_CLASSES[seat.seatClass as SeatClassId].selectedBg}`}
                >
                  {seat.seatId}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-black/10 bg-zinc-50/60 px-5 py-4 text-center dark:border-white/10 dark:bg-neutral-950/60">
          <p className="text-xs text-zinc-500 dark:text-zinc-600">
            Show this page at the entrance. Enjoy the movie!
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href={`/ticket/${booking.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
        >
          🎟️ View wallet ticket
        </Link>
      </div>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          Explore more movies on CineView →
        </Link>
      </div>
    </div>
  );
}
