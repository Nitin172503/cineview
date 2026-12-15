import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import {
  getMovieById,
  getShowtimeById,
  createBooking,
  listBookingsForUser,
  SeatUnavailableError,
} from "@/db/queries";
import { generateSeatMap } from "@/lib/seatLayout";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { CONCESSION_ITEMS_BY_ID } from "@/lib/concessions";
import { sendBookingConfirmationEmail } from "@/lib/email";

const CONVENIENCE_FEE_PER_SEAT = 2;
const MAX_SEATS = 8;

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await listBookingsForUser(session.user.id);
  const results = await Promise.all(
    rows.map(async ({ booking, seats, concessions }) => {
      const movie = await getMovieById(booking.movieId);
      const showtime = movie?.showtimes.find((s) => s.id === booking.showtimeId);
      return { booking, seats, concessions, movie, showtime };
    }),
  );
  // Filter out bookings whose movie/showtime seed data disappeared, and
  // show soonest-first.
  const bookings = results
    .filter((r) => r.movie && r.showtime)
    .sort((a, b) =>
      `${b.showtime!.date}T${b.showtime!.time}`.localeCompare(
        `${a.showtime!.date}T${a.showtime!.time}`,
      ),
    );

  return NextResponse.json({ bookings });
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const showtimeId: unknown = body?.showtimeId;
  const seatIds: unknown = body?.seatIds;
  const customerName: unknown = body?.customerName;
  const rawConcessions: unknown = body?.concessions;

  if (
    typeof showtimeId !== "string" ||
    !Array.isArray(seatIds) ||
    seatIds.length === 0 ||
    seatIds.length > MAX_SEATS ||
    !seatIds.every((id) => typeof id === "string")
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const showtimeRow = await getShowtimeById(showtimeId);
  if (!showtimeRow) {
    return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
  }
  const movie = await getMovieById(showtimeRow.movieId);
  if (!movie) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }

  // Seat class/price come from the fixed hall layout, never from the
  // client, so a tampered request can't under-price a seat.
  const layout = generateSeatMap();
  const seatsById = new Map(layout.map((s) => [s.id, s]));
  const seats = seatIds.map((id) => {
    const seat = seatsById.get(id);
    if (!seat) return null;
    const cls = SEAT_CLASSES[seat.classId];
    return { seatId: id, seatClass: seat.classId, price: cls.price };
  });
  if (seats.some((s) => s === null)) {
    return NextResponse.json({ error: "Invalid seat id" }, { status: 400 });
  }

  const name =
    typeof customerName === "string" && customerName.trim()
      ? customerName.trim()
      : (session.user.name ?? "Guest");

  // Concession quantities come from the client, but the price per item
  // always comes from the fixed server-side menu, same as seat pricing.
  let validConcessions: { itemId: string; quantity: number; price: number }[] = [];
  if (Array.isArray(rawConcessions)) {
    for (const entry of rawConcessions) {
      const itemId = entry?.itemId;
      const quantity = Number(entry?.quantity);
      if (typeof itemId !== "string" || !Number.isInteger(quantity) || quantity <= 0) {
        return NextResponse.json({ error: "Invalid concession item" }, { status: 400 });
      }
      const catalogItem = CONCESSION_ITEMS_BY_ID[itemId];
      if (!catalogItem) {
        return NextResponse.json({ error: "Unknown concession item" }, { status: 400 });
      }
      validConcessions.push({ itemId, quantity, price: catalogItem.price });
    }
  }
  // Collapse accidental duplicate entries for the same item.
  validConcessions = Object.values(
    validConcessions.reduce<Record<string, { itemId: string; quantity: number; price: number }>>(
      (acc, c) => {
        acc[c.itemId] = acc[c.itemId]
          ? { ...c, quantity: acc[c.itemId].quantity + c.quantity }
          : c;
        return acc;
      },
      {},
    ),
  );

  const validSeats = seats as { seatId: string; seatClass: string; price: number }[];
  const subtotal = validSeats.reduce((sum, s) => sum + s.price, 0);
  const fees = seatIds.length * CONVENIENCE_FEE_PER_SEAT;
  const concessionsTotal = validConcessions.reduce((sum, c) => sum + c.price * c.quantity, 0);

  try {
    const { bookingId, totalPrice } = await createBooking({
      userId: session.user.id,
      movieId: movie.id,
      showtimeId,
      customerName: name,
      totalPrice: subtotal + fees + concessionsTotal,
      seats: validSeats,
      concessions: validConcessions,
    });

    if (session.user.email) {
      void sendBookingConfirmationEmail({
        to: session.user.email,
        bookingId,
        customerName: name,
        movieTitle: movie.title,
        date: showtimeRow.date,
        time: showtimeRow.time,
        format: showtimeRow.format,
        hall: showtimeRow.hall,
        seatIds,
        totalPrice,
        concessions: validConcessions.map((c) => ({
          name: CONCESSION_ITEMS_BY_ID[c.itemId].name,
          quantity: c.quantity,
        })),
      });
    }

    return NextResponse.json({ bookingId, totalPrice });
  } catch (err) {
    if (err instanceof SeatUnavailableError) {
      return NextResponse.json(
        { error: "One or more selected seats were just booked by someone else", seatIds: err.seatIds },
        { status: 409 },
      );
    }
    throw err;
  }
}
