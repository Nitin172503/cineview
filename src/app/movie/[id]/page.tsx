import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  getMovieById,
  isFavorited,
  getAvailabilityByShowtime,
  getSimilarMovies,
} from "@/db/queries";
import { auth } from "@/lib/auth/server";
import MoviePoster from "@/components/MoviePoster";
import ShowtimePicker from "@/components/ShowtimePicker";
import MovieReviewsSection from "@/components/MovieReviewsSection";
import MovieDiscussion from "@/components/MovieDiscussion";
import FavoriteToggle from "@/components/FavoriteToggle";
import ShareButton from "@/components/ShareButton";
import { getSiteUrl } from "@/lib/site";

// The whole page depends on the route's `id` param, so there's no static
// shell worth prerendering ahead of it.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const movie = await getMovieById(id);
  if (!movie) return {};
  return {
    title: `${movie.title} — CineView`,
    description: movie.synopsis,
    openGraph: {
      title: movie.title,
      description: movie.synopsis,
      images: movie.posterUrl ? [{ url: movie.posterUrl }] : undefined,
      type: "video.movie",
    },
    twitter: {
      card: "summary_large_image",
      title: movie.title,
      description: movie.synopsis,
      images: movie.posterUrl ? [movie.posterUrl] : undefined,
    },
  };
}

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
  const [favorited, availability, similar] = await Promise.all([
    session?.user ? isFavorited(session.user.id, movie.id) : Promise.resolve(false),
    getAvailabilityByShowtime(movie.id),
    getSimilarMovies(movie.id),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name: movie.title,
    description: movie.synopsis,
    image: movie.posterUrl,
    genre: movie.genre,
    contentRating: movie.rating,
    url: `${getSiteUrl()}/movie/${movie.id}`,
    ...(movie.avgRating !== undefined && movie.reviewCount
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: movie.avgRating,
            reviewCount: movie.reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="grid gap-8 sm:grid-cols-[220px_1fr]">
        <MoviePoster movie={movie} className="ring-1 ring-black/10 dark:ring-white/10" />

        <div>
          <div className="flex items-center justify-between gap-3">
            <p className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${movie.accent}`}>
              {movie.genre.join(" · ")}
            </p>
            <div className="flex items-center gap-2">
              <FavoriteToggle movieId={movie.id} initialFavorited={favorited} />
              <ShareButton
                title={movie.title}
                text={`Check out ${movie.title} on CineView`}
                url={`/movie/${movie.id}`}
              />
            </div>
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
          <MovieDiscussion movieId={movie.id} />
        </div>
      </div>

      {similar.length > 0 && (
        <div className="mt-12">
          <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            You might also like
          </h2>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            {similar.map((m) => (
              <Link
                key={m.id}
                href={`/movie/${m.id}`}
                className="group transition-transform duration-200 hover:-translate-y-1"
              >
                <MoviePoster
                  movie={m}
                  className="ring-1 ring-black/10 group-hover:ring-black/30 dark:ring-white/10 dark:group-hover:ring-white/30"
                />
                <p className="mt-2 truncate px-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {m.title}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
