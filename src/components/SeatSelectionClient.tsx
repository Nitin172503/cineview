"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Movie, Seat, Showtime } from "@/lib/types";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { saveBookingDraft } from "@/lib/bookingStore";
import SeatMap from "./SeatMap";
import ScreenPreview from "./ScreenPreview";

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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <p className="text-sm text-zinc-500">
          {movie.title} · {showtime.format} · {showtime.hall}
        </p>
        <h1 className="text-2xl font-bold">Choose your seats</h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-neutral-950/60 p-6">
          <SeatMap
            seats={seats}
            selectedIds={selectedIds}
            onToggle={toggleSeat}
            maxSeats={MAX_SEATS}
          />
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Your view from here
            </h2>
            <ScreenPreview
              seat={previewSeat}
              movieGradient={movie.gradient}
              format={showtime.format}
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-neutral-900 p-4">
            <h3 className="text-sm font-semibold text-zinc-300">
              Selected seats
            </h3>
            {selectedSeats.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-600">
                Tap seats on the map to select up to {MAX_SEATS}.
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm text-zinc-300">
                {selectedSeats.map((seat) => (
                  <li key={seat.id} className="flex justify-between">
                    <span>
                      {seat.id} · {SEAT_CLASSES[seat.classId].label}
                    </span>
                    <span>₹{SEAT_CLASSES[seat.classId].price}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-sm text-zinc-400">Total</span>
              <span className="text-lg font-bold text-white">₹{total}</span>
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
    </div>
  );
}
