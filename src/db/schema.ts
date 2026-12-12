import {
  pgTable,
  text,
  integer,
  timestamp,
  primaryKey,
} from "drizzle-orm/pg-core";

export const movies = pgTable("movies", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  genre: text("genre").array().notNull(),
  rating: text("rating").notNull(),
  duration: text("duration").notNull(),
  synopsis: text("synopsis").notNull(),
  gradient: text("gradient").notNull(),
  accent: text("accent").notNull(),
  posterUrl: text("poster_url"),
});

export const showtimes = pgTable("showtimes", {
  id: text("id").primaryKey(),
  movieId: text("movie_id")
    .notNull()
    .references(() => movies.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  time: text("time").notNull(),
  format: text("format").notNull(), // "2D" | "3D" | "IMAX"
  hall: text("hall").notNull(),
});

export const bookings = pgTable("bookings", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  movieId: text("movie_id")
    .notNull()
    .references(() => movies.id),
  showtimeId: text("showtime_id")
    .notNull()
    .references(() => showtimes.id),
  customerName: text("customer_name").notNull(),
  totalPrice: integer("total_price").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// One row per booked seat. The primary key (showtimeId, seatId) is what
// makes a double-booking impossible: a second booking attempt for an
// already-taken seat hits a unique-constraint violation instead of a race.
export const bookingSeats = pgTable(
  "booking_seats",
  {
    showtimeId: text("showtime_id")
      .notNull()
      .references(() => showtimes.id),
    seatId: text("seat_id").notNull(),
    bookingId: text("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    seatClass: text("seat_class").notNull(),
    price: integer("price").notNull(),
  },
  (table) => [primaryKey({ columns: [table.showtimeId, table.seatId] })],
);
