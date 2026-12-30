"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { useToast } from "@/components/ui/ToastProvider";
import { LoyaltyTier } from "@/lib/loyalty";

export default function UserMenu() {
  const router = useRouter();
  const showToast = useToast();
  const { data: session, isPending } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [points, setPoints] = useState<number | null>(null);
  const [tier, setTier] = useState<LoyaltyTier | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/loyalty")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) {
          setPoints(body.points);
          setTier(body.tier);
        }
      });
  }, [session]);

  if (isPending) {
    return <div className="h-8 w-16 animate-pulse rounded-md bg-zinc-200 dark:bg-neutral-800" />;
  }

  if (!session?.user) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <Link href="/auth/sign-in" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white">
          Sign in
        </Link>
        <Link
          href="/auth/sign-up"
          className="rounded-md bg-rose-500 px-3 py-1.5 font-medium text-white hover:bg-rose-400"
        >
          Sign up
        </Link>
      </div>
    );
  }

  const initial = (session.user.name || session.user.email || "?").charAt(0).toUpperCase();

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      setOpen(false);
      showToast("Signed out");
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="relative text-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-black/10 py-1 pl-1 pr-2.5 hover:border-black/30 dark:border-white/10 dark:hover:border-white/30"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-amber-400 text-xs font-bold text-neutral-950">
          {initial}
        </span>
        <span className="hidden text-zinc-700 sm:inline dark:text-zinc-200">
          {session.user.name}
        </span>
        <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 text-zinc-500">
          <path d="M5 8l5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-lg border border-black/10 bg-white py-1.5 shadow-xl dark:border-white/10 dark:bg-neutral-900"
          >
            <div className="border-b border-black/5 px-4 py-2.5 dark:border-white/5">
              <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                {session.user.name}
              </p>
              <p className="truncate text-xs text-zinc-500">{session.user.email}</p>
              {points !== null && tier !== null && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${tier.badgeClass}`}
                  >
                    {tier.icon} {tier.label}
                  </span>
                  <span className="text-xs text-amber-500 dark:text-amber-400">
                    ★ {points} point{points === 1 ? "" : "s"}
                  </span>
                </div>
              )}
            </div>
            <Link
              href="/loyalty"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              Loyalty
            </Link>
            <Link
              href="/friends"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              Friends
            </Link>
            <Link
              href="/referrals"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              Invite friends
            </Link>
            <Link
              href="/bookings"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              My Bookings
            </Link>
            <Link
              href="/watchlist"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              My List
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="block w-full px-4 py-2 text-left text-zinc-600 hover:bg-black/5 hover:text-zinc-900 disabled:cursor-wait dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
