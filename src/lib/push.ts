import * as webpush from "web-push";
import { getPushSubscriptionsForUser, deletePushSubscription } from "@/db/queries";

let configured = false;

function ensureConfigured(): boolean {
  if (configured) return true;
  const { VAPID_PRIVATE_KEY, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PRIVATE_KEY || !NEXT_PUBLIC_VAPID_PUBLIC_KEY) return false;
  webpush.setVapidDetails(
    VAPID_SUBJECT ?? "mailto:support@example.com",
    NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY,
  );
  configured = true;
  return true;
}

// Fire-and-forget by design (same convention as the email senders): a push
// failing should never block the booking/waitlist/referral flow that
// triggered it. A dead subscription (410/404 -- the user uninstalled or
// revoked permission) is pruned so we stop retrying it forever.
export async function sendPushToUser(
  userId: string,
  payload: { title: string; body: string; url?: string },
): Promise<void> {
  if (!ensureConfigured()) return;
  const subs = await getPushSubscriptionsForUser(userId);
  if (subs.length === 0) return;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await deletePushSubscription(sub.endpoint).catch(() => {});
        }
      }
    }),
  );
}
