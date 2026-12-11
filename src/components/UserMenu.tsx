"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function UserMenu() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <div className="h-8 w-16 animate-pulse rounded-md bg-neutral-800" />;
  }

  if (!session?.user) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <Link href="/auth/sign-in" className="text-zinc-300 hover:text-white">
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
      <span className="hidden text-zinc-300 sm:inline">
        {session.user.name}
      </span>
      <button
        type="button"
        onClick={async () => {
          await authClient.signOut();
          router.push("/");
          router.refresh();
        }}
        className="rounded-md border border-white/10 px-3 py-1.5 text-zinc-300 hover:border-white/30 hover:text-white"
      >
        Sign out
      </button>
    </div>
  );
}
