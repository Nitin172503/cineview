"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import { CONCESSION_ITEMS } from "@/lib/concessions";
import { loadBookingDraft, clearBookingDraft } from "@/lib/bookingStore";
import { Movie, Seat, Showtime } from "@/lib/types";
import ScreenPreview from "@/components/ScreenPreview";
import { LoyaltyTier } from "@/lib/loyalty";
import { PricingAdjustment } from "@/lib/pricing";

const CONVENIENCE_FEE_PER_SEAT = 2;
// Mirrors db/queries.ts's POINTS_PER_DOLLAR -- kept separate since this is a
// client component and that module pulls in server-only DB code.
const POINTS_PER_DOLLAR_PREVIEW = 1;

interface ShowtimeResponse {
  movie: Movie;
  showtime: Showtime;
  seats: Seat[];
  pricing: PricingAdjustment;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [seatIds, setSeatIds] = useState<string[] | null>(null);
  const [data, setData] = useState<ShowtimeResponse | null>(null);
  const [name, setName] = useState("");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [concessions, setConcessions] = useState<Record<string, number>>({});
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; type: "percent" | "flat"; value: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);
  const [loyaltyTier, setLoyaltyTier] = useState<LoyaltyTier | null>(null);
  const [feeWaiverAvailable, setFeeWaiverAvailable] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [isGift, setIsGift] = useState(false);
  const [giftRecipientName, setGiftRecipientName] = useState("");
  const [giftRecipientEmail, setGiftRecipientEmail] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [referralCode, setReferralCode] = useState("");

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/loyalty")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) {
          setLoyaltyPoints(body.points);
          setLoyaltyTier(body.tier);
          setFeeWaiverAvailable(Boolean(body.feeWaiverAvailable));
        }
      });
  }, [session]);

  useEffect(() => {
    // sessionStorage is a browser-only external store; read it once on mount.
    const draft = loadBookingDraft();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSeatIds(draft?.seatIds ?? []);
    if (!draft) return;
    fetch(`/api/showtimes/${draft.showtimeId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(setData);
  }, []);

  useEffect(() => {
    // Prefill the name field once the session loads; the user can edit it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (session?.user?.name) setName(session.user.name);
  }, [session]);

  const selectedSeats = useMemo(
    () =>
      data && seatIds
        ? data.seats.filter((s) => seatIds.includes(s.id))
        : [],
    [data, seatIds],
  );

  const rawSubtotal = selectedSeats.reduce(
    (sum, s) => sum + SEAT_CLASSES[s.classId].price,
    0,
  );
  const pricing = data?.pricing;
  const subtotal = pricing ? Math.round(rawSubtotal * pricing.multiplier) : rawSubtotal;
  const fees = feeWaiverAvailable ? 0 : selectedSeats.length * CONVENIENCE_FEE_PER_SEAT;
  const concessionsTotal = CONCESSION_ITEMS.reduce(
    (sum, item) => sum + item.price * (concessions[item.id] ?? 0),
    0,
  );
  const preDiscountTotal = subtotal + fees + concessionsTotal;
  const promoDiscount = promo
    ? promo.type === "percent"
      ? Math.round((preDiscountTotal * promo.value) / 100)
      : Math.min(promo.value, preDiscountTotal)
    : 0;
  const maxPointsUsable = Math.min(
    loyaltyPoints,
    Math.max(preDiscountTotal - promoDiscount, 0) * 100,
  );
  const pointsToRedeem = redeemPoints ? maxPointsUsable : 0;
  const pointsDiscount = Math.floor(pointsToRedeem / 100);
  const grandTotal = Math.max(preDiscountTotal - promoDiscount - pointsDiscount, 0);

  async function handleApplyPromo() {
    if (!promoInput.trim()) return;
    setCheckingPromo(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoInput }),
      });
      const body = await res.json();
      if (!res.ok) {
        setPromoError(body.error ?? "Invalid code");
        setPromo(null);
        return;
      }
      setPromo(body);
    } catch {
      setPromoError("Network error — please try again");
    } finally {
      setCheckingPromo(false);
    }
  }

  function setQty(itemId: string, qty: number) {
    setConcessions((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[itemId];
      else next[itemId] = Math.min(qty, 10);
      return next;
    });
  }

  if (seatIds !== null && (seatIds.length === 0 || (data && selectedSeats.length === 0))) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">
          No active booking found. Start by picking a movie and a showtime.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Browse movies
        </Link>
      </div>
    );
  }

  if (!sessionPending && !session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">
          Sign in to finish booking — your seats will be waiting.
        </p>
        <Link
          href="/auth/sign-in?redirectTo=/checkout"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (!data || !seatIds) {
    return <CheckoutSkeleton />;
  }

  const { movie, showtime } = data;

  async function handlePay() {
    if (isGift && (!giftRecipientName.trim() || !giftRecipientEmail.trim())) {
      setError("Enter the recipient's name and email to send a gift");
      return;
    }
    setPaying(true);
    setError(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showtimeId: showtime.id,
          seatIds,
          customerName: name,
          concessions: Object.entries(concessions).map(([itemId, quantity]) => ({
            itemId,
            quantity,
          })),
          promoCode: promo?.code,
          referralCode: referralCode.trim() || undefined,
          pointsToRedeem,
          giftRecipientName: isGift ? giftRecipientName : undefined,
          giftRecipientEmail: isGift ? giftRecipientEmail : undefined,
          giftMessage: isGift ? giftMessage : undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Could not complete booking");
        setPaying(false);
        return;
      }
      clearBookingDraft();
      router.push(`/confirmation?bookingId=${body.bookingId}`);
    } catch {
      setError("Network error — please try again");
      setPaying(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Checkout</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {movie.title} · {showtime.date} · {showtime.time} · {showtime.format} ·{" "}
        {showtime.hall}
        {showtime.theater && ` · ${showtime.theater.name}`}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Seats
            </h2>
            <ul className="mt-3 space-y-2">
              {selectedSeats.map((seat) => (
                <li
                  key={seat.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
                    <span
                      className={`h-2 w-2 rounded-full ${SEAT_CLASSES[seat.classId].dot}`}
                    />
                    {seat.id} · {SEAT_CLASSES[seat.classId].label}
                  </span>
                  <span className="text-zinc-500 dark:text-zinc-400">
                    ${SEAT_CLASSES[seat.classId].price}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Concessions
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-600">Optional — skip the line at the stand.</p>
            <ul className="mt-3 divide-y divide-black/5 dark:divide-white/5">
              {CONCESSION_ITEMS.map((item) => {
                const qty = concessions[item.id] ?? 0;
                return (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm text-zinc-800 dark:text-zinc-200">
                        {item.emoji} {item.name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-600">
                        ${item.price} · {item.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQty(item.id, qty - 1)}
                        disabled={qty === 0}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-black/10 text-sm text-zinc-600 hover:border-black/30 disabled:opacity-30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
                      >
                        −
                      </button>
                      <span className="w-4 text-center text-sm text-zinc-800 dark:text-zinc-200">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(item.id, qty + 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-black/10 text-sm text-zinc-600 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
                      >
                        +
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Promo code
            </h2>
            {promo ? (
              <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
                <span>
                  {promo.code} applied ·{" "}
                  {promo.type === "percent" ? `${promo.value}% off` : `$${promo.value} off`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPromo(null);
                    setPromoInput("");
                  }}
                  className="text-xs underline"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="SAVE10"
                  className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm uppercase text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={checkingPromo || !promoInput.trim()}
                  className="shrink-0 rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-zinc-700 hover:border-black/30 disabled:opacity-50 dark:border-white/10 dark:text-zinc-300"
                >
                  {checkingPromo ? "Checking…" : "Apply"}
                </button>
              </div>
            )}
            {promoError && <p className="mt-1.5 text-sm text-rose-400">{promoError}</p>}

            <div className="mt-4">
              <label className="text-xs font-medium text-zinc-500">
                Referral code (optional)
              </label>
              <input
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                placeholder="CVABC123"
                className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm uppercase text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
              />
            </div>

            {loyaltyPoints > 0 && (
              <label className="mt-4 flex items-center justify-between gap-3 text-sm text-zinc-700 dark:text-zinc-300">
                <span>
                  Use {maxPointsUsable} of your {loyaltyPoints} points (−${pointsDiscount})
                </span>
                <input
                  type="checkbox"
                  checked={redeemPoints}
                  onChange={(e) => setRedeemPoints(e.target.checked)}
                  className="h-4 w-4"
                />
              </label>
            )}
            {loyaltyTier && (
              <p className="mt-2 text-xs text-zinc-500">
                {loyaltyTier.icon} {loyaltyTier.label} members earn {loyaltyTier.multiplier}x
                points — you&apos;ll earn ~
                {Math.floor(grandTotal * POINTS_PER_DOLLAR_PREVIEW * loyaltyTier.multiplier)} on
                this purchase.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Contact
            </h2>
            <label className="mt-3 block text-sm text-zinc-600 dark:text-zinc-400">
              Name on booking
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Lee"
                className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
              />
            </label>

            <label className="mt-4 flex items-center justify-between gap-3 text-sm text-zinc-700 dark:text-zinc-300">
              <span>🎁 Send this as a gift</span>
              <input
                type="checkbox"
                checked={isGift}
                onChange={(e) => setIsGift(e.target.checked)}
                className="h-4 w-4"
              />
            </label>

            {isGift && (
              <div className="mt-3 space-y-3 border-t border-black/10 pt-3 dark:border-white/10">
                <label className="block text-sm text-zinc-600 dark:text-zinc-400">
                  Recipient&apos;s name
                  <input
                    value={giftRecipientName}
                    onChange={(e) => setGiftRecipientName(e.target.value)}
                    placeholder="Sam Rivera"
                    className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
                  />
                </label>
                <label className="block text-sm text-zinc-600 dark:text-zinc-400">
                  Recipient&apos;s email
                  <input
                    type="email"
                    value={giftRecipientEmail}
                    onChange={(e) => setGiftRecipientEmail(e.target.value)}
                    placeholder="sam@example.com"
                    className="mt-1 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
                  />
                </label>
                <label className="block text-sm text-zinc-600 dark:text-zinc-400">
                  Message (optional)
                  <textarea
                    value={giftMessage}
                    onChange={(e) => setGiftMessage(e.target.value)}
                    rows={2}
                    placeholder="Enjoy the movie! 🍿"
                    className="mt-1 w-full resize-none rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
                  />
                </label>
              </div>
            )}

            <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-600">
              Payments aren&apos;t wired up yet — confirming creates a real
              booking in the database without charging a card.
            </p>
            {error && (
              <p className="mt-2 text-sm text-rose-400">{error}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Your view
            </h2>
            <ScreenPreview
              seat={selectedSeats[selectedSeats.length - 1] ?? null}
              movieGradient={movie.gradient}
              format={showtime.format}
            />
          </div>

          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <div className="space-y-1.5 text-sm">
              <Row label="Tickets" value={`$${subtotal}`} />
              {pricing && pricing.kind !== "none" && (
                <p
                  className={`text-xs ${pricing.kind === "surge" ? "text-orange-500 dark:text-orange-400" : "text-emerald-500 dark:text-emerald-400"}`}
                >
                  {pricing.label} applied to ticket pricing
                </p>
              )}
              <Row label="Convenience fee" value={`$${fees}`} />
              {feeWaiverAvailable && (
                <p className="text-xs text-amber-500 dark:text-amber-400">
                  🥇 Gold perk: this month&apos;s convenience fee is on us
                </p>
              )}
              {concessionsTotal > 0 && <Row label="Concessions" value={`$${concessionsTotal}`} />}
              {promoDiscount > 0 && <Row label={`Promo (${promo!.code})`} value={`−$${promoDiscount}`} />}
              {referralCode.trim() && (
                <p className="text-xs text-zinc-500">
                  Referral code applied — $5 off if valid, shown on your confirmation.
                </p>
              )}
              {pointsDiscount > 0 && <Row label="Points redeemed" value={`−$${pointsDiscount}`} />}
              <div className="my-2 border-t border-black/10 dark:border-white/10" />
              <Row label="Total" value={`$${grandTotal}`} bold />
            </div>
            <button
              type="button"
              onClick={handlePay}
              disabled={paying}
              className="mt-4 w-full rounded-lg bg-rose-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-wait disabled:bg-rose-700"
            >
              {paying
                ? "Processing…"
                : isGift
                  ? `Send gift · $${grandTotal}`
                  : `Confirm booking · $${grandTotal}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
      <div className="mt-2 h-4 w-72 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <div className="h-3 w-16 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="h-3.5 w-28 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
                  <div className="h-3.5 w-8 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <div className="h-3 w-20 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
            <div className="mt-4 h-9 w-full animate-pulse rounded-lg bg-zinc-200 dark:bg-neutral-800" />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="aspect-[5/3] w-full animate-pulse rounded-xl bg-zinc-200 dark:bg-neutral-900" />
          <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="h-3.5 w-20 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
                  <div className="h-3.5 w-10 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
                </div>
              ))}
            </div>
            <div className="mt-4 h-9 w-full animate-pulse rounded-lg bg-zinc-200 dark:bg-neutral-800" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={bold ? "font-semibold text-zinc-800 dark:text-zinc-200" : "text-zinc-500"}>
        {label}
      </span>
      <span className={bold ? "text-lg font-bold text-zinc-900 dark:text-white" : "text-zinc-600 dark:text-zinc-300"}>
        {value}
      </span>
    </div>
  );
}
