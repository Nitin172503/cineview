"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { useToast } from "@/components/ui/ToastProvider";
import { REFERRAL_DISCOUNT_PREVIEW } from "@/lib/referral";

interface ReferralStats {
  code: string;
  redemptions: number;
  pointsEarned: number;
}

export default function ReferralsPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const showToast = useToast();
  const [stats, setStats] = useState<ReferralStats | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/referrals")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) setStats(body);
      });
  }, [session]);

  if (!sessionPending && !session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">Sign in to get your referral code.</p>
        <Link
          href="/auth/sign-in?redirectTo=/referrals"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (sessionPending || !stats) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="h-7 w-48 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
        <div className="mt-6 h-32 animate-pulse rounded-2xl bg-zinc-200 dark:bg-neutral-800" />
      </div>
    );
  }

  function handleCopy() {
    navigator.clipboard
      .writeText(stats!.code)
      .then(() => showToast("Code copied"))
      .catch(() => showToast("Couldn't copy the code"));
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Invite friends</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Share your code — they get ${REFERRAL_DISCOUNT_PREVIEW} off their first booking, and you
        earn {REFERRAL_DISCOUNT_PREVIEW * 100} points (${REFERRAL_DISCOUNT_PREVIEW}) once it goes
        through.
      </p>

      <div className="mt-6 rounded-2xl border border-black/10 bg-zinc-50 p-6 dark:border-white/10 dark:bg-neutral-900">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Your referral code
        </p>
        <div className="mt-2 flex items-center gap-3">
          <span className="rounded-lg bg-black/5 px-4 py-2 text-xl font-bold tracking-widest text-zinc-900 dark:bg-white/10 dark:text-zinc-100">
            {stats.code}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-lg bg-rose-500 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-400"
          >
            Copy
          </button>
        </div>
        <p className="mt-4 text-sm text-zinc-500">
          Friends enter this at checkout under &quot;Referral code&quot;.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-black/10 p-4 text-center dark:border-white/10">
          <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {stats.redemptions}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Friends referred</p>
        </div>
        <div className="rounded-xl border border-black/10 p-4 text-center dark:border-white/10">
          <p className="text-2xl font-bold text-amber-500 dark:text-amber-400">
            ★ {stats.pointsEarned}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Points earned</p>
        </div>
      </div>
    </div>
  );
}
