import { NextRequest, NextResponse } from "next/server";
import { getMovieById, getShowtimeById, getBookedSeatIds } from "@/db/queries";
import { generateSeatMap, applyBookedSeats } from "@/lib/seatLayout";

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
  const bookedSeatIds = await getBookedSeatIds(showtimeId);
  const seats = applyBookedSeats(generateSeatMap(), bookedSeatIds);

  return NextResponse.json({ movie, showtime, seats });
}
