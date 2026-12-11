import Link from "next/link";
import { listMovies } from "@/db/queries";
import MoviePoster from "@/components/MoviePoster";

export default async function MovieGrid() {
  const movies = await listMovies();

  return (
    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {movies.map((movie) => (
        <Link
          key={movie.id}
          href={`/movie/${movie.id}`}
          className="group transition-transform duration-200 hover:-translate-y-1"
        >
          <MoviePoster
            movie={movie}
            className="ring-1 ring-white/10 group-hover:ring-white/30"
          />
          <div className="mt-2 px-0.5">
            <p className="truncate text-sm font-medium text-zinc-100">
              {movie.title}
            </p>
            <p className="text-xs text-zinc-500">{movie.duration}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
