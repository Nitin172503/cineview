"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { Movie, SeatClassId, Showtime } from "@/lib/types";
import MoviePoster from "@/components/MoviePoster";
import ReviewForm from "@/components/ReviewForm";
import AddToCalendar from "@/components/AddToCalendar";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { useToast } from "@/components/ui/ToastProvider";

interface BookingRow {
  booking: {
    id: string;
    customerName: string;
    totalPrice: number;
    createdAt: string;
  };
  seats: { seatId: string; seatClass: string; price: number }[];
  concessions: { itemId: string; name: string; quantity: number; price: number }[];
  movie: Movie;
  showtime: Showtime;
}

export default function BookingsPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const confirm = useConfirm();
  const showToast = useToast();
  const [bookings, setBookings] = useState<BookingRow[] | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/bookings")
      .then((res) => (res.ok ? res.json() : { bookings: [] }))
      .then((body) => setBookings(body.bookings));
  }, [session]);

  if (!sessionPending && !session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">Sign in to see your bookings.</p>
        <Link
          href="/auth/sign-in?redirectTo=/bookings"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (sessionPending || bookings === null) {
    return <BookingsSkeleton />;
  }

  const now = new Date().toISOString();
  const isUpcoming = (b: BookingRow) => `${b.showtime.date}T${b.showtime.time}` > now;
  const upcoming = bookings.filter(isUpcoming);
  const past = bookings.filter((b) => !isUpcoming(b));

  async function handleCancel(bookingId: string) {
    const ok = await confirm({
      title: "Cancel this booking?",
      description: "This can't be undone — your seats will be released.",
      confirmLabel: "Cancel booking",
      danger: true,
    });
    if (!ok) return;
    setCancellingId(bookingId);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, { method: "DELETE" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const message = body?.error ?? "Could not cancel this booking";
        setError(message);
        showToast(message, "error");
        setCancellingId(null);
        return;
      }
      showToast("Booking cancelled");
      setBookings((prev) => prev?.filter((b) => b.booking.id !== bookingId) ?? null);
    } catch {
      setError("Network error — please try again");
      showToast("Network error — please try again", "error");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">My bookings</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Everything you&apos;ve booked with this account.
      </p>
      {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}

      {bookings.length === 0 ? (
        <div className="mt-10 text-center">
          <p className="text-zinc-600 dark:text-zinc-400">You haven&apos;t booked anything yet.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
          >
            Browse movies
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <BookingSection
            title="Upcoming"
            rows={upcoming}
            onCancel={handleCancel}
            cancellingId={cancellingId}
          />
          <BookingSection title="Past" rows={past} showReview />
        </div>
      )}
    </div>
  );
}

function BookingsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
      <div className="mt-2 h-4 w-60 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
      <div className="mt-8 space-y-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="grid animate-pulse grid-cols-[80px_1fr] gap-0 overflow-hidden rounded-xl border border-black/10 bg-zinc-100 dark:border-white/10 dark:bg-neutral-900 sm:grid-cols-[110px_1fr]"
          >
            <div className="bg-zinc-200 dark:bg-neutral-800" />
            <div className="flex flex-col justify-center gap-2 p-4">
              <div className="h-3 w-16 rounded bg-zinc-200 dark:bg-neutral-800" />
              <div className="h-5 w-40 rounded bg-zinc-200 dark:bg-neutral-800" />
              <div className="h-3.5 w-52 rounded bg-zinc-200 dark:bg-neutral-800" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BookingSection({
  title,
  rows,
  onCancel,
  cancellingId,
  showReview,
}: {
  title: string;
  rows: BookingRow[];
  onCancel?: (bookingId: string) => void;
  cancellingId?: string | null;
  showReview?: boolean;
}) {
  if (rows.length === 0) return null;
  return (
    <section>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        {title}
      </h2>
      <div className="mt-3 space-y-4">
        {rows.map((row) => (
          <BookingCard
            key={row.booking.id}
            row={row}
            onCancel={onCancel}
            cancelling={cancellingId === row.booking.id}
            showReview={showReview}
          />
        ))}
      </div>
    </section>
  );
}

function BookingCard({
  row,
  onCancel,
  cancelling,
  showReview,
}: {
  row: BookingRow;
  onCancel?: (bookingId: string) => void;
  cancelling: boolean;
  showReview?: boolean;
}) {
  const { booking, seats, concessions, movie, showtime } = row;
  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-zinc-100 dark:border-white/10 dark:bg-neutral-900">
      <div className="grid grid-cols-[80px_1fr] gap-0 sm:grid-cols-[110px_1fr]">
        <MoviePoster movie={movie} className="rounded-none" />
        <div className="flex flex-col justify-center gap-2 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
                {booking.id}
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-zinc-900 dark:text-zinc-100">{movie.title}</h3>
              <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                {showtime.date} · {showtime.time} · {showtime.format} ·{" "}
                {showtime.hall}
              </p>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={() => onCancel(booking.id)}
                disabled={cancelling}
                className="shrink-0 rounded-md border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-rose-400/50 hover:text-rose-500 disabled:cursor-wait disabled:opacity-60 dark:border-white/10 dark:text-zinc-300 dark:hover:text-rose-300"
              >
                {cancelling ? "Cancelling…" : "Cancel"}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {seats.map((seat) => (
              <span
                key={seat.seatId}
                className={`rounded px-2 py-1 text-xs font-semibold ${SEAT_CLASSES[seat.seatClass as SeatClassId].selectedBg}`}
              >
                {seat.seatId}
              </span>
            ))}
            <span className="text-sm text-zinc-500">${booking.totalPrice}</span>
          </div>
          {concessions.length > 0 && (
            <p className="text-xs text-zinc-500 dark:text-zinc-600">
              {concessions.map((c) => `${c.quantity}× ${c.name}`).join(" · ")}
            </p>
          )}
          {!showReview && (
            <div className="flex flex-wrap items-center gap-2">
              <AddToCalendar
                movieTitle={movie.title}
                duration={movie.duration}
                date={showtime.date}
                time={showtime.time}
                theaterName={showtime.theater?.name}
                bookingId={booking.id}
              />
              <Link
                href={`/ticket/${booking.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
              >
                🎟️ Wallet ticket
              </Link>
            </div>
          )}
          {showReview && (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={
                  showtime.theaterId
                    ? `/movie/${movie.id}?theater=${showtime.theaterId}`
                    : `/movie/${movie.id}`
                }
                className="rounded-md border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30 dark:hover:text-white"
              >
                Book again
              </Link>
              <ReviewForm movieId={movie.id} compact />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
