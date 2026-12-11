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

export const MOVIES: Movie[] = [
  {
    id: "nova-drift",
    title: "Nova Drift",
    genre: ["Sci-Fi", "Action"],
    rating: "UA",
    duration: "2h 18m",
    synopsis:
      "A salvage crew stumbles on a derelict ship adrift between galaxies, carrying a cargo that rewrites the rules of gravity itself.",
    gradient: "from-indigo-700 via-blue-800 to-slate-900",
    accent: "text-sky-300 border-sky-400/40",
    showtimes: showtimesFor("nova", ["IMAX", "3D", "2D", "IMAX"]),
  },
  {
    id: "ember-hollow",
    title: "Ember Hollow",
    genre: ["Thriller", "Mystery"],
    rating: "A",
    duration: "1h 54m",
    synopsis:
      "A detective returns to her hometown to investigate a disappearance that mirrors a case she buried fifteen years ago.",
    gradient: "from-rose-800 via-red-900 to-neutral-950",
    accent: "text-rose-300 border-rose-400/40",
    showtimes: showtimesFor("ember", ["2D", "2D", "3D", "2D"]),
  },
  {
    id: "paper-cranes",
    title: "Paper Cranes",
    genre: ["Drama", "Romance"],
    rating: "U",
    duration: "2h 05m",
    synopsis:
      "Two strangers exchange letters through a library book for a year before deciding whether to finally meet.",
    gradient: "from-fuchsia-700 via-purple-800 to-slate-900",
    accent: "text-fuchsia-300 border-fuchsia-400/40",
    showtimes: showtimesFor("paper", ["2D", "2D", "2D", "2D"]),
  },
  {
    id: "iron-canopy",
    title: "Iron Canopy",
    genre: ["Action", "Adventure"],
    rating: "UA",
    duration: "2h 32m",
    synopsis:
      "A retired stunt pilot is pulled back into the sky to outrun a storm, a cartel, and her own reputation.",
    gradient: "from-amber-600 via-orange-700 to-stone-900",
    accent: "text-amber-300 border-amber-400/40",
    showtimes: showtimesFor("iron", ["IMAX", "IMAX", "3D", "2D"]),
  },
  {
    id: "the-last-encore",
    title: "The Last Encore",
    genre: ["Musical", "Drama"],
    rating: "U",
    duration: "2h 10m",
    synopsis:
      "A fading rock band gets one final tour to make peace with each other before the lights go down for good.",
    gradient: "from-emerald-700 via-teal-800 to-slate-900",
    accent: "text-emerald-300 border-emerald-400/40",
    showtimes: showtimesFor("encore", ["2D", "3D", "2D", "2D"]),
  },
  {
    id: "quiet-static",
    title: "Quiet Static",
    genre: ["Horror", "Thriller"],
    rating: "A",
    duration: "1h 42m",
    synopsis:
      "A late-night radio host starts receiving calls from a number that was disconnected thirty years ago.",
    gradient: "from-slate-800 via-zinc-900 to-black",
    accent: "text-zinc-300 border-zinc-400/40",
    showtimes: showtimesFor("static", ["2D", "3D", "3D", "2D"]),
  },
];

export function getMovie(id: string): Movie | undefined {
  return MOVIES.find((m) => m.id === id);
}

export function getShowtime(movie: Movie, showtimeId: string) {
  return movie.showtimes.find((s) => s.id === showtimeId);
}
