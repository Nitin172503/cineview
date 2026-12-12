function parseEmailList(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

const ADMIN_EMAILS = parseEmailList(process.env.ADMIN_EMAILS);

// The real authorization check, server-only: every admin page and API
// route must gate on this (see getAdminSession), never on the client-side
// check below.
export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}

// A NEXT_PUBLIC_ mirror of the same list, safe to ship to the browser
// bundle -- it's just the admin's own email, not a secret -- so client
// components can decide whether to show the Admin nav link without a
// network round trip. This never grants access by itself: it only
// controls link visibility, and every admin route re-checks isAdminEmail
// server-side regardless.
const PUBLIC_ADMIN_EMAILS = parseEmailList(process.env.NEXT_PUBLIC_ADMIN_EMAILS);

export function isAdminEmailClientSide(email: string | null | undefined): boolean {
  return !!email && PUBLIC_ADMIN_EMAILS.includes(email.toLowerCase());
}
