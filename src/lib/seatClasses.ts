import { SeatClass, SeatClassId } from "./types";

export const SEAT_CLASSES: Record<SeatClassId, SeatClass> = {
  classic: {
    id: "classic",
    label: "Classic",
    price: 12,
    dot: "bg-slate-500",
    selectedBg: "bg-sky-400 text-neutral-950",
    mutedBg: "bg-slate-600/40 text-zinc-300 hover:bg-slate-500/60",
    glow: "ring-2 ring-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.8)]",
    description: "Great value, front & mid rows",
    legroom: "Standard legroom",
  },
  premium: {
    id: "premium",
    label: "Premium",
    price: 17,
    dot: "bg-amber-500",
    selectedBg: "bg-amber-400 text-neutral-950",
    mutedBg: "bg-amber-700/40 text-amber-100 hover:bg-amber-600/60",
    glow: "ring-2 ring-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.8)]",
    description: "Wider seats, better sightline",
    legroom: "Extra legroom",
  },
  recliner: {
    id: "recliner",
    label: "Recliner",
    price: 23,
    dot: "bg-rose-500",
    selectedBg: "bg-rose-400 text-neutral-950",
    mutedBg: "bg-rose-700/40 text-rose-100 hover:bg-rose-600/60",
    glow: "ring-2 ring-rose-300 shadow-[0_0_12px_rgba(251,113,133,0.8)]",
    description: "Full recline, back-row comfort",
    legroom: "Extra-wide, full recline",
  },
};

export const SEAT_CLASS_ORDER: SeatClassId[] = ["classic", "premium", "recliner"];
