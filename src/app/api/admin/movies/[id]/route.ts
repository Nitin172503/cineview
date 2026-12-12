import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import {
  getMovieById,
  updateMovie,
  deleteMovie,
  HasBookingsError,
  MovieInput,
} from "@/db/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const movie = await getMovieById(id);
  if (!movie) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }
  return NextResponse.json({ movie });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await getMovieById(id);
  if (!existing) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const input: MovieInput = {
    title,
    genre: Array.isArray(body.genre) ? body.genre : existing.genre,
    rating: typeof body.rating === "string" && body.rating ? body.rating : existing.rating,
    duration: typeof body.duration === "string" && body.duration ? body.duration : existing.duration,
    synopsis: typeof body.synopsis === "string" ? body.synopsis : existing.synopsis,
    gradient: existing.gradient,
    accent: existing.accent,
    posterUrl: typeof body.posterUrl === "string" ? body.posterUrl || undefined : existing.posterUrl,
  };

  await updateMovie(id, input);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    await deleteMovie(id);
  } catch (err) {
    if (err instanceof HasBookingsError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
  return NextResponse.json({ ok: true });
}
