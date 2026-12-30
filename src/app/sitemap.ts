import type { MetadataRoute } from "next";
import { listMovies } from "@/db/queries";
import { getSiteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const movies = await listMovies();

  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/offers`, changeFrequency: "weekly", priority: 0.5 },
    ...movies.map((movie) => ({
      url: `${siteUrl}/movie/${movie.id}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
