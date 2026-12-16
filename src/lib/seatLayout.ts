import { Seat, SeatClassId } from "./types";

const ROWS: { letter: string; count: number; classId: SeatClassId }[] = [
  { letter: "A", count: 16, classId: "classic" },
  { letter: "B", count: 16, classId: "classic" },
  { letter: "C", count: 16, classId: "classic" },
  { letter: "D", count: 16, classId: "classic" },
  { letter: "E", count: 14, classId: "premium" },
  { letter: "F", count: 14, classId: "premium" },
  { letter: "G", count: 14, classId: "premium" },
  { letter: "H", count: 14, classId: "premium" },
  { letter: "I", count: 10, classId: "recliner" },
  { letter: "J", count: 10, classId: "recliner" },
  { letter: "K", count: 10, classId: "recliner" },
  { letter: "L", count: 10, classId: "recliner" },
];

export const TOTAL_ROWS = ROWS.length;

// Seat count per row, front (index 0) to back -- lets the screen-preview
// renderer draw physically-accurate rows of heads ahead of any given seat.
export const ROW_SEAT_COUNTS = ROWS.map((row) => row.count);

// Every hall shares this same fixed layout, so this is the seat count for
// any single showtime -- the denominator for an occupancy percentage.
export const TOTAL_SEATS = ROW_SEAT_COUNTS.reduce((sum, n) => sum + n, 0);

// The hall's physical layout (rows, classes, positions) is fixed config,
// not data that lives in the database. Which seats are taken for a given
// showtime comes from the real booking_seats table -- see
// applyBookedSeats below.
// The widened, armrest-clear end seat on each tier's front row -- the row
// nearest its own aisle doors, so a wheelchair user never has to cross a
// full row of seated patrons to reach one.
const ACCESSIBLE_ROW_LETTERS = new Set(["A", "E", "I"]);

export function generateSeatMap(): Seat[] {
  const seats: Seat[] = [];

  ROWS.forEach((row, rowIndex) => {
    const center = (row.count + 1) / 2;
    for (let col = 1; col <= row.count; col++) {
      seats.push({
        id: `${row.letter}${col}`,
        row: row.letter,
        rowIndex,
        col,
        colOffsetFromCenter: col - center,
        classId: row.classId,
        status: "available",
        accessible:
          ACCESSIBLE_ROW_LETTERS.has(row.letter) && (col === 1 || col === row.count),
      });
    }
  });

  return seats;
}

export function applyBookedSeats(seats: Seat[], bookedIds: string[]): Seat[] {
  const booked = new Set(bookedIds);
  return seats.map((seat) =>
    booked.has(seat.id) ? { ...seat, status: "booked" as const } : seat,
  );
}

// Booked seats always win over a hold (a hold can't outlive the booking
// that claims the seat), so this is safe to apply after applyBookedSeats.
export function applyHeldSeats(seats: Seat[], heldIds: string[]): Seat[] {
  const held = new Set(heldIds);
  return seats.map((seat) =>
    seat.status === "available" && held.has(seat.id)
      ? { ...seat, status: "held" as const }
      : seat,
  );
}

// AC diffusers run overhead at the front of each seating tier (one per
// class section), so these rows run noticeably cooler than the rest of
// the hall.
const AC_VENT_ROW_INDEXES = new Set([0, 4, 8]);

export function isNearAcVent(rowIndex: number): boolean {
  return AC_VENT_ROW_INDEXES.has(rowIndex);
}

export function rowHasAisleGapAfter(seatsInRow: number, col: number): boolean {
  // Visual aisle gaps: roughly a quarter and three-quarters through the row.
  const gapA = Math.round(seatsInRow * 0.25);
  const gapB = Math.round(seatsInRow * 0.75);
  return col === gapA || col === gapB;
}
