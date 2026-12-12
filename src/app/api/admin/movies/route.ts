import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import { listMovies, createMovie, MovieInput } from "@/db/queries";

// Deterministic so the same title always gets the same look, without the
// admin having to pick Tailwind classes by hand.
const STYLES: Array<{ gradient: string; accent: string }> = [
  { gradient: "from-indigo-700 via-blue-800 to-slate-900", accent: "text-sky-300 border-sky-400/40" },
  { gradient: "from-rose-800 via-red-900 to-neutral-950", accent: "text-rose-300 border-rose-400/40" },
  { gradient: "from-fuchsia-700 via-purple-800 to-slate-900", accent: "text-fuchsia-300 border-fuchsia-400/40" },
  { gradient: "from-amber-600 via-orange-700 to-stone-900", accent: "text-amber-300 border-amber-400/40" },
  { gradient: "from-emerald-700 via-teal-800 to-slate-900", accent: "text-emerald-300 border-emerald-400/40" },
  { gradient: "from-cyan-700 via-sky-800 to-slate-900", accent: "text-cyan-300 border-cyan-400/40" },
];

function pickStyle(seed: string) {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return STYLES[hash % STYLES.length];
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const movies = await listMovies();
  return NextResponse.json({ movies });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const style = pickStyle(title);
  const input: MovieInput = {
    title,
    genre: Array.isArray(body.genre) ? body.genre : [],
    rating: typeof body.rating === "string" && body.rating ? body.rating : "NR",
    duration: typeof body.duration === "string" && body.duration ? body.duration : "N/A",
    synopsis: typeof body.synopsis === "string" ? body.synopsis : "",
    gradient: style.gradient,
    accent: style.accent,
    posterUrl: typeof body.posterUrl === "string" && body.posterUrl ? body.posterUrl : undefined,
  };

  const id = await createMovie(input);
  return NextResponse.json({ id });
}
