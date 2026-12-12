import { auth } from "@/lib/auth/server";
import { isAdminEmail } from "@/lib/admin";

// Shared by every admin page/route: returns the session only when the
// signed-in user's email is on the ADMIN_EMAILS allowlist, so callers
// don't each have to re-check isAdminEmail themselves.
export async function getAdminSession() {
  const { data: session } = await auth.getSession();
  if (!session?.user || !isAdminEmail(session.user.email)) return null;
  return session;
}
