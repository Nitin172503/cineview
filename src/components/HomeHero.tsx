import Image from "next/image";
import Link from "next/link";
import { Movie } from "@/lib/types";

export default function HomeHero({ movie }: { movie: Movie }) {
  return (
    <section className="relative mb-10 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-neutral-900 to-neutral-950">
      {movie.posterUrl && (
        <Image
          src={movie.posterUrl}
          alt=""
          fill
          sizes="100vw"
          className="scale-110 object-cover opacity-25 blur-sm"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/85 to-neutral-950/50" />
      <div className="relative z-10 p-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-rose-400">
          Now Showing
        </p>
        <h1 className="mt-2 max-w-xl text-3xl font-bold leading-tight text-white sm:text-4xl">
          {movie.title}
        </h1>
        <p className="mt-2 text-sm text-zinc-300">
          {movie.genre.join(" · ")} · {movie.rating} · {movie.duration}
        </p>
        <p className="mt-3 max-w-lg text-zinc-300">
          Pick a seat and preview the live view of the screen from right
          there — distance, angle, and all — before you pay.
        </p>
        <Link
          href={`/movie/${movie.id}`}
          className="mt-5 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Book tickets
        </Link>
      </div>
    </section>
  );
}
