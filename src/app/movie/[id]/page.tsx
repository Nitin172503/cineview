import { notFound } from "next/navigation";
import { getMovieById, isFavorited, getAvailabilityByShowtime } from "@/db/queries";
import { auth } from "@/lib/auth/server";
import MoviePoster from "@/components/MoviePoster";
import ShowtimePicker from "@/components/ShowtimePicker";
import MovieReviewsSection from "@/components/MovieReviewsSection";
import FavoriteToggle from "@/components/FavoriteToggle";

// The whole page depends on the route's `id` param, so there's no static
// shell worth prerendering ahead of it.
export const instant = false;

export default async function MoviePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ theater?: string }>;
}) {
  const { id } = await params;
  const { theater } = await searchParams;
  const movie = await getMovieById(id);
  if (!movie) notFound();

  const { data: session } = await auth.getSession();
  const [favorited, availability] = await Promise.all([
    session?.user ? isFavorited(session.user.id, movie.id) : Promise.resolve(false),
    getAvailabilityByShowtime(movie.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 sm:grid-cols-[220px_1fr]">
        <MoviePoster movie={movie} className="ring-1 ring-black/10 dark:ring-white/10" />

        <div>
          <div className="flex items-center justify-between gap-3">
            <p className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${movie.accent}`}>
              {movie.genre.join(" · ")}
            </p>
            <FavoriteToggle movieId={movie.id} initialFavorited={favorited} />
          </div>
          <h1 className="mt-2 text-3xl font-bold text-zinc-900 dark:text-zinc-100">{movie.title}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-zinc-500">
            <span>
              {movie.rating} · {movie.duration}
            </span>
            {movie.avgRating !== undefined && (
              <span className="flex items-center gap-1 text-amber-400">
                ★ {movie.avgRating.toFixed(1)}
                <span className="text-zinc-500">({movie.reviewCount})</span>
              </span>
            )}
          </p>
          <p className="mt-4 max-w-2xl text-zinc-600 dark:text-zinc-300">{movie.synopsis}</p>

          {movie.trailerKey && (
            <div className="mt-6 max-w-2xl overflow-hidden rounded-xl ring-1 ring-black/10 dark:ring-white/10">
              <div className="aspect-video">
                <iframe
                  src={`https://www.youtube.com/embed/${movie.trailerKey}`}
                  title={`${movie.title} trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            </div>
          )}

          <ShowtimePicker
            movie={movie}
            availability={Object.fromEntries(availability)}
            initialTheaterId={theater}
          />

          <MovieReviewsSection movieId={movie.id} />
        </div>
      </div>
    </div>
  );
}
