import { NextRequest, NextResponse } from "next/server";
import {
  getMovieById,
  getShowtimeById,
  getBookedSeatIds,
  getActiveHeldSeatIds,
  getActiveViewerCount,
} from "@/db/queries";
import { generateSeatMap, applyBookedSeats, applyHeldSeats, TOTAL_SEATS } from "@/lib/seatLayout";
import { getOrCreateHoldToken } from "@/lib/holdToken";
import { getPricingAdjustment } from "@/lib/pricing";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: showtimeId } = await params;

  const showtimeRow = await getShowtimeById(showtimeId);
  if (!showtimeRow) {
    return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
  }

  const movie = await getMovieById(showtimeRow.movieId);
  if (!movie) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }

  const showtime = movie.showtimes.find((s) => s.id === showtimeId)!;
  const holderId = await getOrCreateHoldToken();
  const [bookedSeatIds, heldSeatIds, viewerCount] = await Promise.all([
    getBookedSeatIds(showtimeId),
    getActiveHeldSeatIds(showtimeId, holderId),
    getActiveViewerCount(showtimeId, holderId),
  ]);
  const seats = applyHeldSeats(
    applyBookedSeats(generateSeatMap(), bookedSeatIds),
    heldSeatIds,
  );

  const pricing = getPricingAdjustment({
    date: showtime.date,
    occupancyRatio: bookedSeatIds.length / TOTAL_SEATS,
  });

  return NextResponse.json({ movie, showtime, seats, pricing, viewerCount });
}
