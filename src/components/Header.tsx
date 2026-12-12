import Link from "next/link";
import UserMenu from "@/components/UserMenu";
import MobileNavMenu from "@/components/MobileNavMenu";
import AdminNavLink from "@/components/AdminNavLink";

export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-neutral-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-to-br from-rose-500 to-amber-400 text-sm font-black text-neutral-950">
            CV
          </span>
          <span className="text-lg font-semibold tracking-tight text-zinc-50">
            CineView
          </span>
        </Link>
        <div className="flex items-center gap-6">
          <nav className="hidden items-center gap-6 text-sm text-zinc-300 sm:flex">
            <Link href="/" className="hover:text-white">
              Now Showing
            </Link>
            <Link href="/bookings" className="hover:text-white">
              My Bookings
            </Link>
            <Link href="/offers" className="hover:text-white">
              Offers
            </Link>
            <AdminNavLink className="hover:text-white" />
          </nav>
          <MobileNavMenu />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
