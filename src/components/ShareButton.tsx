"use client";

import { useToast } from "@/components/ui/ToastProvider";

export default function ShareButton({
  title,
  text,
  url,
  className,
}: {
  title: string;
  text: string;
  url: string;
  className?: string;
}) {
  const showToast = useToast();

  async function handleShare() {
    // `url` may be given as a relative path -- resolve it against the
    // current origin so both server- and client-rendered callers can pass
    // either form.
    const absoluteUrl =
      typeof window !== "undefined" ? new URL(url, window.location.origin).toString() : url;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url: absoluteUrl });
      } catch {
        // User cancelled the share sheet -- not an error worth surfacing.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      showToast("Link copied to clipboard");
    } catch {
      showToast("Couldn't copy the link");
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={
        className ??
        "inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
      }
    >
      ↗ Share
    </button>
  );
}
