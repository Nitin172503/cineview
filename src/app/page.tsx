import { Suspense } from "react";
import MovieGrid from "@/components/MovieGrid";
import MovieGridSkeleton from "@/components/MovieGridSkeleton";

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <section className="mb-10 rounded-2xl border border-white/10 bg-gradient-to-br from-neutral-900 to-neutral-950 p-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-rose-400">
          Now Showing
        </p>
        <h1 className="mt-2 max-w-xl text-3xl font-bold leading-tight sm:text-4xl">
          See your exact seat before you book it.
        </h1>
        <p className="mt-3 max-w-lg text-zinc-400">
          Pick a seat and preview the live view of the screen from right
          there — distance, angle, and all — before you pay.
        </p>
      </section>

      <Suspense fallback={<MovieGridSkeleton />}>
        <MovieGrid />
      </Suspense>
    </div>
  );
}
