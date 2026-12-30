"use client";

import { useState } from "react";
import Link from "next/link";
import AdminNavLink from "@/components/AdminNavLink";

export default function MobileNavMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative sm:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open menu"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center rounded-md border border-black/10 text-zinc-600 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30 dark:hover:text-white"
      >
        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path
            d="M3 5h14M3 10h14M3 15h14"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <nav className="absolute right-0 top-10 z-50 w-44 rounded-lg border border-black/10 bg-white py-1.5 text-sm shadow-xl dark:border-white/10 dark:bg-neutral-900">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              Now Showing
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
            <Link
              href="/offers"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            >
              Offers
            </Link>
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
            <AdminNavLink
              onNavigate={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/5 dark:hover:text-white"
            />
          </nav>
        </>
      )}
    </div>
  );
}
