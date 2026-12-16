"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}

function SignUpForm() {
  const router = useRouter();
  const redirectTo = useSearchParams().get("redirectTo") || "/";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await authClient.signUp.email({
      email: email.trim(),
      password,
      name: name.trim(),
    });
    if (error) {
      setError(
        error.status === 422 || error.code === "USER_ALREADY_EXISTS"
          ? "An account with that email already exists."
          : (error.message ?? "Couldn't create your account — please try again."),
      );
      setLoading(false);
      return;
    }
    router.push(redirectTo.startsWith("/") ? redirectTo : "/");
  }

  const signInHref =
    redirectTo !== "/"
      ? `/auth/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`
      : "/auth/sign-in";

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
          <div className="relative mt-1">
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-black/10 bg-zinc-100 px-3 py-2 pr-16 text-sm text-zinc-900 outline-none focus:border-rose-400 dark:border-white/10 dark:bg-neutral-900 dark:text-zinc-100"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-600">
            At least 8 characters.
          </span>
        </label>
        <label className="text-sm text-zinc-600 dark:text-zinc-400">
          Confirm password
          <input
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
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
        <Link href={signInHref} className="text-rose-400 hover:text-rose-300">
          Sign in
        </Link>
      </p>
    </div>
  );
}
