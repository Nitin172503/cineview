import { listMovies, getTodayBookingCounts } from "@/db/queries";
import HomeHero from "@/components/HomeHero";
import MovieBrowser from "@/components/MovieBrowser";
import ComingSoonSection from "@/components/ComingSoonSection";

export default async function MovieGrid() {
  const [movies, todayCountsMap] = await Promise.all([
    listMovies(),
    getTodayBookingCounts(),
  ]);
  const todayCounts = Object.fromEntries(todayCountsMap);
  const featuredCandidates = movies.slice(0, 3);

  return (
    <>
      {featuredCandidates.length > 0 && <HomeHero movies={featuredCandidates} />}
      <MovieBrowser movies={movies} todayCounts={todayCounts} />
      <ComingSoonSection />
    </>
  );
}
