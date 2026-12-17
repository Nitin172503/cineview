"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { Movie } from "@/lib/types";
import MoviePoster from "@/components/MoviePoster";
import FavoriteButton from "@/components/FavoriteButton";

export default function WatchlistPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [movies, setMovies] = useState<Movie[] | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/favorites")
      .then((res) => (res.ok ? res.json() : { movies: [] }))
      .then((body) => setMovies(body.movies));
  }, [session]);

  function handleToggle(movieId: string, favorited: boolean) {
    if (!favorited) {
      setMovies((prev) => prev?.filter((m) => m.id !== movieId) ?? null);
    }
  }

  if (!sessionPending && !session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">Sign in to see your list.</p>
        <Link
          href="/auth/sign-in?redirectTo=/watchlist"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (sessionPending || movies === null) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-7 w-32 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-zinc-200 dark:bg-neutral-800" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">My List</h1>
      <p className="mt-1 text-sm text-zinc-500">Movies you&apos;ve saved to come back to.</p>

      {movies.length === 0 ? (
        <div className="mt-10 text-center">
          <p className="text-zinc-600 dark:text-zinc-400">
            Nothing here yet — tap the heart on a movie to save it.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
          >
            Browse movies
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {movies.map((movie) => (
            <Link
              key={movie.id}
              href={`/movie/${movie.id}`}
              className="group transition-transform duration-200 hover:-translate-y-1"
            >
              <div className="relative">
                <MoviePoster
                  movie={movie}
                  className="ring-1 ring-black/10 group-hover:ring-black/30 dark:ring-white/10 dark:group-hover:ring-white/30"
                />
                <FavoriteButton movieId={movie.id} favorited onToggle={handleToggle} />
              </div>
              <p className="mt-2 truncate px-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {movie.title}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
