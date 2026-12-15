import { NextRequest, NextResponse } from "next/server";
import { getShowtimeById, setSeatHolds, SeatHeldError } from "@/db/queries";
import { getOrCreateHoldToken } from "@/lib/holdToken";

const MAX_SEATS = 8;

// Idempotent: replaces the caller's full held-seat set for this showtime
// with exactly the seatIds given, so the client just POSTs its current
// selection on every change (including an empty array to release all).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: showtimeId } = await params;
  const showtimeRow = await getShowtimeById(showtimeId);
  if (!showtimeRow) {
    return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const seatIds: unknown = body?.seatIds;
  if (
    !Array.isArray(seatIds) ||
    seatIds.length > MAX_SEATS ||
    !seatIds.every((id) => typeof id === "string")
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const holderId = await getOrCreateHoldToken();

  try {
    await setSeatHolds(showtimeId, holderId, seatIds);
  } catch (err) {
    if (err instanceof SeatHeldError) {
      return NextResponse.json(
        { error: "One or more seats are no longer available", seatIds: err.seatIds },
        { status: 409 },
      );
    }
    throw err;
  }

  return NextResponse.json({ ok: true });
}
