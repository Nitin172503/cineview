import { cookies } from "next/headers";

const HOLD_COOKIE = "cv_hold";

// Identifies "who is holding this seat" across the anonymous seat-selection
// flow (no login required to browse/select) and survives signing in
// mid-flow, since it's independent of the auth session.
export async function getOrCreateHoldToken(): Promise<string> {
  const store = await cookies();
  const existing = store.get(HOLD_COOKIE)?.value;
  if (existing) return existing;

  const token = crypto.randomUUID();
  store.set(HOLD_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24,
    path: "/",
  });
  return token;
}
