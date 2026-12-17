"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { LOYALTY_TIERS, LoyaltyTier } from "@/lib/loyalty";

interface LoyaltyResponse {
  points: number;
  lifetimePoints: number;
  tier: LoyaltyTier;
  next: LoyaltyTier | null;
  pointsToNext: number;
  progressPct: number;
}

export default function LoyaltyPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [data, setData] = useState<LoyaltyResponse | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/loyalty")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) setData(body);
      });
  }, [session]);

  if (!sessionPending && !session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">Sign in to see your loyalty status.</p>
        <Link
          href="/auth/sign-in?redirectTo=/loyalty"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (sessionPending || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
        <div className="mt-6 h-36 animate-pulse rounded-2xl bg-zinc-200 dark:bg-neutral-800" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Loyalty</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Earn points on every booking and move up through tiers for better perks.
      </p>

      <div className="mt-6 rounded-2xl border border-black/10 bg-zinc-50 p-6 dark:border-white/10 dark:bg-neutral-900">
        <div className="flex items-center justify-between">
          <div>
            <p className="flex items-center gap-2 text-xl font-bold text-zinc-900 dark:text-zinc-100">
              <span>{data.tier.icon}</span>
              {data.tier.label}
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              {data.points} point{data.points === 1 ? "" : "s"} available ·{" "}
              {data.lifetimePoints} lifetime
            </p>
          </div>
          <span className="text-xs font-medium text-zinc-500">
            {data.tier.multiplier}x points per $1
          </span>
        </div>

        {data.next ? (
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>{data.tier.label}</span>
              <span>
                {data.pointsToNext} point{data.pointsToNext === 1 ? "" : "s"} to {data.next.label}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{ width: `${data.progressPct}%` }}
              />
            </div>
          </div>
        ) : (
          <p className="mt-5 text-xs font-medium text-amber-500 dark:text-amber-400">
            You&apos;ve reached the top tier.
          </p>
        )}
      </div>

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-wider text-zinc-500">
        All tiers
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {LOYALTY_TIERS.map((tier) => (
          <div
            key={tier.id}
            className={`rounded-xl border p-4 ${
              tier.id === data.tier.id
                ? "border-rose-400 ring-1 ring-rose-400"
                : "border-black/10 dark:border-white/10"
            }`}
          >
            <p className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
              <span>{tier.icon}</span>
              {tier.label}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {tier.threshold === 0 ? "Starting tier" : `${tier.threshold}+ lifetime points`}
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              {tier.perks.map((perk) => (
                <li key={perk} className="flex gap-1.5">
                  <span className="text-emerald-500">✓</span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
