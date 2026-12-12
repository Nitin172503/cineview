import { eq, and } from "drizzle-orm";
import { getDb } from "./index";
import { movies, showtimes, bookings, bookingSeats } from "./schema";
import type { Movie, Showtime } from "@/lib/types";

export async function listMovies(): Promise<Movie[]> {
  const db = getDb();
  const rows = await db.select().from(movies);
  const withShowtimes = await Promise.all(
    rows.map((row) => attachShowtimes(row)),
  );
  return withShowtimes;
}

export async function getMovieById(id: string): Promise<Movie | undefined> {
  const db = getDb();
  const [row] = await db.select().from(movies).where(eq(movies.id, id));
  if (!row) return undefined;
  return attachShowtimes(row);
}

async function attachShowtimes(
  row: typeof movies.$inferSelect,
): Promise<Movie> {
  const db = getDb();
  const sts = await db
    .select()
    .from(showtimes)
    .where(eq(showtimes.movieId, row.id));
  return {
    id: row.id,
    title: row.title,
    genre: row.genre,
    rating: row.rating,
    duration: row.duration,
    synopsis: row.synopsis,
    gradient: row.gradient,
    accent: row.accent,
    posterUrl: row.posterUrl ?? undefined,
    showtimes: sts.map(
      (s): Showtime => ({
        id: s.id,
        date: s.date,
        time: s.time,
        format: s.format as Showtime["format"],
        hall: s.hall,
      }),
    ),
  };
}

export async function getShowtimeById(id: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(showtimes)
    .where(eq(showtimes.id, id));
  return row;
}

export async function getBookedSeatIds(showtimeId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ seatId: bookingSeats.seatId })
    .from(bookingSeats)
    .where(eq(bookingSeats.showtimeId, showtimeId));
  return rows.map((r) => r.seatId);
}

export interface CreateBookingInput {
  userId: string;
  movieId: string;
  showtimeId: string;
  customerName: string;
  // The final charged amount (seat subtotal + fees) -- stored as-is so the
  // persisted booking always matches what the customer saw at checkout.
  totalPrice: number;
  seats: { seatId: string; seatClass: string; price: number }[];
}

export class SeatUnavailableError extends Error {
  constructor(public seatIds: string[]) {
    super(`Seat(s) already booked: ${seatIds.join(", ")}`);
    this.name = "SeatUnavailableError";
  }
}

// Creating the booking row and every booking_seats row happens in one
// atomic batch (the neon-http driver has no interactive db.transaction(),
// but db.batch() sends every query in a single HTTP round trip that Neon
// runs inside one server-side transaction). The booking_seats primary key
// is (showtimeId, seatId), so if another request booked one of these seats
// in the meantime, the batch fails with a unique-constraint violation and
// nothing commits -- no seat is ever double-booked, even under concurrent
// requests.
export async function createBooking(input: CreateBookingInput) {
  const db = getDb();
  const bookingId = `CV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  try {
    await db.batch([
      db.insert(bookings).values({
        id: bookingId,
        userId: input.userId,
        movieId: input.movieId,
        showtimeId: input.showtimeId,
        customerName: input.customerName,
        totalPrice: input.totalPrice,
      }),
      db.insert(bookingSeats).values(
        input.seats.map((s) => ({
          showtimeId: input.showtimeId,
          seatId: s.seatId,
          bookingId,
          seatClass: s.seatClass,
          price: s.price,
        })),
      ),
    ]);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new SeatUnavailableError(input.seats.map((s) => s.seatId));
    }
    throw err;
  }

  return { bookingId, totalPrice: input.totalPrice };
}

export async function getBookingById(bookingId: string) {
  const db = getDb();
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId));
  if (!booking) return undefined;

  const seats = await db
    .select()
    .from(bookingSeats)
    .where(
      and(
        eq(bookingSeats.bookingId, bookingId),
        eq(bookingSeats.showtimeId, booking.showtimeId),
      ),
    );

  return { booking, seats };
}

export async function listBookingsForUser(userId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(bookings)
    .where(eq(bookings.userId, userId));

  return Promise.all(
    rows.map(async (booking) => {
      const seats = await db
        .select()
        .from(bookingSeats)
        .where(
          and(
            eq(bookingSeats.bookingId, booking.id),
            eq(bookingSeats.showtimeId, booking.showtimeId),
          ),
        );
      return { booking, seats };
    }),
  );
}

// booking_seats cascades from bookings (onDelete: "cascade" on bookingId),
// so deleting the booking row alone frees every seat it held.
export async function cancelBooking(bookingId: string, userId: string) {
  const db = getDb();
  const result = await db
    .delete(bookings)
    .where(and(eq(bookings.id, bookingId), eq(bookings.userId, userId)))
    .returning({ id: bookings.id });
  return result.length > 0;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}
