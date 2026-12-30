"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import MoviePoster from "@/components/MoviePoster";
import FavoriteButton from "@/components/FavoriteButton";
import TrailerModal from "@/components/TrailerModal";
import { authClient } from "@/lib/auth/client";
import { Movie } from "@/lib/types";

type SortOption = "default" | "title" | "rating" | "trending";

const SORT_LABELS: Record<SortOption, string> = {
  default: "Now Showing",
  title: "Title A–Z",
  rating: "Highest rated",
  trending: "Most booked today",
};

export default function MovieBrowser({
  movies,
  todayCounts = {},
}: {
  movies: Movie[];
  todayCounts?: Record<string, number>;
}) {
  const [query, setQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [genre, setGenre] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [sort, setSort] = useState<SortOption>("default");
  const { data: session } = authClient.useSession();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [bookedMovieIds, setBookedMovieIds] = useState<Set<string>>(new Set());
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/favorites?idsOnly=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) setFavoriteIds(new Set(body.movieIds));
      });
    // Booking history is a stronger "this person likes these genres" signal
    // than a watchlist add -- feeds the same recommendation scoring below,
    // weighted higher.
    fetch("/api/bookings")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { bookings?: { movie?: { id: string } }[] } | null) => {
        if (!body?.bookings) return;
        setBookedMovieIds(new Set(body.bookings.map((b) => b.movie?.id).filter((id): id is string => Boolean(id))));
      });
  }, [session]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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

  const formats = useMemo(() => {
    const set = new Set<string>();
    for (const movie of movies) {
      for (const st of movie.showtimes) set.add(st.format);
    }
    return Array.from(set).sort();
  }, [movies]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return movies.filter((m) => m.title.toLowerCase().includes(q)).slice(0, 5);
  }, [query, movies]);

  // Genre weights built from both signals: a booking counts for more than a
  // watchlist add, since actually paying to watch something is the stronger
  // "this person likes this genre" signal.
  const likedGenreWeights = useMemo(() => {
    const weights = new Map<string, number>();
    for (const m of movies) {
      if (favoriteIds.has(m.id)) {
        for (const g of m.genre) weights.set(g, (weights.get(g) ?? 0) + 1);
      }
      if (bookedMovieIds.has(m.id)) {
        for (const g of m.genre) weights.set(g, (weights.get(g) ?? 0) + 2);
      }
    }
    return weights;
  }, [movies, favoriteIds, bookedMovieIds]);

  const hasPersonalizationSignal = likedGenreWeights.size > 0;

  function personalizationScore(movie: Movie): number {
    return movie.genre.reduce((sum, g) => sum + (likedGenreWeights.get(g) ?? 0), 0);
  }

  // "Recommended for you": score every movie by genre overlap with the
  // signed-in user's favorites + booking history, excluding titles already
  // favorited or booked. Falls back to top-rated/most-booked when there's no
  // signal yet (or signed out), so the rail is never just empty.
  const recommended = useMemo(() => {
    if (!hasPersonalizationSignal) {
      return [...movies]
        .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || (todayCounts[b.id] ?? 0) - (todayCounts[a.id] ?? 0))
        .slice(0, 8);
    }
    return movies
      .filter((m) => !favoriteIds.has(m.id) && !bookedMovieIds.has(m.id))
      .map((m) => ({ movie: m, score: personalizationScore(m) }))
      .filter((m) => m.score > 0)
      .sort((a, b) => b.score - a.score || (b.movie.avgRating ?? 0) - (a.movie.avgRating ?? 0))
      .slice(0, 8)
      .map((m) => m.movie);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movies, favoriteIds, bookedMovieIds, hasPersonalizationSignal, todayCounts]);

  const filtered = movies.filter((movie) => {
    const matchesQuery = movie.title.toLowerCase().includes(query.trim().toLowerCase());
    const matchesGenre = !genre || movie.genre.includes(genre);
    const matchesFormat = !format || movie.showtimes.some((st) => st.format === format);
    return matchesQuery && matchesGenre && matchesFormat;
  });

  const sorted = useMemo(() => {
    const list = [...filtered];
    switch (sort) {
      case "title":
        return list.sort((a, b) => a.title.localeCompare(b.title));
      case "rating":
        return list.sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));
      case "trending":
        return list.sort((a, b) => (todayCounts[b.id] ?? 0) - (todayCounts[a.id] ?? 0));
      default:
        // Personalized homepage ordering: nudge genre matches toward the
        // front of "Now Showing" rather than leaving it a flat catalog
        // order. Stable otherwise -- movies tied on score (including
        // everyone when there's no signal yet) keep their original order.
        if (!hasPersonalizationSignal) return list;
        return list
          .map((movie, index) => ({ movie, index, score: personalizationScore(movie) }))
          .sort((a, b) => b.score - a.score || a.index - b.index)
          .map((entry) => entry.movie);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, sort, todayCounts, hasPersonalizationSignal, likedGenreWeights]);

  return (
    <div>
      {recommended.length > 0 && (
        <div className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {hasPersonalizationSignal ? "Recommended for you" : "Trending now"}
          </h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {recommended.map((movie) => (
              <Link
                key={movie.id}
                href={`/movie/${movie.id}`}
                className="w-28 shrink-0 transition-transform duration-200 hover:-translate-y-1 sm:w-32"
              >
                <MoviePoster
                  movie={movie}
                  className="ring-1 ring-black/10 hover:ring-black/30 dark:ring-white/10 dark:hover:ring-white/30"
                />
                <p className="mt-1.5 truncate px-0.5 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  {movie.title}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}

      <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Now Showing</h2>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div ref={searchBoxRef} className="relative w-full sm:max-w-xs">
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
            onChange={(e) => {
              setQuery(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Search movies…"
            className="w-full rounded-lg border border-black/10 bg-zinc-100 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
          />
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-black/10 bg-white shadow-lg dark:border-white/10 dark:bg-neutral-900">
              {suggestions.map((m) => (
                <Link
                  key={m.id}
                  href={`/movie/${m.id}`}
                  onClick={() => setShowSuggestions(false)}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/5"
                >
                  <span className="truncate">{m.title}</span>
                  <span className="ml-auto shrink-0 text-xs text-zinc-500">{m.genre[0]}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOption)}
          className="rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 text-sm text-zinc-700 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-300"
        >
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setGenre(null)} className={chipClass(genre === null)}>
            All genres
          </button>
          {genres.map((g) => (
            <button key={g} type="button" onClick={() => setGenre(g)} className={chipClass(genre === g)}>
              {g}
            </button>
          ))}
        </div>
        {formats.length > 1 && (
          <div className="flex flex-wrap gap-2 border-l border-black/10 pl-4 dark:border-white/10">
            <button type="button" onClick={() => setFormat(null)} className={chipClass(format === null)}>
              All formats
            </button>
            {formats.map((f) => (
              <button key={f} type="button" onClick={() => setFormat(f)} className={chipClass(format === f)}>
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      {sorted.length === 0 ? (
        <p className="py-16 text-center text-sm text-zinc-500">
          No movies match your search.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((movie) => (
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
