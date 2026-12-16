import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import { listPromoCodes, createPromoCode } from "@/db/queries";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const codes = await listPromoCodes();
  return NextResponse.json({ codes });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  const type = body?.type === "flat" ? "flat" : body?.type === "percent" ? "percent" : null;
  const value = Number(body?.value);
  const maxUses =
    body?.maxUses === "" || body?.maxUses == null ? null : Number(body.maxUses);
  const expiresAt =
    body?.expiresAt === "" || body?.expiresAt == null ? null : new Date(body.expiresAt);

  if (!code || !type || !Number.isFinite(value) || value <= 0) {
    return NextResponse.json({ error: "Code, type and a positive value are required" }, { status: 400 });
  }
  if (type === "percent" && value > 100) {
    return NextResponse.json({ error: "Percent discounts can't exceed 100" }, { status: 400 });
  }

  await createPromoCode({ code, type, value, maxUses, expiresAt });
  return NextResponse.json({ code });
}
