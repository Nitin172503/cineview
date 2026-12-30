import { eq, and, or, gt, gte, lte, isNull, inArray, ne, sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "./index";
import {
  movies,
  showtimes,
  bookings,
  bookingSeats,
  theaters,
  seatHolds,
  reviews,
  bookingConcessions,
  loyaltyAccounts,
  promoCodes,
  showtimeWaitlist,
  movieNotify,
  favorites,
  notifications,
  referralCodes,
  referralRedemptions,
  pushSubscriptions,
  friendships,
  movieComments,
} from "./schema";
import type { Movie, Showtime, Theater } from "@/lib/types";
import { TOTAL_SEATS } from "@/lib/seatLayout";
import { CONCESSION_ITEMS_BY_ID } from "@/lib/concessions";

export async function listMovies(): Promise<Movie[]> {
  const db = getDb();
  const rows = await db.select().from(movies);
  const ratings = await getRatingsMap();
  const withShowtimes = await Promise.all(
    rows.map((row) => attachShowtimes(row, ratings.get(row.id))),
  );
  return withShowtimes;
}

export async function getMovieById(id: string): Promise<Movie | undefined> {
  const db = getDb();
  const [row] = await db.select().from(movies).where(eq(movies.id, id));
  if (!row) return undefined;
  const ratings = await getRatingsMap(id);
  return attachShowtimes(row, ratings.get(id));
}

async function getRatingsMap(
  movieId?: string,
): Promise<Map<string, { avg: number; count: number }>> {
  const db = getDb();
  const rows = await db
    .select({
      movieId: reviews.movieId,
      avg: sql<string>`avg(${reviews.rating})`,
      count: sql<string>`count(*)`,
    })
    .from(reviews)
    .where(movieId ? eq(reviews.movieId, movieId) : undefined)
    .groupBy(reviews.movieId);
  return new Map(
    rows.map((r) => [r.movieId, { avg: Number(r.avg), count: Number(r.count) }]),
  );
}

async function attachShowtimes(
  row: typeof movies.$inferSelect,
  rating?: { avg: number; count: number },
): Promise<Movie> {
  const db = getDb();
  const sts = await db
    .select({ showtime: showtimes, theater: theaters })
    .from(showtimes)
    .leftJoin(theaters, eq(showtimes.theaterId, theaters.id))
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
    trailerKey: row.trailerKey ?? undefined,
    avgRating: rating ? Math.round(rating.avg * 10) / 10 : undefined,
    reviewCount: rating?.count,
    showtimes: sts.map(
      ({ showtime: s, theater: t }): Showtime => ({
        id: s.id,
        date: s.date,
        time: s.time,
        format: s.format as Showtime["format"],
        hall: s.hall,
        theaterId: s.theaterId,
        theater: t ?? undefined,
      }),
    ),
  };
}

// Movies sharing at least one genre with `movieId`, ranked by genre-overlap
// count then rating, for a "You might also like" rail on the detail page.
export async function getSimilarMovies(movieId: string, limit = 4): Promise<Movie[]> {
  const all = await listMovies();
  const current = all.find((m) => m.id === movieId);
  if (!current) return [];
  const currentGenres = new Set(current.genre);
  return all
    .filter((m) => m.id !== movieId)
    .map((m) => ({
      movie: m,
      overlap: m.genre.filter((g) => currentGenres.has(g)).length,
    }))
    .filter((m) => m.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap || (b.movie.avgRating ?? 0) - (a.movie.avgRating ?? 0))
    .slice(0, limit)
    .map((m) => m.movie);
}

export async function listTheaters(): Promise<Theater[]> {
  const db = getDb();
  return db.select().from(theaters);
}

export async function createTheater(input: Theater): Promise<void> {
  const db = getDb();
  await db.insert(theaters).values(input);
}

export async function deleteTheater(id: string): Promise<void> {
  const db = getDb();
  await db.update(showtimes).set({ theaterId: null }).where(eq(showtimes.theaterId, id));
  await db.delete(theaters).where(eq(theaters.id, id));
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
  // The final charged amount (seat subtotal + fees + concessions, minus any
  // promo/points discount) -- stored as-is so the persisted booking always
  // matches what the customer saw at checkout.
  totalPrice: number;
  seats: { seatId: string; seatClass: string; price: number }[];
  concessions?: { itemId: string; quantity: number; price: number }[];
  promoCode?: string;
  discount?: number;
  pointsRedeemed?: number;
  pointsEarned?: number;
  giftRecipientEmail?: string;
  giftRecipientName?: string;
  giftMessage?: string;
  // Set only on a user's first-ever booking when they redeemed someone
  // else's referral code -- credits that referrer, atomically with this
  // booking (see REFERRAL_BONUS_POINTS).
  referrerUserId?: string;
}

export class SeatUnavailableError extends Error {
  constructor(public seatIds: string[]) {
    super(`Seat(s) already booked: ${seatIds.join(", ")}`);
    this.name = "SeatUnavailableError";
  }
}

// Creating the booking row and every booking_seats/booking_concessions row
// happens in one atomic batch (the neon-http driver has no interactive
// db.transaction(), but db.batch() sends every query in a single HTTP round
// trip that Neon runs inside one server-side transaction). The
// booking_seats primary key is (showtimeId, seatId), so if another request
// booked one of these seats in the meantime, the batch fails with a
// unique-constraint violation and nothing commits -- no seat is ever
// double-booked, even under concurrent requests.
export async function createBooking(input: CreateBookingInput) {
  const db = getDb();
  const bookingId = `CV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const pointsRedeemed = input.pointsRedeemed ?? 0;
  const pointsEarned = input.pointsEarned ?? 0;
  const pointsDelta = pointsEarned - pointsRedeemed;

  const statements = [
    db.insert(bookings).values({
      id: bookingId,
      userId: input.userId,
      movieId: input.movieId,
      showtimeId: input.showtimeId,
      customerName: input.customerName,
      totalPrice: input.totalPrice,
      promoCode: input.promoCode,
      discount: input.discount ?? 0,
      pointsRedeemed,
      pointsEarned,
      giftRecipientEmail: input.giftRecipientEmail,
      giftRecipientName: input.giftRecipientName,
      giftMessage: input.giftMessage,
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
  ] as const;

  const extraStatements = [];
  if (input.concessions?.length) {
    extraStatements.push(
      db.insert(bookingConcessions).values(
        input.concessions.map((c) => ({
          bookingId,
          itemId: c.itemId,
          quantity: c.quantity,
          price: c.price,
        })),
      ),
    );
  }
  if (pointsDelta !== 0 || pointsEarned > 0) {
    extraStatements.push(
      db
        .insert(loyaltyAccounts)
        .values({
          userId: input.userId,
          points: Math.max(pointsDelta, 0),
          lifetimePoints: pointsEarned,
        })
        .onConflictDoUpdate({
          target: loyaltyAccounts.userId,
          set: {
            points: sql`greatest(0, ${loyaltyAccounts.points} + ${pointsDelta})`,
            lifetimePoints: sql`${loyaltyAccounts.lifetimePoints} + ${pointsEarned}`,
          },
        }),
    );
  }
  if (input.promoCode) {
    extraStatements.push(
      db
        .update(promoCodes)
        .set({ usesCount: sql`${promoCodes.usesCount} + 1` })
        .where(eq(promoCodes.code, input.promoCode)),
    );
  }
  if (input.referrerUserId) {
    extraStatements.push(
      db
        .insert(referralRedemptions)
        .values({
          referredUserId: input.userId,
          referrerUserId: input.referrerUserId,
          bookingId,
        })
        .onConflictDoNothing({ target: referralRedemptions.referredUserId }),
      db
        .insert(loyaltyAccounts)
        .values({
          userId: input.referrerUserId,
          points: REFERRAL_BONUS_POINTS,
          lifetimePoints: REFERRAL_BONUS_POINTS,
        })
        .onConflictDoUpdate({
          target: loyaltyAccounts.userId,
          set: {
            points: sql`${loyaltyAccounts.points} + ${REFERRAL_BONUS_POINTS}`,
            lifetimePoints: sql`${loyaltyAccounts.lifetimePoints} + ${REFERRAL_BONUS_POINTS}`,
          },
        }),
      db.insert(notifications).values({
        id: `N-${Math.random().toString(36).slice(2, 10)}`,
        userId: input.referrerUserId,
        type: "referral",
        title: "Referral bonus earned",
        body: `${input.customerName} just booked using your referral code — you earned ${REFERRAL_BONUS_POINTS} points ($${REFERRAL_BONUS_POINTS / POINTS_PER_DOLLAR_REDEEMED}).`,
        link: "/referrals",
      }),
    );
  }

  try {
    if (extraStatements.length > 0) {
      await db.batch([...statements, ...extraStatements] as const);
    } else {
      await db.batch([...statements]);
    }
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new SeatUnavailableError(input.seats.map((s) => s.seatId));
    }
    throw err;
  }

  return { bookingId, totalPrice: input.totalPrice };
}

function withConcessions<T extends { itemId: string; quantity: number; price: number }>(
  rows: T[],
) {
  return rows.map((c) => ({
    ...c,
    name: CONCESSION_ITEMS_BY_ID[c.itemId]?.name ?? c.itemId,
  }));
}

export async function getBookingById(bookingId: string) {
  const db = getDb();
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId));
  if (!booking) return undefined;

  const [seats, concessions] = await Promise.all([
    db
      .select()
      .from(bookingSeats)
      .where(
        and(
          eq(bookingSeats.bookingId, bookingId),
          eq(bookingSeats.showtimeId, booking.showtimeId),
        ),
      ),
    db
      .select()
      .from(bookingConcessions)
      .where(eq(bookingConcessions.bookingId, bookingId)),
  ]);

  return { booking, seats, concessions: withConcessions(concessions) };
}

export async function listBookingsForUser(userId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(bookings)
    .where(eq(bookings.userId, userId));

  return Promise.all(
    rows.map(async (booking) => {
      const [seats, concessions] = await Promise.all([
        db
          .select()
          .from(bookingSeats)
          .where(
            and(
              eq(bookingSeats.bookingId, booking.id),
              eq(bookingSeats.showtimeId, booking.showtimeId),
            ),
          ),
        db
          .select()
          .from(bookingConcessions)
          .where(eq(bookingConcessions.bookingId, booking.id)),
      ]);
      return { booking, seats, concessions: withConcessions(concessions) };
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
  theaterId?: string | null;
}

export async function createShowtime(input: ShowtimeInput): Promise<string> {
  const db = getDb();
  const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await db.insert(showtimes).values({ id, ...input, theaterId: input.theaterId ?? null });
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

  const revenueByDayMap = new Map<string, number>();
  for (const b of allBookings) {
    const day = b.createdAt.toISOString().slice(0, 10);
    revenueByDayMap.set(day, (revenueByDayMap.get(day) ?? 0) + b.totalPrice);
  }
  const revenueByDay = Array.from(revenueByDayMap.entries())
    .map(([day, revenue]) => ({ day, revenue }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const totalSeatCapacity = allShowtimes.length * TOTAL_SEATS;
  const overallOccupancyPct =
    totalSeatCapacity > 0
      ? Math.round((allBookingSeats.length / totalSeatCapacity) * 100)
      : 0;

  const avgRatingByMovie = await getRatingsMap();
  const topRated = allMovies
    .map((m) => ({
      id: m.id,
      title: m.title,
      avgRating: avgRatingByMovie.get(m.id)?.avg ?? 0,
      reviewCount: avgRatingByMovie.get(m.id)?.count ?? 0,
    }))
    .filter((m) => m.reviewCount > 0)
    .sort((a, b) => b.avgRating - a.avgRating)
    .slice(0, 5);

  return {
    totalBookings: allBookings.length,
    totalRevenue,
    totalSeatsSold: allBookingSeats.length,
    overallOccupancyPct,
    perMovie,
    perShowtime,
    revenueByDay,
    topRated,
  };
}

const HOLD_DURATION_MS = 5 * 60 * 1000;

export class SeatHeldError extends Error {
  constructor(public seatIds: string[]) {
    super(`Seat(s) currently held by someone else: ${seatIds.join(", ")}`);
    this.name = "SeatHeldError";
  }
}

// Seats actively claimed (expiresAt in the future) by anyone other than
// `holderId`, for a given showtime -- what the seat map should show as
// "held" to everyone except the person holding them.
export async function getActiveHeldSeatIds(
  showtimeId: string,
  holderId: string,
): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ seatId: seatHolds.seatId })
    .from(seatHolds)
    .where(
      and(
        eq(seatHolds.showtimeId, showtimeId),
        ne(seatHolds.holderId, holderId),
        gt(seatHolds.expiresAt, new Date()),
      ),
    );
  return rows.map((r) => r.seatId);
}

// Distinct other shoppers currently holding at least one seat on this
// showtime -- powers the "N people viewing this showtime" live indicator.
export async function getActiveViewerCount(
  showtimeId: string,
  excludeHolderId: string,
): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ count: sql<string>`count(distinct ${seatHolds.holderId})` })
    .from(seatHolds)
    .where(
      and(
        eq(seatHolds.showtimeId, showtimeId),
        ne(seatHolds.holderId, excludeHolderId),
        gt(seatHolds.expiresAt, new Date()),
      ),
    );
  return Number(row?.count ?? 0);
}

// Replaces holderId's full set of held seats for this showtime with
// exactly `seatIds` (dropping any not in the new set, refreshing the TTL on
// the rest) -- so the client can just POST its current selection on every
// change. Rejects if any requested seat is already booked or actively held
// by someone else.
export async function setSeatHolds(
  showtimeId: string,
  holderId: string,
  seatIds: string[],
): Promise<void> {
  const db = getDb();

  if (seatIds.length > 0) {
    const [booked, heldByOthers] = await Promise.all([
      db
        .select({ seatId: bookingSeats.seatId })
        .from(bookingSeats)
        .where(
          and(
            eq(bookingSeats.showtimeId, showtimeId),
            inArray(bookingSeats.seatId, seatIds),
          ),
        ),
      db
        .select({ seatId: seatHolds.seatId })
        .from(seatHolds)
        .where(
          and(
            eq(seatHolds.showtimeId, showtimeId),
            ne(seatHolds.holderId, holderId),
            gt(seatHolds.expiresAt, new Date()),
            inArray(seatHolds.seatId, seatIds),
          ),
        ),
    ]);
    const conflicts = [...booked, ...heldByOthers].map((r) => r.seatId);
    if (conflicts.length > 0) {
      throw new SeatHeldError(Array.from(new Set(conflicts)));
    }
  }

  const expiresAt = new Date(Date.now() + HOLD_DURATION_MS);
  await db
    .delete(seatHolds)
    .where(
      and(
        eq(seatHolds.showtimeId, showtimeId),
        eq(seatHolds.holderId, holderId),
      ),
    );
  if (seatIds.length > 0) {
    await db.insert(seatHolds).values(
      seatIds.map((seatId) => ({ showtimeId, seatId, holderId, expiresAt })),
    );
  }
}

export interface ReviewInput {
  userId: string;
  movieId: string;
  customerName: string;
  rating: number;
  comment?: string;
}

export class NotEligibleToReviewError extends Error {
  constructor() {
    super("You can review a movie once you've attended a showtime of it.");
    this.name = "NotEligibleToReviewError";
  }
}

// Eligible once the user has a booking for this movie whose showtime has
// already happened -- posting a review before watching isn't allowed.
export async function canUserReviewMovie(
  userId: string,
  movieId: string,
): Promise<boolean> {
  const db = getDb();
  const rows = await db
    .select({ id: bookings.id, showtimeId: bookings.showtimeId })
    .from(bookings)
    .where(and(eq(bookings.userId, userId), eq(bookings.movieId, movieId)));
  if (rows.length === 0) return false;

  const nowISO = new Date().toISOString();
  for (const row of rows) {
    const [st] = await db
      .select({ date: showtimes.date, time: showtimes.time })
      .from(showtimes)
      .where(eq(showtimes.id, row.showtimeId));
    if (st && `${st.date}T${st.time}` <= nowISO) return true;
  }
  return false;
}

export async function upsertReview(input: ReviewInput): Promise<void> {
  const db = getDb();
  const eligible = await canUserReviewMovie(input.userId, input.movieId);
  if (!eligible) throw new NotEligibleToReviewError();

  await db
    .insert(reviews)
    .values({
      userId: input.userId,
      movieId: input.movieId,
      customerName: input.customerName,
      rating: input.rating,
      comment: input.comment,
    })
    .onConflictDoUpdate({
      target: [reviews.userId, reviews.movieId],
      set: {
        rating: input.rating,
        comment: input.comment,
        customerName: input.customerName,
      },
    });
}

export async function getMovieReviews(movieId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(reviews)
    .where(eq(reviews.movieId, movieId))
    .orderBy(sql`${reviews.createdAt} desc`);
  return rows;
}

// Bookings for a showtime starting within the next REMINDER_WINDOW, with no
// reminder sent yet -- the cron job's work queue. Joins the user's email
// straight out of neon_auth (Managed Better Auth's own schema) since there's
// no live session to read it from here.
export async function getBookingsNeedingReminders() {
  const db = getDb();
  const now = new Date();
  const windowStart = now.toISOString();
  const windowEnd = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();

  const rows = await db
    .select({
      booking: bookings,
      showtime: showtimes,
      movieTitle: movies.title,
      posterUrl: movies.posterUrl,
    })
    .from(bookings)
    .innerJoin(showtimes, eq(bookings.showtimeId, showtimes.id))
    .innerJoin(movies, eq(bookings.movieId, movies.id))
    .where(
      and(
        isNull(bookings.reminderSentAt),
        gte(sql`${showtimes.date} || 'T' || ${showtimes.time}`, windowStart),
        lte(sql`${showtimes.date} || 'T' || ${showtimes.time}`, windowEnd),
      ),
    );

  const withEmails = await Promise.all(
    rows.map(async (row) => {
      const email = await getUserEmail(row.booking.userId);
      return { ...row, email };
    }),
  );
  return withEmails.filter((r): r is typeof r & { email: string } => Boolean(r.email));
}

export async function markReminderSent(bookingId: string): Promise<void> {
  const db = getDb();
  await db
    .update(bookings)
    .set({ reminderSentAt: new Date() })
    .where(eq(bookings.id, bookingId));
}

async function getUserEmail(userId: string): Promise<string | null> {
  const db = getDb();
  const rows = await db.execute<{ email: string }>(
    sql`select email from neon_auth."user" where id::text = ${userId} limit 1`,
  );
  return rows.rows[0]?.email ?? null;
}

// --- Loyalty points -------------------------------------------------------
// 1 point earned per dollar of the final (post-discount) charge; 100 points
// redeem for $1 off at checkout.
export const POINTS_PER_DOLLAR = 1;
export const POINTS_PER_DOLLAR_REDEEMED = 100;

export async function getLoyaltyPoints(userId: string): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(loyaltyAccounts)
    .where(eq(loyaltyAccounts.userId, userId));
  return row?.points ?? 0;
}

export async function getLoyaltyAccount(
  userId: string,
): Promise<{ points: number; lifetimePoints: number }> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(loyaltyAccounts)
    .where(eq(loyaltyAccounts.userId, userId));
  return { points: row?.points ?? 0, lifetimePoints: row?.lifetimePoints ?? 0 };
}

// --- Promo codes ------------------------------------------------------------
export interface ValidPromoCode {
  code: string;
  type: "percent" | "flat";
  value: number;
}

export class InvalidPromoCodeError extends Error {
  constructor() {
    super("That promo code isn't valid or has expired.");
    this.name = "InvalidPromoCodeError";
  }
}

export async function validatePromoCode(rawCode: string): Promise<ValidPromoCode> {
  const db = getDb();
  const code = rawCode.trim().toUpperCase();
  const [row] = await db.select().from(promoCodes).where(eq(promoCodes.code, code));
  if (
    !row ||
    !row.active ||
    (row.expiresAt && row.expiresAt.getTime() < Date.now()) ||
    (row.maxUses != null && row.usesCount >= row.maxUses)
  ) {
    throw new InvalidPromoCodeError();
  }
  return { code: row.code, type: row.type as "percent" | "flat", value: row.value };
}

export interface PromoCodeInput {
  code: string;
  type: "percent" | "flat";
  value: number;
  maxUses?: number | null;
  expiresAt?: Date | null;
}

export async function listPromoCodes() {
  const db = getDb();
  return db.select().from(promoCodes);
}

export async function createPromoCode(input: PromoCodeInput): Promise<void> {
  const db = getDb();
  await db.insert(promoCodes).values({
    code: input.code.trim().toUpperCase(),
    type: input.type,
    value: input.value,
    maxUses: input.maxUses ?? null,
    expiresAt: input.expiresAt ?? null,
  });
}

export async function setPromoCodeActive(code: string, active: boolean): Promise<void> {
  const db = getDb();
  await db.update(promoCodes).set({ active }).where(eq(promoCodes.code, code));
}

export async function deletePromoCode(code: string): Promise<void> {
  const db = getDb();
  await db.delete(promoCodes).where(eq(promoCodes.code, code));
}

// --- Waitlist (sold-out showtime alerts) ------------------------------------
export async function joinShowtimeWaitlist(showtimeId: string, userId: string): Promise<void> {
  const db = getDb();
  await db
    .insert(showtimeWaitlist)
    .values({ showtimeId, userId })
    .onConflictDoNothing();
}

export async function isOnShowtimeWaitlist(
  showtimeId: string,
  userId: string,
): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ userId: showtimeWaitlist.userId })
    .from(showtimeWaitlist)
    .where(
      and(eq(showtimeWaitlist.showtimeId, showtimeId), eq(showtimeWaitlist.userId, userId)),
    );
  return Boolean(row);
}

// Showtimes that are completely sold out (every seat booked, ignoring active
// holds) with at least one un-notified waitlist signup -- the waitlist
// cron's work queue.
export async function getWaitlistNotifications() {
  const db = getDb();
  const rows = await db
    .select({
      showtimeId: showtimeWaitlist.showtimeId,
      userId: showtimeWaitlist.userId,
      showtime: showtimes,
      movieTitle: movies.title,
      posterUrl: movies.posterUrl,
    })
    .from(showtimeWaitlist)
    .innerJoin(showtimes, eq(showtimeWaitlist.showtimeId, showtimes.id))
    .innerJoin(movies, eq(showtimes.movieId, movies.id))
    .where(isNull(showtimeWaitlist.notifiedAt));

  const results: (typeof rows)[number][] = [];
  for (const row of rows) {
    const bookedCount = await db
      .select({ seatId: bookingSeats.seatId })
      .from(bookingSeats)
      .where(eq(bookingSeats.showtimeId, row.showtimeId));
    if (bookedCount.length < TOTAL_SEATS) {
      results.push(row);
    }
  }

  const withEmails = await Promise.all(
    results.map(async (row) => ({ ...row, email: await getUserEmail(row.userId) })),
  );
  return withEmails.filter((r): r is typeof r & { email: string } => Boolean(r.email));
}

export async function markWaitlistNotified(showtimeId: string, userId: string): Promise<void> {
  const db = getDb();
  await db
    .update(showtimeWaitlist)
    .set({ notifiedAt: new Date() })
    .where(
      and(eq(showtimeWaitlist.showtimeId, showtimeId), eq(showtimeWaitlist.userId, userId)),
    );
}

// --- Coming Soon notify-me ---------------------------------------------------
export async function joinMovieNotify(movieId: string, userId: string): Promise<void> {
  const db = getDb();
  await db.insert(movieNotify).values({ movieId, userId }).onConflictDoNothing();
}

export async function isOnMovieNotify(movieId: string, userId: string): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ userId: movieNotify.userId })
    .from(movieNotify)
    .where(and(eq(movieNotify.movieId, movieId), eq(movieNotify.userId, userId)));
  return Boolean(row);
}

// --- Watchlist / favorites ---------------------------------------------------
export async function toggleFavorite(
  userId: string,
  movieId: string,
): Promise<{ favorited: boolean }> {
  const db = getDb();
  const [existing] = await db
    .select({ userId: favorites.userId })
    .from(favorites)
    .where(and(eq(favorites.userId, userId), eq(favorites.movieId, movieId)));
  if (existing) {
    await db
      .delete(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.movieId, movieId)));
    return { favorited: false };
  }
  await db.insert(favorites).values({ userId, movieId });
  return { favorited: true };
}

export async function isFavorited(userId: string, movieId: string): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ userId: favorites.userId })
    .from(favorites)
    .where(and(eq(favorites.userId, userId), eq(favorites.movieId, movieId)));
  return Boolean(row);
}

export async function listFavoriteMovieIds(userId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ movieId: favorites.movieId })
    .from(favorites)
    .where(eq(favorites.userId, userId));
  return rows.map((r) => r.movieId);
}

export async function listFavoriteMovies(userId: string): Promise<Movie[]> {
  const movieIds = await listFavoriteMovieIds(userId);
  const movies = await Promise.all(movieIds.map((id) => getMovieById(id)));
  return movies.filter((m): m is Movie => Boolean(m));
}

// --- Social proof: today's booking counts + per-showtime availability ------
export async function getTodayBookingCounts(): Promise<Map<string, number>> {
  // Reading the current time must be explicitly marked dynamic under
  // cacheComponents, or Next.js can't tell it apart from a cacheable value.
  await connection();
  const db = getDb();
  // eslint-disable-next-line react-hooks/purity -- intentionally dynamic, see above
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const rows = await db
    .select({ movieId: bookings.movieId, count: sql<string>`count(*)` })
    .from(bookings)
    .where(gte(bookings.createdAt, startOfDay))
    .groupBy(bookings.movieId);
  return new Map(rows.map((r) => [r.movieId, Number(r.count)]));
}

export async function getAvailabilityByShowtime(
  movieId: string,
): Promise<Map<string, number>> {
  const db = getDb();
  const rows = await db
    .select({ showtimeId: showtimes.id, seatId: bookingSeats.seatId })
    .from(showtimes)
    .leftJoin(bookingSeats, eq(bookingSeats.showtimeId, showtimes.id))
    .where(eq(showtimes.movieId, movieId));
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!row.seatId) continue;
    counts.set(row.showtimeId, (counts.get(row.showtimeId) ?? 0) + 1);
  }
  return counts;
}

// --- Gift tickets ------------------------------------------------------------
// Public "ticket view" for a gifted booking -- the booking id is the bearer
// secret (same trust model as an e-ticket), so this never checks session
// ownership, only that the booking was actually purchased as a gift.
export async function getGiftBookingView(bookingId: string) {
  const result = await getBookingById(bookingId);
  if (!result || !result.booking.giftRecipientEmail) return undefined;

  const movie = await getMovieById(result.booking.movieId);
  const showtime = movie?.showtimes.find((s) => s.id === result.booking.showtimeId);
  return { booking: result.booking, seats: result.seats, movie, showtime };
}

// Public "wallet" ticket view for any booking -- same bearer-token trust
// model as getGiftBookingView (the booking id is the secret), just without
// the gift-only restriction, so a booking's own owner can hand this link or
// its QR code to door staff without needing them signed in.
export async function getTicketView(bookingId: string) {
  const result = await getBookingById(bookingId);
  if (!result) return undefined;

  const movie = await getMovieById(result.booking.movieId);
  const showtime = movie?.showtimes.find((s) => s.id === result.booking.showtimeId);
  return { booking: result.booking, seats: result.seats, movie, showtime };
}

export async function hasAnyBooking(userId: string): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.userId, userId))
    .limit(1);
  return Boolean(row);
}

// --- In-app notifications ---------------------------------------------------
export async function createNotification(input: {
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}): Promise<void> {
  const db = getDb();
  await db.insert(notifications).values({
    id: `N-${Math.random().toString(36).slice(2, 10)}`,
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    link: input.link,
  });
}

export async function listNotifications(userId: string, limit = 20) {
  const db = getDb();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(sql`${notifications.createdAt} desc`)
    .limit(limit);
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return Number(row?.count ?? 0);
}

export async function markNotificationRead(id: string, userId: string): Promise<void> {
  const db = getDb();
  await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const db = getDb();
  await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

// --- Referral program --------------------------------------------------------
// $5 flat off the referred user's first booking; the referrer earns the
// loyalty-point equivalent once that booking goes through. Both are applied
// inside createBooking's own db.batch (see CreateBookingInput.referrerUserId)
// so the discount, the credit, and the one-time redemption record are all
// atomic with the booking itself.
export const REFERRAL_DISCOUNT = 5;
export const REFERRAL_BONUS_POINTS = 500;

export async function getOrCreateReferralCode(userId: string): Promise<string> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(referralCodes)
    .where(eq(referralCodes.userId, userId));
  if (existing) return existing.code;

  const code = `CV${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  await db.insert(referralCodes).values({ userId, code }).onConflictDoNothing({
    target: referralCodes.userId,
  });
  const [row] = await db
    .select()
    .from(referralCodes)
    .where(eq(referralCodes.userId, userId));
  return row!.code;
}

export async function resolveReferralCode(rawCode: string): Promise<string | undefined> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(referralCodes)
    .where(sql`upper(${referralCodes.code}) = upper(${rawCode.trim()})`);
  return row?.userId;
}

export async function getReferralStats(userId: string): Promise<{
  code: string;
  redemptions: number;
  pointsEarned: number;
}> {
  const code = await getOrCreateReferralCode(userId);
  const db = getDb();
  const [row] = await db
    .select({ count: sql<string>`count(*)` })
    .from(referralRedemptions)
    .where(eq(referralRedemptions.referrerUserId, userId));
  const redemptions = Number(row?.count ?? 0);
  return { code, redemptions, pointsEarned: redemptions * REFERRAL_BONUS_POINTS };
}

// --- Gold member fee waiver -------------------------------------------------
// One free convenience fee per calendar month, tracked as the "YYYY-MM" it
// was last spent on loyaltyAccounts.feeWaiverUsedMonth. Tier eligibility
// (Gold only) is checked by the caller, which already has the tier at hand.
function currentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

export async function hasFeeWaiverAvailable(userId: string): Promise<boolean> {
  const db = getDb();
  const [row] = await db
    .select({ feeWaiverUsedMonth: loyaltyAccounts.feeWaiverUsedMonth })
    .from(loyaltyAccounts)
    .where(eq(loyaltyAccounts.userId, userId));
  return row?.feeWaiverUsedMonth !== currentMonthKey();
}

export async function markFeeWaiverUsed(userId: string): Promise<void> {
  const db = getDb();
  await db
    .insert(loyaltyAccounts)
    .values({ userId, feeWaiverUsedMonth: currentMonthKey() })
    .onConflictDoUpdate({
      target: loyaltyAccounts.userId,
      set: { feeWaiverUsedMonth: currentMonthKey() },
    });
}

// --- User lookup (neon_auth) -------------------------------------------------
// Both read straight out of neon_auth (Managed Better Auth's own schema,
// see getUserEmail above) since there's no live session for another user to
// read their name/email from.
export async function getUserIdByEmail(email: string): Promise<string | null> {
  const db = getDb();
  const rows = await db.execute<{ id: string }>(
    sql`select id::text as id from neon_auth."user" where lower(email) = lower(${email.trim()}) limit 1`,
  );
  return rows.rows[0]?.id ?? null;
}

export async function getUserInfo(
  userId: string,
): Promise<{ name: string; email: string } | null> {
  const db = getDb();
  const rows = await db.execute<{ name: string; email: string }>(
    sql`select name, email from neon_auth."user" where id::text = ${userId} limit 1`,
  );
  return rows.rows[0] ?? null;
}

// --- Push notifications ------------------------------------------------------
export async function savePushSubscription(
  userId: string,
  sub: { endpoint: string; p256dh: string; auth: string },
): Promise<void> {
  const db = getDb();
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: sub.endpoint, userId, p256dh: sub.p256dh, auth: sub.auth })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId, p256dh: sub.p256dh, auth: sub.auth },
    });
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  const db = getDb();
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

export async function getPushSubscriptionsForUser(userId: string) {
  const db = getDb();
  return db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
}

// --- Friends ------------------------------------------------------------
export class AlreadyFriendsOrPendingError extends Error {
  constructor() {
    super("You've already sent a request, or you're already friends.");
    this.name = "AlreadyFriendsOrPendingError";
  }
}

// Directed insert (requester -> addressee). The primary key on
// (requesterId, addresseeId) means sending the same request twice is a
// conflict, but it doesn't by itself catch the reverse direction (addressee
// already requested requester) -- callers check `areFriends`/pending state
// first via listFriends/listPendingFriendRequests before offering "Add".
export async function sendFriendRequest(
  requesterId: string,
  addresseeId: string,
): Promise<void> {
  const db = getDb();
  const existing = await db
    .select()
    .from(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, requesterId), eq(friendships.addresseeId, addresseeId)),
        and(eq(friendships.requesterId, addresseeId), eq(friendships.addresseeId, requesterId)),
      ),
    );
  if (existing.length > 0) throw new AlreadyFriendsOrPendingError();
  await db.insert(friendships).values({ requesterId, addresseeId, status: "pending" });
}

// `actingUserId` must be the addressee -- only the person who received a
// request can accept or decline it.
export async function respondToFriendRequest(
  requesterId: string,
  actingUserId: string,
  accept: boolean,
): Promise<void> {
  const db = getDb();
  if (accept) {
    await db
      .update(friendships)
      .set({ status: "accepted" })
      .where(
        and(
          eq(friendships.requesterId, requesterId),
          eq(friendships.addresseeId, actingUserId),
        ),
      );
  } else {
    await db
      .delete(friendships)
      .where(
        and(
          eq(friendships.requesterId, requesterId),
          eq(friendships.addresseeId, actingUserId),
        ),
      );
  }
}

export async function removeFriend(userId: string, friendId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, userId), eq(friendships.addresseeId, friendId)),
        and(eq(friendships.requesterId, friendId), eq(friendships.addresseeId, userId)),
      ),
    );
}

export async function listFriendIds(userId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ requesterId: friendships.requesterId, addresseeId: friendships.addresseeId })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, "accepted"),
        or(eq(friendships.requesterId, userId), eq(friendships.addresseeId, userId)),
      ),
    );
  return rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId));
}

// Incoming requests still awaiting this user's response.
export async function listPendingFriendRequests(userId: string) {
  const db = getDb();
  return db
    .select({ requesterId: friendships.requesterId, createdAt: friendships.createdAt })
    .from(friendships)
    .where(and(eq(friendships.addresseeId, userId), eq(friendships.status, "pending")));
}

export async function listSentFriendRequests(userId: string) {
  const db = getDb();
  return db
    .select({ addresseeId: friendships.addresseeId, createdAt: friendships.createdAt })
    .from(friendships)
    .where(and(eq(friendships.requesterId, userId), eq(friendships.status, "pending")));
}

// --- Movie club discussion ------------------------------------------------
export async function createMovieComment(input: {
  movieId: string;
  userId: string;
  customerName: string;
  body: string;
}): Promise<void> {
  const db = getDb();
  await db.insert(movieComments).values({
    id: `MC-${Math.random().toString(36).slice(2, 10)}`,
    ...input,
  });
}

export async function listMovieComments(movieId: string) {
  const db = getDb();
  return db
    .select()
    .from(movieComments)
    .where(eq(movieComments.movieId, movieId))
    .orderBy(sql`${movieComments.createdAt} desc`);
}

export async function deleteMovieComment(id: string, userId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(movieComments)
    .where(and(eq(movieComments.id, id), eq(movieComments.userId, userId)));
}
