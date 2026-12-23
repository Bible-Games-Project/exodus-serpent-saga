import type { Entity, GameState, Vec2 } from "./types";
import { PROP_P, clearPropsNear } from "./props";

/**
 * Ramses' palace hall (2026-12-23: the throne should stand inside a building,
 * not alone on the sand). An open-fronted hall around the throne: a back wall
 * with a painted cornice and hieroglyph registers, a doorway under a winged
 * sun disk and two banners, flanked by pylon towers with red pennants; two
 * painted papyrus columns down each side; a slab floor with a dais,
 * steps and a red carpet; and two burning braziers at the entrance.
 *
 * Painted once as pixel art in the props' style (PROP_P screen px per art
 * pixel, light from the upper left, no outline) into cached canvases. Like
 * props it is not made of entities: the floor is drawn in the ground pass,
 * the standing parts are depth-sorted proxies (`palaceDrawList`). The wall,
 * pylons and columns add `tall` obstacles (they stop arrows); the front is
 * open so Moses can walk in and Ramses can walk out.
 */

const P = PROP_P;

type Obstacle = { pos: Vec2; r: number; tall?: boolean };
export type Palace = { x: number; y: number; obstacles: Obstacle[] };

// ---- Layout: world px from Ramses' seat (data.throneX / throneY) ----
/** Foot of the back wall (behind the throne). */
const BACK_Y = -40;
/** Side colonnades: column x and the feet of the columns, back to front. */
const COL_X = 192;
const COL_YS = [-12, 112];
/** Column height (shaft + capital), world px. */
const COL_H = 124;
/** Braziers flanking the entrance. */
const BRAZIER_X = 150, BRAZIER_Y = 168;

/** Build the palace around a newly placed throne and free its ground of props. */
export function buildRamsesPalace(state: GameState, x: number, y: number): void {
  removeRamsesPalace(state);
  clearPropsNear(state, { x, y: y + 30 }, 290);
  const obstacles: Obstacle[] = [];
  // back wall and pylons: a row of circles just behind the wall's foot
  for (let dx = -228; dx <= 228; dx += 28) obstacles.push({ pos: { x: x + dx, y: y + BACK_Y - 14 }, r: 19, tall: true });
  for (const side of [-1, 1]) {
    for (const cy of COL_YS) obstacles.push({ pos: { x: x + side * COL_X, y: y + cy - 3 }, r: 15, tall: true });
    obstacles.push({ pos: { x: x + side * BRAZIER_X, y: y + BRAZIER_Y - 2 }, r: 11 });
  }
  const obs = (state.obstacles ??= []);
  obs.push(...obstacles);
  state.palace = { x, y, obstacles };
}

export function removeRamsesPalace(state: GameState): void {
  const p = state.palace;
  if (!p) return;
  const gone = new Set(p.obstacles);
  if (state.obstacles) state.obstacles = state.obstacles.filter((o) => !gone.has(o));
  state.palace = undefined;
  proxies.delete(p);
}

// ---------------------------------------------------------------- painter
// (a small copy of the props painter, which props.ts keeps private)

class Pix {
  c: Int32Array;
  constructor(public w: number, public h: number) { this.c = new Int32Array(w * h).fill(-1); }
  set(x: number, y: number, col: number) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = col; }
  get(x: number, y: number) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.c[y * this.w + x]; }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
function ramp(cols: number[], t: number, x: number, y: number, dither = 0.7): number {
  const n = cols.length;
  const v = Math.max(0, Math.min(0.999, t)) * n + (bayer(x & 1023, y & 1023) - 0.5) * dither;
  return cols[Math.max(0, Math.min(n - 1, Math.floor(v)))];
}
function hash(x: number, y: number, s = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
function mix(a: number, b: number, t: number) {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t;
  const g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t;
  const bl = (a & 255) * (1 - t) + (b & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

const LIMESTONE = [0x7c6248, 0xa2845e, 0xc3a87e, 0xdcc6a0, 0xefe2c4];
const SANDSTONE = [0x6e4626, 0x8f5f36, 0xb07c4a, 0xcd9c62, 0xe4bd84, 0xf3d9a6];
const GOLD = [0x7a4c10, 0xb07a1c, 0xd8a634, 0xf2cf6a, 0xfff0b0];
const BRONZE = [0x3e2410, 0x6a4018, 0x98622a, 0xc48c42, 0xe8bc70];
const NEMES_BLUE = [0x1c2c5a, 0x2c4482, 0x4462a8];
const PAINT_RED = [0x6a2016, 0x8e2c1e, 0xb03e26, 0xcc5a38];
const LOTUS_GREEN = [0x2e5a36, 0x427a46, 0x5e9a58];
const SHADOW = 0x5c3a1a;

/** Painted band colour for stripe index i (blue, light, red, light, green, light). */
function stripe(i: number, t: number, x: number, y: number): number {
  switch (((i % 6) + 6) % 6) {
    case 0: return ramp(NEMES_BLUE, t, x, y, 0.3);
    case 2: return ramp(PAINT_RED, t, x, y, 0.3);
    case 4: return ramp(LOTUS_GREEN, t, x, y, 0.3);
    default: return ramp(LIMESTONE, t + 0.15, x, y, 0.3);
  }
}

/**
 * A cornice: torus row, then a flaring cavetto with painted upright stripes,
 * then the lit top face. `x0..x1` are the wall's columns, `base` the row under it.
 */
function cornice(p: Pix, x0: number, x1: number, base: number) {
  for (let x = x0; x < x1; x++) p.set(x, base, (x >> 1) % 2 ? GOLD[3] : NEMES_BLUE[1]);
  for (let r = 1; r <= 7; r++) {
    const flare = Math.round((r / 7) ** 2 * 3);
    const y = base - r;
    const t = 0.25 + r * 0.08;
    for (let x = x0 - flare; x < x1 + flare; x++) p.set(x, y, r === 7 ? ramp(LIMESTONE, 0.95, x, y) : stripe(Math.floor((x - x0) / 2), t, x, y));
  }
  for (let r = 8; r <= 11; r++) {
    const y = base - r;
    for (let x = x0 - 3; x < x1 + 3; x++) p.set(x, y, ramp(LIMESTONE, 0.78 + (r === 11 ? 0.2 : 0) + (hash(x, y, 4) - 0.5) * 0.1, x, y, 0.5));
  }
}

/** Ashlar face: courses of blocks with staggered joints, lighter toward the left. */
function ashlar(p: Pix, x: number, y: number, h: number, cx0: number, cx1: number, lit: number) {
  const fromBase = h; // rows above the wall foot
  const course = Math.floor(fromBase / 7);
  const joint = (x + (course % 2) * 7) % 14 === 0;
  let t = lit + (hash(Math.floor((x + (course % 2) * 7) / 14), course, 2) - 0.5) * 0.12 + (hash(x, y, 1) - 0.5) * 0.08;
  t -= (x - cx0) / Math.max(1, cx1 - cx0) * 0.12;
  let col = ramp(LIMESTONE, t, x, y, 0.55);
  if (fromBase % 7 === 6 || joint) col = mix(col, 0x5a4430, 0.35);
  return col;
}

/** Tiny 3x5 hieroglyphs for the wall registers (ankh, reed, eye, bird, water, figure...). */
const GLYPHS = [
  [".#.", "#.#", "###", ".#.", ".#."],
  [".#.", ".##", ".#.", ".#.", ".#."],
  ["...", "###", "#.#", "###", "..."],
  [".##", "##.", ".#.", ".##", "#.."],
  ["...", "#.#", ".#.", "#.#", "..."],
  [".#.", "###", ".#.", ".#.", "#.#"],
  ["###", "#..", "###", "..#", "###"],
  ["...", "...", "###", "#.#", "###"],
];

// ---- back wall + pylons ----
const BW = 252, BH = 160, BAX = 126, BAY = 154;
function paintBack(): Pix {
  const p = new Pix(BW, BH);
  const base = BAY; // row of the wall foot
  const WALL_H = 100, PYL_H = 120;
  // wall body
  for (let u = -100; u < 100; u++) {
    const x = BAX + u;
    for (let h = 0; h < WALL_H; h++) {
      const y = base - 1 - h;
      let col: number;
      if (h < 5) col = ramp(SANDSTONE, 0.32 + (h === 4 ? 0.3 : 0) + (hash(x, y) - 0.5) * 0.1, x, y);
      else if (h >= 88 && h < 94) {
        // kheker frieze under the cornice
        const k = ((u % 4) + 4) % 4;
        col = h === 88 || h === 93 ? GOLD[2] : k === 0 ? ramp(NEMES_BLUE, 0.6, x, y, 0.2) : k === 2 ? ramp(PAINT_RED, 0.6, x, y, 0.2) : ramp(LIMESTONE, 0.85, x, y, 0.3);
      } else col = ashlar(p, x, y, h - 5, BAX - 100, BAX + 100, 0.66);
      p.set(x, y, col);
    }
  }
  // painted relief registers: rows of small glyphs, left and right of the banners
  for (const [a, b] of [[-80, -64], [-42, -28], [28, 42], [64, 80]] as const) {
    // register lines
    for (const h of [18, 32, 46, 60, 74]) for (let u = a - 1; u <= b; u++) {
      const x = BAX + u, y = base - 1 - h;
      p.set(x, y, mix(p.get(x, y), 0x5a4430, 0.4));
    }
    // one glyph per 4 px cell, sitting on each line
    for (const h of [20, 34, 48, 62]) for (let u = a; u + 3 <= b; u += 4) {
      const g = GLYPHS[Math.floor(hash(u, h, 11) * GLYPHS.length)];
      const paint = hash(u, h, 12);
      const c = paint > 0.82 ? NEMES_BLUE[1] : paint > 0.68 ? PAINT_RED[1] : 0x6a5034;
      for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) {
        if (g[gy][gx] !== "#") continue;
        const x = BAX + u + gx, y = base - 1 - h - (4 - gy) - 1;
        p.set(x, y, mix(p.get(x, y), c, 0.62));
      }
    }
  }
  cornice(p, BAX - 100, BAX + 100, base - 1 - WALL_H);

  // doorway behind the throne: dark recess, lit jambs, lintel with a winged sun disk
  for (let h = 0; h < 86; h++) {
    for (let u = -28; u < 28; u++) {
      const x = BAX + u, y = base - 1 - h;
      if (h < 76 && u >= -22 && u < 22) {
        const depth = Math.min(1, (u + 22) / 10) * 0.25 + h / 76 * 0.15;
        p.set(x, y, mix(0x24160c, 0x4a3018, depth + (hash(x, y) - 0.5) * 0.06));
      } else if (h < 76) p.set(x, y, ramp(LIMESTONE, u < 0 ? 0.92 : 0.45, x, y, 0.4));
      else p.set(x, y, ramp(LIMESTONE, h === 85 ? 0.98 : 0.72, x, y, 0.4));
    }
  }
  sunDisk(p, BAX, base - 1 - 81);
  // banners hanging from gold rods
  for (const bu of [-54, 54]) banner(p, BAX + bu, base - 1 - 86);

  // pylon towers at both ends (battered sides, painted band, flagstaff and pennant)
  for (const side of [-1, 1]) {
    const c = BAX + side * 98;
    for (let h = 0; h < PYL_H; h++) {
      const half = 18 - (h / PYL_H) * 3.5;
      const y = base - 1 - h;
      for (let x = Math.round(c - half); x < Math.round(c + half); x++) {
        let col: number;
        if (h < 5) col = ramp(SANDSTONE, 0.36 + (hash(x, y) - 0.5) * 0.1, x, y);
        else if (h >= 100 && h < 104) col = stripe(Math.floor((x - c) / 3), 0.55, x, y);
        else col = ashlar(p, x, y, h - 5, c - half, c + half, 0.74);
        // the outer edge turns away from the light a little
        if (side < 0 ? x < c - half + 2 : x > c + half - 3) col = mix(col, SHADOW, side < 0 ? 0.08 : 0.22);
        p.set(x, y, col);
      }
    }
    cornice(p, Math.round(c - 14.5), Math.round(c + 14.5), base - 1 - PYL_H);
    // flagpole and pennant
    const px = Math.round(c - side * 16);
    for (let h = PYL_H - 34; h < PYL_H + 28; h++) {
      p.set(px, base - 1 - h, h > PYL_H + 26 ? GOLD[3] : ramp(BRONZE, 0.75, px, h, 0.2));
      p.set(px - side, base - 1 - h, h > PYL_H + 26 ? GOLD[2] : ramp(BRONZE, 0.3, px, h, 0.2));
    }
    for (let k = 0; k < 13; k++) {
      const len = 4 - k * 0.25;
      const wave = Math.round(Math.sin(k * 0.7) * 1);
      for (let r = 0; r < len; r++) {
        const x = px - side * (k + 1), y = base - 1 - PYL_H - 25 + r + wave;
        p.set(x, y, ramp(PAINT_RED, 0.75 - r * 0.15 - k * 0.02, x, y, 0.3));
      }
    }
  }
  return p;
}

/** The winged sun disk of Horus over the doorway. */
function sunDisk(p: Pix, cx: number, cy: number) {
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 4; k < 27; k++) {
      const span = k < 20 ? 3 : 3 - (k - 20) * 0.4;
      for (let r = 0; r < span; r++) {
        const x = cx + side * k, y = cy - 1 + r + Math.round((k / 27) ** 2 * -1.5);
        const band = r === 0 ? GOLD[3] : (k + r) % 3 === 0 ? NEMES_BLUE[1] : r === 1 ? LOTUS_GREEN[1] : PAINT_RED[2];
        p.set(x, y, band);
      }
    }
  }
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const d = x * x + y * y;
    if (d > 16) continue;
    const t = 0.55 - (x + y) / 10;
    p.set(cx + x, cy + y, d > 9 ? GOLD[1] : ramp(d < 3 ? PAINT_RED : GOLD, t + 0.2, x, y, 0.3));
  }
  // cobras either side
  p.set(cx - 5, cy + 2, PAINT_RED[1]); p.set(cx + 5, cy + 2, PAINT_RED[1]);
  p.set(cx - 5, cy + 3, GOLD[2]); p.set(cx + 5, cy + 3, GOLD[2]);
}

/** A royal banner: gold rod, red cloth with folds, gold border, blue band and an ankh, swallow-tail hem. */
function banner(p: Pix, cx: number, top: number) {
  const half = 7, len = 60;
  for (let x = cx - half - 2; x <= cx + half + 1; x++) p.set(x, top, ramp(GOLD, x < cx ? 0.85 : 0.5, x, top, 0.3));
  for (let r = 1; r <= len; r++) {
    const y = top + r;
    const notch = r > len - 4 ? (r - (len - 4)) * 1.6 : -1;
    for (let x = cx - half; x < cx + half; x++) {
      const u = x - cx + 0.5;
      if (notch >= 0 && Math.abs(u) < notch) continue;
      const fold = Math.sin((x - cx) * 0.9) * 0.12;
      let col = ramp(PAINT_RED, 0.62 + fold - (u / half) * 0.15, x, y, 0.4);
      if (x === cx - half || x === cx + half - 1) col = GOLD[2];
      else if (r > len - 16 && r < len - 11) col = ramp(NEMES_BLUE, 0.6 + fold, x, y, 0.3);
      else if (r === len - 17 || r === len - 10) col = GOLD[3];
      p.set(x, y, col);
    }
  }
  // ankh
  const ay = top + 10;
  for (let y = 0; y < 5; y++) for (let x = -2; x <= 2; x++) {
    const ring = (y === 0 || y === 4) ? Math.abs(x) <= 1 : Math.abs(x) === 2;
    if (ring) p.set(cx + x, ay + y, GOLD[3]);
  }
  for (let x = -4; x <= 4; x++) p.set(cx + x, ay + 5, GOLD[3]);
  for (let y = 6; y < 15; y++) { p.set(cx, ay + y, GOLD[3]); p.set(cx - 1, ay + y, GOLD[2]); }
}

// ---- papyrus column ----
const CW = 30, CH = 68, CAX = 15, CAY = 64;
function paintColumn(): Pix {
  const p = new Pix(CW, CH);
  const cx = CAX, base = CAY;
  const top = Math.round(COL_H / 2), shaftTop = top - 13, capTop = top - 4;
  for (let h = 0; h < top; h++) {
    const y = base - 1 - h;
    let half: number;
    if (h < 3) half = 9;
    else if (h < shaftTop) half = 6.5 - (h / shaftTop) * 0.8;
    else if (h < capTop) half = 6 + Math.sin(((h - shaftTop) / (capTop - shaftTop)) * Math.PI * 0.85) * 3.6;
    else half = 6.5;
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const nx = (x + 0.5 - cx) / half;
      const t = 0.55 - nx * 0.42 + Math.sqrt(Math.max(0, 1 - nx * nx)) * 0.15;
      let col: number;
      if (h < 3) col = ramp(LIMESTONE, h === 2 ? 0.95 : t - 0.1, x, y, 0.4);
      else if (h < shaftTop) {
        col = ramp(LIMESTONE, t + (hash(x, h, 5) - 0.5) * 0.08, x, y, 0.5);
        // bundled papyrus stems
        if ((x - cx + 20) % 3 === 0) col = mix(col, 0x5a4430, 0.22);
        // binding bands under the capital and a painted band at the foot
        const b = h - (shaftTop - 8);
        if (b >= 0) col = b % 3 === 2 ? ramp(GOLD, t, x, y, 0.3) : b < 3 ? stripe(0, t, x, y) : b < 6 ? stripe(2, t, x, y) : stripe(4, t, x, y);
        else if (h > 4 && h < 8) col = ramp(PAINT_RED, t, x, y, 0.3);
      } else if (h < capTop) {
        // closed bud capital with green and blue sepals
        const leaf = Math.floor((x - cx + 20) / 2) % 3;
        col = leaf === 0 ? ramp(LOTUS_GREEN, t, x, y, 0.3) : leaf === 1 ? ramp(NEMES_BLUE, t, x, y, 0.3) : ramp(LIMESTONE, t + 0.05, x, y, 0.4);
        if (h === capTop - 1) col = ramp(LIMESTONE, t + 0.2, x, y, 0.3);
      } else col = ramp(LIMESTONE, h === top - 1 ? 0.97 : x < cx ? 0.66 : 0.4, x, y, 0.4);
      p.set(x, y, col);
    }
  }
  return p;
}

// ---- brazier ----
const ZW = 24, ZH = 26, ZAX = 12, ZAY = 24;
function paintBrazier(): Pix {
  const p = new Pix(ZW, ZH);
  const cx = ZAX, base = ZAY;
  // three legs
  for (let h = 0; h < 12; h++) {
    const y = base - 1 - h;
    const spread = 6 - h * 0.25;
    p.set(Math.round(cx - spread), y, ramp(BRONZE, 0.55, cx, y));
    p.set(Math.round(cx + spread) - 1, y, ramp(BRONZE, 0.25, cx, y));
    if (h < 10) p.set(cx, y + 1, ramp(BRONZE, 0.4, cx, y));
  }
  // bowl
  for (let h = 11; h < 18; h++) {
    const y = base - 1 - h;
    const half = 4 + (h - 11) * 0.85;
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const nx = (x + 0.5 - cx) / half;
      p.set(x, y, ramp(BRONZE, 0.6 - nx * 0.4 + (h === 17 ? 0.3 : 0), x, y, 0.5));
    }
  }
  // glowing coals
  for (let x = cx - 8; x < cx + 8; x++) p.set(x, base - 1 - 18, hash(x, 3) > 0.5 ? 0xffb040 : 0xc8401a);
  return p;
}

// ---- floor, dais, carpet and steps (flat: under everyone) ----
const FW = 216, FAX = 108;
const FLOOR_ROWS = Math.round((BRAZIER_Y - 22 - BACK_Y) / 2); // to the foot of the steps
const FH = FLOOR_ROWS + 3;
function paintFloor(): Pix {
  const p = new Pix(FW, FH);
  const stepsAt = FLOOR_ROWS - 7;
  const daisFront = Math.round((22 - BACK_Y) / 2);
  for (let y = 0; y < FLOOR_ROWS; y++) {
    for (let x = 0; x < FW; x++) {
      const u = x - FAX;
      let col: number;
      if (y >= stepsAt) {
        // two broad steps down to the sand: lit treads, shaded risers
        const r = y - stepsAt;
        const tread = r < 2 || (r >= 4 && r < 5);
        col = ramp(LIMESTONE, tread ? 0.86 : r < 4 ? 0.42 : 0.3, x, y, 0.5);
      } else {
        // square floor slabs on a straight grid, two warm tones in a checker
        const sx = Math.floor((x + 4) / 12), sy = Math.floor(y / 9);
        const shade = (hash(sx, sy, 6) - 0.5) * 0.08;
        const grain = (hash(x, y, 2) - 0.5) * 0.05;
        col = (sx + sy) % 2 === 0 ? ramp(SANDSTONE, 0.8 + shade + grain, x, y, 0.4) : ramp(LIMESTONE, 0.76 + shade + grain, x, y, 0.4);
        if (y % 9 === 8 || (x + 4) % 12 === 0) col = mix(col, 0x9a7a56, 0.22);
        // the colonnade aisles are a plainer stone, edged by a low kerb
        if (Math.abs(u) > 98) col = ramp(SANDSTONE, 0.62 + shade + grain, x, y, 0.4);
        if (Math.abs(u + 0.5) > 105) col = ramp(SANDSTONE, u < 0 ? 0.88 : 0.38, x, y, 0.3);
      }
      // dais under the throne, its front riser and one step
      if (Math.abs(u) < 44 && y < daisFront + 6) {
        if (y < daisFront) col = Math.abs(u) > 41 ? GOLD[2] : ramp(LIMESTONE, 0.8 + (hash(x, y, 8) - 0.5) * 0.06, x, y, 0.4);
        else if (y < daisFront + 3) col = ramp(SANDSTONE, 0.4, x, y);
        else col = Math.abs(u) < 47 ? ramp(LIMESTONE, 0.9, x, y, 0.4) : col;
      }
      // red carpet from the dais to the entrance
      if (Math.abs(u + 0.5) < 13 && y >= daisFront && y < FLOOR_ROWS) {
        const edge = Math.abs(u + 0.5) > 11;
        const riser = y >= stepsAt && !((y - stepsAt) < 2 || (y - stepsAt) === 4);
        const diamond = (y - daisFront) % 10 === 5 && Math.abs(u + 0.5) < 3 || (y - daisFront) % 10 === 4 && Math.abs(u + 0.5) < 1.5 || (y - daisFront) % 10 === 6 && Math.abs(u + 0.5) < 1.5;
        col = edge ? GOLD[2] : diamond ? GOLD[3] : ramp(PAINT_RED, 0.55 + (hash(x, y, 3) - 0.5) * 0.1, x, y, 0.4);
        if (riser) col = mix(col, SHADOW, 0.35);
      }
      // the back wall's shadow falls on the first rows
      if (y < 10) col = mix(col, SHADOW, (1 - y / 10) * 0.4);
      p.set(x, y, col);
    }
  }
  return p;
}

// ---- flames (animated, a few cached frames) ----
const FLAME_FRAMES = 8, FLAME_FPS = 10, FLAME_W = 16, FLAME_H = 24;
const FLAME_RIM = 0xc83a16, FLAME_BODY = 0xf5801e, FLAME_HEART = 0xffd04a, FLAME_CORE = 0xfff4c8;
function paintFlame(frame: number): Pix {
  const p = new Pix(FLAME_W, FLAME_H);
  const ph = (frame / FLAME_FRAMES) * Math.PI * 2;
  const tongues: Array<[number, number, number]> = [[-3, 12, 0], [0, 17, 1.7], [3, 13, 3.1], [-1, 9, 4.4], [2, 10, 5.3]];
  for (let pass = 0; pass < 3; pass++) {
    for (const [ox, h0, off] of tongues) {
      const h = h0 + Math.sin(ph + off) * 2.5 + Math.sin(ph * 2 + off * 1.7) * 1.2;
      for (let r = 0; r < h; r++) {
        const t = r / h;
        const half = 3 * Math.pow(1 - t, 0.8) * (r < 2 ? 0.8 : 1);
        const sway = Math.sin(ph + off - t * 2.2) * t * t * 2.2;
        const cx = FLAME_W / 2 + ox + sway;
        const y = FLAME_H - 1 - r;
        const w = pass === 0 ? half : pass === 1 ? half - 1 : t < 0.55 ? half - (t < 0.2 ? 2 : 1.6) : -1;
        if (w < 0.4) continue;
        const col = pass === 0 ? FLAME_RIM : pass === 1 ? FLAME_BODY : t < 0.2 ? FLAME_CORE : FLAME_HEART;
        for (let x = Math.round(cx - w); x < Math.round(cx + w); x++) p.set(x, y, col);
      }
    }
  }
  return p;
}

// ---------------------------------------------------------------- baking

type Baked = { canvas: HTMLCanvasElement; ax: number; ay: number };
const baked = new Map<string, Baked>();

function toCanvas(pix: Pix, ax: number, ay: number, shadow?: { cx: number; cy: number; rx: number; ry: number }): Baked {
  const c = document.createElement("canvas");
  c.width = pix.w * P; c.height = pix.h * P;
  const g = c.getContext("2d")!;
  const img = g.createImageData(c.width, c.height);
  const data = img.data;
  if (shadow) {
    for (let y = -shadow.ry; y <= shadow.ry; y++) {
      const w = shadow.rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((shadow.ry + 0.5) ** 2)));
      for (let x = Math.round(shadow.cx - w); x < Math.round(shadow.cx + w); x++) {
        if (pix.get(x, shadow.cy + y) < 0) pix.set(x, shadow.cy + y, -2 - (Math.abs(y) === shadow.ry ? 1 : 0));
      }
    }
  }
  for (let y = 0; y < pix.h; y++) for (let x = 0; x < pix.w; x++) {
    const col = pix.c[y * pix.w + x];
    if (col === -1) continue;
    const shade = col < -1;
    const r = shade ? 92 : (col >> 16) & 255, gg = shade ? 58 : (col >> 8) & 255, b = shade ? 26 : col & 255;
    const a = shade ? (col === -3 ? 33 : 61) : 255;
    for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) {
      const o = ((y * P + j) * c.width + x * P + i) * 4;
      data[o] = r; data[o + 1] = gg; data[o + 2] = b; data[o + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);
  return { canvas: c, ax: ax * P, ay: ay * P };
}

function part(key: string): Baked | null {
  if (typeof document === "undefined") return null;
  const hit = baked.get(key);
  if (hit) return hit;
  let b: Baked;
  if (key === "back") b = toCanvas(paintBack(), BAX, BAY);
  else if (key === "column") b = toCanvas(paintColumn(), CAX, CAY, { cx: CAX, cy: CAY - 1, rx: 11, ry: 3 });
  else if (key === "brazier") b = toCanvas(paintBrazier(), ZAX, ZAY, { cx: ZAX, cy: ZAY - 1, rx: 9, ry: 2 });
  else if (key === "floor") b = toCanvas(paintFloor(), FAX, 0);
  else b = toCanvas(paintFlame(Number(key.slice(5))), FLAME_W / 2, FLAME_H);
  baked.set(key, b);
  return b;
}

let glowCanvas: HTMLCanvasElement | null = null;
function fireGlow(): HTMLCanvasElement {
  if (glowCanvas) return glowCanvas;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,200,90,0.5)");
  gr.addColorStop(0.5, "rgba(255,150,40,0.16)");
  gr.addColorStop(1, "rgba(255,120,20,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return (glowCanvas = c);
}

// ---------------------------------------------------------------- render

type PartKind = "back" | "column" | "brazier";
type Piece = { kind: PartKind; dx: number; dy: number; depth: number };
const PIECES: Piece[] = [
  { kind: "back", dx: 0, dy: BACK_Y, depth: BACK_Y },
  ...[-1, 1].flatMap((s) => COL_YS.map((y) => ({ kind: "column" as const, dx: s * COL_X, dy: y, depth: y }))),
  { kind: "brazier", dx: -BRAZIER_X, dy: BRAZIER_Y, depth: BRAZIER_Y },
  { kind: "brazier", dx: BRAZIER_X, dy: BRAZIER_Y, depth: BRAZIER_Y },
];
const proxies = new WeakMap<Palace, Entity[]>();

const wrapD = (d: number, m: number) => d - Math.round(d / m) * m;

/** Palace origin expressed in the world copy nearest the camera. */
function near(state: GameState, camCX: number, camCY: number): { x: number; y: number } | null {
  const p = state.palace;
  if (!p) return null;
  return { x: camCX + wrapD(p.x - camCX, state.worldW), y: camCY + wrapD(p.y - camCY, state.worldH) };
}

/** Floor, dais, carpet and steps: call in the ground pass, before anything stands on them. */
export function drawPalaceFloor(ctx: CanvasRenderingContext2D, state: GameState, camCX: number, camCY: number, viewW: number, viewH: number): void {
  const o = near(state, camCX, camCY);
  if (!o) return;
  const camX = camCX - viewW / 2, camY = camCY - viewH / 2;
  const b = part("floor");
  if (!b) return;
  const x = Math.round(o.x - camX - b.ax), y = Math.round(o.y + BACK_Y - camY);
  if (x > viewW || y > viewH || x + b.canvas.width < 0 || y + b.canvas.height < 0) return;
  ctx.drawImage(b.canvas, x, y);
}

/** The standing parts as depth-sortable proxies (like `visibleProps`). */
export function palaceDrawList(state: GameState, camCX: number, camCY: number, viewW: number, viewH: number, out: Entity[]): void {
  const p = state.palace;
  const o = near(state, camCX, camCY);
  if (!p || !o) return;
  if (Math.abs(o.x - camCX) > viewW / 2 + 260 || o.y - camCY > viewH / 2 + 320 || o.y - camCY < -viewH / 2 - 220) return;
  let list = proxies.get(p);
  if (!list) {
    list = PIECES.map((pc, i) => ({
      id: -9000 - i, kind: "palace", team: "decor", pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 },
      radius: 0, hp: 1, maxHp: 1, facing: 1, animT: 0, born: 0,
      data: { part: pc.kind, depthY: 0, i },
    } as Entity));
    proxies.set(p, list);
  }
  for (let i = 0; i < PIECES.length; i++) {
    const pc = PIECES[i], e = list[i];
    e.pos.x = o.x + pc.dx; e.pos.y = o.y + pc.dy;
    e.data!.depthY = o.y + pc.depth;
    out.push(e);
  }
}

export function drawPalacePart(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, now: number): void {
  const kind = e.data!.part as PartKind;
  const b = part(kind);
  if (!b) return;
  const x = Math.round(e.pos.x - camX), y = Math.round(e.pos.y - camY);
  ctx.drawImage(b.canvas, x - b.ax, y - b.ay);
  if (kind !== "brazier") return;
  // live fire on the coals: a flickering glow and one of a few cached frames
  const i = e.data!.i as number;
  const fy = y - 19 * P;
  const k = 0.85 + Math.sin(now * 7.3 + i) * 0.08 + Math.sin(now * 12.7 + i * 2) * 0.05;
  const r = Math.round(46 * k);
  ctx.drawImage(fireGlow(), x - r, fy - r, r * 2, r * 2);
  const f = part(`flame${(Math.floor(now * FLAME_FPS) + i * 3) % FLAME_FRAMES}`);
  if (f) ctx.drawImage(f.canvas, x - f.ax, fy + 2 * P - f.ay);
}
