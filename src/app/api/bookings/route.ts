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
    rows.map(async ({ booking, seats }) => {
      const movie = await getMovieById(booking.movieId);
      const showtime = movie?.showtimes.find((s) => s.id === booking.showtimeId);
      return { booking, seats, movie, showtime };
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

  const validSeats = seats as { seatId: string; seatClass: string; price: number }[];
  const subtotal = validSeats.reduce((sum, s) => sum + s.price, 0);
  const fees = seatIds.length * CONVENIENCE_FEE_PER_SEAT;

  try {
    const { bookingId, totalPrice } = await createBooking({
      userId: session.user.id,
      movieId: movie.id,
      showtimeId,
      customerName: name,
      totalPrice: subtotal + fees,
      seats: validSeats,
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
