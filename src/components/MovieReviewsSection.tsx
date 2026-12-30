"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import ReviewForm from "./ReviewForm";

interface Review {
  userId: string;
  customerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export default function MovieReviewsSection({ movieId }: { movieId: string }) {
  const { data: session } = authClient.useSession();
  const [reviews, setReviews] = useState<Review[] | null>(null);

  function refresh() {
    fetch(`/api/movies/${movieId}/reviews`)
      .then((res) => res.json())
      .then((body) => setReviews(body.reviews));
  }

  useEffect(refresh, [movieId]);

  const myReview = reviews?.find((r) => r.userId === session?.user?.id);

  return (
    <div className="mt-10">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Reviews</h2>

      {session?.user && !myReview && (
        <div className="mt-3">
          <ReviewForm movieId={movieId} onSaved={refresh} />
        </div>
      )}

      {reviews === null ? (
        <p className="mt-3 text-sm text-zinc-500">Loading…</p>
      ) : reviews.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-600">
          No reviews yet — be the first to rate it once you&apos;ve watched it.
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {reviews.map((r) => (
            <li key={r.userId} className="border-t border-black/10 pt-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {r.customerName}
                  <span
                    title="This reviewer has a confirmed booking for this movie"
                    className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"
                  >
                    ✓ Verified ticket
                  </span>
                </p>
                <span className="text-amber-400">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
              </div>
              {r.comment && (
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{r.comment}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
