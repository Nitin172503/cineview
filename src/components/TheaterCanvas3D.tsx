"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Seat } from "@/lib/types";
import { ROW_SEAT_COUNTS } from "@/lib/seatLayout";

type Vec3 = [number, number, number];
export type Format = "2D" | "3D" | "IMAX";

export interface ScreenSpec {
  width: number;
  height: number;
  bottom: number;
  fov: number;
}

const SEAT_SPACING = 0.52;
const ROW_SPACING = 1.05;
const FRONT_ROW_DEPTH = 5.5;
const RISER_HEIGHT = 0.18;
const BASE_EYE_HEIGHT = 1.15;
const ROWS_OF_HEADS_SHOWN = 8;

function seededRandom(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h % 1000) / 1000;
}

const SILHOUETTE_TONES = ["#2a2636", "#332c40", "#242e3d", "#3a2f1e", "#243038"];

// Points the real perspective camera at the seat's eye position and the
// screen's center -- OrbitControls then takes over from this starting
// orientation, so looking around stays anchored to this seat's own view.
function CameraRig({ eye, target }: { eye: Vec3; target: Vec3 }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(eye[0], eye[1], eye[2]);
    camera.lookAt(target[0], target[1], target[2]);
  }, [eye, target, camera]);
  return null;
}

// A seated moviegoer seen from behind: a capsule torso and a head, enough
// to read as a person in a dark theater without the cost of real geometry.
function Moviegoer3D({ seatKey, position }: { seatKey: string; position: Vec3 }) {
  const seed = seededRandom(seatKey);
  const tone = SILHOUETTE_TONES[Math.floor(seed * SILHOUETTE_TONES.length)];
  const tilt = (seed - 0.5) * 0.5;
  const scale = 0.85 + seed * 0.25;

  return (
    <group position={position} rotation={[0, tilt, 0]} scale={scale}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <capsuleGeometry args={[0.16, 0.22, 4, 8]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={0.25} roughness={1} />
      </mesh>
      <mesh position={[0, 0.46, 0]} castShadow>
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={0.25} roughness={1} />
      </mesh>
    </group>
  );
}

function Crowd({ seat }: { seat: Seat }) {
  const headRows = useMemo(
    () =>
      Array.from(
        { length: Math.min(seat.rowIndex, ROWS_OF_HEADS_SHOWN) },
        (_, i) => seat.rowIndex - 1 - i,
      ),
    [seat.rowIndex],
  );

  return (
    <>
      {headRows.map((rowIndex) => {
        const rowCount = ROW_SEAT_COUNTS[rowIndex] ?? 14;
        const rowWidth = rowCount * SEAT_SPACING;
        const rowY = BASE_EYE_HEIGHT + rowIndex * RISER_HEIGHT - 0.55;
        const rowZ = FRONT_ROW_DEPTH + rowIndex * ROW_SPACING;
        const seatsInRow = 7;

        return Array.from({ length: seatsInRow }).map((_, j) => {
          const hx = -rowWidth / 2 + (rowWidth / (seatsInRow - 1)) * j;
          return (
            <Moviegoer3D
              key={`${rowIndex}-${j}`}
              seatKey={`${rowIndex}-${j}`}
              position={[hx, rowY, rowZ]}
            />
          );
        });
      })}
    </>
  );
}

// A soft vertical gradient baked into a tiny canvas texture, so the screen
// reads as lit from within rather than a flat color -- independent of
// scene lighting, the way a real projected image would.
function useScreenTexture() {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#7dd3fc");
    grad.addColorStop(0.55, "#6366f1");
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 256);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
}

function Screen({
  spec,
  format,
  centerY,
  showing,
}: {
  spec: ScreenSpec;
  format: Format;
  centerY: number;
  showing: boolean;
}) {
  const texture = useScreenTexture();
  const baseIntensity = format === "IMAX" ? 0.75 : 0.5;

  return (
    <group>
      <mesh position={[0, centerY, 0]}>
        <planeGeometry args={[spec.width, spec.height]} />
        <meshStandardMaterial
          map={texture}
          emissive="#ffffff"
          emissiveMap={texture ?? undefined}
          emissiveIntensity={showing ? baseIntensity : baseIntensity * 0.18}
          toneMapped={false}
        />
      </mesh>
      {format === "3D" && showing && (
        <>
          <mesh position={[-0.06, centerY, 0.01]}>
            <planeGeometry args={[spec.width, spec.height]} />
            <meshBasicMaterial color="#f472b6" transparent opacity={0.12} />
          </mesh>
          <mesh position={[0.06, centerY, 0.02]}>
            <planeGeometry args={[spec.width, spec.height]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.12} />
          </mesh>
        </>
      )}
      <pointLight
        position={[0, centerY, 1.4]}
        intensity={(format === "IMAX" ? 2.4 : 1.4) * (showing ? 1 : 0.2)}
        color="#60a5fa"
        distance={20}
        decay={2}
      />
    </group>
  );
}

// Small amber wall sconces and floor aisle lights -- the house lights that
// are up before the trailers start and after the credits roll, and dimmed
// (but never fully off, like real theater safety lighting) once the movie
// is showing on screen.
const SCONCE_Z = [7, 10.5, 14, 17.5, 21];
const AISLE_LIGHT_Z = [6.5, 9.5, 12.5, 15.5, 18.5, 21.5];

function WallSconce({ x, z, on }: { x: number; z: number; on: boolean }) {
  return (
    <group position={[x, 2.1, z]}>
      <mesh>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial
          color="#f4c177"
          emissive="#f4c177"
          emissiveIntensity={on ? 1.4 : 0.25}
          toneMapped={false}
        />
      </mesh>
      {on && (
        <pointLight color="#f4c177" intensity={1.1} distance={4.5} decay={2} />
      )}
    </group>
  );
}

function AisleLight({ z, on }: { z: number; on: boolean }) {
  return (
    <mesh position={[0, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.07, 10]} />
      <meshStandardMaterial
        color="#f4c177"
        emissive="#f4c177"
        emissiveIntensity={on ? 1.6 : 0.3}
        toneMapped={false}
      />
    </mesh>
  );
}

function TheaterLighting({ on }: { on: boolean }) {
  return (
    <>
      {SCONCE_Z.map((z) => (
        <WallSconce key={`l-${z}`} x={-4.9} z={z} on={on} />
      ))}
      {SCONCE_Z.map((z) => (
        <WallSconce key={`r-${z}`} x={4.9} z={z} on={on} />
      ))}
      {AISLE_LIGHT_Z.map((z) => (
        <AisleLight key={`a-${z}`} z={z} on={on} />
      ))}
    </>
  );
}

export default function TheaterCanvas3D({
  eye,
  target,
  spec,
  format,
  seat,
}: {
  eye: Vec3;
  target: Vec3;
  spec: ScreenSpec;
  format: Format;
  seat: Seat;
}) {
  const centerY = target[1];
  const [houseLightsOn, setHouseLightsOn] = useState(false);

  return (
    <div className="relative aspect-[5/3] w-full cursor-grab bg-neutral-950 active:cursor-grabbing">
      <Canvas dpr={[1, 1.5]} gl={{ antialias: true }}>
        <color attach="background" args={["#020309"]} />
        <fog attach="fog" args={["#020309", 9, 26]} />
        <ambientLight intensity={houseLightsOn ? 0.85 : 0.4} />
        <hemisphereLight args={["#1e293b", "#020309", houseLightsOn ? 1.1 : 0.6]} />

        <PerspectiveCamera makeDefault fov={spec.fov} near={0.1} far={60} />
        <CameraRig eye={eye} target={target} />
        <OrbitControls
          target={target}
          enablePan={false}
          enableZoom={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.5}
          minAzimuthAngle={-0.55}
          maxAzimuthAngle={0.55}
          minPolarAngle={Math.PI / 2 - 0.3}
          maxPolarAngle={Math.PI / 2 + 0.22}
        />

        <Screen spec={spec} format={format} centerY={centerY} showing={!houseLightsOn} />
        <TheaterLighting on={houseLightsOn} />
        <Crowd seat={seat} />

        <mesh position={[0, -0.02, 6]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#050505" roughness={1} />
        </mesh>
      </Canvas>
      <button
        type="button"
        onClick={() => setHouseLightsOn((v) => !v)}
        className="absolute left-2 top-2 rounded-full bg-black/50 px-2.5 py-1 text-[10px] font-medium text-zinc-200 backdrop-blur-sm transition-colors hover:bg-black/70"
      >
        {houseLightsOn ? "☀ House lights · tap for showtime" : "🎬 Showing · tap for house lights"}
      </button>
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-zinc-400">
        Drag to look around
      </span>
    </div>
  );
}
