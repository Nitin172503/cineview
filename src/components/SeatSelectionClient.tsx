"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Movie, Seat, Showtime } from "@/lib/types";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { saveBookingDraft } from "@/lib/bookingStore";
import SeatMap from "./SeatMap";
import ScreenPreview from "./ScreenPreview";
import TheaterOverview3D from "./TheaterOverview3D";

const MAX_SEATS = 8;

export default function SeatSelectionClient({
  movie,
  showtime,
  seats,
}: {
  movie: Movie;
  showtime: Showtime;
  seats: Seat[];
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const selectedSeats = useMemo(
    () =>
      selectedIds
        .map((id) => seats.find((s) => s.id === id))
        .filter((s): s is Seat => Boolean(s)),
    [selectedIds, seats],
  );

  const previewSeat = selectedSeats[selectedSeats.length - 1] ?? null;

  const total = selectedSeats.reduce(
    (sum, seat) => sum + SEAT_CLASSES[seat.classId].price,
    0,
  );

  function toggleSeat(seat: Seat) {
    setSelectedIds((prev) =>
      prev.includes(seat.id)
        ? prev.filter((id) => id !== seat.id)
        : prev.length < MAX_SEATS
          ? [...prev, seat.id]
          : prev,
    );
  }

  function proceed() {
    saveBookingDraft({
      movieId: movie.id,
      showtimeId: showtime.id,
      seatIds: selectedIds,
      totalPrice: total,
      createdAt: new Date().toISOString(),
    });
    router.push("/checkout");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 lg:pb-8">
      <div className="mb-6">
        <p className="text-sm text-zinc-500">
          {movie.title} · {showtime.format} · {showtime.hall}
        </p>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Choose your seats</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 rounded-2xl border border-black/10 bg-zinc-50/60 p-6 dark:border-white/10 dark:bg-neutral-950/60">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            3D hall view
          </h2>
          <TheaterOverview3D
            seats={seats}
            selectedIds={selectedIds}
            format={showtime.format}
          />
          <div className="my-6 border-t border-black/10 dark:border-white/10" />
          <SeatMap
            seats={seats}
            selectedIds={selectedIds}
            onToggle={toggleSeat}
            maxSeats={MAX_SEATS}
          />
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Your view from here
            </h2>
            <ScreenPreview
              seat={previewSeat}
              movieGradient={movie.gradient}
              format={showtime.format}
            />
          </div>

          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Selected seats
            </h2>
            {selectedSeats.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-600">
                Tap seats on the map to select up to {MAX_SEATS}.
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
                {selectedSeats.map((seat) => (
                  <li key={seat.id} className="flex justify-between">
                    <span>
                      {seat.id} · {SEAT_CLASSES[seat.classId].label}
                    </span>
                    <span>${SEAT_CLASSES[seat.classId].price}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-black/10 pt-3 dark:border-white/10">
              <span className="text-sm text-zinc-500 dark:text-zinc-400">Total</span>
              <span className="text-lg font-bold text-zinc-900 dark:text-white">${total}</span>
            </div>
            <button
              type="button"
              disabled={selectedSeats.length === 0}
              onClick={proceed}
              className="mt-4 w-full rounded-lg bg-rose-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-not-allowed disabled:bg-neutral-700 disabled:text-neutral-500"
            >
              Continue to checkout
            </button>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/95 lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {selectedSeats.length === 0
                ? `Select up to ${MAX_SEATS} seats`
                : `${selectedSeats.length} seat${selectedSeats.length > 1 ? "s" : ""} selected`}
            </p>
            <p className="text-lg font-bold text-zinc-900 dark:text-white">${total}</p>
          </div>
          <button
            type="button"
            disabled={selectedSeats.length === 0}
            onClick={proceed}
            className="shrink-0 rounded-lg bg-rose-500 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-400 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-500"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
