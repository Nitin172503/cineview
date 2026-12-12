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
        className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-zinc-300 hover:border-white/30 hover:text-white"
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
          <nav className="absolute right-0 top-10 z-50 w-44 rounded-lg border border-white/10 bg-neutral-900 py-1.5 text-sm shadow-xl">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-300 hover:bg-white/5 hover:text-white"
            >
              Now Showing
            </Link>
            <Link
              href="/bookings"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-300 hover:bg-white/5 hover:text-white"
            >
              My Bookings
            </Link>
            <Link
              href="/offers"
              onClick={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-300 hover:bg-white/5 hover:text-white"
            >
              Offers
            </Link>
            <AdminNavLink
              onNavigate={() => setOpen(false)}
              className="block px-4 py-2 text-zinc-300 hover:bg-white/5 hover:text-white"
            />
          </nav>
        </>
      )}
    </div>
  );
}
