import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import { listAllBookings } from "@/db/queries";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const bookings = await listAllBookings();
  return NextResponse.json({ bookings });
}
