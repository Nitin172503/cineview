import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { validatePromoCode, InvalidPromoCodeError } from "@/db/queries";

// Checkout-side preview only -- the real discount is always recomputed
// server-side again in POST /api/bookings before it's charged.
export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.code !== "string" || !body.code.trim()) {
    return NextResponse.json({ error: "Code is required" }, { status: 400 });
  }

  try {
    const promo = await validatePromoCode(body.code);
    return NextResponse.json(promo);
  } catch (err) {
    if (err instanceof InvalidPromoCodeError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }
}
