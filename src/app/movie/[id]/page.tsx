import Link from "next/link";
import { notFound } from "next/navigation";
import { getMovieById } from "@/db/queries";
import MoviePoster from "@/components/MoviePoster";

// The whole page depends on the route's `id` param, so there's no static
// shell worth prerendering ahead of it.
export const instant = false;

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = await getMovieById(id);
  if (!movie) notFound();

  const formatBadge: Record<string, string> = {
    "2D": "bg-zinc-800 text-zinc-300",
    "3D": "bg-sky-900/60 text-sky-300",
    IMAX: "bg-amber-900/50 text-amber-300",
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 sm:grid-cols-[220px_1fr]">
        <MoviePoster movie={movie} className="ring-1 ring-white/10" />

        <div>
          <p className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${movie.accent}`}>
            {movie.genre.join(" · ")}
          </p>
          <h1 className="mt-2 text-3xl font-bold">{movie.title}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {movie.rating} · {movie.duration}
          </p>
          <p className="mt-4 max-w-2xl text-zinc-300">{movie.synopsis}</p>

          <h2 className="mt-8 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Today · Dec 10
          </h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {movie.showtimes.map((st) => (
              <Link
                key={st.id}
                href={`/movie/${movie.id}/seats?showtime=${st.id}`}
                className="group flex min-w-[96px] flex-col items-center gap-1 rounded-lg border border-white/10 bg-neutral-900 px-4 py-3 transition-colors hover:border-rose-400/60 hover:bg-neutral-800"
              >
                <span className="text-sm font-semibold text-zinc-100 group-hover:text-white">
                  {st.time}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${formatBadge[st.format]}`}
                >
                  {st.format}
                </span>
                <span className="text-[11px] text-zinc-500">{st.hall}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
