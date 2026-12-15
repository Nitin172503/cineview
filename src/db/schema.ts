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

export const theaters = pgTable("theaters", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
});

export const showtimes = pgTable("showtimes", {
  id: text("id").primaryKey(),
  movieId: text("movie_id")
    .notNull()
    .references(() => movies.id, { onDelete: "cascade" }),
  // Nullable so existing rows (seeded before multi-theater support) keep
  // working; every showtime created going forward sets it.
  theaterId: text("theater_id").references(() => theaters.id),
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
  // Set once a pre-showtime reminder email has gone out, so the reminders
  // job never sends the same booking a second one.
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
});

// One row per concession item added to a booking. Price is a snapshot (like
// bookingSeats.price) so a later catalog price change never rewrites what a
// past booking actually charged.
export const bookingConcessions = pgTable(
  "booking_concessions",
  {
    bookingId: text("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").notNull(),
    price: integer("price").notNull(),
  },
  (table) => [primaryKey({ columns: [table.bookingId, table.itemId] })],
);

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

// A short-lived claim on a seat while someone has it selected but hasn't
// booked yet, so two people picking the same seat at once see each other's
// pick instead of only finding out at the moment one of them pays. Expired
// rows are never actively cleaned up -- every read filters on
// expiresAt > now(), which is enough since the table only ever holds a
// handful of rows per live showtime.
export const seatHolds = pgTable(
  "seat_holds",
  {
    showtimeId: text("showtime_id")
      .notNull()
      .references(() => showtimes.id),
    seatId: text("seat_id").notNull(),
    holderId: text("holder_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.showtimeId, table.seatId] })],
);

// One review per (user, movie) -- posting again updates the existing row
// rather than adding a second one.
export const reviews = pgTable(
  "reviews",
  {
    userId: text("user_id").notNull(),
    movieId: text("movie_id")
      .notNull()
      .references(() => movies.id, { onDelete: "cascade" }),
    customerName: text("customer_name").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.movieId] })],
);
