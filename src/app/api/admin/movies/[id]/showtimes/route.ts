import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import { getMovieById, createShowtime } from "@/db/queries";

const VALID_FORMATS = ["2D", "3D", "IMAX"];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: movieId } = await params;
  const movie = await getMovieById(movieId);
  if (!movie) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }

  const body = await request.json();
  const { date, time, format, hall, theaterId } = body;
  if (
    typeof date !== "string" ||
    typeof time !== "string" ||
    typeof hall !== "string" ||
    !date ||
    !time ||
    !hall ||
    !VALID_FORMATS.includes(format)
  ) {
    return NextResponse.json({ error: "Invalid showtime" }, { status: 400 });
  }

  const showtimeId = await createShowtime({
    movieId,
    date,
    time,
    format,
    hall,
    theaterId: typeof theaterId === "string" && theaterId ? theaterId : null,
  });
  return NextResponse.json({ id: showtimeId });
}
