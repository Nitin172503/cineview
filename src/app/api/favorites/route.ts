import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { listFavoriteMovies, listFavoriteMovieIds } from "@/db/queries";

export async function GET(request: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ movieIds: [], movies: [] });
  }
  const url = new URL(request.url);
  if (url.searchParams.get("idsOnly") === "1") {
    const movieIds = await listFavoriteMovieIds(session.user.id);
    return NextResponse.json({ movieIds });
  }
  const movies = await listFavoriteMovies(session.user.id);
  return NextResponse.json({ movies });
}
