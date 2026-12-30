import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  // Seats/showtimes and movie reviews must be browsable before signing in
  // (login is only required at checkout); /api/cron is gated by its own
  // CRON_SECRET check instead, since Vercel's scheduler sends no session.
  // /gift/[id] is a recipient's ticket link -- it has no account to sign
  // into, so it (and its API) must stay reachable anonymously too.
  // /manifest.json, /sw.js and /icons are static PWA assets the browser
  // fetches itself (not via user navigation), so they must never redirect.
  publicRoutes: [
    "/",
    "/movie",
    "/offers",
    "/gift",
    "/ticket",
    "/api/movies",
    "/api/showtimes",
    "/api/cron",
    "/api/gift",
    "/manifest.json",
    "/sw.js",
    "/icons",
    "/sitemap.xml",
    "/robots.txt",
  ],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
