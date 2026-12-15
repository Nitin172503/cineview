import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  // Seats/showtimes and movie reviews must be browsable before signing in
  // (login is only required at checkout); /api/cron is gated by its own
  // CRON_SECRET check instead, since Vercel's scheduler sends no session.
  publicRoutes: ["/", "/movie", "/offers", "/api/movies", "/api/showtimes", "/api/cron"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
