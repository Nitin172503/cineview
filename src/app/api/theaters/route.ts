import { NextResponse } from "next/server";
import { listTheaters } from "@/db/queries";

export async function GET() {
  const theaters = await listTheaters();
  return NextResponse.json({ theaters });
}
