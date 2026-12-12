import { Suspense } from "react";
import MovieGrid from "@/components/MovieGrid";
import MovieGridSkeleton from "@/components/MovieGridSkeleton";

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Suspense fallback={<MovieGridSkeleton />}>
        <MovieGrid />
      </Suspense>
    </div>
  );
}
