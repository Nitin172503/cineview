"use client";

import { useEffect, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { useToast } from "@/components/ui/ToastProvider";

interface PromoCode {
  code: string;
  type: "percent" | "flat";
  value: number;
  active: boolean;
  maxUses: number | null;
  usesCount: number;
  expiresAt: string | null;
}

export default function AdminPromoCodesPage() {
  const confirm = useConfirm();
  const showToast = useToast();
  const [codes, setCodes] = useState<PromoCode[] | null>(null);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "flat">("percent");
  const [value, setValue] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    fetch("/api/admin/promo-codes")
      .then((res) => res.json())
      .then((body) => setCodes(body.codes));
  }

  useEffect(refresh, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/admin/promo-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, type, value: Number(value), maxUses, expiresAt }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      const message = body.error ?? "Failed to add promo code";
      setError(message);
      showToast(message, "error");
      return;
    }
    setCode("");
    setValue("");
    setMaxUses("");
    setExpiresAt("");
    showToast("Promo code added");
    refresh();
  }

  async function handleToggle(c: PromoCode) {
    const res = await fetch(`/api/admin/promo-codes/${c.code}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !c.active }),
    });
    if (!res.ok) {
      showToast("Failed to update promo code", "error");
      return;
    }
    refresh();
  }

  async function handleDelete(c: PromoCode) {
    const ok = await confirm({
      title: `Delete ${c.code}?`,
      description: "This code will stop working immediately.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/promo-codes/${c.code}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Failed to delete promo code", "error");
      return;
    }
    showToast("Promo code deleted");
    refresh();
  }

  return (
    <div className="max-w-2xl">
      <h2 className="mb-6 text-lg font-semibold text-zinc-900 dark:text-zinc-100">Promo codes</h2>

      {codes === null ? (
        <p className="text-sm text-zinc-500">Loading…</p>
      ) : codes.length === 0 ? (
        <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-600">No promo codes yet.</p>
      ) : (
        <ul className="mb-6 divide-y divide-black/5 rounded-xl border border-black/10 dark:divide-white/5 dark:border-white/10">
          {codes.map((c) => (
            <li key={c.code} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">
                  {c.code}{" "}
                  <span className="font-normal text-zinc-500">
                    · {c.type === "percent" ? `${c.value}% off` : `$${c.value} off`}
                  </span>
                </p>
                <p className="text-xs text-zinc-500">
                  {c.usesCount} used{c.maxUses != null && ` / ${c.maxUses} max`}
                  {c.expiresAt && ` · expires ${new Date(c.expiresAt).toLocaleDateString()}`}
                  {!c.active && " · inactive"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleToggle(c)}
                  className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  {c.active ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  className="text-sm text-rose-500 hover:text-rose-400 dark:text-rose-400 dark:hover:text-rose-300"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="space-y-4 rounded-xl border border-black/10 p-5 dark:border-white/10">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Add promo code
        </h3>
        <Field label="Code">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
            placeholder="SAVE10"
            className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm uppercase text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Type">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "percent" | "flat")}
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            >
              <option value="percent">Percent off</option>
              <option value="flat">Flat $ off</option>
            </select>
          </Field>
          <Field label={type === "percent" ? "Percent" : "Dollars"}>
            <input
              type="number"
              min="1"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Max uses (optional)">
            <input
              type="number"
              min="1"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-950 dark:text-zinc-100"
            />
          </Field>
          <Field label="Expires (optional)">
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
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
          {saving ? "Adding…" : "Add promo code"}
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
