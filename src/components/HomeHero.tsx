"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Movie } from "@/lib/types";

const AUTO_ADVANCE_MS = 6500;

export default function HomeHero({ movies }: { movies: Movie[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || movies.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % movies.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [paused, movies.length]);

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative mb-10 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-neutral-900 to-neutral-950"
    >
      <div className="relative aspect-[16/9] w-full sm:aspect-[21/9]">
        {movies.map((movie, i) => (
          <div
            key={movie.id}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            {movie.posterUrl && (
              <Image
                src={movie.posterUrl}
                alt=""
                fill
                sizes="100vw"
                priority={i === 0}
                className="scale-110 object-cover opacity-25 blur-sm"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/85 to-neutral-950/50" />
            <div className="relative z-10 flex h-full flex-col justify-end p-6 sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-wider text-rose-400">
                Now Showing
              </p>
              <h1 className="mt-2 max-w-xl text-2xl font-bold leading-tight text-white sm:text-4xl">
                {movie.title}
              </h1>
              <p className="mt-2 text-sm text-zinc-300">
                {movie.genre.join(" · ")} · {movie.rating} · {movie.duration}
              </p>
              <p className="mt-3 hidden max-w-lg text-zinc-300 sm:block">
                Pick a seat and preview the live view of the screen from right
                there — distance, angle, and all — before you pay.
              </p>
              <Link
                href={`/movie/${movie.id}`}
                className="mt-5 inline-block w-fit rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-400"
              >
                Book tickets
              </Link>
            </div>
          </div>
        ))}
      </div>

      {movies.length > 1 && (
        <div className="absolute bottom-4 right-6 z-20 flex gap-1.5">
          {movies.map((movie, i) => (
            <button
              key={movie.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${movie.title}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-6 bg-rose-400" : "w-1.5 bg-white/30 hover:bg-white/50"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
