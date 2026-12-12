import { Movie } from "./types";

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
    showtimes: showtimesFor("the-gallerist", ["2D","2D","3D","2D"]),
  },
];

export function getMovie(id: string): Movie | undefined {
  return MOVIES.find((m) => m.id === id);
}

export function getShowtime(movie: Movie, showtimeId: string) {
  return movie.showtimes.find((s) => s.id === showtimeId);
}
