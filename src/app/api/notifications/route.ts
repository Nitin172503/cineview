import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { listNotifications, getUnreadNotificationCount, markAllNotificationsRead } from "@/db/queries";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [notifications, unreadCount] = await Promise.all([
    listNotifications(session.user.id),
    getUnreadNotificationCount(session.user.id),
  ]);
  return NextResponse.json({ notifications, unreadCount });
}

export async function POST() {
  // Marks every notification read -- used by the bell's "Mark all read".
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await markAllNotificationsRead(session.user.id);
  return NextResponse.json({ ok: true });
}
