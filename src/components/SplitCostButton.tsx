"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";

// A lightweight "split the cost" helper: no payment moves through CineView
// at all, it just computes each person's share and drafts a message the
// payer can send friends to settle up themselves.
export default function SplitCostButton({
  movieTitle,
  totalPrice,
}: {
  movieTitle: string;
  totalPrice: number;
}) {
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [ways, setWays] = useState(2);

  const perPerson = Math.ceil((totalPrice / Math.max(ways, 1)) * 100) / 100;
  const message = `I paid $${totalPrice} for ${movieTitle} on CineView. Split ${ways} ways, that's $${perPerson.toFixed(2)} each — mind sending your share over?`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      showToast("Message copied — paste it to your group chat");
    } catch {
      showToast("Couldn't copy the message", "error");
    }
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "Split the cost", text: message });
        return;
      } catch {
        return;
      }
    }
    handleCopy();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
      >
        ➗ Split the cost
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            className="absolute left-1/2 top-full z-50 mt-2 w-72 -translate-x-1/2 rounded-xl border border-black/10 bg-white p-4 text-left shadow-xl dark:border-white/10 dark:bg-neutral-900"
          >
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Split ${totalPrice} between how many people?
            </p>
            <div className="mt-3 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setWays((w) => Math.max(2, w - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 text-zinc-600 hover:border-black/30 dark:border-white/10 dark:text-zinc-300"
              >
                −
              </button>
              <span className="w-8 text-center text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {ways}
              </span>
              <button
                type="button"
                onClick={() => setWays((w) => Math.min(20, w + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 text-zinc-600 hover:border-black/30 dark:border-white/10 dark:text-zinc-300"
              >
                +
              </button>
            </div>
            <p className="mt-3 text-center text-sm text-zinc-600 dark:text-zinc-400">
              Each person owes{" "}
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                ${perPerson.toFixed(2)}
              </span>
            </p>
            <p className="mt-1 text-center text-[11px] text-zinc-500 dark:text-zinc-600">
              No money moves through CineView — settle up with your friends directly.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 rounded-lg border border-black/10 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
              >
                Copy message
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 rounded-lg bg-rose-500 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Share
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
