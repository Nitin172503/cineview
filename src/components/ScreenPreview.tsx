"use client";

import { useEffect, useState } from "react";
import { Seat, Showtime } from "@/lib/types";
import { isNearAcVent } from "@/lib/seatLayout";
import { SEAT_CLASSES } from "@/lib/seatClasses";
import TheaterCanvas3D, { ScreenSpec } from "./TheaterCanvas3D";

type Vec3 = [number, number, number];
type Format = Showtime["format"];

// Theater geometry, in arbitrary "meter-ish" world units. The screen sits
// in the X-Y plane at Z=0; rows recede in +Z, stadium risers lift eye
// height row by row. A real Three.js perspective camera is placed at
// this seat's eye position and pointed at screen center, so off-center
// seats get genuine keystone skew and close/low seats get genuine
// upward tilt for free, straight from the 3D projection.
const SEAT_SPACING = 0.52;
const ROW_SPACING = 1.05;
const FRONT_ROW_DEPTH = 5.5;
const RISER_HEIGHT = 0.18;
const BASE_EYE_HEIGHT = 1.15;

const SCREEN_SPECS: Record<Format, ScreenSpec> = {
  "2D": { width: 11, height: 4.6, bottom: 1.3, fov: 55 },
  "3D": { width: 12, height: 5, bottom: 1.25, fov: 58 },
  IMAX: { width: 20, height: 13, bottom: 0.4, fov: 72 },
};

export default function ScreenPreview({
  seat,
  movieGradient,
  format = "2D",
}: {
  seat: Seat | null;
  movieGradient: string;
  format?: Format;
}) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  if (!seat) {
    return (
      <div className="flex aspect-[16/10] flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-neutral-900/60 text-center">
        <p className="text-sm text-zinc-500">
          Pick a seat to preview your view of the screen
        </p>
      </div>
    );
  }

  const spec = SCREEN_SPECS[format];
  const screenTopY = spec.bottom + spec.height;
  const screenCenterY = (spec.bottom + screenTopY) / 2;

  const eyeX = seat.colOffsetFromCenter * SEAT_SPACING;
  const eyeY = BASE_EYE_HEIGHT + seat.rowIndex * RISER_HEIGHT;
  const eyeZ = FRONT_ROW_DEPTH + seat.rowIndex * ROW_SPACING;
  const eye: Vec3 = [eyeX, eyeY, eyeZ];
  const target: Vec3 = [0, screenCenterY, 0];

  const verticalAngleDeg = Math.round(
    (Math.atan2(screenCenterY - eyeY, eyeZ) * 180) / Math.PI,
  );
  const horizontalAngleDeg = Math.round(
    (Math.atan2(Math.abs(eyeX), eyeZ) * 180) / Math.PI,
  );

  const distance = seat.rowIndex / 11;
  const distanceLabel =
    distance < 0.3 ? "Up close" : distance < 0.7 ? "Ideal distance" : "Wide & relaxed";
  const angleLabel =
    horizontalAngleDeg < 4
      ? "Dead center"
      : `${horizontalAngleDeg}° ${eyeX < 0 ? "left" : "right"}`;
  const tiltLabel = verticalAngleDeg < 5 ? "Near eye-level" : `Looking up ${verticalAngleDeg}°`;

  const cls = SEAT_CLASSES[seat.classId];
  const nearAc = isNearAcVent(seat.rowIndex);

  const scene = (
    <TheaterCanvas3D eye={eye} target={target} spec={spec} format={format} seat={seat} />
  );

  const caption = (
    <div className="flex flex-col gap-2 border-t border-white/10 bg-neutral-900 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${cls.dot}`} />
        <span className="font-semibold text-zinc-200">{seat.id}</span>
        <span className="text-zinc-500">{cls.label}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-zinc-400">
        <span className="whitespace-nowrap">{distanceLabel}</span>
        <span className="whitespace-nowrap">
          <span className="text-zinc-600">· </span>
          {tiltLabel}
        </span>
        <span className="whitespace-nowrap">
          <span className="text-zinc-600">· </span>
          {angleLabel}
        </span>
        <span className="whitespace-nowrap">
          <span className="text-zinc-600">· </span>
          {cls.legroom}
        </span>
        {nearAc && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-sky-400">
            <span className="text-zinc-600">· </span>
            <SnowflakeIcon className="h-3 w-3" />
            Near AC vent, bring a layer
          </span>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-neutral-900">
        <div className={`h-1 w-full bg-gradient-to-r ${movieGradient}`} />
        <span className="absolute right-3 top-4 z-10 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/90 ring-1 ring-white/20">
          {format}
        </span>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="View full screen"
          className="absolute left-3 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white/90 ring-1 ring-white/20 transition-colors hover:bg-black/70"
        >
          <ExpandIcon className="h-3.5 w-3.5" />
        </button>

        {scene}
        {caption}
      </div>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen view from your seat"
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-neutral-900 shadow-2xl"
          >
            <div className={`h-1 w-full bg-gradient-to-r ${movieGradient}`} />
            <div className="relative">
              <span className="absolute right-3 top-4 z-10 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/90 ring-1 ring-white/20">
                {format}
              </span>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close full screen view"
                className="absolute left-3 top-4 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white/90 ring-1 ring-white/20 transition-colors hover:bg-black/70"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
              {scene}
            </div>
            {caption}
          </div>
        </div>
      )}
    </>
  );
}

function ExpandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path
        d="M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M21 16v4a1 1 0 0 1-1 1h-4M3 16v4a1 1 0 0 0 1 1h4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SnowflakeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={className}
    >
      <path d="M12 2v20M5 6l14 12M19 6L5 18M2 12h20M4.5 9l15 6M4.5 15l15-6" />
    </svg>
  );
}
