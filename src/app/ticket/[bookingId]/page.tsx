import { notFound } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { getTicketView } from "@/db/queries";
import { getSiteUrl } from "@/lib/site";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { SeatClassId } from "@/lib/types";
import MoviePoster from "@/components/MoviePoster";

// Public, like /gift/[id] -- the booking id is the bearer secret (same
// trust model as an e-ticket), so door staff can scan or open this link
// without needing an account. See getTicketView for the full rationale.
export const instant = false;

export default async function TicketPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;
  const result = await getTicketView(bookingId);
  if (!result || !result.movie || !result.showtime) notFound();

  const { booking, seats, movie, showtime } = result;
  const qrDataUrl = await QRCode.toDataURL(`${getSiteUrl()}/ticket/${bookingId}`, {
    margin: 1,
    width: 240,
    color: { dark: "#0a0a0a", light: "#ffffff" },
  });

  return (
    <div className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-black/10 bg-gradient-to-b from-zinc-100 to-white shadow-xl dark:border-white/10 dark:from-neutral-900 dark:to-neutral-950">
        <p className="px-5 pt-5 text-xs font-semibold uppercase tracking-wider text-rose-400">
          CineView Ticket
        </p>
        <div className="grid grid-cols-[96px_1fr] gap-0 p-5 pt-2 sm:grid-cols-[110px_1fr]">
          <MoviePoster movie={movie} className="rounded-xl" />
          <div className="flex flex-col justify-center pl-4">
            <h1 className="text-lg font-bold leading-tight text-zinc-900 dark:text-zinc-100">
              {movie.title}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {showtime.date} · {showtime.time}
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {showtime.format} · {showtime.hall}
              {showtime.theater && ` · ${showtime.theater.name}`}
            </p>
          </div>
        </div>

        <div className="space-y-3 border-y border-dashed border-black/15 p-5 dark:border-white/15">
          <Detail label="Guest" value={booking.customerName} />
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Seats</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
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

        <div className="flex flex-col items-center gap-2 p-6">
          {/* eslint-disable-next-line @next/next/no-img-element -- a generated data: URL, not an optimizable remote image */}
          <img src={qrDataUrl} alt="Ticket QR code" className="h-40 w-40 rounded-lg" />
          <p className="text-center text-xs text-zinc-500">
            Scan at the entrance · {booking.id}
          </p>
        </div>
      </div>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
        >
          ← Back to CineView
        </Link>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{value}</p>
    </div>
  );
}
