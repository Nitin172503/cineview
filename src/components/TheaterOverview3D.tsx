"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Seat, SeatClassId, Showtime } from "@/lib/types";

type Format = Showtime["format"];

// Shares the same "meter-ish" world units as the per-seat 3D preview, so
// the hall this draws is geometrically the same one that preview looks
// out from -- just viewed from above and behind instead of from a seat.
const SEAT_SPACING = 0.52;
const ROW_SPACING = 1.05;
const FRONT_ROW_DEPTH = 5.5;
const RISER_HEIGHT = 0.18;
const BASE_EYE_HEIGHT = 1.15;

const CLASS_COLOR: Record<SeatClassId, string> = {
  classic: "#64748b",
  premium: "#f59e0b",
  recliner: "#f43f5e",
};

const SELECTED_COLOR = "#38bdf8";
const BOOKED_COLOR = "#2a2a30";

const SCREEN_WIDTH_BY_FORMAT: Record<Format, number> = {
  "2D": 11,
  "3D": 12,
  IMAX: 20,
};

function SeatBlock({
  position,
  color,
  selected,
}: {
  position: [number, number, number];
  color: string;
  selected: boolean;
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={[0.38, selected ? 0.34 : 0.22, 0.4]} />
      <meshStandardMaterial
        color={color}
        emissive={selected ? color : "#000000"}
        emissiveIntensity={selected ? 0.9 : 0}
        roughness={0.7}
      />
    </mesh>
  );
}

function Hall({
  seats,
  selectedIds,
  format,
}: {
  seats: Seat[];
  selectedIds: string[];
  format: Format;
}) {
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const screenWidth = SCREEN_WIDTH_BY_FORMAT[format];

  return (
    <>
      <mesh position={[0, 3, -0.3]}>
        <planeGeometry args={[screenWidth, 4.5]} />
        <meshStandardMaterial
          color="#1e293b"
          emissive="#38bdf8"
          emissiveIntensity={0.35}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, 3, 1]} intensity={1.2} color="#60a5fa" distance={16} decay={2} />

      {seats.map((seat) => {
        const x = seat.colOffsetFromCenter * SEAT_SPACING;
        const y = BASE_EYE_HEIGHT + seat.rowIndex * RISER_HEIGHT - 1;
        const z = FRONT_ROW_DEPTH + seat.rowIndex * ROW_SPACING;
        const isSelected = selected.has(seat.id);
        const color =
          seat.status === "booked"
            ? BOOKED_COLOR
            : isSelected
              ? SELECTED_COLOR
              : CLASS_COLOR[seat.classId];
        return (
          <SeatBlock
            key={seat.id}
            position={[x, isSelected ? y + 0.12 : y, z]}
            color={color}
            selected={isSelected}
          />
        );
      })}

      <mesh position={[0, 0.3, 11]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#09090b" roughness={1} />
      </mesh>
    </>
  );
}

export default function TheaterOverview3D({
  seats,
  selectedIds,
  format,
}: {
  seats: Seat[];
  selectedIds: string[];
  format: Format;
}) {
  return (
    <div className="relative aspect-[16/9] w-full cursor-grab overflow-hidden rounded-xl border border-black/10 bg-neutral-950 active:cursor-grabbing dark:border-white/10">
      <Canvas dpr={[1, 1.5]} gl={{ antialias: true }}>
        <color attach="background" args={["#020309"]} />
        <fog attach="fog" args={["#020309", 14, 34]} />
        <ambientLight intensity={0.45} />
        <hemisphereLight args={["#1e293b", "#020309", 0.6]} />

        <PerspectiveCamera makeDefault position={[0, 11, 23]} fov={48} near={0.1} far={70} />
        <OrbitControls
          target={[0, 1.5, 8]}
          enablePan={false}
          minDistance={10}
          maxDistance={30}
          minPolarAngle={0.3}
          maxPolarAngle={Math.PI / 2 - 0.05}
          enableDamping
          dampingFactor={0.08}
        />

        <Hall seats={seats} selectedIds={selectedIds} format={format} />
      </Canvas>
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-zinc-400">
        Drag to orbit the hall · pick seats below
      </span>
    </div>
  );
}
