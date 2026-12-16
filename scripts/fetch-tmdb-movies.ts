// Regenerates src/lib/movies.ts from TMDB's "now playing" list, so the
// catalog reflects real, currently-in-theaters movies with official
// posters instead of the original fictional placeholder titles.
//
// Usage: npx dotenv -e .env.local -- npx tsx scripts/fetch-tmdb-movies.ts

import { writeFileSync } from "fs";
import { resolve } from "path";

const API_KEY = process.env.TMDB_API_KEY;
if (!API_KEY) {
  console.error("Missing TMDB_API_KEY in the environment.");
  process.exit(1);
}

const MOVIE_COUNT = 12;
const FORMAT_PATTERNS: Array<["2D" | "3D" | "IMAX", "2D" | "3D" | "IMAX", "2D" | "3D" | "IMAX", "2D" | "3D" | "IMAX"]> = [
  ["IMAX", "3D", "2D", "IMAX"],
  ["2D", "2D", "3D", "2D"],
  ["IMAX", "IMAX", "3D", "2D"],
  ["2D", "3D", "2D", "3D"],
];
const STYLES: Array<{ gradient: string; accent: string }> = [
  { gradient: "from-indigo-700 via-blue-800 to-slate-900", accent: "text-sky-300 border-sky-400/40" },
  { gradient: "from-rose-800 via-red-900 to-neutral-950", accent: "text-rose-300 border-rose-400/40" },
  { gradient: "from-fuchsia-700 via-purple-800 to-slate-900", accent: "text-fuchsia-300 border-fuchsia-400/40" },
  { gradient: "from-amber-600 via-orange-700 to-stone-900", accent: "text-amber-300 border-amber-400/40" },
  { gradient: "from-emerald-700 via-teal-800 to-slate-900", accent: "text-emerald-300 border-emerald-400/40" },
  { gradient: "from-cyan-700 via-sky-800 to-slate-900", accent: "text-cyan-300 border-cyan-400/40" },
];

interface TmdbListResult {
  id: number;
  title: string;
  poster_path: string | null;
  release_date?: string;
}

interface TmdbVideo {
  key: string;
  site: string;
  type: string;
  official: boolean;
}

interface TmdbDetail {
  runtime: number | null;
  genres: { id: number; name: string }[];
  overview: string;
  release_dates: {
    results: { iso_3166_1: string; release_dates: { certification: string }[] }[];
  };
  videos: { results: TmdbVideo[] };
}

function pickTrailerKey(videos: TmdbVideo[]): string | undefined {
  const youtube = videos.filter((v) => v.site === "YouTube");
  const byPreference = (type: string) =>
    youtube.find((v) => v.type === type && v.official) ?? youtube.find((v) => v.type === type);
  return (byPreference("Trailer") ?? byPreference("Teaser"))?.key;
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatDuration(minutes: number | null): string {
  if (!minutes) return "N/A";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m < 10 ? "0" + m : m}m`;
}

function usCertification(detail: TmdbDetail): string {
  const us = detail.release_dates.results.find((r) => r.iso_3166_1 === "US");
  const cert = us?.release_dates.find((d) => d.certification)?.certification;
  return cert || "NR";
}

async function tmdb<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.themoviedb.org/3${path}`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  if (!res.ok) {
    // The v3 API key also works as a query param if the bearer token form
    // isn't accepted (older-style v3 keys vs. v4 read tokens).
    const fallback = await fetch(
      `https://api.themoviedb.org/3${path}${path.includes("?") ? "&" : "?"}api_key=${API_KEY}`,
    );
    if (!fallback.ok) {
      throw new Error(`TMDB request failed: ${path} (${res.status})`);
    }
    return fallback.json();
  }
  return res.json();
}

async function main() {
  const nowPlaying = await tmdb<{ results: TmdbListResult[] }>(
    "/movie/now_playing?region=US&language=en-US&page=1",
  );

  const candidates = nowPlaying.results.filter((m) => m.poster_path).slice(0, MOVIE_COUNT);
  if (candidates.length === 0) {
    throw new Error("TMDB returned no now-playing movies with posters.");
  }

  const movies = await Promise.all(
    candidates.map(async (m, i) => {
      const detail = await tmdb<TmdbDetail>(
        `/movie/${m.id}?append_to_response=release_dates,videos&language=en-US`,
      );
      const style = STYLES[i % STYLES.length];
      const formats = FORMAT_PATTERNS[i % FORMAT_PATTERNS.length];
      return {
        id: slugify(m.title),
        title: m.title,
        genre: detail.genres.slice(0, 2).map((g) => g.name),
        rating: usCertification(detail),
        duration: formatDuration(detail.runtime),
        synopsis: detail.overview || "No synopsis available.",
        gradient: style.gradient,
        accent: style.accent,
        posterUrl: `https://image.tmdb.org/t/p/w500${m.poster_path}`,
        trailerKey: pickTrailerKey(detail.videos.results),
        formats,
      };
    }),
  );

  const upcomingList = await tmdb<{ results: TmdbListResult[] }>(
    "/movie/upcoming?region=US&language=en-US&page=1",
  );
  const today = new Date().toISOString().slice(0, 10);
  const upcomingCandidates = upcomingList.results
    .filter((m) => m.poster_path && (!m.release_date || m.release_date > today))
    .slice(0, 4);
  const upcoming = await Promise.all(
    upcomingCandidates.map(async (m, i) => {
      const detail = await tmdb<TmdbDetail & { release_date: string }>(
        `/movie/${m.id}?append_to_response=videos&language=en-US`,
      );
      const style = STYLES[(i + 2) % STYLES.length];
      return {
        id: slugify(m.title),
        title: m.title,
        genre: detail.genres.slice(0, 2).map((g) => g.name),
        rating: "NR",
        duration: formatDuration(detail.runtime),
        synopsis: detail.overview || "No synopsis available.",
        gradient: style.gradient,
        accent: style.accent,
        posterUrl: `https://image.tmdb.org/t/p/w500${m.poster_path}`,
        trailerKey: pickTrailerKey(detail.videos.results),
        releaseDate: detail.release_date,
      };
    }),
  );

  const fileContent = `import { Movie } from "./types";
import { THEATERS } from "./theaters";

const DAYS_OF_SHOWTIMES = 3;

// Dates computed fresh each time this module is loaded (server start /
// build) relative to "now", rather than a calendar day frozen in source
// that goes stale -- and all in the past -- the moment time moves on.
function dateOffsetISO(daysFromToday: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

function showtimesFor(prefix: string, formats: Movie["showtimes"][number]["format"][]): Movie["showtimes"] {
  const times = ["10:30", "13:45", "17:00", "20:30"];
  const result: Movie["showtimes"] = [];
  for (let day = 0; day < DAYS_OF_SHOWTIMES; day++) {
    const date = dateOffsetISO(day);
    for (let i = 0; i < times.length; i++) {
      result.push({
        id: \`\${prefix}-\${day}-\${i}\`,
        date,
        time: times[i],
        format: formats[i % formats.length],
        hall: \`Hall \${(i % 3) + 1}\`,
        theaterId: THEATERS[day % THEATERS.length].id,
      });
    }
  }
  return result;
}

// Generated from TMDB's "now playing" list by scripts/fetch-tmdb-movies.ts.
// Re-run that script to refresh the catalog with whatever is currently in
// theaters.
export const MOVIES: Movie[] = [
${movies
  .map(
    (m) => `  {
    id: ${JSON.stringify(m.id)},
    title: ${JSON.stringify(m.title)},
    genre: ${JSON.stringify(m.genre)},
    rating: ${JSON.stringify(m.rating)},
    duration: ${JSON.stringify(m.duration)},
    synopsis: ${JSON.stringify(m.synopsis)},
    gradient: ${JSON.stringify(m.gradient)},
    accent: ${JSON.stringify(m.accent)},
    posterUrl: ${JSON.stringify(m.posterUrl)},
    trailerKey: ${JSON.stringify(m.trailerKey ?? null)},
    showtimes: showtimesFor(${JSON.stringify(m.id)}, ${JSON.stringify(m.formats)}),
  },`,
  )
  .join("\n")}
];

export function getMovie(id: string): Movie | undefined {
  return MOVIES.find((m) => m.id === id);
}

export function getShowtime(movie: Movie, showtimeId: string) {
  return movie.showtimes.find((s) => s.id === showtimeId);
}
`;

  writeFileSync(resolve(__dirname, "../src/lib/movies.ts"), fileContent);
  console.log(`Wrote ${movies.length} movies to src/lib/movies.ts:`);
  for (const m of movies) console.log(`  - ${m.title}`);

  const upcomingFileContent = `import { Movie } from "./types";

// Generated from TMDB's "upcoming" list by scripts/fetch-tmdb-movies.ts.
// These have no showtimes yet -- they're for the Coming Soon section, where
// visitors can sign up to be emailed once tickets go on sale.
export const UPCOMING_MOVIES: Movie[] = [
${upcoming
  .map(
    (m) => `  {
    id: ${JSON.stringify(m.id)},
    title: ${JSON.stringify(m.title)},
    genre: ${JSON.stringify(m.genre)},
    rating: ${JSON.stringify(m.rating)},
    duration: ${JSON.stringify(m.duration)},
    synopsis: ${JSON.stringify(m.synopsis)},
    gradient: ${JSON.stringify(m.gradient)},
    accent: ${JSON.stringify(m.accent)},
    posterUrl: ${JSON.stringify(m.posterUrl)},
    trailerKey: ${JSON.stringify(m.trailerKey ?? null)},
    releaseDate: ${JSON.stringify(m.releaseDate)},
    showtimes: [],
  },`,
  )
  .join("\n")}
];
`;

  writeFileSync(resolve(__dirname, "../src/lib/upcomingMovies.ts"), upcomingFileContent);
  console.log(`Wrote ${upcoming.length} movies to src/lib/upcomingMovies.ts:`);
  for (const m of upcoming) console.log(`  - ${m.title} (${m.releaseDate})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
