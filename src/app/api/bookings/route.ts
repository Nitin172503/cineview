import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import {
  getMovieById,
  getShowtimeById,
  getBookedSeatIds,
  createBooking,
  listBookingsForUser,
  SeatUnavailableError,
  validatePromoCode,
  InvalidPromoCodeError,
  getLoyaltyPoints,
  getLoyaltyAccount,
  POINTS_PER_DOLLAR,
  POINTS_PER_DOLLAR_REDEEMED,
  resolveReferralCode,
  hasAnyBooking,
  REFERRAL_DISCOUNT,
  REFERRAL_BONUS_POINTS,
  createNotification,
  hasFeeWaiverAvailable,
  markFeeWaiverUsed,
} from "@/db/queries";
import { generateSeatMap, TOTAL_SEATS } from "@/lib/seatLayout";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { CONCESSION_ITEMS_BY_ID } from "@/lib/concessions";
import { sendBookingConfirmationEmail, sendGiftTicketEmail } from "@/lib/email";
import { getLoyaltyTier } from "@/lib/loyalty";
import { getPricingAdjustment } from "@/lib/pricing";
import { sendPushToUser } from "@/lib/push";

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
  const promoCode: unknown = body?.promoCode;
  const pointsToRedeem = Number.isInteger(body?.pointsToRedeem) ? body.pointsToRedeem : 0;
  const giftRecipientEmail: unknown = body?.giftRecipientEmail;
  const giftRecipientName: unknown = body?.giftRecipientName;
  const giftMessage: unknown = body?.giftMessage;
  const referralCode: unknown = body?.referralCode;
  const isGift = typeof giftRecipientEmail === "string" && giftRecipientEmail.trim().length > 0;
  if (isGift && typeof giftRecipientName !== "string") {
    return NextResponse.json({ error: "Recipient name is required for a gift" }, { status: 400 });
  }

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
  const rawSubtotal = validSeats.reduce((sum, s) => sum + s.price, 0);

  // Dynamic pricing applies to seat price only, never fees or concessions,
  // and is recomputed server-side from the showtime's current occupancy --
  // the client's preview is never trusted for the final charge.
  const bookedSeatIds = await getBookedSeatIds(showtimeId);
  const occupancyRatio = bookedSeatIds.length / TOTAL_SEATS;
  const pricing = getPricingAdjustment({ date: showtimeRow.date, occupancyRatio });
  const subtotal = Math.round(rawSubtotal * pricing.multiplier);

  // Tier is fetched once, up front, from lifetime points as they stand
  // *before* this booking -- used both for the Gold fee waiver below and
  // for the points-earned multiplier further down.
  const { lifetimePoints } = await getLoyaltyAccount(session.user.id);
  const tier = getLoyaltyTier(lifetimePoints);
  const feeWaiverApplies =
    tier.id === "gold" && (await hasFeeWaiverAvailable(session.user.id));

  const fees = feeWaiverApplies ? 0 : seatIds.length * CONVENIENCE_FEE_PER_SEAT;
  const concessionsTotal = validConcessions.reduce((sum, c) => sum + c.price * c.quantity, 0);
  const preDiscountTotal = subtotal + fees + concessionsTotal;

  // Promo code and points discount are both re-validated and recomputed
  // server-side -- the client's numbers are only ever a preview.
  let promoDiscount = 0;
  let appliedPromoCode: string | undefined;
  if (typeof promoCode === "string" && promoCode.trim()) {
    try {
      const promo = await validatePromoCode(promoCode);
      promoDiscount =
        promo.type === "percent"
          ? Math.round((preDiscountTotal * promo.value) / 100)
          : Math.min(promo.value, preDiscountTotal);
      appliedPromoCode = promo.code;
    } catch (err) {
      if (err instanceof InvalidPromoCodeError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }
  }

  // Referral discount: $5 off, only on this user's first-ever booking, and
  // never for redeeming your own code. Stacks with a promo code, not with
  // points redemption's own cap (computed below against the post-referral
  // total).
  let referralDiscount = 0;
  let referrerUserId: string | undefined;
  if (typeof referralCode === "string" && referralCode.trim()) {
    const resolvedReferrerId = await resolveReferralCode(referralCode);
    if (!resolvedReferrerId) {
      return NextResponse.json({ error: "That referral code isn't valid." }, { status: 400 });
    }
    if (resolvedReferrerId !== session.user.id && !(await hasAnyBooking(session.user.id))) {
      referrerUserId = resolvedReferrerId;
      referralDiscount = Math.min(REFERRAL_DISCOUNT, Math.max(preDiscountTotal - promoDiscount, 0));
    }
  }

  let pointsRedeemed = 0;
  let pointsDiscount = 0;
  if (pointsToRedeem > 0) {
    const balance = await getLoyaltyPoints(session.user.id);
    pointsRedeemed = Math.min(pointsToRedeem, balance);
    const remainingAfterOtherDiscounts = Math.max(
      preDiscountTotal - promoDiscount - referralDiscount,
      0,
    );
    const maxRedeemableForTotal = remainingAfterOtherDiscounts * POINTS_PER_DOLLAR_REDEEMED;
    pointsRedeemed = Math.min(pointsRedeemed, maxRedeemableForTotal);
    pointsDiscount = Math.floor(pointsRedeemed / POINTS_PER_DOLLAR_REDEEMED);
  }

  const totalPrice = Math.max(
    preDiscountTotal - promoDiscount - referralDiscount - pointsDiscount,
    0,
  );
  // Multiplier is based on the tier the user is in *before* this booking, so
  // the booking that crosses a threshold earns at the old rate (the new rate
  // applies starting next purchase).
  const pointsEarned = Math.floor(totalPrice * POINTS_PER_DOLLAR * tier.multiplier);
  const newTier = getLoyaltyTier(lifetimePoints + pointsEarned);

  try {
    const { bookingId } = await createBooking({
      userId: session.user.id,
      movieId: movie.id,
      showtimeId,
      customerName: name,
      totalPrice,
      seats: validSeats,
      concessions: validConcessions,
      promoCode: appliedPromoCode,
      discount: promoDiscount + referralDiscount + pointsDiscount,
      pointsRedeemed,
      pointsEarned,
      giftRecipientEmail: isGift ? giftRecipientEmail.trim() : undefined,
      giftRecipientName: isGift ? (giftRecipientName as string).trim() : undefined,
      giftMessage: isGift && typeof giftMessage === "string" ? giftMessage.trim() : undefined,
      referrerUserId,
    });

    if (feeWaiverApplies) {
      void markFeeWaiverUsed(session.user.id);
    }

    if (referrerUserId) {
      void sendPushToUser(referrerUserId, {
        title: "Referral credit earned 🎉",
        body: `${name} just booked using your referral code — you earned ${REFERRAL_BONUS_POINTS} points.`,
        url: "/referrals",
      });
    }

    if (newTier.id !== tier.id) {
      void createNotification({
        userId: session.user.id,
        type: "tier_upgrade",
        title: `Welcome to ${newTier.label}`,
        body: `You've reached ${newTier.icon} ${newTier.label} status — you now earn ${newTier.multiplier}x points on every booking.`,
        link: "/loyalty",
      });
      void sendPushToUser(session.user.id, {
        title: `Welcome to ${newTier.label} ${newTier.icon}`,
        body: `You now earn ${newTier.multiplier}x points on every booking.`,
        url: "/loyalty",
      });
    }
    void createNotification({
      userId: session.user.id,
      type: "booking",
      title: "Booking confirmed",
      body: `Your tickets for ${movie.title} on ${showtimeRow.date} are confirmed.`,
      link: `/confirmation?bookingId=${bookingId}`,
    });

    if (isGift) {
      void sendGiftTicketEmail({
        to: giftRecipientEmail.trim(),
        recipientName: (giftRecipientName as string).trim(),
        senderName: name,
        message: typeof giftMessage === "string" ? giftMessage.trim() : undefined,
        movieTitle: movie.title,
        posterUrl: movie.posterUrl,
        date: showtimeRow.date,
        time: showtimeRow.time,
        bookingId,
      });
    } else if (session.user.email) {
      void sendBookingConfirmationEmail({
        to: session.user.email,
        bookingId,
        customerName: name,
        movieTitle: movie.title,
        posterUrl: movie.posterUrl,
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

    return NextResponse.json({ bookingId, totalPrice, isGift });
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
