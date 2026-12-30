"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Movie, Seat, Showtime } from "@/lib/types";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { saveBookingDraft } from "@/lib/bookingStore";
import { useToast } from "@/components/ui/ToastProvider";
import { authClient } from "@/lib/auth/client";
import SeatMap from "./SeatMap";
import ScreenPreview from "./ScreenPreview";
import TheaterOverview3D from "./TheaterOverview3D";

const MAX_SEATS = 8;
// How often the seat map polls for other shoppers' picks and new bookings --
// frequent enough to feel live, light enough not to hammer the API.
const POLL_MS = 4000;

export default function SeatSelectionClient({
  movie,
  showtime,
  seats: initialSeats,
}: {
  movie: Movie;
  showtime: Showtime;
  seats: Seat[];
}) {
  const router = useRouter();
  const showToast = useToast();
  const { data: session } = authClient.useSession();
  const [seats, setSeats] = useState(initialSeats);
  const [viewerCount, setViewerCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedIdsRef = useRef<string[]>([]);
  const [onWaitlist, setOnWaitlist] = useState(false);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  useEffect(() => {
    selectedIdsRef.current = selectedIds;
  }, [selectedIds]);

  useEffect(() => {
    if (!session?.user) return;
    fetch(`/api/showtimes/${showtime.id}/waitlist`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) setOnWaitlist(body.onWaitlist);
      });
  }, [session, showtime.id]);

  // Poll the showtime for booked/held-by-others seats so two shoppers
  // picking at once see each other's picks instead of only finding out at
  // checkout.
  useEffect(() => {
    const interval = setInterval(() => {
      fetch(`/api/showtimes/${showtime.id}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { seats: Seat[]; viewerCount?: number } | null) => {
          if (!body) return;
          // Never let a poll show one of our own selected seats as "held" --
          // the server already excludes our holder id, but a selection made
          // in between two polls could still race it by a beat.
          setSeats(
            body.seats.map((s) =>
              selectedIdsRef.current.includes(s.id) && s.status === "held"
                ? { ...s, status: "available" as const }
                : s,
            ),
          );
          setViewerCount(body.viewerCount ?? 0);
        })
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(interval);
  }, [showtime.id]);

  // Debounced: claim exactly the currently-selected seats as "held" by us,
  // so other shoppers' seat maps pick it up on their next poll. Also
  // releases a hold the instant a seat is deselected (an empty array clears
  // everything).
  useEffect(() => {
    const timeout = setTimeout(() => {
      fetch(`/api/showtimes/${showtime.id}/hold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seatIds: selectedIds }),
      })
        .then((res) => (res.ok ? null : res.json()))
        .then((body: { seatIds?: string[] } | null) => {
          if (!body?.seatIds?.length) return;
          const taken = new Set(body.seatIds);
          setSelectedIds((prev) => prev.filter((id) => !taken.has(id)));
          setSeats((prev) =>
            prev.map((s) => (taken.has(s.id) ? { ...s, status: "held" as const } : s)),
          );
          showToast("Someone else just took a seat you picked", "error");
        })
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, showtime.id]);

  // Best-effort: release our holds immediately on leaving the page, rather
  // than waiting out the TTL.
  useEffect(() => {
    return () => {
      if (selectedIdsRef.current.length === 0) return;
      fetch(`/api/showtimes/${showtime.id}/hold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seatIds: [] }),
        keepalive: true,
      }).catch(() => {});
    };
  }, [showtime.id]);

  const selectedSeats = useMemo(
    () =>
      selectedIds
        .map((id) => seats.find((s) => s.id === id))
        .filter((s): s is Seat => Boolean(s)),
    [selectedIds, seats],
  );

  const previewSeat = selectedSeats[selectedSeats.length - 1] ?? null;
  const isSoldOut = seats.length > 0 && seats.every((s) => s.status === "booked");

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

  async function joinWaitlist() {
    setJoiningWaitlist(true);
    try {
      const res = await fetch(`/api/showtimes/${showtime.id}/waitlist`, { method: "POST" });
      if (res.ok) {
        setOnWaitlist(true);
        showToast("We'll email you if a seat opens up");
      } else {
        showToast("Couldn't join the waitlist", "error");
      }
    } finally {
      setJoiningWaitlist(false);
    }
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link copied — anyone with it can pick seats alongside you");
    } catch {
      showToast("Couldn't copy the link", "error");
    }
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
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-500">
            {movie.title} · {showtime.format} · {showtime.hall}
            {showtime.theater && ` · ${showtime.theater.name}`}
          </p>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Choose your seats</h1>
          {viewerCount > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              {viewerCount} {viewerCount === 1 ? "person is" : "people are"} viewing this showtime right now
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={share}
          className="mt-1 flex shrink-0 items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
        >
          Share
        </button>
      </div>

      {isSoldOut && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <span>This showtime is sold out.</span>
          {session?.user ? (
            <button
              type="button"
              onClick={joinWaitlist}
              disabled={onWaitlist || joiningWaitlist}
              className="shrink-0 rounded-lg border border-amber-500/40 px-3 py-1.5 text-sm font-medium hover:bg-amber-400/10 disabled:cursor-default disabled:opacity-70"
            >
              {onWaitlist ? "You're on the waitlist" : joiningWaitlist ? "Joining…" : "Notify me if a seat opens up"}
            </button>
          ) : (
            <span className="text-amber-700/80 dark:text-amber-300/80">Sign in to get notified if a seat opens up.</span>
          )}
        </div>
      )}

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
