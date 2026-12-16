import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { joinMovieNotify, isOnMovieNotify } from "@/db/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ subscribed: false });
  }
  const { id: movieId } = await params;
  const subscribed = await isOnMovieNotify(movieId, session.user.id);
  return NextResponse.json({ subscribed });
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: movieId } = await params;
  await joinMovieNotify(movieId, session.user.id);
  return NextResponse.json({ ok: true });
}
