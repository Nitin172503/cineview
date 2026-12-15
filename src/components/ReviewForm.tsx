"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";

export default function ReviewForm({
  movieId,
  onSaved,
  compact,
}: {
  movieId: string;
  onSaved?: () => void;
  compact?: boolean;
}) {
  const showToast = useToast();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [open, setOpen] = useState(!compact);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (rating === 0) {
      setError("Pick a star rating first");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/movies/${movieId}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, comment }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(body.error ?? "Could not save your review");
      return;
    }
    showToast("Thanks for rating it!");
    setOpen(false);
    onSaved?.();
  }

  if (compact && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-medium text-rose-500 hover:text-rose-400 dark:text-rose-400 dark:hover:text-rose-300"
      >
        Rate this movie
      </button>
    );
  }

  return (
    <div className={compact ? "mt-3 rounded-lg border border-black/10 p-3 dark:border-white/10" : ""}>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            onMouseEnter={() => setHoverRating(n)}
            onMouseLeave={() => setHoverRating(0)}
            className="text-xl leading-none"
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
          >
            <span
              className={
                n <= (hoverRating || rating)
                  ? "text-amber-400"
                  : "text-zinc-300 dark:text-neutral-700"
              }
            >
              ★
            </span>
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Optional comment…"
        rows={2}
        className="mt-2 w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
      />
      {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 disabled:cursor-wait disabled:bg-rose-700"
        >
          {saving ? "Saving…" : "Submit review"}
        </button>
        {compact && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
