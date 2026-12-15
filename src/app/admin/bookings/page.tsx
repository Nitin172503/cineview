"use client";

import { useEffect, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { useToast } from "@/components/ui/ToastProvider";

interface AdminBooking {
  booking: {
    id: string;
    userId: string;
    customerName: string;
    totalPrice: number;
    createdAt: string;
  };
  movie?: { title: string };
  showtime?: { date: string; time: string; format: string; hall: string };
}

export default function AdminBookingsPage() {
  const confirm = useConfirm();
  const showToast = useToast();
  const [bookings, setBookings] = useState<AdminBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  function load() {
    fetch("/api/admin/bookings")
      .then((res) => res.json())
      .then((body) => setBookings(body.bookings));
  }

  useEffect(load, []);

  async function handleCancel(id: string) {
    const ok = await confirm({
      title: "Cancel this booking?",
      description: "The customer's seats will be freed.",
      confirmLabel: "Cancel booking",
      danger: true,
    });
    if (!ok) return;
    setCancellingId(id);
    setError(null);
    const res = await fetch(`/api/admin/bookings/${id}`, { method: "DELETE" });
    const body = await res.json().catch(() => ({}));
    setCancellingId(null);
    if (!res.ok) {
      const message = body.error ?? "Failed to cancel booking";
      setError(message);
      showToast(message, "error");
      return;
    }
    showToast("Booking cancelled");
    load();
  }

  if (!bookings) {
    return <p className="text-sm text-zinc-500">Loading…</p>;
  }

  return (
    <div>
      <h2 className="mb-6 text-lg font-semibold text-zinc-900 dark:text-zinc-100">All bookings</h2>
      {error && <p className="mb-4 text-sm text-rose-400">{error}</p>}
      {bookings.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-600">No bookings yet.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-100 text-xs uppercase tracking-wider text-zinc-500 dark:bg-neutral-900">
              <tr>
                <th className="px-4 py-2.5 font-medium">Booking</th>
                <th className="px-4 py-2.5 font-medium">Customer</th>
                <th className="px-4 py-2.5 font-medium">Movie</th>
                <th className="px-4 py-2.5 font-medium">Showtime</th>
                <th className="px-4 py-2.5 font-medium">Total</th>
                <th className="px-4 py-2.5 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {bookings.map(({ booking, movie, showtime }) => (
                <tr key={booking.id}>
                  <td className="px-4 py-2.5 font-mono text-xs text-rose-500 dark:text-rose-300">{booking.id}</td>
                  <td className="px-4 py-2.5 text-zinc-800 dark:text-zinc-200">{booking.customerName}</td>
                  <td className="px-4 py-2.5 text-zinc-700 dark:text-zinc-300">{movie?.title ?? "—"}</td>
                  <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">
                    {showtime ? `${showtime.date} · ${showtime.time} · ${showtime.format}` : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">${booking.totalPrice}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleCancel(booking.id)}
                      disabled={cancellingId === booking.id}
                      className="text-rose-500 hover:text-rose-400 disabled:opacity-50 dark:text-rose-400 dark:hover:text-rose-300"
                    >
                      {cancellingId === booking.id ? "Cancelling…" : "Cancel"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
