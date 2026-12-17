"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import MoviePoster from "@/components/MoviePoster";
import FavoriteButton from "@/components/FavoriteButton";
import TrailerModal from "@/components/TrailerModal";
import { authClient } from "@/lib/auth/client";
import { Movie } from "@/lib/types";

export default function MovieBrowser({
  movies,
  todayCounts = {},
}: {
  movies: Movie[];
  todayCounts?: Record<string, number>;
}) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const { data: session } = authClient.useSession();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/favorites?idsOnly=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) setFavoriteIds(new Set(body.movieIds));
      });
  }, [session]);

  const [trailerMovie, setTrailerMovie] = useState<Movie | null>(null);

  function handleToggleFavorite(movieId: string, favorited: boolean) {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (favorited) next.add(movieId);
      else next.delete(movieId);
      return next;
    });
  }

  const genres = useMemo(() => {
    const set = new Set<string>();
    for (const movie of movies) {
      for (const g of movie.genre) set.add(g);
    }
    return Array.from(set).sort();
  }, [movies]);

  const filtered = movies.filter((movie) => {
    const matchesQuery = movie.title.toLowerCase().includes(query.trim().toLowerCase());
    const matchesGenre = !genre || movie.genre.includes(genre);
    return matchesQuery && matchesGenre;
  });

  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Now Showing</h2>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
          >
            <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
            <path d="M17 17l-3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies…"
            className="w-full rounded-lg border border-black/10 bg-zinc-100 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setGenre(null)}
            className={chipClass(genre === null)}
          >
            All
          </button>
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenre(g)}
              className={chipClass(genre === g)}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-16 text-center text-sm text-zinc-500">
          No movies match your search.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((movie) => (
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
                <FavoriteButton
                  movieId={movie.id}
                  favorited={favoriteIds.has(movie.id)}
                  onToggle={handleToggleFavorite}
                />
                {movie.trailerKey && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setTrailerMovie(movie);
                    }}
                    className="absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100"
                  >
                    ▶ Trailer
                  </button>
                )}
              </div>
              <div className="mt-2 px-0.5">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {movie.title}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <span>{movie.duration}</span>
                  {movie.avgRating !== undefined && (
                    <span className="text-amber-500 dark:text-amber-400">
                      ★ {movie.avgRating.toFixed(1)}
                    </span>
                  )}
                </p>
                {(todayCounts[movie.id] ?? 0) >= 3 && (
                  <p className="mt-0.5 text-[11px] font-medium text-orange-500 dark:text-orange-400">
                    🔥 {todayCounts[movie.id]} booked today
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      <TrailerModal movie={trailerMovie} onClose={() => setTrailerMovie(null)} />
    </div>
  );
}

function chipClass(active: boolean) {
  return `rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
    active
      ? "border-rose-400 bg-rose-500/10 text-rose-600 dark:text-rose-300"
      : "border-black/10 text-zinc-500 hover:border-black/30 hover:text-zinc-800 dark:border-white/10 dark:text-zinc-400 dark:hover:border-white/30 dark:hover:text-zinc-200"
  }`;
}
