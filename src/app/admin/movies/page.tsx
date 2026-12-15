import Link from "next/link";
import { listMovies } from "@/db/queries";
import DeleteMovieButton from "@/components/admin/DeleteMovieButton";

export const instant = false;

export default async function AdminMoviesPage() {
  const movies = await listMovies();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Movies</h2>
        <Link
          href="/admin/movies/new"
          className="rounded-lg bg-rose-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Add movie
        </Link>
      </div>

      {movies.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-600">No movies yet.</p>
      ) : (
        <ul className="divide-y divide-black/5 rounded-xl border border-black/10 dark:divide-white/5 dark:border-white/10">
          {movies.map((movie) => (
            <li key={movie.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{movie.title}</p>
                <p className="text-xs text-zinc-500">
                  {movie.genre.join(" · ")} · {movie.rating} · {movie.duration} ·{" "}
                  {movie.showtimes.length} showtime{movie.showtimes.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  href={`/admin/movies/${movie.id}`}
                  className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                >
                  Edit
                </Link>
                <DeleteMovieButton id={movie.id} title={movie.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
