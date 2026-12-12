import { listMovies } from "@/db/queries";
import HomeHero from "@/components/HomeHero";
import MovieBrowser from "@/components/MovieBrowser";

export default async function MovieGrid() {
  const movies = await listMovies();
  const featured = movies[0];

  return (
    <>
      {featured && <HomeHero movie={featured} />}
      <MovieBrowser movies={movies} />
    </>
  );
}
