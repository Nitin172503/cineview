"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { Movie, SeatClassId, Showtime } from "@/lib/types";
import ScreenPreview from "@/components/ScreenPreview";
import MoviePoster from "@/components/MoviePoster";
import AddToCalendar from "@/components/AddToCalendar";
import ShareButton from "@/components/ShareButton";
import SplitCostButton from "@/components/SplitCostButton";

interface BookingResponse {
  booking: {
    id: string;
    customerName: string;
    totalPrice: number;
    createdAt: string;
    giftRecipientName?: string | null;
  };
  seats: { seatId: string; seatClass: string; price: number }[];
  concessions: { itemId: string; name: string; quantity: number; price: number }[];
  movie: Movie;
  showtime: Showtime;
}

export default function ConfirmationPage() {
  return (
    <Suspense>
      <ConfirmationContent />
    </Suspense>
  );
}

function ConfirmationContent() {
  const bookingId = useSearchParams().get("bookingId");
  const [data, setData] = useState<BookingResponse | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!bookingId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotFound(true);
      return;
    }
    fetch(`/api/bookings/${bookingId}`).then((res) => {
      if (!res.ok) {
        setNotFound(true);
        return;
      }
      res.json().then(setData);
    });
  }, [bookingId]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">No confirmed booking to show.</p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Browse movies
        </Link>
      </div>
    );
  }

  if (!data) {
    return <ConfirmationSkeleton />;
  }

  const { booking, seats, concessions, movie, showtime } = data;

  // Map the DB rows into full Seat objects purely for the "view from here"
  // preview — only classId/position matter there, not booking state.
  const previewSeat = seats.length
    ? {
        id: seats[0].seatId,
        row: seats[0].seatId[0],
        rowIndex: rowLetterToIndex(seats[0].seatId[0]),
        col: parseInt(seats[0].seatId.slice(1), 10),
        colOffsetFromCenter: 0,
        classId: seats[0].seatClass as SeatClassId,
        status: "booked" as const,
        accessible: false,
      }
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-2xl text-emerald-400 ring-1 ring-emerald-400/40">
          ✓
        </span>
        <h1 className="mt-3 text-2xl font-bold text-zinc-900 dark:text-zinc-100">Booking confirmed</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {booking.giftRecipientName
            ? `🎁 Sent to ${booking.giftRecipientName} — they'll get an email with their tickets.`
            : `Thanks, ${booking.customerName}. Your ticket is ready.`}
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-black/10 bg-zinc-100 dark:border-white/10 dark:bg-neutral-900">
        <div className="grid grid-cols-[96px_1fr] gap-0 sm:grid-cols-[150px_1fr]">
          <MoviePoster movie={movie} className="rounded-none" />
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
              {booking.id}
            </p>
            <h2 className="mt-1 text-xl font-bold text-zinc-900 dark:text-zinc-100">{movie.title}</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {showtime.date} · {showtime.time} · {showtime.format} ·{" "}
              {showtime.hall}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {seats.map((seat) => (
                <span
                  key={seat.seatId}
                  className={`rounded px-2 py-1 text-xs font-semibold ${SEAT_CLASSES[seat.seatClass as keyof typeof SEAT_CLASSES].selectedBg}`}
                >
                  {seat.seatId}
                </span>
              ))}
            </div>
            {concessions.length > 0 && (
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-600">
                {concessions.map((c) => `${c.quantity}× ${c.name}`).join(" · ")}
              </p>
            )}
            <p className="mt-3 text-sm text-zinc-500">
              Paid:{" "}
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                ${booking.totalPrice}
              </span>
            </p>
          </div>
        </div>

        {previewSeat && (
          <div className="border-t border-dashed border-black/15 p-5 dark:border-white/15">
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              What you&apos;ll see from {previewSeat.id}
            </h3>
            <div className="mx-auto max-w-md">
              <ScreenPreview
                seat={previewSeat}
                movieGradient={movie.gradient}
                format={showtime.format}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-black/10 bg-zinc-50/60 px-5 py-4 dark:border-white/10 dark:bg-neutral-950/60">
          <p className="text-xs text-zinc-500 dark:text-zinc-600">
            Show this confirmation at the entrance.
          </p>
          <QrGlyph seed={booking.id} />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <AddToCalendar
          movieTitle={movie.title}
          duration={movie.duration}
          date={showtime.date}
          time={showtime.time}
          theaterName={showtime.theater?.name}
          bookingId={booking.id}
        />
        <ShareButton
          title={`${movie.title} at CineView`}
          text={`I'm seeing ${movie.title} at CineView — join me!`}
          url={`/movie/${movie.id}`}
        />
        {seats.length > 1 && (
          <SplitCostButton movieTitle={movie.title} totalPrice={booking.totalPrice} />
        )}
        <Link
          href={`/ticket/${booking.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
        >
          🎟️ Wallet ticket
        </Link>
      </div>

      <div className="mt-6 text-center">
        <Link href="/" className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
          ← Book another movie
        </Link>
      </div>
    </div>
  );
}

function ConfirmationSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="h-14 w-14 animate-pulse rounded-full bg-zinc-200 dark:bg-neutral-800" />
        <div className="mt-3 h-7 w-56 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
        <div className="mt-2 h-4 w-44 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
      </div>

      <div className="animate-pulse overflow-hidden rounded-2xl border border-black/10 bg-zinc-100 dark:border-white/10 dark:bg-neutral-900">
        <div className="grid grid-cols-[96px_1fr] gap-0 sm:grid-cols-[150px_1fr]">
          <div className="bg-zinc-200 dark:bg-neutral-800" />
          <div className="space-y-2 p-5">
            <div className="h-3 w-16 rounded bg-zinc-200 dark:bg-neutral-800" />
            <div className="h-6 w-40 rounded bg-zinc-200 dark:bg-neutral-800" />
            <div className="h-3.5 w-52 rounded bg-zinc-200 dark:bg-neutral-800" />
          </div>
        </div>
        <div className="border-t border-dashed border-black/15 p-5 dark:border-white/15">
          <div className="h-3 w-40 rounded bg-zinc-200 dark:bg-neutral-800" />
          <div className="mx-auto mt-2 aspect-[5/3] max-w-md w-full rounded-xl bg-zinc-200 dark:bg-neutral-800" />
        </div>
      </div>
    </div>
  );
}

function rowLetterToIndex(letter: string): number {
  return letter.charCodeAt(0) - "A".charCodeAt(0);
}

function QrGlyph({ seed }: { seed: string }) {
  // Deterministic decorative pattern, not a real scannable QR code.
  const cells = Array.from({ length: 49 }, (_, i) => {
    let hash = 0;
    const s = `${seed}-${i}`;
    for (let c = 0; c < s.length; c++) hash = (hash * 31 + s.charCodeAt(c)) | 0;
    return Math.abs(hash) % 100 < 45;
  });

  return (
    <div className="grid h-12 w-12 grid-cols-7 gap-[1px] rounded bg-white p-1">
      {cells.map((on, i) => (
        <span key={i} className={on ? "bg-neutral-950" : "bg-white"} />
      ))}
    </div>
  );
}
