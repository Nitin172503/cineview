"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await authClient.signUp.email({ email, password, name });
    if (error) {
      setError(error.message ?? "Could not create account");
      setLoading(false);
      return;
    }
    router.push("/");
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col px-4 py-20 sm:px-6">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">Create an account</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Sign up to start booking tickets.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <label className="text-sm text-zinc-600 dark:text-zinc-400">
          Name
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
          />
        </label>
        <label className="text-sm text-zinc-600 dark:text-zinc-400">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
          />
        </label>
        <label className="text-sm text-zinc-600 dark:text-zinc-400">
          Password
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
          />
        </label>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="mt-2 rounded-lg bg-rose-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-wait disabled:bg-rose-700"
        >
          {loading ? "Creating account…" : "Sign up"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        Already have an account?{" "}
        <Link href="/auth/sign-in" className="text-rose-400 hover:text-rose-300">
          Sign in
        </Link>
      </p>
    </div>
  );
}
