export type SeatClassId = "classic" | "premium" | "recliner";

export interface SeatClass {
  id: SeatClassId;
  label: string;
  price: number;
  dot: string; // tailwind bg class for the small legend/heading dot
  selectedBg: string; // full literal class(es) applied when the seat is selected
  mutedBg: string; // full literal class(es) applied when the seat is available but not selected (incl. hover)
  glow: string; // tailwind shadow/ring class layered on top when selected
  description: string;
  legroom: string;
}

export interface Seat {
  id: string; // e.g. "E7"
  row: string;
  rowIndex: number; // 0-based, 0 = closest to screen
  col: number; // 1-based seat number within row
  colOffsetFromCenter: number; // negative = left of center, positive = right
  classId: SeatClassId;
  status: "available" | "booked" | "held";
  accessible: boolean;
}

export interface Theater {
  id: string;
  name: string;
  city: string;
  address: string;
}

export interface Showtime {
  id: string;
  date: string; // e.g. "2026-12-10"
  time: string; // e.g. "19:30"
  format: "2D" | "3D" | "IMAX";
  hall: string;
  theaterId: string | null;
  theater?: Theater;
}

export interface Movie {
  id: string;
  title: string;
  genre: string[];
  rating: string;
  duration: string;
  synopsis: string;
  gradient: string; // tailwind gradient classes for poster art
  accent: string; // tailwind text/border accent color
  posterUrl?: string; // real poster image, when available, shown instead of the gradient card
  showtimes: Showtime[];
  avgRating?: number;
  reviewCount?: number;
  trailerKey?: string; // YouTube video id
  releaseDate?: string; // e.g. "2027-02-14" -- set on a Coming Soon movie
}

export interface BookingDraft {
  movieId: string;
  showtimeId: string;
  seatIds: string[];
  totalPrice: number;
  createdAt: string;
}
