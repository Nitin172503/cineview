"use client";

import { Seat, SeatClassId } from "@/lib/types";
import { SEAT_CLASSES, SEAT_CLASS_ORDER } from "@/lib/seatClasses";
import { rowHasAisleGapAfter } from "@/lib/seatLayout";

interface SeatMapProps {
  seats: Seat[];
  selectedIds: string[];
  onToggle: (seat: Seat) => void;
  maxSeats: number;
}

export default function SeatMap({
  seats,
  selectedIds,
  onToggle,
  maxSeats,
}: SeatMapProps) {
  const rows = Array.from(new Set(seats.map((s) => s.row)));
  const seatsByRow = (row: string) =>
    seats.filter((s) => s.row === row).sort((a, b) => a.col - b.col);

  const selectionFull = selectedIds.length >= maxSeats;

  return (
    <div className="select-none">
      <div className="-mx-6 overflow-x-auto px-6 sm:mx-0 sm:overflow-visible sm:px-0">
        <div className="mx-auto w-max min-w-full sm:min-w-0">
          {/* Screen */}
          <div className="mx-auto mb-10 w-full max-w-md">
            <div
              className="h-3 w-full rounded-[50%] bg-gradient-to-b from-sky-200 to-sky-400/40 shadow-[0_0_40px_8px_rgba(125,211,252,0.35)]"
              style={{ clipPath: "ellipse(50% 100% at 50% 0%)" }}
            />
            <p className="mt-2 text-center text-xs font-medium uppercase tracking-[0.2em] text-zinc-500">
              Screen
            </p>
          </div>

          <div className="flex flex-col items-center gap-3">
            {SEAT_CLASS_ORDER.map((classId) => {
              const classRows = rows.filter(
                (r) => seatsByRow(r)[0]?.classId === classId,
              );
              if (classRows.length === 0) return null;
              const cls = SEAT_CLASSES[classId];

              return (
                <div key={classId} className="w-full">
                  <div className="mb-2 mt-3 flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <span className={`h-2.5 w-2.5 rounded-sm ${cls.dot}`} />
                    {cls.label} · ${cls.price}
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    {classRows.map((row) => {
                      const rowSeats = seatsByRow(row);
                      return (
                        <div key={row} className="flex items-center gap-2">
                          <span className="w-4 text-right text-[11px] text-zinc-600">
                            {row}
                          </span>
                          <div className="flex gap-1.5">
                            {rowSeats.map((seat) => {
                              const isSelected = selectedIds.includes(seat.id);
                              const isBooked = seat.status === "booked";
                              const disabled =
                                isBooked || (!isSelected && selectionFull);
                              return (
                                <div
                                  key={seat.id}
                                  className="flex items-center"
                                  style={{
                                    marginRight: rowHasAisleGapAfter(
                                      rowSeats.length,
                                      seat.col,
                                    )
                                      ? 10
                                      : 0,
                                  }}
                                >
                                  <button
                                    type="button"
                                    title={`${seat.id} · ${cls.label}${isBooked ? " · booked" : ""}`}
                                    disabled={disabled}
                                    onClick={() => onToggle(seat)}
                                    className={[
                                      "h-5 w-6 rounded-t-md rounded-b-sm text-[9px] font-medium transition-all",
                                      isBooked
                                        ? "cursor-not-allowed bg-neutral-800 text-neutral-700"
                                        : isSelected
                                          ? `${cls.selectedBg} ${cls.glow}`
                                          : `${cls.mutedBg} ${
                                              disabled ? "cursor-not-allowed opacity-40" : ""
                                            }`,
                                    ].join(" ")}
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <span className="w-4 text-left text-[11px] text-zinc-600">
                            {row}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs text-zinc-400">
        <LegendItem swatchClass="bg-zinc-700/40" label="Available" />
        <LegendItem swatchClass="bg-sky-500 ring-2 ring-sky-300" label="Selected" />
        <LegendItem swatchClass="bg-neutral-800" label="Booked" dim />
      </div>
    </div>
  );
}

function LegendItem({
  swatchClass,
  label,
  dim,
}: {
  swatchClass: string;
  label: string;
  dim?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`h-3.5 w-4 rounded-sm ${swatchClass}`} />
      <span className={dim ? "text-zinc-600" : ""}>{label}</span>
    </div>
  );
}

export type { SeatClassId };
