"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useToast } from "@/components/ui/ToastProvider";

export default function NewMoviePage() {
  const router = useRouter();
  const showToast = useToast();
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [rating, setRating] = useState("PG-13");
  const [duration, setDuration] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/movies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        genre: genre.split(",").map((g) => g.trim()).filter(Boolean),
        rating,
        duration,
        synopsis,
        posterUrl,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = body.error ?? "Failed to create movie";
      setError(message);
      showToast(message, "error");
      setSaving(false);
      return;
    }
    showToast("Movie created");
    router.push(`/admin/movies/${body.id}`);
  }

  return (
    <div className="max-w-xl">
      <Link href="/admin/movies" className="text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300">
        ← Back to movies
      </Link>
      <h2 className="mb-6 mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Add movie</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>
        <Field label="Genres (comma-separated)">
          <input
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            placeholder="Action, Adventure"
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Rating">
            <input
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              placeholder="PG-13"
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Duration">
            <input
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="2h 15m"
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
        </div>
        <Field label="Synopsis">
          <textarea
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>
        <Field label="Poster URL (optional)">
          <input
            value={posterUrl}
            onChange={(e) => setPosterUrl(e.target.value)}
            placeholder="https://image.tmdb.org/t/p/w500/..."
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>

        {error && <p className="text-sm text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:cursor-wait disabled:bg-rose-700"
        >
          {saving ? "Creating…" : "Create movie"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm text-zinc-600 dark:text-zinc-400">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}
