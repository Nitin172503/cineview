import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import {
  getMovieReviews,
  upsertReview,
  NotEligibleToReviewError,
} from "@/db/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: movieId } = await params;
  const reviews = await getMovieReviews(movieId);
  const average =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : null;
  return NextResponse.json({ reviews, average, count: reviews.length });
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
  const rating = Number(body?.rating);
  const comment = typeof body?.comment === "string" ? body.comment.trim().slice(0, 500) : undefined;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "Rating must be 1-5" }, { status: 400 });
  }

  try {
    await upsertReview({
      userId: session.user.id,
      movieId,
      customerName: session.user.name ?? "Guest",
      rating,
      comment,
    });
  } catch (err) {
    if (err instanceof NotEligibleToReviewError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    throw err;
  }

  return NextResponse.json({ ok: true });
}
