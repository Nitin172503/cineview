import {
  pgTable,
  text,
  integer,
  boolean,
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
  trailerKey: text("trailer_key"),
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
  // Promo code / loyalty redemption applied at checkout, if any -- kept as a
  // snapshot (like bookingSeats.price) alongside what they actually earn
  // back on this purchase.
  promoCode: text("promo_code"),
  discount: integer("discount").notNull().default(0),
  pointsRedeemed: integer("points_redeemed").notNull().default(0),
  pointsEarned: integer("points_earned").notNull().default(0),
  // Set when this booking was purchased as a gift -- the recipient views it
  // at /gift/[bookingId] (the booking id itself is the bearer secret, same
  // trust model as an e-ticket) without needing to sign in or be its owner.
  giftRecipientEmail: text("gift_recipient_email"),
  giftRecipientName: text("gift_recipient_name"),
  giftMessage: text("gift_message"),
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

// One row of points per user. 1 point earned per dollar spent; 100 points
// redeem for $1 at checkout -- see loyalty queries for the exchange rate.
// `points` is the spendable balance (goes down on redemption); `lifetimePoints`
// only ever goes up and is what loyalty tiers (src/lib/loyalty.ts) are based
// on, so redeeming points never bumps someone back down a tier.
export const loyaltyAccounts = pgTable("loyalty_accounts", {
  userId: text("user_id").primaryKey(),
  points: integer("points").notNull().default(0),
  lifetimePoints: integer("lifetime_points").notNull().default(0),
  // "YYYY-MM" of the last calendar month a Gold member's free convenience-fee
  // waiver was spent, so the checkout can tell whether this month's is still
  // available without a separate ledger table.
  feeWaiverUsedMonth: text("fee_waiver_used_month"),
});

export const promoCodes = pgTable("promo_codes", {
  code: text("code").primaryKey(),
  type: text("type").notNull(), // "percent" | "flat"
  value: integer("value").notNull(),
  active: boolean("active").notNull().default(true),
  maxUses: integer("max_uses"),
  usesCount: integer("uses_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});

// "Notify me" signups for a sold-out showtime. notifiedAt is set once the
// waitlist cron has emailed that a seat opened up, so it's never sent twice.
export const showtimeWaitlist = pgTable(
  "showtime_waitlist",
  {
    showtimeId: text("showtime_id")
      .notNull()
      .references(() => showtimes.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.showtimeId, table.userId] })],
);

// "Notify me" signups on a Coming Soon movie -- no FK to movies, since these
// ids come from the static upcoming-movies catalog, not the movies table.
export const movieNotify = pgTable(
  "movie_notify",
  {
    movieId: text("movie_id").notNull(),
    userId: text("user_id").notNull(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.movieId, table.userId] })],
);

// A user's watchlist. No FK to movies -- a favorited title that later leaves
// the catalog should just quietly drop out of "My List" (filtered at read
// time), not break this table.
export const favorites = pgTable(
  "favorites",
  {
    userId: text("user_id").notNull(),
    movieId: text("movie_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.movieId] })],
);

// In-app notification feed. `link` is an optional relative path the bell
// dropdown navigates to on click; `readAt` is null until the user opens it.
export const notifications = pgTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type").notNull(), // "waitlist" | "referral" | "tier_upgrade" | "booking"
  title: text("title").notNull(),
  body: text("body").notNull(),
  link: text("link"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Each user's personal, stable share code -- generated once, reused forever
// (regenerating it would break links people already shared).
export const referralCodes = pgTable("referral_codes", {
  userId: text("user_id").primaryKey(),
  code: text("code").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// One row per referred user, ever -- the primary key on referredUserId is
// what makes a referral credit a one-time thing: a user can redeem at most
// one referral code across their whole account history.
export const referralRedemptions = pgTable("referral_redemptions", {
  referredUserId: text("referred_user_id").primaryKey(),
  referrerUserId: text("referrer_user_id").notNull(),
  bookingId: text("booking_id").notNull(),
  creditedAt: timestamp("credited_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// A browser push subscription, one row per device/browser a user has
// enabled notifications on. `endpoint` (the push service URL) is unique per
// subscription and doubles as its natural key.
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text("endpoint").primaryKey(),
  userId: text("user_id").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// A friend connection between two users. Symmetric once accepted, but
// stored as a single directed row (requester -> addressee) so a pending
// request has a clear sender; queries check both id columns to read it from
// either side. The primary key also stops someone sending a second request
// to the same person.
export const friendships = pgTable(
  "friendships",
  {
    requesterId: text("requester_id").notNull(),
    addresseeId: text("addressee_id").notNull(),
    status: text("status").notNull().default("pending"), // "pending" | "accepted"
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.requesterId, table.addresseeId] })],
);

// A flat discussion post on a movie's page ("movie club") -- unlike reviews,
// posting here needs no past booking, so anyone signed in can join the
// conversation before or after watching.
export const movieComments = pgTable("movie_comments", {
  id: text("id").primaryKey(),
  movieId: text("movie_id").notNull(),
  userId: text("user_id").notNull(),
  customerName: text("customer_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
