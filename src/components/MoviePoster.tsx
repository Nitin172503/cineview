import { Movie } from "@/lib/types";

export default function MoviePoster({
  movie,
  className = "",
}: {
  movie: Movie;
  className?: string;
}) {
  return (
    <div
      className={`relative flex aspect-[2/3] flex-col justify-end overflow-hidden rounded-xl bg-gradient-to-br ${movie.gradient} p-4 ${className}`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.18),transparent_55%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.75),transparent_60%)]" />
      <span className="absolute right-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/90 ring-1 ring-white/20">
        {movie.rating}
      </span>
      <div className="relative z-10">
        <p className="text-xs font-medium uppercase tracking-wider text-white/70">
          {movie.genre.join(" · ")}
        </p>
        <h3 className="mt-1 text-lg font-bold leading-tight text-white drop-shadow-sm">
          {movie.title}
        </h3>
      </div>
    </div>
  );
}
