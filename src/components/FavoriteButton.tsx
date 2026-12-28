"use client";

import { authClient } from "@/lib/auth/client";
import { useToast } from "@/components/ui/ToastProvider";

export default function FavoriteButton({
  movieId,
  favorited,
  onToggle,
  variant = "overlay",
}: {
  movieId: string;
  favorited: boolean;
  onToggle: (movieId: string, favorited: boolean) => void;
  variant?: "overlay" | "inline";
}) {
  const { data: session } = authClient.useSession();
  const showToast = useToast();

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!session?.user) {
      showToast("Sign in to save movies to your list", "error");
      return;
    }
    // Optimistic -- flip immediately, revert only if the request fails.
    onToggle(movieId, !favorited);
    try {
      const res = await fetch(`/api/favorites/${movieId}`, { method: "POST" });
      if (!res.ok) {
        onToggle(movieId, favorited);
        showToast("Couldn't update your list", "error");
        return;
      }
      const body = await res.json();
      onToggle(movieId, body.favorited);
    } catch {
      onToggle(movieId, favorited);
      showToast("Couldn't update your list", "error");
    }
  }

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
          favorited
            ? "border-rose-400/60 bg-rose-500/10 text-rose-500 dark:text-rose-300"
            : "border-black/10 text-zinc-600 hover:border-black/30 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30"
        }`}
      >
        <HeartIcon filled={favorited} className="h-4 w-4" />
        {favorited ? "In your list" : "Add to list"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={favorited ? "Remove from list" : "Add to list"}
      className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition-transform hover:scale-110"
    >
      <HeartIcon filled={favorited} className="h-3.5 w-3.5" />
    </button>
  );
}

function HeartIcon({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      className={`${className} ${filled ? "text-rose-500" : ""}`}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 21s-7.5-4.6-10-9.3C.4 8.1 2.1 4.5 5.6 4c2-.3 3.9.6 5 2.2l1.4 1.9 1.4-1.9c1.1-1.6 3-2.5 5-2.2 3.5.5 5.2 4.1 3.6 7.7C19.5 16.4 12 21 12 21z"
      />
    </svg>
  );
}
