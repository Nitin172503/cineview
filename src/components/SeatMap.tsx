"use client";

import { Seat, SeatClassId } from "@/lib/types";
import { SEAT_CLASSES, SEAT_CLASS_ORDER } from "@/lib/seatClasses";
import { isNearAcVent, rowHasAisleGapAfter } from "@/lib/seatLayout";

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
                    {cls.label} · ${cls.price} · {cls.legroom}
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    {classRows.map((row) => {
                      const rowSeats = seatsByRow(row);
                      const nearAc = isNearAcVent(rowSeats[0]?.rowIndex ?? -1);
                      return (
                        <div key={row} className="flex items-center gap-2">
                          <span className="flex w-10 items-center justify-end gap-1 text-right text-[11px] text-zinc-600">
                            {nearAc && (
                              <SnowflakeIcon
                                className="h-3 w-3 text-sky-400"
                                title={`Row ${row} is near an AC vent — it runs cooler here`}
                              />
                            )}
                            {row}
                          </span>
                          <div className="flex gap-1.5">
                            {rowSeats.map((seat) => {
                              const isSelected = selectedIds.includes(seat.id);
                              const isBooked = seat.status === "booked";
                              const isHeld = seat.status === "held";
                              const disabled =
                                isBooked || isHeld || (!isSelected && selectionFull);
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
                                    title={`${seat.id} · ${cls.label}${seat.accessible ? " · wheelchair accessible" : ""}${isBooked ? " · booked" : isHeld ? " · someone else is deciding on this seat" : ""}${nearAc ? " · near AC vent" : ""}`}
                                    aria-label={`Seat ${seat.id}, ${cls.label}, $${cls.price}${seat.accessible ? ", wheelchair accessible" : ""}${isBooked ? ", booked" : isHeld ? ", someone else is deciding on this seat" : isSelected ? ", selected" : ", available"}`}
                                    aria-pressed={isSelected}
                                    disabled={disabled}
                                    onClick={() => onToggle(seat)}
                                    className={[
                                      "relative h-5 w-6 rounded-t-md rounded-b-sm text-[9px] font-medium transition-all",
                                      isBooked
                                        ? "cursor-not-allowed bg-zinc-300 text-zinc-400 dark:bg-neutral-800 dark:text-neutral-700"
                                        : isHeld
                                          ? "cursor-not-allowed animate-pulse bg-amber-400/50 text-amber-900 dark:bg-amber-500/30 dark:text-amber-200"
                                          : isSelected
                                            ? `${cls.selectedBg} ${cls.glow}`
                                            : `${cls.mutedBg} ${
                                                disabled ? "cursor-not-allowed opacity-40" : ""
                                              }`,
                                    ].join(" ")}
                                  >
                                    {seat.accessible && !isBooked && (
                                      <span className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 text-[8px] leading-none text-sky-500 dark:text-sky-300">
                                        ♿
                                      </span>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                          <span className="flex w-10 items-center gap-1 text-left text-[11px] text-zinc-600">
                            {row}
                            {nearAc && (
                              <SnowflakeIcon
                                className="h-3 w-3 text-sky-400"
                                title={`Row ${row} is near an AC vent — it runs cooler here`}
                              />
                            )}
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

      <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs text-zinc-600 dark:text-zinc-400">
        <LegendItem swatchClass="bg-zinc-400/40 dark:bg-zinc-700/40" label="Available" />
        <LegendItem swatchClass="bg-sky-500 ring-2 ring-sky-300" label="Selected" />
        <LegendItem swatchClass="bg-amber-400/60 dark:bg-amber-500/40" label="Someone's deciding" />
        <LegendItem swatchClass="bg-zinc-300 dark:bg-neutral-800" label="Booked" dim />
        <div className="flex items-center gap-1.5">
          <SnowflakeIcon className="h-3.5 w-3.5 text-sky-400" />
          <span>Near AC vent — bring a light layer</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-sm text-sky-500 dark:text-sky-300">♿</span>
          <span>Wheelchair accessible</span>
        </div>
      </div>
    </div>
  );
}

function SnowflakeIcon({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
    >
      {title && <title>{title}</title>}
      <path d="M12 2v20M5 6l14 12M19 6L5 18M2 12h20M4.5 9l15 6M4.5 15l15-6" />
    </svg>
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
      <span className={dim ? "text-zinc-500 dark:text-zinc-600" : ""}>{label}</span>
    </div>
  );
}

export type { SeatClassId };
