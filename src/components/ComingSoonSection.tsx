"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { useToast } from "@/components/ui/ToastProvider";
import MoviePoster from "@/components/MoviePoster";
import { UPCOMING_MOVIES } from "@/lib/upcomingMovies";

export default function ComingSoonSection() {
  if (UPCOMING_MOVIES.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Coming Soon</h2>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {UPCOMING_MOVIES.map((movie) => (
          <ComingSoonCard key={movie.id} movie={movie} />
        ))}
      </div>
    </section>
  );
}

function ComingSoonCard({ movie }: { movie: (typeof UPCOMING_MOVIES)[number] }) {
  const { data: session } = authClient.useSession();
  const showToast = useToast();
  const [subscribed, setSubscribed] = useState(false);
  const [joining, setJoining] = useState(false);

  async function notify() {
    if (!session?.user) {
      showToast("Sign in to get notified", "error");
      return;
    }
    setJoining(true);
    try {
      const res = await fetch(`/api/movies/${movie.id}/notify`, { method: "POST" });
      if (res.ok) {
        setSubscribed(true);
        showToast("We'll email you when tickets go on sale");
      } else {
        showToast("Couldn't sign you up", "error");
      }
    } finally {
      setJoining(false);
    }
  }

  return (
    <div>
      <MoviePoster movie={movie} className="ring-1 ring-black/10 dark:ring-white/10" />
      <div className="mt-2 px-0.5">
        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {movie.title}
        </p>
        <p className="text-xs text-zinc-500">
          {movie.releaseDate &&
            // Parsed as local midnight, not UTC, so the displayed date never
            // shifts a day earlier in timezones behind UTC.
            new Date(`${movie.releaseDate}T00:00:00`).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
        </p>
        <button
          type="button"
          onClick={notify}
          disabled={subscribed || joining}
          className="mt-2 w-full rounded-lg border border-black/10 py-1.5 text-xs font-medium text-zinc-600 hover:border-black/30 disabled:cursor-default disabled:opacity-70 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
        >
          {subscribed ? "You're on the list" : joining ? "Signing up…" : "Notify me"}
        </button>
      </div>
    </div>
  );
}
