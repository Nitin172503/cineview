"use client";

import { useEffect, useState } from "react";
import { Theater } from "@/lib/types";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminTheatersPage() {
  const confirm = useConfirm();
  const showToast = useToast();
  const [theaters, setTheaters] = useState<Theater[] | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    fetch("/api/admin/theaters")
      .then((res) => res.json())
      .then((body) => setTheaters(body.theaters));
  }

  useEffect(refresh, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/theaters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, city, address }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      const message = body.error ?? "Failed to add theater";
      setError(message);
      showToast(message, "error");
      return;
    }
    setName("");
    setCity("");
    setAddress("");
    showToast("Theater added");
    refresh();
  }

  async function handleDelete(id: string, theaterName: string) {
    const ok = await confirm({
      title: `Delete ${theaterName}?`,
      description: "Showtimes at this theater will no longer show a theater name.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/theaters/${id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Failed to delete theater", "error");
      return;
    }
    showToast("Theater deleted");
    refresh();
  }

  return (
    <div className="max-w-2xl">
      <h2 className="mb-6 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Theaters</h2>

      {theaters === null ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : theaters.length === 0 ? (
        <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-600">No theaters yet.</p>
      ) : (
        <ul className="mb-6 divide-y divide-black/5 rounded-xl border border-black/10 dark:divide-white/5 dark:border-white/10">
          {theaters.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{t.name}</p>
                <p className="text-xs text-zinc-500">
                  {t.city} · {t.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(t.id, t.name)}
                className="text-sm text-rose-500 hover:text-rose-400 dark:text-rose-400 dark:hover:text-rose-300"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="space-y-4 rounded-xl border border-black/10 p-5 dark:border-white/10">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Add theater
        </h3>
        <Field label="Name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Downtown CineView"
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="City">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Address">
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
        </div>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:cursor-wait disabled:bg-rose-700"
        >
          {saving ? "Adding…" : "Add theater"}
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
