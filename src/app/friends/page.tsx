"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { useToast } from "@/components/ui/ToastProvider";
import { Movie } from "@/lib/types";
import MoviePoster from "@/components/MoviePoster";

interface PersonEntry {
  userId: string;
  createdAt?: string;
  info: { name: string; email: string };
}

interface FriendsResponse {
  friends: PersonEntry[];
  incoming: PersonEntry[];
  outgoing: PersonEntry[];
}

export default function FriendsPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const showToast = useToast();
  const [data, setData] = useState<FriendsResponse | null>(null);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [openWatchlist, setOpenWatchlist] = useState<string | null>(null);
  const [watchlists, setWatchlists] = useState<Record<string, Movie[]>>({});

  function load() {
    fetch("/api/friends")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => body && setData(body));
  }

  useEffect(() => {
    if (!session?.user) return;
    load();
  }, [session]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(body.error ?? "Couldn't send request", "error");
        return;
      }
      showToast("Friend request sent");
      setEmail("");
      load();
    } finally {
      setSending(false);
    }
  }

  async function handleRespond(requesterId: string, accept: boolean) {
    await fetch("/api/friends", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requesterId, accept }),
    });
    showToast(accept ? "Friend added" : "Request declined");
    load();
  }

  async function handleRemove(friendId: string) {
    await fetch("/api/friends", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ friendId }),
    });
    showToast("Friend removed");
    load();
  }

  async function toggleWatchlist(friendId: string) {
    if (openWatchlist === friendId) {
      setOpenWatchlist(null);
      return;
    }
    setOpenWatchlist(friendId);
    if (!watchlists[friendId]) {
      const res = await fetch(`/api/friends/${friendId}/watchlist`);
      if (res.ok) {
        const body = await res.json();
        setWatchlists((prev) => ({ ...prev, [friendId]: body.movies }));
      }
    }
  }

  if (!sessionPending && !session?.user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-zinc-600 dark:text-zinc-400">Sign in to connect with friends.</p>
        <Link
          href="/auth/sign-in?redirectTo=/friends"
          className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (sessionPending || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="h-7 w-32 animate-pulse rounded bg-zinc-200 dark:bg-neutral-800" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Friends</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Connect with friends to see what they&apos;re adding to their watchlist.
      </p>

      <form onSubmit={handleSend} className="mt-6 flex gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="friend@example.com"
          className="flex-1 rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
        />
        <button
          type="submit"
          disabled={sending}
          className="shrink-0 rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-60"
        >
          {sending ? "Sending…" : "Add friend"}
        </button>
      </form>

      {data.incoming.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Friend requests
          </h2>
          <ul className="mt-3 space-y-2">
            {data.incoming.map((p) => (
              <li
                key={p.userId}
                className="flex items-center justify-between rounded-lg border border-black/10 px-4 py-2.5 dark:border-white/10"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {p.info.name}
                  </p>
                  <p className="truncate text-xs text-zinc-500">{p.info.email}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => handleRespond(p.userId, true)}
                    className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(p.userId, false)}
                    className="rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-black/30 dark:border-white/10 dark:text-zinc-300"
                  >
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Your friends {data.friends.length > 0 && `(${data.friends.length})`}
        </h2>
        {data.friends.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-600">
            No friends yet — add one by email above.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.friends.map((f) => (
              <li
                key={f.userId}
                className="rounded-lg border border-black/10 dark:border-white/10"
              >
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {f.info.name}
                    </p>
                    <p className="truncate text-xs text-zinc-500">{f.info.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleWatchlist(f.userId)}
                      className="text-xs font-medium text-rose-500 hover:underline"
                    >
                      {openWatchlist === f.userId ? "Hide list" : "Watchlist"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(f.userId)}
                      className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {openWatchlist === f.userId && (
                  <div className="border-t border-black/10 p-3 dark:border-white/10">
                    {!watchlists[f.userId] ? (
                      <p className="text-xs text-zinc-500">Loading…</p>
                    ) : watchlists[f.userId].length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-600">
                        {f.info.name} hasn&apos;t saved anything yet.
                      </p>
                    ) : (
                      <div className="flex gap-3 overflow-x-auto pb-1">
                        {watchlists[f.userId].map((movie) => (
                          <Link key={movie.id} href={`/movie/${movie.id}`} className="w-20 shrink-0">
                            <MoviePoster movie={movie} className="ring-1 ring-black/10 dark:ring-white/10" />
                            <p className="mt-1 truncate text-[11px] text-zinc-700 dark:text-zinc-300">
                              {movie.title}
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {data.outgoing.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Sent requests
          </h2>
          <ul className="mt-3 space-y-1">
            {data.outgoing.map((p) => (
              <li key={p.userId} className="text-sm text-zinc-500 dark:text-zinc-600">
                {p.info.email} — waiting for a response
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
