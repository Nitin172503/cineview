import { NextRequest, NextResponse } from "next/server";
import { getGiftBookingView } from "@/db/queries";

// Public by design -- the booking id is the bearer secret for a gifted
// ticket, same trust model as an e-ticket link. Returns nothing unless the
// booking was actually purchased as a gift.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;
  const result = await getGiftBookingView(bookingId);
  if (!result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(result);
}
