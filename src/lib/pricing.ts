// Dynamic pricing on seat price only (never on fees or concessions): an
// early-bird discount far out from the showtime, or a small surge surcharge
// once a showtime is nearly sold out. Exactly one applies, surge taking
// priority, so there's never a confusing "discount AND surcharge" state.
export const EARLY_BIRD_DAYS_AHEAD = 7;
export const EARLY_BIRD_DISCOUNT = 0.1;
export const SURGE_OCCUPANCY_THRESHOLD = 0.85; // matches ShowtimePicker's "Almost sold out" pill
export const SURGE_SURCHARGE = 0.1;

export interface PricingAdjustment {
  multiplier: number;
  kind: "early-bird" | "surge" | "none";
  label: string | null;
}

export function getPricingAdjustment(params: {
  date: string; // "YYYY-MM-DD"
  occupancyRatio: number; // 0..1
  now?: Date;
}): PricingAdjustment {
  const now = params.now ?? new Date();
  const showDate = new Date(`${params.date}T00:00:00`);
  const daysAhead = (showDate.getTime() - now.getTime()) / 86_400_000;

  if (params.occupancyRatio >= SURGE_OCCUPANCY_THRESHOLD) {
    return {
      multiplier: 1 + SURGE_SURCHARGE,
      kind: "surge",
      label: `High-demand pricing (+${Math.round(SURGE_SURCHARGE * 100)}%)`,
    };
  }
  if (daysAhead >= EARLY_BIRD_DAYS_AHEAD) {
    return {
      multiplier: 1 - EARLY_BIRD_DISCOUNT,
      kind: "early-bird",
      label: `Early-bird pricing (−${Math.round(EARLY_BIRD_DISCOUNT * 100)}%)`,
    };
  }
  return { multiplier: 1, kind: "none", label: null };
}
