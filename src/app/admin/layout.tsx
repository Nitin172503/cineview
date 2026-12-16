import { redirect } from "next/navigation";
import Link from "next/link";
import { getAdminSession } from "@/lib/auth/admin-session";

// The whole admin section depends on the signed-in user's session, so
// there's no static shell worth prerendering ahead of it.
export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/");

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <p className="text-sm text-zinc-500">Admin</p>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">CineView Admin</h1>
      </div>
      <nav className="mb-8 flex gap-6 border-b border-black/10 text-sm text-zinc-600 dark:border-white/10 dark:text-zinc-400">
        <Link href="/admin" className="border-b-2 border-transparent pb-3 hover:text-zinc-900 dark:hover:text-white">
          Dashboard
        </Link>
        <Link href="/admin/movies" className="border-b-2 border-transparent pb-3 hover:text-zinc-900 dark:hover:text-white">
          Movies
        </Link>
        <Link href="/admin/bookings" className="border-b-2 border-transparent pb-3 hover:text-zinc-900 dark:hover:text-white">
          Bookings
        </Link>
        <Link href="/admin/theaters" className="border-b-2 border-transparent pb-3 hover:text-zinc-900 dark:hover:text-white">
          Theaters
        </Link>
        <Link href="/admin/promo-codes" className="border-b-2 border-transparent pb-3 hover:text-zinc-900 dark:hover:text-white">
          Promo codes
        </Link>
      </nav>
      {children}
    </div>
  );
}
