import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { joinShowtimeWaitlist, isOnShowtimeWaitlist } from "@/db/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ onWaitlist: false });
  }
  const { id: showtimeId } = await params;
  const onWaitlist = await isOnShowtimeWaitlist(showtimeId, session.user.id);
  return NextResponse.json({ onWaitlist });
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: showtimeId } = await params;
  await joinShowtimeWaitlist(showtimeId, session.user.id);
  return NextResponse.json({ ok: true });
}
