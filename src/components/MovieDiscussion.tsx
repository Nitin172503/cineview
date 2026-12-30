"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { useToast } from "@/components/ui/ToastProvider";

interface Comment {
  id: string;
  userId: string;
  customerName: string;
  body: string;
  createdAt: string;
}

// Unlike reviews, posting here needs no past booking -- it's a general
// discussion thread anyone signed in can join, before or after watching.
export default function MovieDiscussion({ movieId }: { movieId: string }) {
  const { data: session } = authClient.useSession();
  const showToast = useToast();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);

  function load() {
    fetch(`/api/movies/${movieId}/comments`)
      .then((res) => res.json())
      .then((body) => setComments(body.comments));
  }

  useEffect(load, [movieId]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setPosting(true);
    try {
      const res = await fetch(`/api/movies/${movieId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text.trim() }),
      });
      if (res.ok) {
        setText("");
        load();
      } else {
        const body = await res.json().catch(() => ({}));
        showToast(body.error ?? "Couldn't post", "error");
      }
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(commentId: string) {
    await fetch(`/api/movies/${movieId}/comments`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId }),
    });
    load();
  }

  return (
    <div className="mt-10">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
        💬 Movie Club discussion
      </h2>

      {session?.user ? (
        <form onSubmit={handlePost} className="mt-3 flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Share a thought (no spoilers please!)"
            className="flex-1 rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={posting || !text.trim()}
            className="shrink-0 rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-60"
          >
            Post
          </button>
        </form>
      ) : (
        <p className="mt-3 text-sm text-zinc-500">Sign in to join the discussion.</p>
      )}

      {comments === null ? (
        <p className="mt-3 text-sm text-zinc-500">Loading…</p>
      ) : comments.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-600">
          No comments yet — start the conversation.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="border-t border-black/10 pt-3 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {c.customerName}
                </p>
                {session?.user?.id === c.userId && (
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    Delete
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
