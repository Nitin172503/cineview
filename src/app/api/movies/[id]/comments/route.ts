import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { listMovieComments, createMovieComment, deleteMovieComment } from "@/db/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: movieId } = await params;
  const comments = await listMovieComments(movieId);
  return NextResponse.json({ comments });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: movieId } = await params;
  const body = await request.json().catch(() => null);
  const text = typeof body?.body === "string" ? body.body.trim().slice(0, 500) : "";
  if (!text) {
    return NextResponse.json({ error: "Comment can't be empty" }, { status: 400 });
  }

  await createMovieComment({
    movieId,
    userId: session.user.id,
    customerName: session.user.name ?? "Guest",
    body: text,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const commentId: unknown = body?.commentId;
  if (typeof commentId !== "string") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  await deleteMovieComment(commentId, session.user.id);
  return NextResponse.json({ ok: true });
}
