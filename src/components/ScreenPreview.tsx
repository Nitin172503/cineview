"use client";

import { useEffect, useState } from "react";
import { Seat, Showtime } from "@/lib/types";
import { ROW_SEAT_COUNTS, isNearAcVent } from "@/lib/seatLayout";
import { SEAT_CLASSES } from "@/lib/seatClasses";

type Vec3 = [number, number, number];
type Format = Showtime["format"];

// Theater geometry, in arbitrary "meter-ish" world units. The screen sits
// in the X-Y plane at Z=0; rows recede in +Z, stadium risers lift eye
// height row by row, and every seat's view is a real look-at camera
// pointed at screen center -- so off-center seats get genuine keystone
// skew and close/low seats get genuine upward tilt, instead of hand-tuned
// lerps standing in for perspective.
const SEAT_SPACING = 0.52;
const ROW_SPACING = 1.05;
const FRONT_ROW_DEPTH = 5.5;
const RISER_HEIGHT = 0.18;
const BASE_EYE_HEIGHT = 1.15;
const ROWS_OF_HEADS_SHOWN = 8;

// How the foreground crowd recedes toward the screen: the row right ahead
// of the viewer sits low and large in frame, and each row further toward
// the screen sits a little higher and smaller, exactly like real stadium
// seating viewed from a few rows back. Driven by a designed curve (not raw
// camera projection) since objects this close to the eye make that math
// swing wildly -- the curve is tuned to match the real riser geometry
// instead of fighting it.
const NEAR_BAND_BASE_Y = 196;
const NEAR_BAND_PER_ROW = 2.4;
const NEAR_HEAD_R = 24;
const FAR_HEAD_R = 5;
const ROW_EASE = 0.65;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const SCREEN_SPECS: Record<Format, { width: number; height: number; bottom: number }> = {
  "2D": { width: 11, height: 4.6, bottom: 1.3 },
  "3D": { width: 12, height: 5, bottom: 1.25 },
  IMAX: { width: 20, height: 13, bottom: 0.4 },
};

// The frame the screen quad is fit into, leaving room below for the
// armrests/audience and a little breathing space on every side.
const VIEW_W = 400;
const VIEW_H = 240;
const FRAME_MARGIN_X = 28;
const FRAME_TOP = 18;
const FRAME_BOTTOM_RESERVE = 56;
const MIN_FIT_SCALE = 90;
const MAX_FIT_SCALE = 340;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a: Vec3): Vec3 => {
  const len = Math.sqrt(dot(a, a)) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

function buildCamera(eye: Vec3, target: Vec3) {
  const zAxis = normalize(sub(eye, target)); // points backward, away from the screen
  const xAxis = normalize(cross([0, 1, 0], zAxis)); // "right", from the viewer's seat
  const yAxis = cross(zAxis, xAxis); // "up"
  return { eye, xAxis, yAxis, zAxis };
}

type Camera = ReturnType<typeof buildCamera>;

// Deterministic 0..1 pseudo-random from a string key, so every re-render
// (and server/client hydration) gives the exact same crowd.
function seededRandom(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h % 1000) / 1000;
}

const SILHOUETTE_TONES = ["#0a0a0d", "#120f1a", "#0b1016", "#161009", "#0a0e12"];

// A seated moviegoer seen from behind: head, shoulders, and a faint rim of
// screen-glow catching the back of their head -- reads as a person in a
// dark theater rather than a flat ink blot.
function Moviegoer({
  seatKey,
  cx,
  cy,
  r,
  opacity,
}: {
  seatKey: string;
  cx: number;
  cy: number;
  r: number;
  opacity: number;
}) {
  const seed = seededRandom(seatKey);
  const tone = SILHOUETTE_TONES[Math.floor(seed * SILHOUETTE_TONES.length)];
  const headTilt = (seed - 0.5) * 16; // degrees, a little natural variety
  const headR = r * (0.9 + seed * 0.18);
  const shoulderW = r * (2.3 + seed * 0.5);
  const shoulderH = r * 1.15;
  const shoulderY = cy + headR * 0.45;

  return (
    <g opacity={opacity} transform={`rotate(${headTilt} ${cx} ${cy})`}>
      <rect
        x={cx - shoulderW / 2}
        y={shoulderY}
        width={shoulderW}
        height={shoulderH}
        rx={shoulderH / 2}
        fill={tone}
      />
      <ellipse cx={cx} cy={cy} rx={headR * 0.92} ry={headR} fill={tone} />
      <path
        d={`M ${cx - headR * 0.62} ${cy - headR * 0.6} A ${headR} ${headR} 0 0 1 ${cx + headR * 0.62} ${cy - headR * 0.6}`}
        fill="none"
        stroke="#93c5fd"
        strokeOpacity="0.3"
        strokeWidth={Math.max(headR * 0.14, 0.6)}
        strokeLinecap="round"
      />
    </g>
  );
}

// Bearing (angle off the camera's forward axis) to a world point, not yet
// mapped to pixels. Using angle rather than a raw rectilinear x/y keeps
// the math well-behaved even for the steepest side-on seats, where a
// plain pinhole projection would race toward infinity.
function bearing(camera: Camera, point: Vec3) {
  const rel = sub(point, camera.eye);
  const camX = dot(camera.xAxis, rel);
  const camY = dot(camera.yAxis, rel);
  const forwardDist = Math.max(-dot(camera.zAxis, rel), 0.5);
  return {
    angleX: Math.atan2(camX, forwardDist),
    angleY: Math.atan2(camY, forwardDist),
    forwardDist,
  };
}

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
  const halfWidth = spec.width / 2;
  const screenTopY = spec.bottom + spec.height;
  const screenCenterY = (spec.bottom + screenTopY) / 2;

  const eyeX = seat.colOffsetFromCenter * SEAT_SPACING;
  const eyeY = BASE_EYE_HEIGHT + seat.rowIndex * RISER_HEIGHT;
  const eyeZ = FRONT_ROW_DEPTH + seat.rowIndex * ROW_SPACING;
  const eye: Vec3 = [eyeX, eyeY, eyeZ];
  const camera = buildCamera(eye, [0, screenCenterY, 0]);

  const corners = [
    [-halfWidth, screenTopY, 0],
    [halfWidth, screenTopY, 0],
    [halfWidth, spec.bottom, 0],
    [-halfWidth, spec.bottom, 0],
  ].map((p) => bearing(camera, p as Vec3));

  // Auto-fit this seat's whole screen quad into the frame: real seats at
  // steep angles (extreme front-row corners) would otherwise clip or
  // fly off-canvas under a fixed scale. The quad's shape -- keystone
  // skew, tilt, how square-on it looks -- still faithfully reflects the
  // seat; only the zoom level adapts so it always reads cleanly.
  const minAngleX = Math.min(...corners.map((c) => c.angleX));
  const maxAngleX = Math.max(...corners.map((c) => c.angleX));
  const minAngleY = Math.min(...corners.map((c) => c.angleY));
  const maxAngleY = Math.max(...corners.map((c) => c.angleY));
  const targetW = VIEW_W - FRAME_MARGIN_X * 2;
  const targetH = VIEW_H - FRAME_TOP - FRAME_BOTTOM_RESERVE;
  const fitScale = Math.min(
    MAX_FIT_SCALE,
    Math.max(
      MIN_FIT_SCALE,
      Math.min(
        targetW / Math.max(maxAngleX - minAngleX, 0.01),
        targetH / Math.max(maxAngleY - minAngleY, 0.01),
      ),
    ),
  );
  const centerAngleX = (minAngleX + maxAngleX) / 2;
  const centerAngleY = (minAngleY + maxAngleY) / 2;
  const centerPxY = FRAME_TOP + targetH / 2;

  const toPixel = (b: ReturnType<typeof bearing>) => ({
    x: VIEW_W / 2 + (b.angleX - centerAngleX) * fitScale,
    y: centerPxY - (b.angleY - centerAngleY) * fitScale,
  });

  const [tl, tr, br, bl] = corners.map(toPixel);
  const screenPoints = `${tl.x},${tl.y} ${tr.x},${tr.y} ${br.x},${br.y} ${bl.x},${bl.y}`;
  const screenBottomPx = Math.max(bl.y, br.y);

  // Real rows of seats ahead of this one, each with its own stadium-riser
  // height and real seat count -- so front-row seats see no heads at all,
  // and far-back seats see a long, correctly-receding crowd. Rank 0 is the
  // row right in front of the viewer; the last rank is the row closest to
  // the screen.
  const headRows = Array.from(
    { length: Math.min(seat.rowIndex, ROWS_OF_HEADS_SHOWN) },
    (_, i) => seat.rowIndex - 1 - i,
  );
  // A seat higher up the stadium (bigger rowIndex) looks down more steeply
  // on the row right ahead of it, so that nearest row sits lower in frame;
  // the far end of the band always lands right at the screen's own base.
  const nearBandY = Math.min(VIEW_H - 6, NEAR_BAND_BASE_Y + seat.rowIndex * NEAR_BAND_PER_ROW);
  const farBandY = screenBottomPx + 2;

  const verticalAngleDeg = Math.round(
    (Math.atan2(screenCenterY - eyeY, eyeZ) * 180) / Math.PI,
  );
  const horizontalAngleDeg = Math.round(
    (Math.atan2(Math.abs(eyeX), eyeZ) * 180) / Math.PI,
  );

  const distance = seat.rowIndex / Math.max(ROW_SEAT_COUNTS.length - 1, 1);
  const distanceLabel =
    distance < 0.3 ? "Up close" : distance < 0.7 ? "Ideal distance" : "Wide & relaxed";
  const angleLabel =
    horizontalAngleDeg < 4
      ? "Dead center"
      : `${horizontalAngleDeg}° ${eyeX < 0 ? "left" : "right"}`;
  const tiltLabel = verticalAngleDeg < 5 ? "Near eye-level" : `Looking up ${verticalAngleDeg}°`;

  const cls = SEAT_CLASSES[seat.classId];
  const nearAc = isNearAcVent(seat.rowIndex);

  const svg = (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="h-auto w-full bg-neutral-950">
      <defs>
        <radialGradient id="houseGlow" cx="50%" cy="0%" r="80%">
          <stop offset="0%" stopColor="#1e293b" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#020617" stopOpacity="1" />
        </radialGradient>
        <linearGradient id="screenStill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#6366f1" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      <rect width={VIEW_W} height={VIEW_H} fill="url(#houseGlow)" />

      {/* screen glow -- a bigger, softer halo for IMAX's towering screen */}
      <polygon
        points={screenPoints}
        fill="url(#screenStill)"
        opacity={format === "IMAX" ? 0.35 : 0.25}
        filter={format === "IMAX" ? "blur(10px)" : "blur(6px)"}
      />
      <polygon
        points={screenPoints}
        fill="url(#screenStill)"
        stroke="#e2e8f0"
        strokeOpacity="0.4"
        strokeWidth="1.5"
      />
      {format === "3D" && (
        <>
          <polygon
            points={screenPoints}
            fill="none"
            stroke="#f472b6"
            strokeOpacity="0.35"
            strokeWidth="1"
            transform="translate(-2, 0)"
          />
          <polygon
            points={screenPoints}
            fill="none"
            stroke="#22d3ee"
            strokeOpacity="0.35"
            strokeWidth="1"
            transform="translate(2, 0)"
          />
        </>
      )}

      {/* rows of heads ahead -- the row right in front sits low and big,
          each row further toward the screen sits a little higher and
          smaller, the way stadium seating actually recedes */}
      {headRows.map((rowIndex, rank) => {
        const rowCount = ROW_SEAT_COUNTS[rowIndex] ?? 14;
        const rowWidth = rowCount * SEAT_SPACING;
        const rowY = BASE_EYE_HEIGHT + rowIndex * RISER_HEIGHT + 0.22;
        const rowZ = FRONT_ROW_DEPTH + rowIndex * ROW_SPACING;
        const seatsInRow = 7;

        const t = headRows.length > 1 ? rank / (headRows.length - 1) : 0;
        const tEased = Math.pow(t, ROW_EASE);
        const rowCy = lerp(nearBandY, farBandY, tEased);
        const rowR = lerp(NEAR_HEAD_R, FAR_HEAD_R, tEased);
        const spreadScale = lerp(1, 0.3, tEased);
        const opacity = lerp(0.92, 0.38, tEased);

        return Array.from({ length: seatsInRow }).map((_, j) => {
          const hx = -rowWidth / 2 + (rowWidth / (seatsInRow - 1)) * j;
          const b = bearing(camera, [hx, rowY, rowZ]);
          const cx = VIEW_W / 2 + (b.angleX - centerAngleX) * fitScale * spreadScale;
          return (
            <Moviegoer
              key={`${rowIndex}-${j}`}
              seatKey={`${rowIndex}-${j}`}
              cx={cx}
              cy={rowCy}
              r={rowR}
              opacity={opacity}
            />
          );
        });
      })}

      {/* armrest silhouettes framing the viewer's own seat */}
      <rect x="0" y="206" width="36" height="34" rx="4" fill="#09090b" />
      <rect x="364" y="206" width="36" height="34" rx="4" fill="#09090b" />
    </svg>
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

        {svg}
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
              {svg}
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
