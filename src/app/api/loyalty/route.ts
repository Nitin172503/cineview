import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getLoyaltyAccount, POINTS_PER_DOLLAR_REDEEMED } from "@/db/queries";
import { getTierProgress } from "@/lib/loyalty";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { points, lifetimePoints } = await getLoyaltyAccount(session.user.id);
  const { tier, next, pointsToNext, progressPct } = getTierProgress(lifetimePoints);
  return NextResponse.json({
    points,
    lifetimePoints,
    pointsPerDollarRedeemed: POINTS_PER_DOLLAR_REDEEMED,
    tier,
    next,
    pointsToNext,
    progressPct,
  });
}
