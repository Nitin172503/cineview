"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function UserMenu() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <div className="h-8 w-16 animate-pulse rounded-md bg-zinc-200 dark:bg-neutral-800" />;
  }

  if (!session?.user) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <Link href="/auth/sign-in" className="text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white">
          Sign in
        </Link>
        <Link
          href="/auth/sign-up"
          className="rounded-md bg-rose-500 px-3 py-1.5 font-medium text-white hover:bg-rose-400"
        >
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-zinc-600 sm:inline dark:text-zinc-300">
        {session.user.name}
      </span>
      <button
        type="button"
        onClick={async () => {
          await authClient.signOut();
          router.push("/");
          router.refresh();
        }}
        className="rounded-md border border-black/10 px-3 py-1.5 text-zinc-600 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30 dark:hover:text-white"
      >
        Sign out
      </button>
    </div>
  );
}
