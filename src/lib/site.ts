// Vercel sets these automatically -- no manual env var needed. Falls back
// to localhost for dev, where VERCEL_URL isn't set.
export function getSiteUrl(): string {
  const host =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL ?? "localhost:3000";
  return host.startsWith("localhost") ? `http://${host}` : `https://${host}`;
}
