import type { Entity, GameState } from "./types";
import type { Prop } from "./props";
import { snd } from "./audio/gameSound";
import {
  PROP_P, Pix, ramp, hash, blob, line, rect, pixCanvas,
  GOLD, TERRACOTTA, MUD, PALM_GREEN, TRUNK, DRYGRASS, NEMES_BLUE, PAINT_RED, LINEN, GOATHAIR, LIMESTONE,
  type Collider, type Painted,
} from "./propPaint";

/**
 * Dwellings: tents of every size, Hebrew mud-brick houses with frightened
 * people on the roof and at the windows, and whitewashed Egyptian houses with
 * people cheering on the roof or an archer who shoots at Moses (tickPropLife).
 * The people are scenery: small pixel figures painted once per pose frame into
 * tiny canvases and stamped on top of the cached house.
 */

const OCHRE = [0x6a4418, 0x8c5c22, 0xae7a32, 0xc89a4a, 0xdcb468];
const INDIGO = [0x1e2440, 0x2c365e, 0x3e4c7e, 0x58689a, 0x7a8ab4];
const WHITEWASH = [0x8c8270, 0xb4aa94, 0xd4ccb6, 0xebe5d2, 0xf8f4e8];
const MADDER = [0x5a2018, 0x7e3024, 0xa04432, 0xbc5c44];

// ---------------------------------------------------------------- tents

type TentSpec = {
  /** Width in cells. */ w: number;
  /** Ridge and eave heights above the ground (cells). */ peak: number; eave: number;
  poles: number[]; cols: number[];
  pattern?: "stripes" | "redstripes" | "panels" | "band" | "patches";
  rug?: boolean; aframe?: boolean;
};

/** 0/1 the first two tents, 2/3 small, 4/6 large, 5/7 medium. */
const TENTS: TentSpec[] = [
  { w: 74, peak: 39, eave: 25, poles: [0.18, 0.5, 0.82], cols: GOATHAIR, pattern: "stripes" },
  { w: 74, peak: 39, eave: 25, poles: [0.18, 0.5, 0.82], cols: LINEN, pattern: "redstripes" },
  { w: 40, peak: 27, eave: 17, poles: [0.25, 0.75], cols: GOATHAIR, pattern: "stripes" },
  { w: 34, peak: 28, eave: 0, poles: [0.5], cols: OCHRE, aframe: true },
  { w: 110, peak: 44, eave: 28, poles: [0.1, 0.3, 0.5, 0.7, 0.9], cols: GOATHAIR, pattern: "band", rug: true },
  { w: 60, peak: 34, eave: 22, poles: [0.22, 0.5, 0.78], cols: INDIGO, pattern: "panels" },
  { w: 96, peak: 42, eave: 27, poles: [0.14, 0.38, 0.62, 0.86], cols: LINEN, pattern: "band", rug: true },
  { w: 56, peak: 33, eave: 21, poles: [0.25, 0.75], cols: OCHRE, pattern: "patches" },
];
export const TENT_VARIANTS = TENTS.length;

function tentPattern(s: TentSpec, i: number, y: number, t: number, roof: boolean, u: number): number | null {
  const pat = s.pattern;
  if (pat === "redstripes" && (roof ? Math.floor(u * 4) % 2 === 1 : Math.floor(y / 4) % 3 === 1)) return ramp(PAINT_RED, t, i, y, 0.4);
  if (pat === "band" && roof && u > 0.55 && u < 0.8) return ramp(s.cols === LINEN ? NEMES_BLUE : LINEN, t, i, y, 0.4);
  if (pat === "band" && !roof && y % 7 < 2 && s.cols === LINEN) return ramp(Math.floor(i / 3) % 2 ? GOLD : PAINT_RED, t, i, y, 0.4);
  if (pat === "panels" && Math.floor(i / 9) % 2 === 1) return ramp(LINEN, t + 0.05, i, y, 0.4);
  if (pat === "patches") {
    const bx = Math.floor(i / 7), by = Math.floor(y / 5);
    const h = hash(bx, by, 21);
    if (h < 0.12) return ramp(LINEN, t, i, y, 0.4);
    if (h > 0.9) return ramp(MADDER, t, i, y, 0.4);
    if (h > 0.83) return ramp(GOATHAIR, t + 0.2, i, y, 0.4);
  }
  return null;
}

/** A tent: a fabric roof sagging between its poles over a front curtain raised in the middle (or a small A-frame). */
export function tent(v: number, rnd: () => number): Painted {
  const s = TENTS[v % TENTS.length];
  const C = s.cols, W = s.w, x0 = 9;
  const by = s.peak + 8;
  const p = new Pix(W + 18, by + 3);
  if (s.aframe) {
    // two sloping sides from a ridge, a dark triangular doorway
    const top = by - s.peak;
    for (let y = top; y < by; y++) {
      const hw = ((y - top) / (by - top)) * (W / 2);
      const ow = Math.max(0, ((y - top - 9) / (by - top - 9)) * (W * 0.2));
      for (let i = -Math.round(hw); i < Math.round(hw); i++) {
        const x = x0 + W / 2 + i;
        let col: number;
        if (Math.abs(i + 0.5) < ow) col = y > by - 3 ? GOATHAIR[2] : 0x18120c;
        else {
          const t = (i < 0 ? 0.7 : 0.38) - ((y - top) / (by - top)) * 0.15 + (Math.abs(i) % 6 === 0 ? -0.1 : 0);
          col = ramp(C, t, x, y, 0.5);
          if (Math.abs(i + 0.5) >= hw - 1.2) col = C[i < 0 ? 4 : 1];
        }
        p.set(x, y, col);
      }
    }
    rect(p, x0 + W / 2 - 1, top - 3, 1, 4, TRUNK[2]);
    line(p, x0 + 1, by - 1, x0 - 5, by, LINEN[2]); line(p, x0 + W - 2, by - 1, x0 + W + 4, by, LINEN[1]);
    rect(p, x0 - 6, by - 1, 1, 2, TRUNK[1]); rect(p, x0 + W + 4, by - 1, 1, 2, TRUNK[1]);
  } else {
    const poles = s.poles.map((f) => f * W);
    const dist = (i: number) => Math.min(...poles.map((q) => Math.abs(i - q)));
    const sag = Math.max(4, Math.round(s.peak / 5.5)), esag = Math.round(sag / 1.8);
    const yb = (i: number) => Math.round(by - s.peak + Math.min(sag, dist(i) * 0.32));
    const yf = (i: number) => Math.round(by - s.eave + Math.min(esag, dist(i) * 0.16));
    const openL = Math.round(W * 0.5 - Math.max(6, W * 0.12)), openR = Math.round(W * 0.5 + Math.max(6, W * 0.12));
    for (let i = 0; i < W; i++) {
      const b = yb(i), f = yf(i);
      for (let y = b; y < f; y++) {
        const u = (y - b) / Math.max(1, f - b);
        const strip = Math.floor(u * 4);
        let t = 0.72 - u * 0.2 - (i / W) * 0.18 + (s.pattern === "stripes" || s.pattern === "band" ? (strip % 2 ? -0.08 : 0.04) : 0);
        if (y === b) t += 0.15;
        p.set(x0 + i, y, tentPattern(s, i, y, t, true, u) ?? ramp(C, t, x0 + i, y, 0.5));
      }
      for (let y = f; y < by; y++) {
        const open = i >= openL && i < openR && y > f + 1;
        let col: number;
        if (open) col = y >= by - 3 ? ((i + y) % 4 < 2 ? PAINT_RED[1] : GOLD[1]) : 0x18120c;
        else {
          const t = 0.4 + Math.sin(i * 0.9) * 0.07 - (y === f ? -0.25 : y === f + 1 ? 0.12 : 0) - (y > by - 3 ? 0.1 : 0) - (i / W) * 0.1;
          col = tentPattern(s, i, y, t, false, 0) ?? ramp(C, t, x0 + i, y, 0.5);
        }
        p.set(x0 + i, y, col);
      }
    }
    for (let y = yf(openL) + 1; y < by; y++) { p.set(x0 + openL, y, C[C.length - 1]); p.set(x0 + openR - 1, y, C[1]); }
    rect(p, x0 + Math.round(W * 0.5), yf(W * 0.5), 1, by - yf(W * 0.5) - 3, TRUNK[2]);
    line(p, x0, yf(0) + 1, x0 - 7, by, LINEN[2]);
    line(p, x0 + W - 1, yf(W - 1) + 1, x0 + W + 6, by, LINEN[1]);
    rect(p, x0 - 8, by - 1, 1, 2, TRUNK[1]); rect(p, x0 + W + 6, by - 1, 1, 2, TRUNK[1]);
    if (s.rug) {
      // a woven rug spread before the door: flat, casts no shadow
      p.ground = true;
      const rx0 = x0 + openL - 3, rw = openR - openL + 6;
      for (let y = by; y < by + 3; y++) for (let i = 0; i < rw; i++) {
        const edge = i === 0 || i === rw - 1 || y === by + 2;
        p.set(rx0 + i, y, edge ? GOLD[1] : (i + y) % 4 < 2 ? MADDER[2] : INDIGO[2]);
      }
      p.ground = false;
    }
  }
  void rnd;
  const colliders: Collider[] = [];
  const r = W < 45 ? 15 : 20;
  const span = Math.max(0, W - 20) * PROP_P;
  const n = Math.max(2, Math.ceil(span / 30) + 1);
  for (let k = 0; k < n; k++) colliders.push({ dx: -span / 2 + (k * span) / (n - 1), dy: W < 45 ? -12 : -14, r });
  return { pix: p, ax: x0 + W / 2, ay: by, colliders };
}

// ---------------------------------------------------------------- people

type Look = "hebm" | "hebw" | "hebk" | "egyarch" | "egym" | "egyw";
type Pose = "handshead" | "cower" | "point" | "wave" | "cheer" | "aim" | "draw" | "loose";

const HEB_SKIN = [0x6e4428, 0x93603a, 0xb47e52, 0xcf9c6c];
const EGY_SKIN = [0x5e2e16, 0x84441f, 0xa45e30, 0xbe7a44];
const ROBE_BROWN = [0x4a3018, 0x6a4624, 0x8a6032, 0xa67a44];
const KILT = [0x9a9280, 0xc4bca8, 0xe2dccb, 0xf6f2e6];
const WIG = 0x18120e, WIG_HI = 0x342a22, EYE = 0x140c06, BEARD = 0x34200f, SANDAL = 0x4a2e16;

type LookDef = { skin: number[]; robe?: number[]; trim?: number[]; egy: boolean };
const LOOKS: Record<Look, LookDef> = {
  hebm: { skin: HEB_SKIN, robe: ROBE_BROWN, trim: MADDER, egy: false },
  hebw: { skin: HEB_SKIN, robe: INDIGO, trim: MADDER, egy: false },
  hebk: { skin: HEB_SKIN, robe: OCHRE, egy: false },
  egyarch: { skin: EGY_SKIN, egy: true },
  egym: { skin: EGY_SKIN, egy: true },
  egyw: { skin: EGY_SKIN, robe: KILT, egy: true },
};

/** A head with its headcloth, veil or wig; `top` is the forehead row. `side` 0 = facing us, 1 = facing right. */
function head(p: Pix, cx: number, top: number, look: Look, side: 0 | 1, open: boolean) {
  const L = LOOKS[look];
  for (let y = top; y <= top + 5; y++) for (let x = cx - 2; x <= cx + 2; x++) {
    if (y === top + 5 && (x === cx - 2 || x === cx + 2)) continue;
    p.set(x, y, ramp(L.skin, 0.75 - (x - cx + 2) * 0.13 - (y === top + 5 ? 0.15 : 0), x, y, 0.3));
  }
  if (side) p.set(cx + 3, top + 3, L.skin[2]);
  const cover = (cols: number[] | number, x: number, y: number, t = 0.6) => p.set(x, y, typeof cols === "number" ? cols : ramp(cols, t - (x - cx) * 0.08, x, y, 0.3));
  if (look === "hebm") {
    for (let x = cx - 3; x <= cx + 3; x++) { cover(LINEN, x, top - 1, 0.8); cover(LINEN, x, top, 0.65); }
    for (let x = cx - 3; x <= cx + 3; x++) p.set(x, top + 1, MADDER[1]);
    for (let y = top + 2; y <= top + 6; y++) { cover(LINEN, cx - 3, y, 0.55); if (!side) cover(LINEN, cx + 3, y, 0.4); }
    for (let x = cx - 2; x <= cx + 2; x++) { p.set(x, top + 4 + (x === cx || (side && x === cx + 1) ? 1 : 0), BEARD); p.set(x, top + 5, BEARD); }
    if (side) p.set(cx - 3, top + 7, LINEN[2]);
  } else if (look === "hebw") {
    for (let x = cx - 3; x <= cx + 3; x++) { cover(MADDER, x, top - 1, 0.8); cover(MADDER, x, top, 0.6); }
    for (let y = top + 1; y <= top + 7; y++) { cover(MADDER, cx - 3, y, 0.55); if (!side || y > top + 3) cover(MADDER, cx + 3, y, 0.35); }
  } else if (look === "hebk") {
    for (let x = cx - 2; x <= cx + 2; x++) { p.set(x, top - 1, WIG); p.set(x, top, x < cx ? WIG_HI : WIG); }
    p.set(cx - 2, top + 1, WIG); if (!side) p.set(cx + 2, top + 1, WIG);
  } else {
    const long = look === "egyw" ? 7 : 4;
    for (let x = cx - 3; x <= cx + 3; x++) { p.set(x, top - 1, x < cx ? WIG_HI : WIG); p.set(x, top, WIG); }
    for (let y = top + 1; y <= top + long; y++) { p.set(cx - 3, y, WIG); if (!side) p.set(cx + 3, y, WIG); }
    if (side) for (let y = top + 1; y <= top + 2; y++) p.set(cx - 2, y, WIG);
    if (look === "egyarch") for (let x = cx - 3; x <= cx + 3; x++) p.set(x, top, x % 2 ? GOLD[2] : WIG); // a band of rank
  }
  if (side) p.set(cx + 1, top + 2, EYE);
  else { p.set(cx - 1, top + 2, EYE); p.set(cx + 1, top + 2, EYE); }
  if (open && look !== "hebm") p.set(cx + (side ? 1 : 0), top + 4, EYE);
}

const FIG_W = 28, FIG_H = 36, FIG_FX = 14, FIG_FY = 34;
type Arm = [number, number, number, number]; // elbow x,y then hand x,y (relative to the feet, adult scale)

function poseArms(pose: Pose, f: number): [Arm, Arm] {
  const o = f % 2;
  switch (pose) {
    case "handshead": return [[-5 - o, -20, -2, -25], [5 + o, -20, 2, -25]];
    case "cower": return [[-4, -19, -1, -23], [4, -19, 1, -23]];
    case "point": return [[-2, -17, 1, -21], [6, -19, 10, -22 + o]];
    case "wave": return o ? [[-5, -21, -7, -25], [5, -21, 6, -26]] : [[-5, -21, -6, -26], [5, -21, 7, -25]];
    case "cheer":
      return [
        [[-5, -21, -6, -27], [5, -21, 6, -27]],
        [[-6, -18, -8, -22], [4, -22, 4, -27]],
        [[-5, -22, -5, -28], [5, -22, 5, -28]],
        [[-4, -22, -4, -27], [6, -18, 8, -22]],
      ][f % 4] as [Arm, Arm];
    case "draw": return [[-3, -15, 1, -16], [5, -16, 8, -16]];
    default: return [[-2, -13, 1, -12], [5, -16, 8, -16]];
  }
}

/** One frame of a person, feet at (FIG_FX, FIG_FY), facing right where a pose has a side. */
function person(look: Look, pose: Pose, f: number): Pix {
  const p = new Pix(FIG_W, FIG_H);
  const L = LOOKS[look];
  const child = look === "hebk";
  const k = child ? 0.74 : 1;
  const cower = pose === "cower";
  const tremble = pose === "handshead" || pose === "cower" || pose === "point" ? f % 2 : 0;
  const hop = pose === "cheer" && f % 2 ? -1 : pose === "wave" && f % 2 ? -1 : 0;
  const side: 0 | 1 = pose === "point" || pose === "aim" || pose === "draw" || pose === "loose" ? 1 : 0;
  const drop = cower ? 7 : 0;
  const X = (x: number) => FIG_FX + tremble + x;
  const Y = (y: number) => FIG_FY + hop + Math.round(y * k) + (y < -5 ? drop : 0);
  const arms = poseArms(pose, f);
  const armCol = (x: number, y: number, t: number) => (L.egy || t > 0.75 ? ramp(L.skin, 0.55 - (x - FIG_FX) * 0.04, x, y, 0.3) : ramp(L.robe!, 0.5, x, y, 0.3));
  const drawArm = (a: Arm, sx: number) => {
    line(p, X(sx), Y(-17), X(a[0]), Y(a[1]), (x, y, t) => armCol(x, y, t * 0.5));
    line(p, X(a[0]), Y(a[1]), X(a[2]), Y(a[3]), (x, y, t) => armCol(x, y, 0.5 + t * 0.5));
    p.set(X(a[2]), Y(a[3]), L.skin[3]);
  };
  // the arm on the far side first
  drawArm(arms[0], -3);
  // legs and feet
  if (!cower) {
    if (L.egy && look !== "egyw") {
      for (let y = -5; y <= -1; y++) { p.set(X(-2), Y(y), L.skin[2]); p.set(X(-1), Y(y), L.skin[1]); p.set(X(1), Y(y), L.skin[2]); p.set(X(2), Y(y), L.skin[1]); }
    }
    p.set(X(-2), Y(0) - 1, SANDAL); p.set(X(-1), Y(0) - 1, SANDAL); p.set(X(1), Y(0) - 1, SANDAL); p.set(X(2), Y(0) - 1, SANDAL);
    if (side) p.set(X(3), Y(0) - 1, SANDAL);
  }
  // body
  const yTop = Y(-18), yBot = cower ? Y(0) - 1 : Y(-1) - 1;
  if (!L.egy || look === "egyw") {
    const R = L.robe!;
    for (let y = yTop; y <= yBot; y++) {
      const u = (y - yTop) / Math.max(1, yBot - yTop);
      const hw = (child ? 2 : 3) + u * (cower ? 2.5 : 1.5);
      for (let x = Math.round(-hw); x <= Math.round(hw) - 1 + (u > 0.5 ? 1 : 0); x++) {
        let t = 0.68 - (x + hw) / (hw * 2) * 0.42 + (hash(x, y, 3) - 0.5) * 0.1;
        let col = ramp(R, t, X(x), y, 0.4);
        if (L.trim && (y === yBot || (look === "hebm" && (y - yTop) % 5 === 3))) col = ramp(L.trim, t, X(x), y, 0.3);
        if (look === "egyw" && y === yTop + 5) col = ramp(KILT, t - 0.25, X(x), y, 0.3);
        p.set(X(x), y, col);
      }
    }
    if (look === "egyw") for (let x = -3; x <= 3; x++) p.set(X(x), yTop, x % 2 ? NEMES_BLUE[2] : GOLD[2]);
  } else {
    // bare chest and broad collar, white pleated kilt
    for (let y = Y(-18); y <= Y(-11); y++) for (let x = -3; x <= 2; x++) p.set(X(x), y, ramp(L.skin, 0.7 - (x + 3) * 0.08, X(x), y, 0.3));
    for (let x = -3; x <= 2; x++) { p.set(X(x), Y(-18), x % 2 ? NEMES_BLUE[2] : GOLD[2]); p.set(X(x), Y(-17), x % 2 ? GOLD[1] : NEMES_BLUE[1]); }
    for (let y = Y(-10); y <= Y(-6); y++) {
      const hw = 3 + (y - Y(-10)) * 0.25;
      for (let x = Math.round(-hw); x < Math.round(hw); x++) p.set(X(x), y, ramp(KILT, 0.72 - (x + hw) / (hw * 2) * 0.4 - ((x & 1) && y > Y(-9) ? 0.12 : 0), X(x), y, 0.3));
    }
    p.set(X(0), Y(-10), GOLD[2]);
    if (look === "egyarch") line(p, X(-4), Y(-18), X(-5), Y(-8), 0x6a4020); // quiver strap
  }
  // neck and head
  p.set(X(0), Y(-19), L.skin[1]); p.set(X(-1), Y(-19), L.skin[2]);
  head(p, X(0) + (side ? 0 : 0), Y(-25), look, side, pose === "cheer" || pose === "handshead" || pose === "cower" || pose === "wave");
  // the near arm
  drawArm(arms[1], 3);
  // the bow
  if (look === "egyarch") {
    const bx = X(9), loose = pose === "loose";
    const pts: Array<[number, number]> = [[-1, -26], [0, -24], [1, -20], [1, -14], [0, -10], [-1, -8]];
    for (let i = 0; i < pts.length - 1; i++) line(p, bx + pts[i][0], Y(pts[i][1]), bx + pts[i + 1][0], Y(pts[i + 1][1]), i < 2 ? 0x8a5a2a : 0x6a4020);
    if (pose === "draw") {
      line(p, bx - 1, Y(-26), X(1), Y(-16), 0xd8ccb0); line(p, X(1), Y(-16), bx - 1, Y(-8), 0xd8ccb0);
      line(p, X(1), Y(-16), bx + 3, Y(-16), 0x8a5a2a); p.set(bx + 3, Y(-16), GOLD[2]); p.set(bx + 4, Y(-16), GOLD[3]);
      p.set(X(0), Y(-17), LINEN[4]); p.set(X(0), Y(-15), LINEN[4]);
    } else line(p, bx - 1 - (loose ? 1 : 0), Y(-26), bx - 1 - (loose ? 1 : 0), Y(-8), 0xd8ccb0);
  }
  return p;
}

const WIN_W = 7, WIN_H = 6;
/** A face at a window: watching (0), glancing aside (1), ducking (2), hidden but for the headcloth (3). */
function peeker(look: Look, f: number): Pix {
  const p = new Pix(WIN_W, WIN_H);
  const cx = 3 + (f === 1 ? 1 : 0), top = [1, 1, 3, 5][f];
  head(p, cx, top, look, 0, f !== 3);
  if (f < 2) { const L = LOOKS[look]; p.set(0, 5, L.skin[3]); p.set(1, 5, L.skin[2]); p.set(5, 5, L.skin[2]); p.set(6, 5, L.skin[1]); }
  return p;
}

const frames = new Map<string, HTMLCanvasElement | null>();
function frameCanvas(key: string, make: () => Pix): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  let c = frames.get(key);
  if (c === undefined) { c = pixCanvas(make()); frames.set(key, c); }
  return c;
}
const personFrame = (look: Look, pose: Pose, f: number) => frameCanvas(`p:${look}:${pose}:${f}`, () => person(look, pose, f));
const peekFrame = (look: Look, f: number) => frameCanvas(`w:${look}:${f}`, () => peeker(look, f));

const PEEK_SEQ = [0, 0, 1, 0, 0, 2, 3, 3, 3, 2];

// ---------------------------------------------------------------- houses

type RoofPerson = { x: number; look: Look; pose: Pose };
type HouseSpec = {
  w: number; face: number; depth: number; door: number;
  windows: Array<[number, number]>;
  roof: RoofPerson[]; peek: Array<{ win: number; look: Look }>;
  ladder?: number; stairs?: boolean; flax?: boolean;
  canopy?: [number, number]; catcher?: number; plants?: number[];
};

/** Hebrew houses: mud brick, palm-beam roofs, blood on the doorposts (Exodus 12:7). */
const HEB_HOUSES: HouseSpec[] = [
  { w: 56, face: 32, depth: 14, door: 16, windows: [[34, 8]], ladder: 46, flax: true,
    roof: [{ x: 14, look: "hebm", pose: "handshead" }, { x: 30, look: "hebk", pose: "cower" }], peek: [{ win: 0, look: "hebw" }] },
  { w: 66, face: 34, depth: 15, door: 46, windows: [[12, 9], [28, 9]], stairs: true,
    roof: [{ x: 36, look: "hebw", pose: "point" }], peek: [{ win: 0, look: "hebm" }, { win: 1, look: "hebk" }] },
  { w: 44, face: 30, depth: 13, door: 12, windows: [[28, 8]], flax: true,
    roof: [{ x: 26, look: "hebm", pose: "cower" }], peek: [{ win: 0, look: "hebw" }] },
];
/** Egyptian houses: whitewash, a painted frieze; people cheering or an archer on the roof. */
const EGY_HOUSES: HouseSpec[] = [
  { w: 56, face: 34, depth: 14, door: 38, windows: [[12, 7], [24, 7]], catcher: 8,
    roof: [{ x: 32, look: "egyarch", pose: "aim" }], peek: [], plants: [50] },
  { w: 66, face: 34, depth: 15, door: 14, windows: [[34, 7], [48, 7]], canopy: [30, 62],
    roof: [{ x: 18, look: "egym", pose: "cheer" }, { x: 42, look: "egyw", pose: "cheer" }, { x: 54, look: "egym", pose: "wave" }], peek: [], plants: [4] },
  { w: 76, face: 36, depth: 16, door: 56, windows: [[10, 7], [24, 7], [38, 7]], catcher: 64,
    roof: [{ x: 22, look: "egyarch", pose: "aim" }, { x: 44, look: "egym", pose: "cheer" }], peek: [], plants: [4] },
];
export const HOUSE_VARIANTS = HEB_HOUSES.length;
export const EGYHOUSE_VARIANTS = EGY_HOUSES.length;

const ROOF_TOP = 34;
type Layout = { x0: number; roofTop: number; faceTop: number; by: number; ax: number; feetY: number };
function layout(s: HouseSpec): Layout {
  const x0 = s.stairs ? 18 : 6;
  const roofTop = ROOF_TOP, faceTop = roofTop + s.depth, by = faceTop + s.face;
  return { x0, roofTop, faceTop, by, ax: x0 + s.w / 2, feetY: roofTop + Math.round(s.depth * 0.6) };
}

function paintHouse(s: HouseSpec, egy: boolean, rnd: () => number): Pix {
  const { x0, roofTop, faceTop, by } = layout(s);
  const C = egy ? WHITEWASH : MUD, top = C.length - 1;
  const p = new Pix(x0 + s.w + 10, by + 3);
  const W = s.w;
  // roof: a packed-earth (or plastered) floor, lit from above
  for (let y = roofTop; y < faceTop; y++) for (let x = x0; x < x0 + W; x++) {
    const t = 0.74 + (hash(x >> 1, y, 5) - 0.5) * 0.14 - ((x - x0) / W) * 0.1 - (y === roofTop ? 0.12 : 0);
    p.set(x, y, ramp(C, t, x, y, 0.5));
  }
  // parapet: back rim, side rims, front rim (its front face runs into the wall)
  for (let x = x0; x < x0 + W; x++) { p.set(x, roofTop - 2, C[top]); p.set(x, roofTop - 1, ramp(C, 0.5, x, roofTop - 1, 0.4)); }
  for (let y = roofTop - 2; y < faceTop; y++) { p.set(x0, y, C[top]); p.set(x0 + 1, y, C[top - 1]); p.set(x0 + W - 2, y, C[top - 1]); p.set(x0 + W - 1, y, C[top - 2]); }
  // front wall
  for (let y = faceTop - 2; y < by; y++) for (let x = x0; x < x0 + W; x++) {
    const d = by - y;
    let col: number;
    if (y === faceTop - 2) col = C[top];
    else if (y === faceTop - 1) col = C[top - 1];
    else {
      let t = 0.56 + (hash(Math.floor(x / 5), Math.floor(y / 4), 7) - 0.5) * 0.14 + (hash(x, y, 8) - 0.5) * 0.06 - ((x - x0) / W) * 0.14;
      if (y === faceTop) t -= 0.18; // under the parapet lip
      if (d <= 3) t -= 0.22 - d * 0.04; // dust splashed at the foot
      if (x === x0) t += 0.2; else if (x === x0 + W - 1) t -= 0.18;
      col = ramp(C, t, x, y, 0.55);
      if (!egy) {
        // plaster flaked off: sun-dried bricks show through
        const fb = hash(Math.floor((x - x0) / 9), Math.floor((y - faceTop) / 6), 31);
        if (fb < 0.16 && y > faceTop + 2 && d > 2) {
          const course = Math.floor((by - y) / 3), off = course % 2 ? 3 : 0;
          if ((by - y) % 3 === 0 || (x + off) % 7 === 0) col = C[1];
          else col = ramp(C, t - 0.08, x, y, 0.4);
        }
      } else if (d <= 3) col = ramp(OCHRE, 0.45 + (x === x0 ? 0.2 : 0), x, y, 0.4); // a painted plinth
    }
    p.set(x, y, col);
  }
  if (!egy) {
    // palm-beam ends under the roof
    for (let x = x0 + 4; x < x0 + W - 3; x += 8) { rect(p, x, faceTop + 1, 2, 2, TRUNK[2]); p.set(x + 1, faceTop + 2, TRUNK[0]); p.set(x, faceTop + 1, TRUNK[3]); }
  } else {
    // painted frieze: red rules framing blue / gold blocks
    for (let x = x0 + 1; x < x0 + W - 1; x++) {
      p.set(x, faceTop + 1, PAINT_RED[1]); p.set(x, faceTop + 5, PAINT_RED[1]);
      for (let y = faceTop + 2; y <= faceTop + 4; y++) p.set(x, y, ramp(Math.floor((x - x0) / 3) % 2 ? GOLD : NEMES_BLUE, 0.6 - ((x - x0) / W) * 0.3, x, y, 0.3));
    }
  }
  // windows
  for (const [wx, wy] of s.windows) {
    const x = x0 + wx, y = faceTop + wy;
    rect(p, x - 1, y - 1, WIN_W + 2, 1, egy ? C[top] : TRUNK[2]);
    rect(p, x, y, WIN_W, WIN_H, (xx, yy) => (yy === y ? 0x120a04 : 0x1e140c));
    rect(p, x - 1, y + WIN_H, WIN_W + 2, 1, C[top]);
    if (egy) for (let i = 1; i < WIN_W; i += 2) rect(p, x + i, y, 1, WIN_H, (xx, yy) => (yy === y ? WHITEWASH[1] : WHITEWASH[2]));
  }
  // the door
  const dw = 10, dh = Math.min(19, s.face - 8), dx = x0 + s.door - dw / 2, dy = by - dh;
  rect(p, dx, dy, dw, dh, (xx, yy) => (yy - dy < 2 ? 0x120a04 : 0x1e140c));
  rect(p, dx, dy + 1, 3, dh - 1, (xx, yy) => ramp(TRUNK, xx === dx ? 0.75 : 0.45, xx, yy, 0.3));
  rect(p, dx + 3, dy + 2, 1, dh - 2, TRUNK[0]);
  rect(p, dx - 2, by - 1, dw + 4, 1, LIMESTONE[2]);
  if (egy) {
    // red-ochre door frame under a cornice
    rect(p, dx - 2, dy - 3, dw + 4, 1, C[top]); rect(p, dx - 2, dy - 2, dw + 4, 2, PAINT_RED[1]);
    rect(p, dx - 2, dy, 2, dh - 1, PAINT_RED[2]); rect(p, dx + dw, dy, 2, dh - 1, PAINT_RED[0]);
  } else {
    rect(p, dx - 2, dy - 2, dw + 4, 2, (xx, yy) => ramp(TRUNK, yy === dy - 2 ? 0.8 : 0.4, xx, yy, 0.3));
    // the blood of the lamb on the lintel and both doorposts (Exodus 12:7, 22-23)
    for (let i = 0; i < dw + 4; i++) if (hash(i, 1, s.door) < 0.6) p.set(dx - 2 + i, dy - 2 + (hash(i, 2, 4) < 0.5 ? 0 : 1), hash(i, 3, 3) < 0.5 ? PAINT_RED[0] : PAINT_RED[1]);
    for (let j = 0; j < 7; j++) {
      if (hash(j, 5, s.door) < 0.7) p.set(dx - 1, dy + j, PAINT_RED[j % 2]);
      if (hash(j, 6, s.door) < 0.7) p.set(dx + dw, dy + j, PAINT_RED[0]);
    }
  }
  // outside stairs up the left side
  if (s.stairs) {
    const n = 6, sw = 3;
    for (let i = 0; i < n; i++) {
      const h = Math.round(((i + 1) / (n + 1)) * s.face) + 1;
      const sx = x0 - (n - i) * sw;
      for (let x = sx; x < sx + sw; x++) for (let y = by - h; y < by; y++) {
        const t = y === by - h ? 0.9 : y === by - h + 1 ? 0.72 : 0.46 + (hash(x, y, 9) - 0.5) * 0.1 + (x === x0 - n * sw ? 0.15 : 0);
        p.set(x, y, ramp(C, t, x, y, 0.5));
      }
    }
  }
  // a ladder leaning on the wall, up over the parapet
  if (s.ladder != null) {
    const lx = x0 + s.ladder, ly = faceTop - 6;
    for (let y = ly; y < by; y++) { p.set(lx, y, TRUNK[3]); p.set(lx + 5, y, TRUNK[1]); }
    for (let y = ly + 2; y < by - 1; y += 4) rect(p, lx + 1, y, 4, 1, TRUNK[2]);
  }
  // roof things
  if (s.flax) {
    // stalks of flax laid out to dry on the roof (Joshua 2:6)
    for (let k = 0; k < 14; k++) {
      const fx = x0 + W * 0.55 + rnd() * W * 0.38, fy = roofTop + 2 + rnd() * (s.depth - 5);
      line(p, fx - 4, fy, fx + 4, fy + (rnd() - 0.5) * 2, ramp(DRYGRASS, 0.35 + rnd() * 0.6, Math.floor(fx), Math.floor(fy), 0.2));
    }
  }
  if (!egy) {
    blob(p, x0 + 5, roofTop + 4, 2.5, 3, TERRACOTTA, { bias: 0.05 });
    rect(p, x0 + 4, roofTop + 1, 3, 1, TERRACOTTA[0]);
  }
  if (s.catcher != null) {
    // a wind-catcher on the roof, its mouth turned to the north wind
    const cx = x0 + s.catcher, cy = roofTop + 3;
    for (let y = cy - 13; y < cy; y++) for (let x = cx - 4; x < cx + 4; x++) {
      const t = y < cy - 11 ? 0.92 : x === cx - 4 ? 0.7 : 0.5 - (x - cx) * 0.03;
      p.set(x, y, ramp(C, t, x, y, 0.4));
    }
    rect(p, cx - 3, cy - 10, 6, 4, 0x2a1c10);
    rect(p, cx - 4, cy - 14, 8, 1, PAINT_RED[1]);
  }
  if (s.canopy) {
    // a palm-frond awning on four poles over part of the roof
    const [a, b] = s.canopy, ty = roofTop - 14;
    for (const px of [a + 1, b - 2]) { rect(p, x0 + px, ty + 2, 1, 16, TRUNK[1]); rect(p, x0 + px, ty + 2, 1, s.depth + 12, TRUNK[2]); }
    for (let y = ty; y < ty + 3; y++) for (let x = x0 + a - 1; x < x0 + b + 1; x++) {
      if (y === ty + 2 && hash(x, y, 12) < 0.4) continue;
      p.set(x, y, ramp(hash(x, y, 13) < 0.3 ? DRYGRASS : PALM_GREEN, 0.7 - (y - ty) * 0.2 - ((x - x0 - a) / (b - a)) * 0.2, x, y, 0.5));
    }
  }
  for (const px of s.plants ?? []) {
    const x = x0 + px, y = roofTop + 4;
    blob(p, x, y - 3, 3, 2.5, PALM_GREEN, { rough: 0.3, seed: px });
    rect(p, x - 2, y - 1, 4, 3, (xx, yy) => ramp(TERRACOTTA, xx === x - 2 ? 0.8 : 0.45, xx, yy, 0.3));
  }
  return p;
}

function houseColliders(s: HouseSpec, L: Layout): Collider[] {
  const out: Collider[] = [];
  const a = L.x0 + 7, b = L.x0 + s.w - 7;
  const span = (b - a) * PROP_P;
  const n = Math.max(2, Math.ceil(span / 24) + 1);
  const dy = -Math.round((s.depth * PROP_P) / 2) - 2;
  for (let k = 0; k < n; k++) out.push({ dx: (a + ((b - a) * k) / (n - 1) - L.ax) * PROP_P, dy, r: 17 });
  if (s.stairs) for (const sx of [L.x0 - 13, L.x0 - 4]) out.push({ dx: (sx - L.ax) * PROP_P, dy: -12, r: 13 });
  return out;
}

type ArcherState = { next: number; drawAt: number; loosed: number; face: 1 | -1 };

/** Per-instance phase so neighbouring houses don't move in step. */
const seedOf = (e: Entity) => ((e.data?.seed as number) ?? 0);

function houseHook(s: HouseSpec, L: Layout) {
  return (ctx: CanvasRenderingContext2D, x: number, y: number, now: number, e: Entity, flip: boolean) => {
    const seed = seedOf(e);
    s.peek.forEach((pk, i) => {
      const [wx, wy] = s.windows[pk.win];
      const f = PEEK_SEQ[Math.floor(now * 2.6 + seed * 1.7 + i * 3.3) % PEEK_SEQ.length];
      const c = peekFrame(pk.look, f);
      if (c) ctx.drawImage(c, x + (L.x0 + wx - L.ax) * PROP_P, y + (L.faceTop + wy - L.by) * PROP_P);
    });
    const arch = e.data?.arch as ArcherState[] | undefined;
    let ai = 0;
    s.roof.forEach((r, i) => {
      let pose = r.pose, f = 0, face = 1;
      if (r.look === "egyarch") {
        const a = arch?.[ai++];
        pose = a && a.drawAt >= 0 ? "draw" : a && now - a.loosed < 0.25 ? "loose" : "aim";
        // the archer turns to Moses: undo the house's mirroring
        face = (a?.face ?? 1) * (flip ? -1 : 1);
      } else {
        const fps = pose === "cheer" ? 4 : pose === "wave" ? 3 : 6;
        f = Math.floor(now * fps + seed + i * 1.37) % 4;
      }
      const c = personFrame(r.look, pose, f);
      if (!c) return;
      const sx = x + (L.x0 + r.x - L.ax) * PROP_P, sy = y + (L.feetY - L.by) * PROP_P;
      if (face === 1) ctx.drawImage(c, sx - FIG_FX * PROP_P, sy - FIG_FY * PROP_P);
      else {
        ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1);
        ctx.drawImage(c, -FIG_FX * PROP_P, sy - FIG_FY * PROP_P);
        ctx.restore();
      }
    });
  };
}

function housePainted(s: HouseSpec, egy: boolean, rnd: () => number): Painted {
  const L = layout(s);
  return { pix: paintHouse(s, egy, rnd), ax: L.ax, ay: L.by, colliders: houseColliders(s, L), shadow: { skew: 4 }, draw: houseHook(s, L) };
}

export function house(v: number, rnd: () => number): Painted { return housePainted(HEB_HOUSES[v % HEB_HOUSES.length], false, rnd); }
export function egyhouse(v: number, rnd: () => number): Painted { return housePainted(EGY_HOUSES[v % EGY_HOUSES.length], true, rnd); }

// ---------------------------------------------------------------- archers on the roofs

/** Tuning: how far (px, ground distance from the house) the roof archers see Moses, and their pace. */
export const ROOF_ARCHER = { range: 380, aim: 0.45, coolMin: 3.5, coolMax: 6, speed: 270, dmg: 4.5, ttl: 2.4 };

type Flight = { id: number; d0: number; d1: number; t0: number; dur: number; clear: number };
let flights: Flight[] = [];
const housesOf = new WeakMap<object, Prop[]>();

/** Archer spots of an Egyptian house variant, px from its anchor (unflipped): feet on the roof. */
function archerSpots(v: number) {
  const s = EGY_HOUSES[v % EGY_HOUSES.length], L = layout(s);
  return s.roof.filter((r) => r.look === "egyarch").map((r) => ({ dx: (L.x0 + r.x - L.ax) * PROP_P, dy: (L.feetY - L.by) * PROP_P, hw: (s.w / 2) * PROP_P }));
}

const wrapD = (d: number, m: number) => d - Math.round(d / m) * m;

/**
 * The archers on Egyptian roofs: while Moses is in range and their house is on
 * screen, each one draws (ROOF_ARCHER.aim s, visible pose) and looses a normal
 * enemy arrow at his chest every few seconds. The arrows fly over walls
 * (`lofted`) and sort in depth from the house toward Moses as they travel.
 */
export function tickPropLife(state: GameState): void {
  const props = state.props;
  if (!props?.length) return;
  let list = housesOf.get(props);
  if (!list) { list = props.filter((p) => p.kind === "egyhouse" && archerSpots(p.variant).length); housesOf.set(props, list); }
  const now = state.now, pl = state.player, W = state.worldW, H = state.worldH;
  if (flights.length) {
    flights = flights.filter((f) => {
      const e = state.entities.get(f.id);
      if (!e) return false;
      e.data!.depthY = f.d0 + (f.d1 - f.d0) * Math.min(1, (now - f.t0) / f.dur);
      // once clear of its own house the arrow can hit walls again
      if (e.data!.lofted && (now - f.t0) * ROOF_ARCHER.speed > f.clear) delete e.data!.lofted;
      return true;
    });
  }
  if (!list.length || state.gameOver) return;
  const vw = state.viewport?.w ?? 800, vh = state.viewport?.h ?? 600;
  for (const p of list) {
    const gx = wrapD(p.base.x - pl.pos.x, W), gy = wrapD(p.base.y - pl.pos.y, H);
    const cx = wrapD(p.base.x - state.camera.x, W), cy = wrapD(p.base.y - state.camera.y, H);
    const spots = archerSpots(p.variant);
    const d = (p.ent.data ??= {});
    const arch = (d.arch ??= spots.map(() => ({ next: now + 1 + Math.random() * 2, drawAt: -1, loosed: -9, face: 1 }))) as ArcherState[];
    const inRange = Math.hypot(gx, gy) < ROOF_ARCHER.range;
    spots.forEach((sp, i) => {
      const a = arch[i];
      const sx = pl.pos.x + gx + (p.flip ? -sp.dx : sp.dx), sy = pl.pos.y + gy + sp.dy;
      a.face = pl.pos.x >= sx ? 1 : -1;
      const onScreen = Math.abs(cx + (p.flip ? -sp.dx : sp.dx)) < vw / 2 - 10 && cy + sp.dy - 60 > -vh / 2 && cy < vh / 2 + 20;
      if (!inRange || !onScreen) { a.drawAt = -1; a.next = Math.max(a.next, now + 0.7); return; }
      if (a.drawAt < 0 && now >= a.next) { a.drawAt = now; return; }
      if (a.drawAt >= 0 && now - a.drawAt >= ROOF_ARCHER.aim) {
        a.drawAt = -1; a.loosed = now;
        a.next = now + ROOF_ARCHER.coolMin + Math.random() * (ROOF_ARCHER.coolMax - ROOF_ARCHER.coolMin);
        const ox = sx + a.face * 10 * PROP_P, oy = sy - 16 * PROP_P;
        const tx = pl.pos.x, ty = pl.pos.y - 24;
        const dist = Math.hypot(tx - ox, ty - oy) || 1;
        const dir = { x: (tx - ox) / dist, y: (ty - oy) / dist };
        const id = state.nextId++;
        state.entities.set(id, {
          id, pos: { x: ox, y: oy }, vel: { x: dir.x * ROOF_ARCHER.speed, y: dir.y * ROOF_ARCHER.speed },
          radius: 6, hp: 1, maxHp: 1, team: "projectile", facing: dir.x > 0 ? 1 : -1,
          animT: 0, born: now, ttl: ROOF_ARCHER.ttl, dmg: ROOF_ARCHER.dmg, kind: "arrow",
          data: { enemyOwned: true, angle: Math.atan2(dir.y, dir.x), lofted: true, depthY: pl.pos.y + gy + 1 },
        });
        // how far it flies before it is past its own house (over the colliders at the foot of the wall)
        const hx = pl.pos.x + gx, baseY = pl.pos.y + gy;
        const clear = dir.y > 0.2 ? (baseY + 6 - oy) / dir.y : (sp.hw + 24 - Math.sign(dir.x || 1) * (ox - hx)) / Math.max(0.2, Math.abs(dir.x));
        flights.push({ id, d0: baseY + 1, d1: pl.pos.y + 1, t0: now, dur: dist / ROOF_ARCHER.speed, clear: Math.max(20, Math.min(dist, clear)) });
        snd(state, "enemy.arrow", { x: ox, y: oy });
      }
    });
  }
  void H;
}
