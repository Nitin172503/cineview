import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import { listTheaters, createTheater } from "@/db/queries";

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "theater"
  );
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const theaters = await listTheaters();
  return NextResponse.json({ theaters });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const city = typeof body?.city === "string" ? body.city.trim() : "";
  const address = typeof body?.address === "string" ? body.address.trim() : "";
  if (!name || !city || !address) {
    return NextResponse.json({ error: "Name, city and address are required" }, { status: 400 });
  }

  const id = `${slugify(name)}-${Date.now().toString(36).slice(-4)}`;
  await createTheater({ id, name, city, address });
  return NextResponse.json({ id });
}
