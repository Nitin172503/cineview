import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getReferralStats } from "@/db/queries";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const stats = await getReferralStats(session.user.id);
  return NextResponse.json(stats);
}
