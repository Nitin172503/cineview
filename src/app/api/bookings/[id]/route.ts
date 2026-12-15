import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getBookingById, getMovieById, cancelBooking } from "@/db/queries";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await getBookingById(id);
  if (!result || result.booking.userId !== session.user.id) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const movie = await getMovieById(result.booking.movieId);
  const showtime = movie?.showtimes.find(
    (s) => s.id === result.booking.showtimeId,
  );

  return NextResponse.json({
    booking: result.booking,
    seats: result.seats,
    concessions: result.concessions,
    movie,
    showtime,
  });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await getBookingById(id);
  if (!result || result.booking.userId !== session.user.id) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const movie = await getMovieById(result.booking.movieId);
  const showtime = movie?.showtimes.find(
    (s) => s.id === result.booking.showtimeId,
  );
  if (showtime && `${showtime.date}T${showtime.time}` <= new Date().toISOString()) {
    return NextResponse.json(
      { error: "This showtime has already started" },
      { status: 400 },
    );
  }

  const cancelled = await cancelBooking(id, session.user.id);
  if (!cancelled) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
