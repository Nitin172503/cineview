export type LoyaltyTierId = "bronze" | "silver" | "gold";

export interface LoyaltyTier {
  id: LoyaltyTierId;
  label: string;
  icon: string;
  threshold: number; // lifetime points needed to reach this tier
  multiplier: number; // points earned per dollar spent, while in this tier
  perks: string[];
  badgeClass: string; // tailwind classes for a small pill badge
}

// Ordered lowest to highest. Tier is based on *lifetime* points earned
// (never decremented by redemption), so spending points down never bumps
// someone back down a tier.
export const LOYALTY_TIERS: LoyaltyTier[] = [
  {
    id: "bronze",
    label: "Bronze",
    icon: "🥉",
    threshold: 0,
    multiplier: 1,
    perks: ["1 point per $1 spent", "Birthday reward email"],
    badgeClass: "bg-orange-500/10 text-orange-600 dark:text-orange-300",
  },
  {
    id: "silver",
    label: "Silver",
    icon: "🥈",
    threshold: 500,
    multiplier: 1.25,
    perks: ["1.25x points on every booking", "Early access to waitlist openings", "Priority accessible seating holds"],
    badgeClass: "bg-slate-400/15 text-slate-500 dark:text-slate-300",
  },
  {
    id: "gold",
    label: "Gold",
    icon: "🥇",
    threshold: 1500,
    multiplier: 1.5,
    perks: ["1.5x points on every booking", "First access to Coming Soon tickets", "Free convenience fee on 1 booking a month"],
    badgeClass: "bg-amber-400/15 text-amber-600 dark:text-amber-300",
  },
];

export function getLoyaltyTier(lifetimePoints: number): LoyaltyTier {
  let current = LOYALTY_TIERS[0];
  for (const tier of LOYALTY_TIERS) {
    if (lifetimePoints >= tier.threshold) current = tier;
  }
  return current;
}

export function getNextTier(lifetimePoints: number): LoyaltyTier | null {
  const current = getLoyaltyTier(lifetimePoints);
  const idx = LOYALTY_TIERS.findIndex((t) => t.id === current.id);
  return LOYALTY_TIERS[idx + 1] ?? null;
}

export function getTierProgress(lifetimePoints: number): {
  tier: LoyaltyTier;
  next: LoyaltyTier | null;
  pointsToNext: number;
  progressPct: number; // 0-100 toward next tier, 100 if already at the top
} {
  const tier = getLoyaltyTier(lifetimePoints);
  const next = getNextTier(lifetimePoints);
  if (!next) {
    return { tier, next: null, pointsToNext: 0, progressPct: 100 };
  }
  const span = next.threshold - tier.threshold;
  const progressed = lifetimePoints - tier.threshold;
  return {
    tier,
    next,
    pointsToNext: next.threshold - lifetimePoints,
    progressPct: Math.max(0, Math.min(100, Math.round((progressed / span) * 100))),
  };
}
