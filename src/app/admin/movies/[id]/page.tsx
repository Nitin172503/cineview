"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Movie, Theater } from "@/lib/types";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { useToast } from "@/components/ui/ToastProvider";

const FORMATS = ["2D", "3D", "IMAX"] as const;

export default function EditMoviePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const showToast = useToast();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [rating, setRating] = useState("");
  const [duration, setDuration] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [stDate, setStDate] = useState("");
  const [stTime, setStTime] = useState("");
  const [stFormat, setStFormat] = useState<(typeof FORMATS)[number]>("2D");
  const [stHall, setStHall] = useState("Hall 1");
  const [stTheaterId, setStTheaterId] = useState("");
  const [theaters, setTheaters] = useState<Theater[]>([]);
  const [addingShowtime, setAddingShowtime] = useState(false);
  const [showtimeError, setShowtimeError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/admin/movies/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          setNotFoundError(true);
          return;
        }
        const body = await res.json();
        const m: Movie = body.movie;
        setMovie(m);
        setTitle(m.title);
        setGenre(m.genre.join(", "));
        setRating(m.rating);
        setDuration(m.duration);
        setSynopsis(m.synopsis);
        setPosterUrl(m.posterUrl ?? "");
      })
      .finally(() => setLoading(false));
    fetch("/api/theaters")
      .then((res) => res.json())
      .then((body) => {
        setTheaters(body.theaters);
        if (body.theaters[0]) setStTheaterId((prev) => prev || body.theaters[0].id);
      });
  }, [id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    const res = await fetch(`/api/admin/movies/${id}`, {
      method: "PATCH",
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
    setSaving(false);
    if (!res.ok) {
      const message = body.error ?? "Failed to save";
      setSaveError(message);
      showToast(message, "error");
      return;
    }
    showToast("Changes saved");
    router.refresh();
  }

  async function handleAddShowtime(e: React.FormEvent) {
    e.preventDefault();
    setAddingShowtime(true);
    setShowtimeError(null);
    const res = await fetch(`/api/admin/movies/${id}/showtimes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: stDate,
        time: stTime,
        format: stFormat,
        hall: stHall,
        theaterId: stTheaterId || null,
      }),
    });
    const body = await res.json().catch(() => ({}));
    setAddingShowtime(false);
    if (!res.ok) {
      const message = body.error ?? "Failed to add showtime";
      setShowtimeError(message);
      showToast(message, "error");
      return;
    }
    setStDate("");
    setStTime("");
    showToast("Showtime added");
    // Re-fetch the movie so the new showtime shows up in the list below.
    const refreshed = await fetch(`/api/admin/movies/${id}`).then((r) => r.json());
    setMovie(refreshed.movie);
  }

  async function handleDeleteShowtime(showtimeId: string) {
    const ok = await confirm({
      title: "Delete this showtime?",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/showtimes/${showtimeId}`, { method: "DELETE" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(body.error ?? "Failed to delete showtime", "error");
      return;
    }
    showToast("Showtime deleted");
    const refreshed = await fetch(`/api/admin/movies/${id}`).then((r) => r.json());
    setMovie(refreshed.movie);
  }

  if (loading) {
    return <p className="text-sm text-zinc-500">Loading…</p>;
  }
  if (notFoundError || !movie) {
    return <p className="text-sm text-rose-400">Movie not found.</p>;
  }

  return (
    <div className="max-w-2xl">
      <Link href="/admin/movies" className="text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300">
        ← Back to movies
      </Link>
      <h2 className="mb-6 mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Edit movie</h2>

      <form onSubmit={handleSave} className="space-y-4">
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
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Rating">
            <input
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Duration">
            <input
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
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
        <Field label="Poster URL">
          <input
            value={posterUrl}
            onChange={(e) => setPosterUrl(e.target.value)}
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>

        {saveError && <p className="text-sm text-rose-400">{saveError}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:cursor-wait disabled:bg-rose-700"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>

      <section className="mt-10">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Showtimes
        </h3>

        {movie.showtimes.length === 0 ? (
          <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-600">No showtimes yet.</p>
        ) : (
          <ul className="mb-4 divide-y divide-black/5 rounded-xl border border-black/10 dark:divide-white/5 dark:border-white/10">
            {movie.showtimes
              .slice()
              .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
              .map((s) => (
                <li key={s.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-zinc-800 dark:text-zinc-200">
                    {s.date} · {s.time} · {s.format} · {s.hall}
                    {s.theater && <span className="text-zinc-500"> · {s.theater.name}</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteShowtime(s.id)}
                    className="text-rose-500 hover:text-rose-400 dark:text-rose-400 dark:hover:text-rose-300"
                  >
                    Delete
                  </button>
                </li>
              ))}
          </ul>
        )}

        <form onSubmit={handleAddShowtime} className="flex flex-wrap items-end gap-3">
          <Field label="Date">
            <input
              type="date"
              value={stDate}
              onChange={(e) => setStDate(e.target.value)}
              required
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Time">
            <input
              type="time"
              value={stTime}
              onChange={(e) => setStTime(e.target.value)}
              required
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Format">
            <select
              value={stFormat}
              onChange={(e) => setStFormat(e.target.value as (typeof FORMATS)[number])}
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            >
              {FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Hall">
            <input
              value={stHall}
              onChange={(e) => setStHall(e.target.value)}
              required
              className="w-24 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Theater">
            <select
              value={stTheaterId}
              onChange={(e) => setStTheaterId(e.target.value)}
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            >
              <option value="">— None —</option>
              {theaters.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="submit"
            disabled={addingShowtime}
            className="rounded-lg border border-black/10 px-3 py-2 text-sm font-medium text-zinc-800 hover:border-black/30 disabled:opacity-50 dark:border-white/10 dark:text-zinc-200 dark:hover:border-white/30"
          >
            {addingShowtime ? "Adding…" : "Add showtime"}
          </button>
        </form>
        {showtimeError && <p className="mt-2 text-sm text-rose-400">{showtimeError}</p>}
      </section>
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
