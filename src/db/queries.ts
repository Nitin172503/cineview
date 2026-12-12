import { eq, and } from "drizzle-orm";
import { getDb } from "./index";
import { movies, showtimes, bookings, bookingSeats } from "./schema";
import type { Movie, Showtime } from "@/lib/types";
import { TOTAL_SEATS } from "@/lib/seatLayout";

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

function isForeignKeyViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23503"
  );
}

export class HasBookingsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HasBookingsError";
  }
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "movie";
}

export interface MovieInput {
  title: string;
  genre: string[];
  rating: string;
  duration: string;
  synopsis: string;
  gradient: string;
  accent: string;
  posterUrl?: string;
}

// Admin-created movies get a readable id derived from the title, with a
// numeric suffix appended only if that slug is already taken.
async function uniqueMovieId(base: string): Promise<string> {
  const db = getDb();
  let id = base;
  for (let suffix = 2; ; suffix++) {
    const [existing] = await db
      .select({ id: movies.id })
      .from(movies)
      .where(eq(movies.id, id));
    if (!existing) return id;
    id = `${base}-${suffix}`;
  }
}

export async function createMovie(input: MovieInput): Promise<string> {
  const db = getDb();
  const id = await uniqueMovieId(slugify(input.title));
  await db.insert(movies).values({ id, ...input });
  return id;
}

export async function updateMovie(
  id: string,
  input: MovieInput,
): Promise<void> {
  const db = getDb();
  await db.update(movies).set(input).where(eq(movies.id, id));
}

// Showtimes cascade automatically (onDelete: "cascade" on movieId), but a
// movie with existing bookings can't be deleted -- bookings.movieId has no
// cascade, by design, so past bookings stay intact even if a title is
// pulled from the catalog.
export async function deleteMovie(id: string): Promise<void> {
  const db = getDb();
  try {
    await db.delete(movies).where(eq(movies.id, id));
  } catch (err) {
    if (isForeignKeyViolation(err)) {
      throw new HasBookingsError(
        "This movie has existing bookings and can't be deleted.",
      );
    }
    throw err;
  }
}

export interface ShowtimeInput {
  movieId: string;
  date: string;
  time: string;
  format: "2D" | "3D" | "IMAX";
  hall: string;
}

export async function createShowtime(input: ShowtimeInput): Promise<string> {
  const db = getDb();
  const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await db.insert(showtimes).values({ id, ...input });
  return id;
}

export async function deleteShowtime(id: string): Promise<void> {
  const db = getDb();
  try {
    await db.delete(showtimes).where(eq(showtimes.id, id));
  } catch (err) {
    if (isForeignKeyViolation(err)) {
      throw new HasBookingsError(
        "This showtime has existing bookings and can't be deleted.",
      );
    }
    throw err;
  }
}

export async function listAllBookings() {
  const db = getDb();
  const [rows, allMovies, allShowtimes] = await Promise.all([
    db.select().from(bookings),
    db.select().from(movies),
    db.select().from(showtimes),
  ]);
  return rows
    .map((b) => ({
      booking: b,
      movie: allMovies.find((m) => m.id === b.movieId),
      showtime: allShowtimes.find((s) => s.id === b.showtimeId),
    }))
    .sort((a, b) => b.booking.createdAt.getTime() - a.booking.createdAt.getTime());
}

// Unlike cancelBooking (customer-facing, scoped to the owning userId), an
// admin can cancel any booking regardless of who placed it.
export async function adminCancelBooking(bookingId: string): Promise<boolean> {
  const db = getDb();
  const result = await db
    .delete(bookings)
    .where(eq(bookings.id, bookingId))
    .returning({ id: bookings.id });
  return result.length > 0;
}

export async function getAdminStats() {
  const db = getDb();
  const [allBookings, allMovies, allShowtimes, allBookingSeats] = await Promise.all([
    db.select().from(bookings),
    db.select().from(movies),
    db.select().from(showtimes),
    db.select().from(bookingSeats),
  ]);

  const totalRevenue = allBookings.reduce((sum, b) => sum + b.totalPrice, 0);

  const seatsSoldByShowtime = new Map<string, number>();
  for (const bs of allBookingSeats) {
    seatsSoldByShowtime.set(
      bs.showtimeId,
      (seatsSoldByShowtime.get(bs.showtimeId) ?? 0) + 1,
    );
  }

  const revenueByMovie = new Map<string, number>();
  const bookingsByMovie = new Map<string, number>();
  for (const b of allBookings) {
    revenueByMovie.set(b.movieId, (revenueByMovie.get(b.movieId) ?? 0) + b.totalPrice);
    bookingsByMovie.set(b.movieId, (bookingsByMovie.get(b.movieId) ?? 0) + 1);
  }

  const perMovie = allMovies
    .map((m) => ({
      id: m.id,
      title: m.title,
      bookings: bookingsByMovie.get(m.id) ?? 0,
      revenue: revenueByMovie.get(m.id) ?? 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const perShowtime = allShowtimes
    .map((s) => {
      const seatsSold = seatsSoldByShowtime.get(s.id) ?? 0;
      return {
        id: s.id,
        movieTitle: allMovies.find((m) => m.id === s.movieId)?.title ?? "Unknown",
        date: s.date,
        time: s.time,
        format: s.format,
        hall: s.hall,
        seatsSold,
        occupancyPct: Math.round((seatsSold / TOTAL_SEATS) * 100),
      };
    })
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  return {
    totalBookings: allBookings.length,
    totalRevenue,
    totalSeatsSold: allBookingSeats.length,
    perMovie,
    perShowtime,
  };
}
