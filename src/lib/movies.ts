import { Movie } from "./types";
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
        id: `${prefix}-${day}-${i}`,
        date,
        time: times[i],
        format: formats[i % formats.length],
        hall: `Hall ${(i % 3) + 1}`,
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
  {
    id: "spider-man-brand-new-day",
    title: "Spider-Man: Brand New Day",
    genre: ["Science Fiction","Action"],
    rating: "PG-13",
    duration: "2h 25m",
    synopsis: "Fighting crime full-time as Spider-Man in a world that doesn't remember him—and the pressure of seeing his old friends move on without him—sparks a change in Peter Parker he may not have the power to control. But that transformation might also be the only thing that can stop a shocking new threat to the city and those he loves - a powerful villain no one can even see.",
    gradient: "from-indigo-700 via-blue-800 to-slate-900",
    accent: "text-sky-300 border-sky-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/bjiS5ipwxb9JFy3XRRN4OAilSeX.jpg",
    trailerKey: "8TZMtslA3UY",
    showtimes: showtimesFor("spider-man-brand-new-day", ["IMAX","3D","2D","IMAX"]),
  },
  {
    id: "the-hunger-games-sunrise-on-the-reaping",
    title: "The Hunger Games: Sunrise on the Reaping",
    genre: ["Science Fiction","Action"],
    rating: "PG-13",
    duration: "2h 39m",
    synopsis: "Return to the world of Panem 24 years before Katniss Everdeen volunteers in her sister's place, commencing on the morning of the reaping of the 50th Hunger Games, also known as the Second Quarter Quell.",
    gradient: "from-rose-800 via-red-900 to-neutral-950",
    accent: "text-rose-300 border-rose-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/5ffVOGY3x3Sn3jovzvycJeizpks.jpg",
    trailerKey: "lYXtL5TreOE",
    showtimes: showtimesFor("the-hunger-games-sunrise-on-the-reaping", ["2D","2D","3D","2D"]),
  },
  {
    id: "scene",
    title: "Scene",
    genre: ["Comedy","Romance"],
    rating: "NR",
    duration: "2h 29m",
    synopsis: "Inbaraj, a police officer, is forced to come back from retirement when a new case resembles one he closed years ago. This time, he must solve it with a chaotic and troublesome team. As they struggle to work together and deal with the twists and turns of the case, the investigation takes them on a chaotic and unpredictable ride.",
    gradient: "from-fuchsia-700 via-purple-800 to-slate-900",
    accent: "text-fuchsia-300 border-fuchsia-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/kfc4w3OX8QsFm8f9MPUdmGheNl3.jpg",
    trailerKey: "1Zydh3CSMYA",
    showtimes: showtimesFor("scene", ["IMAX","IMAX","3D","2D"]),
  },
  {
    id: "how-to-rob-a-bank",
    title: "How to Rob a Bank",
    genre: ["Action","Crime"],
    rating: "R",
    duration: "2h 06m",
    synopsis: "A crew of social media-savvy bank robbers broadcasts their daring heists, unaware that their growing viral fame has put them in the crosshairs of a veteran FBI agent and a brilliant software engineer. Despite the unlikely duo closing in, the crime ring pushes past their limits, putting everything on the line for their most ambitious heist yet.",
    gradient: "from-amber-600 via-orange-700 to-stone-900",
    accent: "text-amber-300 border-amber-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/ifYDZkr2qkHFz87TNVvlxajOxl5.jpg",
    trailerKey: "ORxw68y3lyw",
    showtimes: showtimesFor("how-to-rob-a-bank", ["2D","3D","2D","3D"]),
  },
  {
    id: "dune-part-two",
    title: "Dune: Part Two",
    genre: ["Science Fiction","Adventure"],
    rating: "PG-13",
    duration: "2h 47m",
    synopsis: "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family. Facing a choice between the love of his life and the fate of the known universe, Paul endeavors to prevent a terrible future only he can foresee.",
    gradient: "from-emerald-700 via-teal-800 to-slate-900",
    accent: "text-emerald-300 border-emerald-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg",
    trailerKey: "Way9Dexny3w",
    showtimes: showtimesFor("dune-part-two", ["IMAX","3D","2D","IMAX"]),
  },
  {
    id: "the-gallerist",
    title: "The Gallerist",
    genre: ["Comedy","Drama"],
    rating: "R",
    duration: "1h 29m",
    synopsis: "Desperate to save her career, an opportunistic gallerist passes off a corpse as art at Art Basel Miami, drawing the attention of influencers and police.",
    gradient: "from-cyan-700 via-sky-800 to-slate-900",
    accent: "text-cyan-300 border-cyan-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/i6UlG5u8BTsbsSnjFvcoqy68gDH.jpg",
    trailerKey: "2ZW9QDB_PHA",
    showtimes: showtimesFor("the-gallerist", ["2D","2D","3D","2D"]),
  },
  {
    id: "project-hail-mary",
    title: "Project Hail Mary",
    genre: ["Science Fiction","Adventure"],
    rating: "PG-13",
    duration: "2h 37m",
    synopsis: "Science teacher Ryland Grace wakes up on a spaceship light years from home with no recollection of who he is or how he got there. As his memory returns, he begins to uncover his mission: solve the riddle of the mysterious substance causing the sun to die out. He must call on his scientific knowledge and unorthodox ideas to save everything on Earth from extinction.",
    gradient: "from-indigo-700 via-blue-800 to-slate-900",
    accent: "text-sky-300 border-sky-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/iOb2fjXLbpJgyQXe46n1WtGCnaa.jpg",
    showtimes: showtimesFor("project-hail-mary", ["IMAX","IMAX","3D","2D"]),
  },
  {
    id: "dune",
    title: "Dune",
    genre: ["Science Fiction","Adventure"],
    rating: "PG-13",
    duration: "2h 35m",
    synopsis: "Paul Atreides, a brilliant and gifted young man born into a great destiny beyond his understanding, must travel to the most dangerous planet in the universe to ensure the future of his family and his people. As malevolent forces explode into conflict over the planet's exclusive supply of the most precious resource in existence - a commodity capable of unlocking humanity's greatest potential - only those who can conquer their fear will survive.",
    gradient: "from-rose-800 via-red-900 to-neutral-950",
    accent: "text-rose-300 border-rose-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/v1tRXZ4JtD2Iv6fjkPvT4GiwslV.jpg",
    trailerKey: "n9xhJrPXop4",
    showtimes: showtimesFor("dune", ["2D","3D","2D","3D"]),
  },
  {
    id: "ghost-soldier",
    title: "Ghost Soldier",
    genre: ["Action","Thriller"],
    rating: "PG-13",
    duration: "1h 30m",
    synopsis: "Henry “Fitz” Fitzgerald has spent years living quietly off the grid, hiding from a past few people know anything about. But when a powerful foreign corporation moves into his hometown to seize his neighbors’ land for a massive payday, Fitz is forced to reveal who he really is: a former Special Forces soldier and advanced weapons developer. Armed with experimental technology, lethal combat skills, and an unwavering code of justice, Fitz wages a one-man war against an enemy that never saw him coming.",
    gradient: "from-fuchsia-700 via-purple-800 to-slate-900",
    accent: "text-fuchsia-300 border-fuchsia-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/8Y4oJ5iUs3hgPcDB3SIEmsNYjZk.jpg",
    trailerKey: "l0pTZqZWs-c",
    showtimes: showtimesFor("ghost-soldier", ["IMAX","3D","2D","IMAX"]),
  },
  {
    id: "hexed",
    title: "Hexed",
    genre: ["Animation","Adventure"],
    rating: "PG",
    duration: "1h 43m",
    synopsis: "An impulsive and unconventional teenage girl named Billie discovers secret magical abilities which, once unleashed, hurtle her into a spectacle-filled journey out of suburbia and into a vast witch realm called Hexe. Forced to team up with her cautious mother, Alice, they uncover family mysteries that could change the world of witches forever.",
    gradient: "from-amber-600 via-orange-700 to-stone-900",
    accent: "text-amber-300 border-amber-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/yykeYKbDBM9eUMJUucaaDo2mi1p.jpg",
    trailerKey: "KXO21xZdUaM",
    showtimes: showtimesFor("hexed", ["2D","2D","3D","2D"]),
  },
  {
    id: "steps",
    title: "Steps",
    genre: ["Animation","Family"],
    rating: "PG",
    duration: "1h 47m",
    synopsis: "After being blamed for disrupting the Royal Ball with a stolen magic wand, a misunderstood stepsister accidentally turns her sister into a frog and must team up with Cinderella and an unlikely ally to save the kingdom and rewrite their fairytale ending.",
    gradient: "from-emerald-700 via-teal-800 to-slate-900",
    accent: "text-emerald-300 border-emerald-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/jtfCcWZ3ZyKdgi0u7JVOxEOSSJP.jpg",
    trailerKey: "tNV4i3BqUGY",
    showtimes: showtimesFor("steps", ["IMAX","IMAX","3D","2D"]),
  },
  {
    id: "ramayana-rise-of-a-legend",
    title: "Ramayana: Rise of a Legend",
    genre: ["Action","Adventure"],
    rating: "PG-13",
    duration: "3h 15m",
    synopsis: "An ancient epic follows a young prince and princess whose marriage and subsequent exile mark the beginning of a legendary journey. Their story of love, duty and destiny sets the stage for greater challenges ahead.",
    gradient: "from-cyan-700 via-sky-800 to-slate-900",
    accent: "text-cyan-300 border-cyan-400/40",
    posterUrl: "https://image.tmdb.org/t/p/w500/cIVqxRhzCIJPTAE2RhH9rumvYKi.jpg",
    showtimes: showtimesFor("ramayana-rise-of-a-legend", ["2D","3D","2D","3D"]),
  },
];

export function getMovie(id: string): Movie | undefined {
  return MOVIES.find((m) => m.id === id);
}

export function getShowtime(movie: Movie, showtimeId: string) {
  return movie.showtimes.find((s) => s.id === showtimeId);
}
