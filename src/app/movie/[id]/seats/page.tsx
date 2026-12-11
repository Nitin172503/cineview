import { notFound } from "next/navigation";
import { getMovieById } from "@/db/queries";
import { getBookedSeatIds } from "@/db/queries";
import { generateSeatMap, applyBookedSeats } from "@/lib/seatLayout";
import SeatSelectionClient from "@/components/SeatSelectionClient";

// The whole page depends on the route's `id` param and `showtime` query
// param, so there's no static shell worth prerendering ahead of it.
export const instant = false;

export default async function SeatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ showtime?: string }>;
}) {
  const { id } = await params;
  const { showtime: showtimeId } = await searchParams;

  const movie = await getMovieById(id);
  if (!movie || !showtimeId) notFound();

  const showtime = movie.showtimes.find((s) => s.id === showtimeId);
  if (!showtime) notFound();

  const bookedSeatIds = await getBookedSeatIds(showtime.id);
  const seats = applyBookedSeats(generateSeatMap(), bookedSeatIds);

  return (
    <SeatSelectionClient movie={movie} showtime={showtime} seats={seats} />
  );
}
