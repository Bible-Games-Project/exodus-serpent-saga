// Ramses on horseback (phase 4) — the maintainer's PNG (2026-12-04,
// ramses-horse-supplied.png) replaces the war chariot. It is split by
// scripts/enemy-redraw/split-ramses-horse.mjs into the horse + rider body, the
// raised staff arm (turns at the shoulder for the spells) and the four legs,
// each cut at the knee / hock and the fetlock and driven by the shared horse
// rig (horseGait.ts) like the spear knight: planted hooves, folding knees.
import bodyAsset from "@/assets/ramses-horse-body.png";
import armAsset from "@/assets/ramses-horse-arm.png";
import h1a from "@/assets/ramses-horse-leg-h1-a.png";
import h1b from "@/assets/ramses-horse-leg-h1-b.png";
import h1c from "@/assets/ramses-horse-leg-h1-c.png";
import h2a from "@/assets/ramses-horse-leg-h2-a.png";
import h2b from "@/assets/ramses-horse-leg-h2-b.png";
import h2c from "@/assets/ramses-horse-leg-h2-c.png";
import f1a from "@/assets/ramses-horse-leg-f1-a.png";
import f1b from "@/assets/ramses-horse-leg-f1-b.png";
import f1c from "@/assets/ramses-horse-leg-f1-c.png";
import f2a from "@/assets/ramses-horse-leg-f2-a.png";
import f2b from "@/assets/ramses-horse-leg-f2-b.png";
import f2c from "@/assets/ramses-horse-leg-f2-c.png";
import { drawHorseLeg, gaitRadPerPx, HORSE_STILL, KNIGHT_GALLOP, KNIGHT_GALLOP_OFFSETS, KNIGHT_WALK, WALK_OFFSETS, type HorseGait, type HorseLegRig } from "./horseGait";

export const RAMSES_HORSE_ART = {
  W: 606,
  H: 649,
  /** Rider's head matches standing Ramses (~1/7 of his 158 px). */
  PX: 0.42,
  /** horse's centre (between the hind and fore legs) */
  CX: 300,
  /** bottom of the hooves */
  FOOT_Y: 622,
  /** shoulder pivot of the staff arm, and the arm layer's top-left */
  ARM_PIVOT: { x: 238, y: 150 },
  ARM_AT: { x: 156, y: 0 },
  /** top of the staff's crook, where the spells leave */
  STAFF_TIP: { x: 252, y: 8 },
} as const;

/** Spell: the staff is drawn back for this long (s), then thrust forward to throw. */
export const RAMSES_CAST_WINDUP = 0.6;
/** Arm turn at the moment the orbs leave (the thrust); the muzzle uses it too. */
export const RAMSES_CAST_RELEASE_ARM = 0.45;
/** Charge warning: the horse rears up for this long (s). */
export const RAMSES_CHARGE_REAR = 0.65;

/** Leg length relative to the spear knight's (strides are in knight px). */
const LEG_SCALE = 142 / 359;
/** Stride phase per world px for the walk and the gallop. */
export const RAMSES_HORSE_WALK_RAD_PER_PX = gaitRadPerPx(KNIGHT_WALK, LEG_SCALE, RAMSES_HORSE_ART.PX);
export const RAMSES_HORSE_GALLOP_RAD_PER_PX = gaitRadPerPx(KNIGHT_GALLOP, LEG_SCALE, RAMSES_HORSE_ART.PX);

/** From split-ramses-horse.mjs. h1/f1 are the far legs, h2/f2 the near ones. */
const LEGS = {
  h1: { kind: "hind", hip: { x: 179.5, y: 480 }, knee: [165, 522], fetlock: [194.5, 588], seg: [[143, 466, 82, 56], [150, 509, 64, 79], [143, 570, 88, 56]] },
  h2: { kind: "hind", hip: { x: 131.5, y: 480 }, knee: [118.5, 520], fetlock: [119, 588], seg: [[99, 466, 60, 54], [99, 505, 37, 83], [102, 573, 41, 54]] },
  f1: { kind: "fore", hip: { x: 426.5, y: 472 }, knee: [423.5, 515], fetlock: [423.5, 585], seg: [[400, 458, 43, 57], [404, 499, 39, 86], [405, 569, 60, 58]] },
  f2: { kind: "fore", hip: { x: 463.5, y: 472 }, knee: [461.5, 515], fetlock: [472, 585], seg: [[444, 458, 41, 57], [444, 498, 46, 87], [444, 569, 70, 56]] },
} as const satisfies Record<string, HorseLegRig>;
const URLS = { h1: [h1a, h1b, h1c], h2: [h2a, h2b, h2c], f1: [f1a, f1b, f1c], f2: [f2a, f2b, f2c] } as const;
type LegId = keyof typeof LEGS;

type Layers = { body: HTMLImageElement; arm: HTMLImageElement } & Record<LegId, HTMLImageElement[]>;
let layers: Layers | null = null;
const load = (u: string) => { const i = new Image(); i.src = u; return i; };

export function ensureRamsesHorseArt(): boolean {
  if (typeof document === "undefined") return false;
  if (!layers) layers = { body: load(bodyAsset), arm: load(armAsset), h1: URLS.h1.map(load), h2: URLS.h2.map(load), f1: URLS.f1.map(load), f2: URLS.f2.map(load) };
  const l = layers;
  return [l.body, l.arm, ...l.h1, ...l.h2, ...l.f1, ...l.f2].every((i) => i.complete && i.naturalWidth > 0);
}

/** Pitch pivots (sprite px): the rear turns around the hind hooves, the gallop rock around the saddle. */
const REAR_PIVOT = { x: 150, y: 615 };
const SADDLE = { x: 300, y: 420 };
/** How far the horse rears up at full height (radians). */
const REAR_MAX = 0.42;

export type RamsesHorsePose = {
  x: number;
  groundY: number;
  flip: 1 | -1;
  /** stride phase (radians); one stride = 2π */
  stride: number;
  moving: boolean;
  gallop: boolean;
  /** 0..1 how far the horse is reared up (charge warning) */
  rear: number;
  /** staff arm turn at the shoulder (radians, + = forward toward the face) */
  arm: number;
  /** 0..1 magic glow at the staff's crook */
  glow: number;
  time: number;
};

/** Rotate sprite point (x, y) by `a` around (cx, cy). */
function turn(x: number, y: number, cx: number, cy: number, a: number) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: cx + (x - cx) * c - (y - cy) * s, y: cy + (x - cx) * s + (y - cy) * c };
}

/** Body sink (sprite px) and pitch for a pose — shared by the drawing and the staff tip. */
function bodyMotion(p: Pick<RamsesHorsePose, "stride" | "moving" | "gallop" | "rear" | "time">) {
  const u = p.stride / (Math.PI * 2);
  let dy = 0, pitch = 0;
  if (p.moving && p.gallop) {
    const g = KNIGHT_GALLOP, off = KNIGHT_GALLOP_OFFSETS;
    const loadOf = (o: number) => { const q = (u + o) - Math.floor(u + o); return q < g.duty ? Math.sin((Math.PI * q) / g.duty) : 0; };
    const hind = Math.max(loadOf(off.hindFar), loadOf(off.hindNear));
    const fore = Math.max(loadOf(off.foreFar), loadOf(off.foreNear));
    dy = 10 * Math.max(hind, fore) - 6;
    pitch = 0.05 * (fore - hind);
  } else if (p.moving) {
    dy = 3 * Math.sin(Math.PI * 4 * u);
  } else {
    // Breathing while he stands.
    dy = Math.sin(p.time * 1.6) * 1.5;
  }
  return { dy, pitch, rear: -REAR_MAX * p.rear };
}

/** Sprite-space position of the staff's crook for this pose (before flip/scale). */
function staffTipSprite(arm: number, motion: { dy: number; pitch: number; rear: number }) {
  const { STAFF_TIP: T, ARM_PIVOT: P } = RAMSES_HORSE_ART;
  let q = turn(T.x, T.y, P.x, P.y, arm);
  q = { x: q.x, y: q.y + motion.dy };
  if (motion.pitch) q = turn(q.x, q.y, SADDLE.x, SADDLE.y, motion.pitch);
  if (motion.rear) q = turn(q.x, q.y, REAR_PIVOT.x, REAR_PIVOT.y, motion.rear);
  return q;
}

/**
 * Screen / world offset of the staff's crook from the hooves' ground point,
 * for a standing or walking pose with the arm at `arm` (spells leave here).
 */
export function ramsesHorseStaffOffset(flip: 1 | -1, arm: number): { x: number; y: number } {
  const { PX, CX, FOOT_Y } = RAMSES_HORSE_ART;
  const q = staffTipSprite(arm, { dy: 0, pitch: 0, rear: 0 });
  return { x: (q.x - CX) * PX * flip, y: (q.y - FOOT_Y) * PX };
}

export function drawRamsesHorseArt(ctx: CanvasRenderingContext2D, pose: RamsesHorsePose): boolean {
  if (!ensureRamsesHorseArt() || !layers) return false;
  const { W, H, PX, CX, FOOT_Y, ARM_PIVOT, ARM_AT } = RAMSES_HORSE_ART;
  const l = layers;
  const m = bodyMotion(pose);
  const rearing = pose.rear > 0.02;
  const gait: HorseGait = rearing || !pose.moving ? HORSE_STILL : pose.gallop ? KNIGHT_GALLOP : KNIGHT_WALK;
  const off = pose.gallop ? KNIGHT_GALLOP_OFFSETS : WALK_OFFSETS;
  const u = pose.moving ? pose.stride / (Math.PI * 2) : 0;
  const offsets: Record<LegId, number> = { h1: off.hindFar, h2: off.hindNear, f1: off.foreFar, f2: off.foreNear };

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(Math.round(pose.x), Math.round(pose.groundY));
  if (pose.flip === -1) ctx.scale(-1, 1);
  ctx.translate(-CX * PX, -FOOT_Y * PX);
  const pivot = (p: { x: number; y: number }, a: number) => {
    ctx.translate(p.x * PX, p.y * PX);
    ctx.rotate(a);
    ctx.translate(-p.x * PX, -p.y * PX);
  };
  if (m.rear) pivot(REAR_PIVOT, m.rear);
  if (m.pitch) pivot(SADDLE, m.pitch);

  // Far legs, near legs, then the body over every hip.
  for (const id of ["h1", "f1", "h2", "f2"] as LegId[]) {
    if (rearing && LEGS[id].kind === "fore") {
      // Reared up: the fore legs paw the air, tucked high and kicking.
      const kick = 0.62 + 0.12 * Math.sin(pose.time * 14 + (id === "f1" ? 0 : 1.7));
      drawHorseLeg(ctx, l[id], LEGS[id], kick, { ...KNIGHT_GALLOP, liftFore: 125 * pose.rear }, PX, 0, m.dy, LEG_SCALE);
    } else {
      drawHorseLeg(ctx, l[id], LEGS[id], u + offsets[id], gait, PX, 0, m.dy, LEG_SCALE);
    }
  }
  ctx.drawImage(l.body, 0, m.dy * PX, W * PX, H * PX);

  // Staff arm, turning at the shoulder.
  ctx.save();
  ctx.translate(0, m.dy * PX);
  pivot(ARM_PIVOT, pose.arm);
  ctx.drawImage(l.arm, ARM_AT.x * PX, ARM_AT.y * PX, l.arm.naturalWidth * PX, l.arm.naturalHeight * PX);
  ctx.restore();
  ctx.restore();

  if (pose.glow > 0.01) drawStaffGlow(ctx, pose, m);
  return true;
}

/** Spell light gathering at the crook: a warm halo, a ring of runes and sparks. */
function drawStaffGlow(ctx: CanvasRenderingContext2D, pose: RamsesHorsePose, m: ReturnType<typeof bodyMotion>) {
  const { PX, CX, FOOT_Y } = RAMSES_HORSE_ART;
  const q = staffTipSprite(pose.arm, m);
  const x = Math.round(pose.x + (q.x - CX) * PX * pose.flip);
  const y = Math.round(pose.groundY + (q.y - FOOT_Y) * PX);
  const g = Math.min(1, pose.glow), t = pose.time;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const R = 10 + 16 * g;
  const halo = ctx.createRadialGradient(x, y, 0, x, y, R * 1.6);
  halo.addColorStop(0, `rgba(255,240,170,${0.85 * g})`);
  halo.addColorStop(0.35, `rgba(255,150,40,${0.55 * g})`);
  halo.addColorStop(1, "rgba(200,30,20,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, R * 1.6, 0, Math.PI * 2); ctx.fill();
  // Orbiting sparks (square, on the pixel grid).
  for (let i = 0; i < 7; i++) {
    const a = t * (3 + (i % 3)) + (i * Math.PI * 2) / 7;
    const r = R * (0.8 + 0.25 * Math.sin(t * 5 + i));
    const sz = i % 2 ? 3 : 2;
    ctx.fillStyle = i % 3 === 0 ? "#fff3b0" : i % 3 === 1 ? "#ffb347" : "#ff5a3c";
    ctx.globalAlpha = g;
    ctx.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r * 0.8) - 1, sz, sz);
  }
  ctx.globalAlpha = 0.9 * g;
  ctx.fillStyle = "#fffbe6";
  ctx.fillRect(x - 2, y - 2, 4, 4);
  ctx.restore();
}
