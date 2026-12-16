import { Movie } from "./types";

// Generated from TMDB's "upcoming" list by scripts/fetch-tmdb-movies.ts.
// These have no showtimes yet -- they're for the Coming Soon section, where
// visitors can sign up to be emailed once tickets go on sale.
export const UPCOMING_MOVIES: Movie[] = [
  {
    id: "jumanji-open-world",
    title: "Jumanji: Open World",
    genre: ["Adventure", "Comedy"],
    rating: "NR",
    duration: "2h 01m",
    synopsis:
      "Our heroes have escaped the ever-changing jungles of Jumanji before, but this time, the game comes home—as Jumanji breaks free of its console, unleashing its chaos into our world.",
    gradient: "from-fuchsia-700 via-purple-800 to-slate-900",
    accent: "text-fuchsia-300 border-fuchsia-400/40",
    posterUrl:
      "https://image.tmdb.org/t/p/w500/ntjF2gemedf3ZcWzARGt6cuZlnJ.jpg",
    trailerKey: "nIw1O3zvOfE",
    releaseDate: "2026-12-23",
    showtimes: [],
  },
  {
    id: "the-angry-birds-movie-3",
    title: "The Angry Birds Movie 3",
    genre: ["Adventure", "Animation"],
    rating: "NR",
    duration: "1h 36m",
    synopsis:
      "Red faces his greatest challenge yet—surviving fatherhood… while saving the world.",
    gradient: "from-amber-600 via-orange-700 to-stone-900",
    accent: "text-amber-300 border-amber-400/40",
    posterUrl:
      "https://image.tmdb.org/t/p/w500/xyml31x5gu23tOMIFJ43XO4aTD6.jpg",
    trailerKey: "FjYzudbOzlY",
    releaseDate: "2026-12-23",
    showtimes: [],
  },
  {
    id: "werwulf",
    title: "Werwulf",
    genre: ["Horror"],
    rating: "NR",
    duration: "2h 01m",
    synopsis: "A harrowing tale of devotion, damnation and the devil within.",
    gradient: "from-emerald-700 via-teal-800 to-slate-900",
    accent: "text-emerald-300 border-emerald-400/40",
    posterUrl:
      "https://image.tmdb.org/t/p/w500/imnkSt4PSQpxIuyiRpJCiLk3SZz.jpg",
    trailerKey: "CL1EFACsWag",
    releaseDate: "2026-12-24",
    showtimes: [],
  },
];
