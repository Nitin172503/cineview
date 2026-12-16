import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getLoyaltyPoints, POINTS_PER_DOLLAR_REDEEMED } from "@/db/queries";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const points = await getLoyaltyPoints(session.user.id);
  return NextResponse.json({ points, pointsPerDollarRedeemed: POINTS_PER_DOLLAR_REDEEMED });
}
