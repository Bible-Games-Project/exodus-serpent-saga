import type { Entity, GameState, Vec2 } from "./types";

/**
 * Desert scenery (maintainer, 2026-12-22: "a less monotonous map, in the
 * game's style, with colliders, and NPCs must not get stuck, without lag").
 *
 * Props are NOT entities: they live in `state.props` so the engine's per-frame
 * entity loops never see them. Each one is painted once, procedurally, as
 * pixel art (2 screen px per art pixel, light from the upper left, no outline:
 * shading and the baked shadow give the edge) into a cached canvas; the renderer only stamps the ones on screen
 * and slots them into the depth-sorted pass. Solid props add circles to
 * `state.obstacles` (looked up through the grid in obstacleGrid.ts).
 *
 * The run starts with Moses beside the burning bush (Exodus 3:2), whose flames
 * are drawn live on top of its cached bush.
 */

export const PROP_P = 2;

export type PropKind =
  | "boulders" | "palm" | "column" | "obelisk" | "pots" | "deadtree"
  | "skull" | "grass" | "statue" | "wall" | "bricks" | "burningbush"
  | "well" | "cart" | "papyrus" | "pond" | "drums" | "baskets" | "tent" | "pylon";

export type Prop = {
  kind: PropKind;
  variant: number;
  flip: boolean;
  /** World position of the prop's ground anchor (bottom centre). */
  base: Vec2;
  /** Obstacle circles this prop added (removed together with it). */
  obstacles: Array<{ pos: Vec2; r: number; tall?: boolean }>;
  /** Render proxy: the depth-sorted pass works on entities. */
  ent: Entity;
};

/** `tall` overrides the def's `blocksShots` for one circle (e.g. a fallen drum beside a standing column). */
type Collider = { dx: number; dy: number; r: number; tall?: boolean };

type PropDef = {
  variants: number;
  /** Relative frequency when scattering. */
  weight: number;
  /** Flat on the ground: drawn under anything standing near it. */
  flat?: boolean;
  /** Tall and solid (walls, columns, obelisks, statues, pylons): its obstacles are marked `tall`, so enemy arrows and spears stop on them. */
  blocksShots?: boolean;
  /** Minimum distance (px) kept from any other prop, for wide props without colliders (a pond). */
  space?: number;
  /** Paint variant `v` (seeded); returns the art and its colliders (world px from the anchor, unflipped). */
  paint: (v: number, rnd: () => number) => { pix: Pix; ax: number; ay: number; colliders: Collider[]; shadow?: { rx: number; ry: number } };
};

// ---------------------------------------------------------------- painter

class Pix {
  c: Int32Array;
  constructor(public w: number, public h: number) { this.c = new Int32Array(w * h).fill(-1); }
  get(x: number, y: number) { x |= 0; y |= 0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.c[y * this.w + x]; }
  set(x: number, y: number, col: number) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = col; }
  clear(x: number, y: number) { this.set(x, y, -1); }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Pick a colour from a dark→light ramp for light value t (0..1), dithered. */
function ramp(cols: number[], t: number, x: number, y: number, dither = 0.7): number {
  const n = cols.length;
  const v = Math.max(0, Math.min(0.999, t)) * n + (bayer(x, y) - 0.5) * dither;
  return cols[Math.max(0, Math.min(n - 1, Math.floor(v)))];
}

function hash(x: number, y: number, s = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function rng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Light from the upper left, slightly toward the viewer.
const LX = -0.52, LY = -0.6, LZ = 0.6;

/** Shaded rounded blob (boulder, bush, pot body). `rough` wobbles the edge; `cut` flattens the bottom (0..1 of ry). */
function blob(p: Pix, cx: number, cy: number, rx: number, ry: number, cols: number[], o: { rough?: number; seed?: number; noise?: number; cut?: number; bias?: number } = {}) {
  const rough = o.rough ?? 0, seed = o.seed ?? 1, noise = o.noise ?? 0, cut = o.cut ?? 9, bias = o.bias ?? 0;
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (ny > cut) continue;
      const a = Math.atan2(ny, nx);
      const edge = 1 + rough * (Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 7 + seed * 2.3) * 0.3);
      const r2 = nx * nx + ny * ny;
      if (r2 > edge * edge) continue;
      const nz = Math.sqrt(Math.max(0, 1 - r2 / (edge * edge)));
      let t = 0.5 * (nx / edge * LX + ny / edge * LY + nz * LZ) + 0.5 + bias;
      t += (hash(x, y, seed) - 0.5) * noise;
      p.set(x, y, ramp(cols, t, x, y));
    }
  }
}

function line(p: Pix, x0: number, y0: number, x1: number, y1: number, col: number | ((x: number, y: number, t: number) => number), w = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    for (let oy = 0; oy < w; oy++) for (let ox = 0; ox < w; ox++) {
      const px = Math.floor(x - (w - 1) / 2 + ox), py = Math.floor(y - (w - 1) / 2 + oy);
      p.set(px, py, typeof col === "number" ? col : col(px, py, t));
    }
  }
}

function rect(p: Pix, x: number, y: number, w: number, h: number, col: number | ((x: number, y: number) => number)) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, typeof col === "number" ? col : col(x + i, y + j));
}

function mix(a: number, b: number, t: number) {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t;
  const g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t;
  const bl = (a & 255) * (1 - t) + (b & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

// ---------------------------------------------------------------- palettes

const SANDSTONE = [0x6e4626, 0x8f5f36, 0xb07c4a, 0xcd9c62, 0xe4bd84, 0xf3d9a6];
const LIMESTONE = [0x7c6248, 0xa2845e, 0xc3a87e, 0xdcc6a0, 0xefe2c4];
const GRANITE = [0x4e2219, 0x74362a, 0x98503b, 0xb86c50, 0xd08c6c];
const GOLD = [0x7a4c10, 0xb07a1c, 0xd8a634, 0xf2cf6a, 0xfff0b0];
const TERRACOTTA = [0x5e2c14, 0x86401e, 0xaa5a2a, 0xc87a40, 0xe09c62];
const MUD = [0x553a22, 0x74502f, 0x93693f, 0xae8553, 0xc8a36e];
const PALM_GREEN = [0x26401a, 0x365e22, 0x4c7e2c, 0x6aa03a, 0x8fc050];
const BUSH_GREEN = [0x2a3e1a, 0x3e5a26, 0x587a32, 0x789a44];
const TRUNK = [0x4e301a, 0x6e4626, 0x8c5e34, 0xa87a48];
const DEADWOOD = [0x463626, 0x645038, 0x84704e, 0xa48e6a, 0xbeac88];
const BONE = [0x857660, 0xaea086, 0xd0c4a8, 0xebe3d0];
const DRYGRASS = [0x6e5e22, 0x94802e, 0xb8a048, 0xd4be6a];
const SAND = [0xc9a46a, 0xdcbc84, 0xebd3a2, 0xf6e6c4];
const MOUND = [0xb08650, 0xc49c64, 0xd4b07a, 0xe0c290];
const NEMES_BLUE = [0x1c2c5a, 0x2c4482, 0x4462a8];
const PAINT_RED = [0x7a2a1c, 0xa83c26, 0xc8583a];
const LOTUS_GREEN = [0x2e5a36, 0x427a46, 0x5e9a58];
const WATER = [0x1e4656, 0x285e70, 0x367888, 0x5296a2, 0x86c0c0];
const WET_SAND = [0x8e6c42, 0xa6844e, 0xbc9a62];
const PAPYRUS = [0x2c461a, 0x41622a, 0x5c8236, 0x7ea24a, 0xa4c062];
const WICKER = [0x5a4020, 0x7c5c2a, 0x9e7c3a, 0xbe9a56, 0xd8b878];
const LINEN = [0x7a6a52, 0x9c8a6c, 0xbcaa88, 0xd8caa8, 0xeee2c6];
const GOATHAIR = [0x1e1812, 0x2e241a, 0x403226, 0x56442f, 0x6e5a40];

// ---------------------------------------------------------------- props

function boulders(v: number, rnd: () => number) {
  const p = new Pix(70, 46);
  const n = v + 1;
  const stones: Array<{ cx: number; cy: number; rx: number; ry: number }> = [];
  const big = { cx: 35, cy: 30, rx: 13 + rnd() * 5, ry: 10 + rnd() * 3 };
  stones.push(big);
  if (n > 1) stones.push({ cx: 35 - big.rx - 2 + rnd() * 3, cy: 36, rx: 6 + rnd() * 3, ry: 5 + rnd() * 2 });
  if (n > 2) stones.push({ cx: 35 + big.rx - 1, cy: 25, rx: 8 + rnd() * 3, ry: 7 + rnd() * 2 });
  stones.sort((a, b) => a.cy + a.ry - (b.cy + b.ry));
  for (const s of stones) {
    blob(p, s.cx, s.cy, s.rx, s.ry, SANDSTONE, { rough: 0.12, seed: rnd() * 9, noise: 0.18, cut: 0.62 });
    // a crack and a ledge highlight
    const kx = s.cx + (rnd() - 0.3) * s.rx * 0.6;
    line(p, kx, s.cy - s.ry * 0.5, kx + 2, s.cy + s.ry * 0.2, SANDSTONE[1]);
    line(p, s.cx - s.rx * 0.6, s.cy - s.ry * 0.15, s.cx - s.rx * 0.1, s.cy - s.ry * 0.25, SANDSTONE[5]);
  }
  const ay = 36 + 6;
  const colliders = stones.map((s) => ({ dx: (s.cx - 35) * PROP_P, dy: (s.cy + s.ry * 0.45 - ay) * PROP_P, r: s.rx * PROP_P * 0.82 }));
  return { pix: p, ax: 35, ay, colliders, shadow: { rx: big.rx + (n > 1 ? 10 : 2), ry: 4 } };
}

function palmTree(p: Pix, bx: number, by: number, h: number, lean: number, rnd: () => number) {
  const tx = bx + lean, ty = by - h;
  // trunk: curved, ringed, lit on the left
  const steps = Math.ceil(h);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = bx + lean * Math.pow(t, 1.6), y = by - h * t;
    const w = 4 - t * 1.4;
    for (let k = -w / 2; k <= w / 2; k += 1) {
      const side = (k + w / 2) / w;
      const ring = Math.floor(y) % 3 === 0 ? -0.22 : 0;
      p.set(x + k, y, ramp(TRUNK, 0.9 - side * 0.7 + ring, Math.floor(x + k), Math.floor(y), 0.3));
    }
  }
  // dates under the crown
  for (let i = 0; i < 5; i++) p.set(tx - 2 + rnd() * 4, ty + 2 + rnd() * 2, i % 2 ? 0x9a4a1e : 0xc26a26);
  // fronds
  const fronds = 7 + Math.floor(rnd() * 2);
  for (let f = 0; f < fronds; f++) {
    const a = -Math.PI / 2 + (f / (fronds - 1) - 0.5) * Math.PI * 1.75 + (rnd() - 0.5) * 0.25;
    const len = 15 + rnd() * 6;
    const droop = 0.55 + rnd() * 0.3;
    const up = -Math.sin(a); // 1 = pointing up
    let px = tx, py = ty;
    const n = Math.ceil(len);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const x = tx + Math.cos(a) * len * t;
      const y = ty + Math.sin(a) * len * t * 0.7 + droop * len * t * t;
      const light = 0.45 + up * 0.25 - t * 0.2 + (Math.cos(a) < 0 ? 0.15 : 0);
      line(p, px, py, x, y, (cx, cy) => ramp(PALM_GREEN, light + 0.15, cx, cy, 0.4), t < 0.5 ? 2 : 1);
      // leaflets hang down from the spine
      if (i % 2 === 0 && t < 0.95) {
        const ll = (1 - t) * 4 + 1.5;
        line(p, x, y, x + Math.cos(a) * 1.2, y + ll, (cx, cy) => ramp(PALM_GREEN, light - 0.05, cx, cy, 0.4));
      }
      px = x; py = y;
    }
  }
}

function palm(v: number, rnd: () => number) {
  if (v === 2) {
    // a grove of three: short, tall and middling
    const p = new Pix(104, 96);
    palmTree(p, 52, 90, 58 + rnd() * 6, 3 + rnd() * 3, rnd);
    palmTree(p, 30, 93, 32 + rnd() * 5, -7 - rnd() * 3, rnd);
    palmTree(p, 76, 94, 42 + rnd() * 6, 8 + rnd() * 3, rnd);
    blob(p, 40, 92, 8, 4, BUSH_GREEN, { rough: 0.25, seed: rnd() * 9, noise: 0.25, cut: 0.7 });
    blob(p, 66, 93, 6, 3.5, BUSH_GREEN, { rough: 0.25, seed: rnd() * 9, noise: 0.25, cut: 0.7 });
    return { pix: p, ax: 52, ay: 94, colliders: [{ dx: -44, dy: -2, r: 8 }, { dx: 0, dy: -8, r: 8 }, { dx: 48, dy: 0, r: 8 }], shadow: { rx: 30, ry: 3 } };
  }
  const p = new Pix(76, 96);
  if (v === 0) palmTree(p, 38, 92, 54 + rnd() * 10, (rnd() - 0.5) * 12, rnd);
  else {
    palmTree(p, 30, 90, 40 + rnd() * 6, -6 - rnd() * 4, rnd);
    palmTree(p, 44, 93, 58 + rnd() * 8, 4 + rnd() * 6, rnd);
  }
  // a small bush at the foot
  blob(p, 38 + (v ? 0 : 6), 90, 7, 4, BUSH_GREEN, { rough: 0.25, seed: rnd() * 9, noise: 0.25, cut: 0.7 });
  const colliders = v === 0 ? [{ dx: 0, dy: -4, r: 9 }] : [{ dx: -16, dy: -6, r: 8 }, { dx: 12, dy: -2, r: 8 }];
  return { pix: p, ax: 38, ay: 93, colliders, shadow: { rx: v ? 18 : 10, ry: 3 } };
}

function column(v: number, rnd: () => number) {
  const p = new Pix(52, 66);
  const cx = 22, base = 60, w = 12;
  const whole = v === 2;
  const h = v === 0 ? 40 + rnd() * 8 : whole ? 40 : 24 + rnd() * 6;
  // plinth
  rect(p, cx - 8, base - 4, 17, 4, (x, y) => ramp(LIMESTONE, y === base - 4 ? 0.95 : 0.4 + (x < cx ? 0.2 : 0), x, y));
  // shaft with a jagged broken top (or a level one under a capital)
  const tops: number[] = [];
  for (let i = 0; i < w; i++) tops.push(whole ? base - 4 - h : base - 4 - h + Math.floor((Math.sin(i * 1.7 + v * 3) * 0.5 + rnd()) * 4));
  for (let i = 0; i < w; i++) {
    const nx = (i + 0.5) / w * 2 - 1;
    const t = 0.55 - nx * 0.45 + Math.sqrt(1 - nx * nx) * 0.15;
    for (let y = tops[i]; y < base - 4; y++) {
      let col = ramp(LIMESTONE, t + (hash(i, y, 3) - 0.5) * 0.12, cx - 6 + i, y, 0.5);
      // painted bands with glyph dots
      const band = (base - 4 - y) % 18;
      if (band === 12 || band === 16) col = ramp([0x7a2a1c, 0xa83c26, 0xc8583a], t, i, y, 0.3);
      else if (band === 14 && i % 3 === 1) col = ramp(NEMES_BLUE, t, i, y, 0.3);
      // flutes
      if (i % 3 === 0 && band < 10) col = mix(col, 0x5a4430, 0.25);
      p.set(cx - 6 + i, y, col);
    }
    // broken top surface (lighter)
    if (!whole) p.set(cx - 6 + i, tops[i], LIMESTONE[4]);
  }
  if (whole) {
    // papyrus-bud capital: flaring bell painted with green and blue leaves, a square abacus on top
    const top = base - 4 - h;
    for (let r = 1; r <= 9; r++) {
      const half = 6 + Math.sin(Math.min(1, r / 7) * Math.PI / 2) * 3.5 - (r > 7 ? (r - 7) * 1.5 : 0);
      const y = top - r;
      for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
        const nx = (x + 0.5 - cx) / half;
        const t = 0.55 - nx * 0.45 + (r === 9 ? 0.2 : 0);
        const leaf = Math.floor((x - cx + 20) / 2) % 3;
        const col = r <= 1 || r >= 8 ? ramp(LIMESTONE, t + 0.1, x, y, 0.4) : leaf === 0 ? ramp(LOTUS_GREEN, t, x, y, 0.3) : leaf === 1 ? ramp(NEMES_BLUE, t, x, y, 0.3) : ramp(LIMESTONE, t, x, y, 0.4);
        p.set(x, y, col);
      }
    }
    rect(p, cx - 7, top - 13, 14, 3, (x, y) => ramp(LIMESTONE, y === top - 13 ? 0.97 : x < cx ? 0.6 : 0.35, x, y));
    return { pix: p, ax: cx, ay: base, colliders: [{ dx: 0, dy: -5, r: 15 }], shadow: { rx: 10, ry: 3 } };
  }
  // fallen drum lying beside it
  const dx0 = cx + 12, dy0 = base - 6;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) {
    const ny = (y + 0.5) / 8 * 2 - 1;
    p.set(dx0 + x, dy0 - 4 + y, ramp(LIMESTONE, 0.6 - ny * 0.35 + (hash(x, y, 9) - 0.5) * 0.1, x, y));
  }
  blob(p, dx0 + 12.5, dy0, 2.5, 4, [LIMESTONE[2], LIMESTONE[3], LIMESTONE[4]], { bias: 0.1 });
  if (v === 1) for (let i = 0; i < 4; i++) rect(p, cx - 12 + Math.floor(rnd() * 4), base - 2 - i * 2, 3, 2, LIMESTONE[1 + (i % 3)]);
  return { pix: p, ax: cx, ay: base, colliders: [{ dx: 0, dy: -5, r: 15 }, { dx: 36, dy: -6, r: 8, tall: false }], shadow: { rx: 18, ry: 3 } };
}

/** The gilded cap of an obelisk, point up (or pointing right when lying). */
function pyramidion(p: Pix, cx: number, top: number, lying: boolean) {
  for (let k = 0; k < 6; k++) for (let x = -k; x <= k * 0.7; x++) {
    if (!lying) {
      const xx = Math.round(cx + x), yy = top - 6 + k;
      p.set(xx, yy, ramp(GOLD, xx < cx + 1 ? 0.85 : 0.35, xx, yy, 0.3));
    } else {
      const xx = top + 6 - k, yy = Math.round(cx + x);
      p.set(xx, yy, ramp(GOLD, yy < cx ? 0.9 : 0.4, xx, yy, 0.3));
    }
  }
}

function obelisk(v: number, rnd: () => number) {
  if (v === 2) return brokenObelisk(rnd);
  const p = new Pix(30, 96);
  const cx = 15, base = 92, h = 70 + v * 8;
  // limestone base
  rect(p, cx - 9, base - 5, 19, 5, (x, y) => ramp(LIMESTONE, y === base - 5 ? 0.95 : x < cx ? 0.55 : 0.3, x, y));
  const top = base - 5 - h;
  for (let y = top; y < base - 5; y++) {
    const t = (base - 5 - y) / h;
    const half = 5.5 - t * 2;
    const split = cx + 1;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const lit = x < split;
      let col = ramp(GRANITE, (lit ? 0.72 : 0.3) + (hash(x, y, 5) - 0.5) * 0.14, x, y, 0.5);
      // hieroglyph column on the lit face
      if (lit && x >= cx - 2 && x <= cx - 1 && y > top + 6 && y < base - 10 && hash(Math.floor(y / 3), x, 2) > 0.45 && y % 3 !== 0) col = GRANITE[0];
      p.set(x, y, col);
    }
  }
  pyramidion(p, cx, top, false);
  void rnd;
  return { pix: p, ax: cx, ay: base, colliders: [{ dx: 0, dy: -5, r: 15 }], shadow: { rx: 11, ry: 3 } };
}

/** An obelisk snapped in two: the stump stands, the shaft lies in the sand beside it. */
function brokenObelisk(rnd: () => number) {
  const p = new Pix(76, 50);
  const cx = 12, base = 46, h = 26;
  rect(p, cx - 9, base - 5, 19, 5, (x, y) => ramp(LIMESTONE, y === base - 5 ? 0.95 : x < cx ? 0.55 : 0.3, x, y));
  for (let x = cx - 6; x <= cx + 6; x++) {
    const top = base - 5 - h + Math.floor(hash(x, 1, 4) * 3 + Math.abs(x - cx + 2) * 0.5);
    for (let y = top; y < base - 5; y++) {
      const half = 5.5 - ((base - 5 - y) / 70) * 2;
      if (Math.abs(x + 0.5 - cx - 0.5) > half + 0.5) continue;
      const lit = x < cx + 1;
      let col = ramp(GRANITE, (lit ? 0.72 : 0.3) + (hash(x, y, 5) - 0.5) * 0.14, x, y, 0.5);
      if (lit && x >= cx - 2 && x <= cx - 1 && y > top + 3 && y < base - 10 && hash(Math.floor(y / 3), x, 2) > 0.45 && y % 3 !== 0) col = GRANITE[0];
      if (y === top) col = GRANITE[4];
      p.set(x, y, col);
    }
  }
  // the fallen shaft: a long prism, lit top face over a shaded front face, pyramidion pointing right
  const x0 = 24, len = 42, fy = base - 3;
  for (let i = 0; i < len; i++) {
    const thin = Math.round(i / len * 1.5);
    const topY = fy - 9 + thin, midY = fy - 5 + thin;
    for (let y = topY; y < fy; y++) {
      const face = y < midY;
      let col = ramp(GRANITE, (face ? 0.8 : 0.32) + (hash(i, y, 6) - 0.5) * 0.14, x0 + i, y, 0.5);
      if (!face && i > 3 && i < len - 4 && y > midY && y < fy - 1 && hash(Math.floor(i / 3), y, 3) > 0.5 && i % 3 !== 0) col = GRANITE[0];
      p.set(x0 + i, y, col);
    }
  }
  // jagged broken end on the left
  for (let y = fy - 9; y < fy; y++) for (let k = 0; k < 2; k++) if (hash(y, k, 8) > 0.45) p.set(x0 + k, y, GRANITE[2]);
  pyramidion(p, fy - 5, x0 + len - 1, true);
  // chips of granite in the sand
  for (let i = 0; i < 5; i++) rect(p, 18 + rnd() * 10, base - 2 + rnd() * 3, 2, 1, GRANITE[1 + (i % 3)]);
  return {
    pix: p, ax: cx, ay: base,
    colliders: [{ dx: 0, dy: -5, r: 15 }, { dx: 34, dy: -8, r: 11, tall: false }, { dx: 58, dy: -8, r: 11, tall: false }, { dx: 82, dy: -8, r: 11, tall: false }, { dx: 104, dy: -8, r: 10, tall: false }],
    shadow: { rx: 11, ry: 3 },
  };
}

function amphora(p: Pix, cx: number, by: number, s: number, rnd: () => number, banded: boolean) {
  const ry = 7 * s, rx = 5 * s;
  const cy = by - ry;
  blob(p, cx, cy, rx, ry, TERRACOTTA, { noise: 0.1, seed: rnd() * 9 });
  // tapering foot
  rect(p, cx - 1, by - 1, 3, 2, TERRACOTTA[1]);
  // neck and rim
  rect(p, cx - 1.5, cy - ry - 3, 3, 3, (x, y) => ramp(TERRACOTTA, x < cx ? 0.7 : 0.35, x, y));
  rect(p, cx - 2.5, cy - ry - 4, 5, 1, TERRACOTTA[4]);
  p.set(cx - 0.5, cy - ry - 4, TERRACOTTA[0]);
  // handles
  line(p, cx - 2.5, cy - ry - 2, cx - rx * 0.7, cy - ry * 0.55, TERRACOTTA[1]);
  line(p, cx + 2.5, cy - ry - 2, cx + rx * 0.7, cy - ry * 0.55, TERRACOTTA[0]);
  if (banded) for (let x = -rx; x <= rx; x++) {
    const yy = cy - ry * 0.25;
    if (p.get(cx + x, yy) !== -1) p.set(cx + x, yy, 0x3a1a0c);
    if (Math.abs(x) % 3 === 1 && p.get(cx + x, yy + 2) !== -1) p.set(cx + x, yy + 2, 0x3a1a0c);
  }
}

function pots(v: number, rnd: () => number) {
  const p = new Pix(50, 34);
  const by = 31;
  amphora(p, 17, by - 3, 1.15, rnd, true);
  amphora(p, 28, by - 1, 0.95, rnd, false);
  if (v === 0) {
    // one tipped over, mouth toward the viewer's right
    blob(p, 37, by - 4, 8, 4.5, TERRACOTTA, { noise: 0.1, seed: 3 });
    blob(p, 44.5, by - 4.5, 1.6, 2.6, [0x2a140a, 0x3e1e10]);
    rect(p, 43, by - 7, 2, 6, TERRACOTTA[3]);
    // spilled grain
    for (let i = 0; i < 9; i++) p.set(46 + rnd() * 3, by - 2 + rnd() * 2, SAND[1 + (i % 2)]);
  } else amphora(p, 9, by, 0.8, rnd, false);
  return { pix: p, ax: 25, ay: by, colliders: [{ dx: 0, dy: -5, r: 17 }], shadow: { rx: 17, ry: 3 } };
}

function deadtree(v: number, rnd: () => number) {
  const p = new Pix(70, 70);
  const bx = 35, by = 66;
  const branch = (x: number, y: number, a: number, len: number, th: number, d: number) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    line(p, x, y, x2, y2, (cx, cy, t) => ramp(DEADWOOD, 0.35 + (Math.cos(a) < 0 ? 0.25 : 0) + d * 0.1 + t * 0.1, cx, cy, 0.4), Math.max(1, Math.round(th)));
    if (d >= 4 || len < 3) return;
    const kids = d === 0 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const na = a + (k - (kids - 1) / 2) * (0.55 + rnd() * 0.35) + (rnd() - 0.5) * 0.3;
      branch(x2, y2, na, len * (0.62 + rnd() * 0.15), th * 0.68, d + 1);
    }
  };
  branch(bx, by, -Math.PI / 2 + (rnd() - 0.5) * 0.4, 18 + v * 4, 5, 0);
  // roots
  line(p, bx - 1, by, bx - 6, by + 1, DEADWOOD[1], 2);
  line(p, bx + 1, by, bx + 5, by + 1, DEADWOOD[0], 2);
  return { pix: p, ax: bx, ay: by + 1, colliders: [{ dx: 0, dy: -4, r: 8 }], shadow: { rx: 9, ry: 2 } };
}

function skull(v: number, rnd: () => number) {
  const p = new Pix(44, 22);
  const cx = 16, cy = 11;
  // horns sweeping out and up
  for (const s of [-1, 1]) {
    let px = cx + s * 4, py = cy - 3;
    for (let i = 1; i <= 9; i++) {
      const x = cx + s * (4 + i * 1.2), y = cy - 3 - Math.sin(i / 9 * Math.PI * 0.8) * 4 + (i > 7 ? -1 : 0);
      line(p, px, py, x, y, ramp(BONE, i > 6 ? 0.25 : 0.55 + (s < 0 ? 0.2 : 0), Math.floor(x), Math.floor(y), 0.3), i < 5 ? 2 : 1);
      px = x; py = y;
    }
  }
  // cranium narrowing to the muzzle
  for (let y = -5; y <= 7; y++) {
    const w = y < 1 ? 5 - Math.max(0, -y - 3) : 5 - (y - 1) * 0.45;
    for (let x = -w; x <= w; x++) p.set(cx + x, cy + y, ramp(BONE, 0.7 - x / 12 - y / 30, cx + x, cy + y, 0.4));
  }
  // eye sockets and nostrils
  rect(p, cx - 4, cy - 1, 2, 2, 0x3a2c1c); rect(p, cx + 2, cy - 1, 2, 2, 0x3a2c1c);
  p.set(cx - 1, cy + 6, 0x5a4830); p.set(cx + 1, cy + 6, 0x5a4830);
  // scattered bones
  if (v === 0) {
    line(p, 28, 15, 38, 12, BONE[2], 2); rect(p, 27, 14, 2, 3, BONE[3]); rect(p, 37, 11, 2, 3, BONE[1]);
    line(p, 30, 19, 36, 19, BONE[1]);
  } else for (let i = 0; i < 4; i++) line(p, 27 + i * 3, 9 + i, 27 + i * 3 + 2, 16 + i, BONE[1 + (i % 2)]);
  void rnd;
  return { pix: p, ax: 18, ay: 18, colliders: [] };
}

function grass(v: number, rnd: () => number) {
  const p = new Pix(40, 24);
  const by = 21;
  if (v !== 1) blob(p, 20, by - 4, 7, 5, [0x485636, 0x5e6e44, 0x7a8a58, 0x96a670], { rough: 0.3, seed: rnd() * 9, noise: 0.3, cut: 0.6 });
  const tufts = v === 1 ? 3 : 2;
  for (let t = 0; t < tufts; t++) {
    const tx = 8 + t * (24 / tufts) + rnd() * 6;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i / 8 - 0.5) * 1.9 + (rnd() - 0.5) * 0.2;
      const l = 5 + rnd() * 6 - Math.abs(i - 4) * 0.5;
      line(p, tx, by, tx + Math.cos(a) * l, by + Math.sin(a) * l, (x, y, k) => ramp(DRYGRASS, 0.3 + k * 0.6, x, y, 0.4));
    }
  }
  return { pix: p, ax: 20, ay: by, colliders: [] };
}

function statue(v: number, rnd: () => number) {
  const p = new Pix(64, 56);
  const cx = 30, cy = 26;
  // nemes headdress: dome and lappets, gold and blue stripes
  for (let y = -22; y <= 22; y++) for (let x = -22; x <= 22; x++) {
    const dome = (x * x) / (19 * 19) + ((y + 6) * (y + 6)) / (16 * 16) <= 1 && y < 4;
    const lap = y >= -2 && y <= 22 && Math.abs(x) <= 17 - Math.max(0, y - 10) * 0.2 && Math.abs(x) >= 7;
    if (!dome && !lap) continue;
    const stripe = Math.floor((y + 40) / 2) % 2 === 0;
    const t = 0.65 - x / 40 - y / 80;
    p.set(cx + x, cy + y, stripe ? ramp(GOLD, t - 0.1, cx + x, cy + y, 0.4) : ramp(NEMES_BLUE, t, cx + x, cy + y, 0.4));
  }
  // face
  for (let y = -9; y <= 13; y++) for (let x = -9; x <= 9; x++) {
    const w = y < 6 ? 8.5 : 8.5 - (y - 6) * 0.75;
    if (Math.abs(x) > w) continue;
    p.set(cx + x, cy + y, ramp(SANDSTONE, 0.72 - x / 22 + (hash(x, y, 7) - 0.5) * 0.12, cx + x, cy + y, 0.4));
  }
  // headband and uraeus
  rect(p, cx - 9, cy - 10, 19, 2, (x, y) => ramp(GOLD, 0.75 - (x - cx) / 30, x, y));
  rect(p, cx - 1, cy - 14, 2, 5, GOLD[3]); p.set(cx - 1, cy - 15, GOLD[2]);
  // painted eyes, brows, nose, mouth
  for (const s of [-1, 1]) {
    rect(p, cx + s * 4 - 2, cy - 3, 4, 1, 0x241810);
    rect(p, cx + s * 4 - 2, cy - 6, 4, 1, SANDSTONE[1]);
    p.set(cx + s * 4, cy - 2, 0xf4ecd8);
    p.set(cx + s * 4 + s * 2, cy - 2, 0x241810);
  }
  line(p, cx + 1, cy - 2, cx + 1, cy + 4, SANDSTONE[2]);
  rect(p, cx - 1, cy + 5, 3, 1, SANDSTONE[1]);
  rect(p, cx - 3, cy + 8, 7, 1, 0x7a3a22);
  // ceremonial beard
  rect(p, cx - 2, cy + 13, 5, 5, (x, y) => ramp(NEMES_BLUE, 0.6 - (x - cx) / 10, x, y));
  // broken corner: a chunk missing from the top right of the headdress
  const bc = v === 0 ? 1 : -1;
  for (let y = -24; y < -8; y++) for (let x = 6; x < 24; x++) {
    if ((x - 6) + (-8 - y) * 1.3 > 14 + hash(x, y, 1) * 4) {
      const X = cx + bc * x;
      if (p.get(X, cy + y) !== -1) p.set(X, cy + y, -1);
    }
  }
  // crack
  line(p, cx - 3 * bc, cy - 18, cx + 2 * bc, cy - 8, 0x3a2a1a);
  // sand drift burying the chin and the lappets
  blob(p, cx, 48, 28, 9, MOUND, { rough: 0.15, seed: rnd() * 9, noise: 0.15, cut: 0.4 });
  return { pix: p, ax: cx, ay: 51, colliders: [{ dx: 0, dy: -14, r: 30 }], shadow: { rx: 26, ry: 3 } };
}

type WallMat = { cols: number[]; bw: number; bh: number; seed: number };
const WALL_MATS: Record<"mud" | "sand" | "lime", WallMat> = {
  mud: { cols: MUD, bw: 7, bh: 3, seed: 4 },
  sand: { cols: SANDSTONE, bw: 11, bh: 5, seed: 9 },
  lime: { cols: LIMESTONE, bw: 9, bh: 4, seed: 13 },
};
type WallSpec = { len: number; mat: keyof typeof WALL_MATS; profile: "left" | "right" | "broken" | "even"; hi: number; door?: boolean; band?: boolean };
/** One spec per wall variant: length (cells), material, how the top is ruined, max height (cells). */
const WALLS: WallSpec[] = [
  { len: 64, mat: "mud", profile: "left", hi: 25 },
  { len: 44, mat: "mud", profile: "right", hi: 21 },
  { len: 80, mat: "sand", profile: "broken", hi: 30 },
  { len: 58, mat: "lime", profile: "even", hi: 24, band: true },
  { len: 76, mat: "mud", profile: "even", hi: 21, door: true },
  { len: 40, mat: "sand", profile: "left", hi: 30 },
  { len: 68, mat: "lime", profile: "broken", hi: 28 },
  { len: 74, mat: "sand", profile: "right", hi: 25, door: true },
];
/** Doorway width in cells (56 px: the collider circles leave ~50 px to walk through). */
const DOOR = 28;

function wall(v: number, rnd: () => number) {
  const spec = WALLS[v % WALLS.length];
  const m = WALL_MATS[spec.mat], C = m.cols, top = C.length - 1;
  const len = spec.len, x0 = 4, base = spec.hi + m.bh + 5;
  const p = new Pix(len + 8, base + 5);
  const gapL = spec.door ? Math.round(len / 2 - DOOR / 2) : -1, gapR = gapL + DOOR;
  const inGap = (i: number) => !!spec.door && i >= gapL && i < gapR;
  // height per step (half a block), quantised to whole courses
  const sw = Math.max(3, Math.round(m.bw / 2));
  const steps = Math.ceil(len / sw);
  const stepH: number[] = [];
  for (let s = 0; s < steps; s++) {
    const t = (s + 0.5) / steps;
    const f = spec.profile === "left" ? 1 - t * 0.7 : spec.profile === "right" ? 0.3 + t * 0.7 : spec.profile === "broken" ? 0.3 + Math.abs(t - 0.5) * 1.4 : 1;
    let h = spec.profile === "even" ? spec.hi - (rnd() < 0.18 && !spec.band ? m.bh : 0) : spec.hi * f * (0.8 + rnd() * 0.2);
    h = Math.max(m.bh * 2, Math.round(h / m.bh) * m.bh);
    stepH.push(h);
  }
  if (spec.band) stepH[steps - 1] -= m.bh; // one chipped end
  const H: number[] = [];
  for (let i = 0; i < len; i++) H.push(inGap(i) ? 0 : stepH[Math.floor(i / sw)]);
  if (spec.door) {
    const jamb = Math.max(...H) + m.bh;
    for (const j of [gapL - 1, gapL - 2, gapL - 3, gapL - 4, gapR, gapR + 1, gapR + 2, gapR + 3]) H[j] = jamb;
  }
  for (let i = 0; i < len; i++) {
    const hh = H[i];
    if (!hh) continue;
    const prev = i > 0 ? H[i - 1] : 0, next = i < len - 1 ? H[i + 1] : 0;
    for (let d = 1; d <= hh; d++) {
      const y = base - d;
      const course = Math.floor((d - 1) / m.bh);
      const off = course % 2 ? Math.floor(m.bw / 2) : 0;
      const block = Math.floor((i + off) / m.bw);
      const mortar = ((d - 1) % m.bh === m.bh - 1 && d < hh - 1) || (i + off) % m.bw === 0;
      let t = 0.55 + (hash(block, course, m.seed) - 0.5) * 0.32 - (d <= 3 ? 0.2 - d * 0.05 : 0);
      if (d > prev) t += 0.24; // end face turned toward the light (left)
      if (d > next) t -= 0.26; // end face turned away (right)
      let col = mortar ? C[1] : ramp(C, t, x0 + i, y, 0.5);
      if (d === hh) col = d > next ? C[top - 1] : C[top];
      else if (d === hh - 1) col = C[top - 1];
      else if (spec.band && d <= hh - 3 && d >= hh - 9 && hash(i, d, 11) < 0.9) {
        // painted frieze: red rules framing blue / gold / blue / red blocks
        const tt = 0.55 + (d > prev ? 0.3 : 0) - (d > next ? 0.3 : 0);
        const k = Math.floor(i / 3) % 4;
        col = d === hh - 3 || d === hh - 9 ? ramp(PAINT_RED, tt, i, d, 0.3)
          : d === hh - 4 || d === hh - 8 ? ramp(C, tt + 0.2, i, d, 0.3)
          : ramp(k === 1 ? GOLD : k === 3 ? PAINT_RED : NEMES_BLUE, tt, i, d, 0.3);
      }
      p.set(x0 + i, y, col);
    }
  }
  // fallen blocks at the foot
  const rubble = spec.profile === "even" ? 2 : 6;
  for (let k = 0; k < rubble; k++) {
    const bw = Math.max(3, Math.round(m.bw / 2)), bh = Math.max(2, m.bh - 1);
    let bx = Math.floor(x0 + 2 + rnd() * (len - 4 - bw));
    if (inGap(bx - x0) || inGap(bx - x0 + bw)) bx = x0 + 2 + Math.floor(rnd() * 6);
    const by = Math.floor(base + 2 + rnd() * 2 - bh);
    rect(p, bx, by, bw, bh, (x, y) => ramp(C, y === by ? 0.88 : x === bx ? 0.55 : 0.38, x, y, 0.4));
  }
  const ax = x0 + len / 2;
  // colliders: circles every ~26 px along each solid run (the doorway stays open)
  const runs = spec.door ? [[0, gapL], [gapR, len]] : [[0, len]];
  const colliders: Collider[] = [];
  for (const [a, b] of runs) {
    const a2 = a + 5, b2 = b - 5;
    const n = Math.max(2, Math.ceil(((b2 - a2) * PROP_P) / 26) + 1);
    for (let k = 0; k < n; k++) colliders.push({ dx: (x0 + a2 + (k * (b2 - a2)) / (n - 1) - ax) * PROP_P, dy: -5, r: 13 });
  }
  return { pix: p, ax, ay: base + 1, colliders, shadow: { rx: len / 2 + 2, ry: 3 } };
}

function brickBox(p: Pix, x: number, y: number) {
  // one sun-dried mud brick in three-quarter view: lit top, front face, shaded end
  rect(p, x, y, 8, 2, (xx, yy) => ramp(MUD, 0.85 + (hash(xx, yy, 6) - 0.5) * 0.15, xx, yy));
  rect(p, x, y + 2, 8, 3, (xx, yy) => ramp(MUD, 0.5 + (hash(xx, yy, 8) - 0.5) * 0.25, xx, yy));
  rect(p, x + 7, y + 2, 1, 3, MUD[1]);
  rect(p, x, y + 4, 8, 1, MUD[1]);
  // straw flecks
  if (hash(x, y, 2) > 0.4) p.set(x + 2 + Math.floor(hash(y, x, 3) * 4), y + 3, DRYGRASS[3]);
}

function bricks(v: number, rnd: () => number) {
  const p = new Pix(64, 40);
  const by = 36;
  // a stack of drying bricks, back courses first
  const courses = v === 0 ? [4, 3, 2, 1] : [3, 3, 2];
  for (let l = 0; l < courses.length; l++) {
    for (let i = 0; i < courses[l]; i++) brickBox(p, 6 + l * 4 + i * 9, by - 5 - l * 5);
  }
  // wooden brick mould
  const mx = 44, my = by - 5;
  rect(p, mx, my, 12, 2, TRUNK[3]); rect(p, mx, my + 4, 12, 1, TRUNK[0]);
  rect(p, mx, my, 1, 5, TRUNK[2]); rect(p, mx + 5, my, 2, 5, TRUNK[2]); rect(p, mx + 11, my, 1, 5, TRUNK[1]);
  rect(p, mx + 1, my + 2, 4, 2, MUD[2]); rect(p, mx + 7, my + 2, 4, 2, MUD[3]);
  // straw pile
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI, r = rnd() * 6;
    const x = 56 + Math.cos(a) * r * 1.1, y = by - 1 - Math.sin(a) * r * 0.8;
    line(p, x, y, x + (rnd() - 0.5) * 4, y - rnd() * 2, ramp(DRYGRASS, 0.45 + rnd() * 0.5, Math.floor(x), Math.floor(y), 0.2));
  }
  return { pix: p, ax: 28, ay: by, colliders: [{ dx: -6, dy: -8, r: 22 }], shadow: { rx: 24, ry: 3 } };
}

/** A stone well: a round coursed drum seen from above-front, dark water inside. */
function well(v: number, rnd: () => number) {
  const p = new Pix(v === 1 ? 66 : 52, 58);
  const C = v === 0 ? LIMESTONE : SANDSTONE;
  const cx = 24, cy = 36, rx = 15, ry = 6, H = 10;
  const base = cy + H + ry;
  // front wall of the drum, courses of curved blocks
  for (let x = -rx; x < rx; x++) {
    const nx = (x + 0.5) / rx;
    const s = Math.sqrt(1 - nx * nx);
    const yf = cy + ry * s;
    const ang = Math.asin(nx);
    for (let k = 0; k < H; k++) {
      const y = Math.floor(yf + k);
      const course = Math.floor(k / 3.4);
      const seg = Math.floor((ang + Math.PI / 2) / (Math.PI / 8) + (course % 2) * 0.5);
      const segNext = Math.floor((Math.asin(Math.min(1, (x + 1.5) / rx)) + Math.PI / 2) / (Math.PI / 8) + (course % 2) * 0.5);
      const joint = Math.floor((k + 1) / 3.4) !== course || seg !== segNext;
      const t = 0.5 - nx * 0.38 + s * 0.12 + (hash(seg, course, 21) - 0.5) * 0.25 - (k > H - 3 ? 0.14 : 0);
      p.set(cx + x, y, joint ? C[1] : ramp(C, t, cx + x, y, 0.5));
    }
  }
  // rim and the opening
  const rxi = rx - 3, ryi = ry - 1.8;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = -rx; x < rx; x++) {
    const nx = (x + 0.5) / rx, ny = (y + 0.5 - cy) / ry;
    if (nx * nx + ny * ny > 1) continue;
    const ix = (x + 0.5) / rxi, iy = (y + 0.5 - cy) / ryi;
    if (ix * ix + iy * iy <= 1) {
      const innerTop = cy - ryi * Math.sqrt(Math.max(0, 1 - ix * ix));
      const col = y < innerTop + 3 ? ramp(C, 0.18 + (y - innerTop) * -0.04 + (ix < 0 ? 0 : 0.08), cx + x, y, 0.5)
        : ramp(WATER, 0.18 + (iy > 0.3 ? 0.15 : 0), cx + x, y, 0.4);
      p.set(cx + x, y, col);
    } else p.set(cx + x, y, ramp(C, 0.86 - nx * 0.12 + (ny > 0.5 ? -0.12 : 0) + (hash(x, y, 22) - 0.5) * 0.1, cx + x, y, 0.4));
  }
  p.set(cx - 3, cy + 1, WATER[4]); p.set(cx - 2, cy + 1, WATER[3]); p.set(cx + 4, cy + 2, WATER[3]);
  const colliders: Collider[] = [{ dx: 0, dy: -ry * PROP_P, r: rx * PROP_P * 0.92 }];
  if (v === 0) {
    // wooden frame with a pulley, rope and bucket
    for (const sx of [-1, 1]) {
      const px = cx + sx * (rx - 1) - (sx > 0 ? 1 : 0);
      rect(p, px, cy - 24, 2, 26, (x) => (x === px ? TRUNK[3] : TRUNK[1]));
    }
    rect(p, cx - rx - 1, cy - 25, rx * 2 + 2, 2, (_x, y) => (y === cy - 25 ? TRUNK[3] : TRUNK[1]));
    blob(p, cx, cy - 23, 2, 2, TRUNK);
    line(p, cx, cy - 21, cx, cy - 11, DRYGRASS[1]);
    rect(p, cx - 2, cy - 11, 5, 4, (x, y) => ramp(TRUNK, y === cy - 11 ? 0.95 : x < cx ? 0.6 : 0.3, x, y));
  } else {
    // stone trough beside it and a water jar
    const tx = cx + rx + 3, tw = 15, ty = base - 8;
    rect(p, tx, ty, tw, 3, (x, y) => (y === ty + 1 && x > tx && x < tx + tw - 1 ? ramp(WATER, 0.55, x, y) : ramp(C, 0.9, x, y)));
    rect(p, tx, ty + 3, tw, 5, (x, y) => ramp(C, (x === tx ? 0.7 : 0.45) + (hash(x, y, 23) - 0.5) * 0.15 - (y > ty + 6 ? 0.12 : 0), x, y));
    amphora(p, cx - rx - 2, base - 1, 0.75, rnd, false);
    colliders.push({ dx: (tx + tw / 2 - cx) * PROP_P, dy: -6, r: 13 });
  }
  return { pix: p, ax: cx, ay: base, colliders, shadow: { rx: rx + 2, ry: 3 } };
}

/** A spoked cart wheel, upright (rx = ry) or lying flat (ry small). */
function wheel(p: Pix, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    const r = Math.hypot(nx, ny);
    if (r > 1) continue;
    if (r > 0.72) p.set(x, y, ramp(TRUNK, 0.55 - nx * 0.25 - ny * 0.3, x, y, 0.4));
    else if (r < 0.24) p.set(x, y, TRUNK[3]);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    line(p, cx, cy, cx + Math.cos(a) * rx * 0.75, cy + Math.sin(a) * ry * 0.75, TRUNK[k % 2 ? 1 : 2]);
  }
  p.set(cx, cy, TRUNK[0]);
}

/** A wooden cart: plank box with a spoked wheel and shafts; v0 has lost a wheel and lies tilted. */
function cart(v: number, rnd: () => number) {
  const p = new Pix(70, 42);
  const broken = v === 0;
  const x0 = 10, L = 36, yT = 17, tilt = broken ? 6 / L : 0;
  const sp = (x: number, y: number, col: number) => p.set(x, y + Math.round((x - x0) * tilt), col);
  if (!broken) {
    // load: sacks and a jar
    for (const [sx, s] of [[x0 + 9, 1], [x0 + 20, 0.9], [x0 + 28, 0.8]] as const) blob(p, sx, yT - 3, 6 * s, 5 * s, LINEN, { noise: 0.12, seed: sx, cut: 0.6 });
    amphora(p, x0 + 15, yT + 2, 0.8, rnd, false);
  }
  // inside floor and far rim
  for (let i = 0; i < L; i++) for (let y = yT - 4; y < yT; y++) {
    if (!broken && p.get(x0 + i, y + Math.round(i * tilt)) !== -1) continue;
    sp(x0 + i, y, y === yT - 4 ? TRUNK[2] : TRUNK[0]);
  }
  // near side: horizontal planks
  for (let i = 0; i < L; i++) for (let k = 0; k < 7; k++) {
    const plank = Math.floor(k / 2.4);
    let t = 0.62 - k * 0.05 + (hash(plank, Math.floor(i / 9), 31) - 0.5) * 0.2;
    if (k === 0) t = 0.95;
    const seam = Math.floor((k + 1) / 2.4) !== plank;
    sp(x0 + i, yT + k, seam ? TRUNK[0] : ramp(TRUNK, t, x0 + i, yT + k, 0.4));
  }
  // end boards
  for (let y = yT - 4; y < yT + 7; y++) { sp(x0, y, TRUNK[3]); sp(x0 + L - 1, y, TRUNK[1]); }
  if (broken) {
    // a split plank sticking up, the lost wheel flat in the sand, the shafts down
    line(p, x0 + 26, yT + 2 + 5, x0 + 31, yT - 6, TRUNK[3], 2);
    wheel(p, 58, 36, 8, 3);
    line(p, x0 + L - 1, yT + 9, x0 + L + 13, yT + 18, TRUNK[2], 2);
    for (let i = 0; i < 6; i++) p.set(x0 + 4 + rnd() * 30, yT + 16 + rnd() * 6, TRUNK[1 + (i % 2)]);
  } else {
    line(p, x0 + L - 1, yT + 3, x0 + L + 16, yT + 17, TRUNK[1], 2);
    line(p, x0 + L - 4, yT + 2, x0 + L + 12, yT + 18, TRUNK[3], 2);
  }
  wheel(p, x0 + 10, yT + 9, 7, 7);
  return {
    pix: p, ax: 32, ay: yT + 17,
    colliders: [{ dx: -8, dy: -8, r: 19 }, { dx: 24, dy: -4, r: 10 }],
    shadow: { rx: 22, ry: 3 },
  };
}

/** Papyrus clump (v0) or reeds with cattails (v1), at a water's edge; walk-through. */
function papyrus(v: number, rnd: () => number) {
  const p = new Pix(46, 62);
  const cx = 23, by = 58;
  blob(p, cx, by - 1, 10, 3, WET_SAND, { rough: 0.25, seed: rnd() * 9, noise: 0.2, cut: 0.6 });
  const n = v === 0 ? 11 : 9;
  const stems: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) stems.push([cx + (rnd() - 0.5) * 16, v === 0 ? 30 + rnd() * 22 : 20 + rnd() * 18, (rnd() - 0.5) * 8]);
  stems.sort((a, b) => b[1] - a[1]);
  for (const [bx, h, lean] of stems) {
    const tx = bx + lean, ty = by - h;
    const lit = 0.45 + (bx < cx ? 0.2 : 0);
    line(p, bx, by - 1, tx, ty, (x, y, t) => ramp(PAPYRUS, lit + t * 0.15, x, y, 0.4));
    if (v === 0) {
      // umbel: a fan of fine rays
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k / 8 - 0.5) * 2.6;
        const l = 4 + rnd() * 2.5;
        line(p, tx, ty, tx + Math.cos(a) * l, ty + Math.sin(a) * l * 0.8 - 1, (x, y, t) => ramp(PAPYRUS, 0.55 + t * 0.4 - (Math.cos(a) > 0 ? 0.15 : 0), x, y, 0.3));
      }
    } else if (rnd() < 0.7) {
      rect(p, Math.round(tx + lean * 0.05) - 1, Math.round(ty + 3), 2, 5, (x, y) => (x === Math.round(tx + lean * 0.05) - 1 ? TRUNK[2] : TRUNK[1]));
    }
  }
  // sword leaves at the foot
  for (let i = 0; i < 9; i++) {
    const bx = cx + (rnd() - 0.5) * 14, a = -Math.PI / 2 + (rnd() - 0.5) * 1.8, l = 6 + rnd() * 6;
    line(p, bx, by - 1, bx + Math.cos(a) * l, by - 1 + Math.sin(a) * l, (x, y, t) => ramp(PAPYRUS, 0.3 + t * 0.4, x, y, 0.4));
  }
  return { pix: p, ax: cx, ay: by, colliders: [], shadow: { rx: 11, ry: 2 } };
}

/** A small oasis pond, flat on the ground (no collider). */
function pond(v: number, rnd: () => number) {
  const p = new Pix(76, 32);
  const cx = 38, cy = 15, rx = v === 0 ? 30 : 33, ry = v === 0 ? 11 : 10;
  const seed = rnd() * 9;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    const a = Math.atan2(ny, nx);
    const wob = 1 + (v === 0 ? 0.06 : 0.14) * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 5 + seed * 2);
    const r = Math.hypot(nx, ny) / wob;
    if (r > 1.16) continue;
    let col: number;
    if (r > 1) col = ramp(WET_SAND, 0.75 - (1.16 - r) * 2, x, y, 0.6);
    else if (r > 0.86 && ny < 0) col = ramp(WET_SAND, 0.15 + (r - 0.86) * 2, x, y, 0.5); // shaded far bank
    else if (r > 0.92) col = ramp(WET_SAND, 0.5, x, y, 0.5);
    else col = ramp(WATER, 0.45 + ny * 0.28 - (1 - r) * 0.25, x, y, 0.55);
    p.set(x, y, col);
  }
  // ripples catching the sky
  for (let i = 0; i < 6; i++) {
    const x = cx - rx * 0.55 + rnd() * rx * 1.1, y = cy - ry * 0.3 + rnd() * ry * 0.7;
    rect(p, x, y, 2 + Math.floor(rnd() * 3), 1, i % 2 ? WATER[4] : WATER[3]);
  }
  if (v === 0) {
    // lily pads
    for (const [lx, ly] of [[cx - 12, cy + 3], [cx + 9, cy - 3], [cx + 15, cy + 4]]) {
      blob(p, lx, ly, 2.5, 1.5, LOTUS_GREEN, { bias: 0.1 });
      p.set(lx + 1, ly, WATER[1]);
    }
    p.set(cx + 9, cy - 4, 0xf0e6f0); p.set(cx + 10, cy - 4, 0xe8b0c8);
  } else {
    // stones on the bank
    for (const [sx, sy, s] of [[cx - rx + 2, cy + 3, 3], [cx + rx - 4, cy - 4, 2.5], [cx + rx - 8, cy + ry - 1, 3.5], [cx - 8, cy + ry + 1, 2.5]]) {
      blob(p, sx, sy, s, s * 0.7, SANDSTONE, { noise: 0.15, seed: sx });
    }
  }
  return { pix: p, ax: cx, ay: cy + ry + 2, colliders: [] };
}

/** One fallen column drum lying along x, its cut face (lit) toward the left. */
function drum(p: Pix, x0: number, by: number, len: number, rad: number, C: number[]) {
  const cy = by - rad;
  for (let i = 0; i < len; i++) for (let y = Math.floor(cy - rad); y < cy + rad; y++) {
    const ny = (y + 0.5 - cy) / rad;
    if (Math.abs(ny) > 1) continue;
    let t = 0.6 - ny * 0.4 + Math.sqrt(1 - ny * ny) * 0.05 + (hash(i, y, 41) - 0.5) * 0.1 - (i === len - 1 ? 0.15 : 0);
    if (Math.floor(y - cy + rad) % 3 === 0 && Math.abs(ny) < 0.85) t -= 0.12; // flutes
    p.set(x0 + i, y, ramp(C, t, x0 + i, y, 0.45));
  }
  // cut face: a tall ellipse with a carved ring
  const ex = rad * 0.42;
  for (let y = Math.floor(cy - rad); y < cy + rad; y++) for (let x = Math.floor(x0 - ex); x <= x0 + ex; x++) {
    const nx = (x + 0.5 - x0) / ex, ny = (y + 0.5 - cy) / rad;
    const r = Math.hypot(nx, ny);
    if (r > 1) continue;
    p.set(x, y, Math.abs(r - 0.55) < 0.12 ? C[2] : ramp(C, 0.85 - ny * 0.1, x, y, 0.4));
  }
}

/** Fallen column drums (v0) or a drum and a toppled capital (v1). */
function drums(v: number, rnd: () => number) {
  const p = new Pix(76, 30);
  const C = LIMESTONE;
  if (v === 0) {
    drum(p, 48, 22, 16, 6.5, C);
    drum(p, 8, 25, 17, 7, C);
    drum(p, 30, 27, 14, 7, C);
  } else {
    // a papyrus-bud capital on its side: bell with painted leaves, square abacus
    const bx = 38, by = 26;
    for (let i = 0; i < 16; i++) {
      const rad = 6 + Math.sin(Math.min(1, i / 11) * Math.PI / 2) * 3.5 - (i > 12 ? (i - 12) * 1.2 : 0);
      const cy = by - 9;
      for (let y = Math.floor(cy - rad); y < cy + rad; y++) {
        const ny = (y + 0.5 - cy) / rad;
        const t = 0.6 - ny * 0.4;
        const leaf = Math.floor((y - cy + 20) / 2) % 3;
        p.set(bx + i, y, i < 2 || i > 13 ? ramp(C, t, bx + i, y, 0.4) : leaf === 0 ? ramp(LOTUS_GREEN, t, bx + i, y, 0.3) : leaf === 1 ? ramp(NEMES_BLUE, t, bx + i, y, 0.3) : ramp(C, t, bx + i, y, 0.4));
      }
    }
    rect(p, bx + 16, by - 17, 4, 15, (x, y) => ramp(C, x === bx + 16 ? 0.9 : 0.45, x, y));
    drum(p, 8, 26, 22, 7, C);
  }
  for (let i = 0; i < 5; i++) rect(p, 4 + rnd() * 66, 26 + rnd() * 3, 2, 1, C[1 + (i % 3)]);
  const colliders: Collider[] = v === 0
    ? [{ dx: -42, dy: -6, r: 13 }, { dx: -2, dy: -4, r: 13 }, { dx: 38, dy: -10, r: 12 }]
    : [{ dx: -38, dy: -6, r: 13 }, { dx: -14, dy: -6, r: 13 }, { dx: 18, dy: -6, r: 14 }];
  return { pix: p, ax: 38, ay: 28, colliders, shadow: { rx: 34, ry: 3 } };
}

/** Woven basket, tapering to its foot; `fill` shows grain (or dates) in the mouth, else a lid. */
function basket(p: Pix, cx: number, by: number, rx: number, h: number, fill: number[] | null) {
  const top = by - h;
  for (let y = top; y < by; y++) {
    const half = rx * (0.78 + 0.22 * (1 - (y - top) / h));
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const nx = (x + 0.5 - cx) / half;
      const weave = ((x + Math.floor((y - top) / 2)) & 1) ? 0.1 : -0.08;
      const band = (y - top) % 6 === 3 ? -0.2 : 0;
      p.set(x, y, ramp(WICKER, 0.58 - nx * 0.38 + weave + band - (y > by - 2 ? 0.15 : 0), x, y, 0.4));
    }
  }
  // rim and mouth
  for (let y = top - 2; y <= top + 1; y++) for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - top) / 2;
    const r = Math.hypot(nx, ny);
    if (r > 1) continue;
    p.set(x, y, r > 0.75 ? WICKER[4 - (nx > 0.3 ? 1 : 0)] : fill ? ramp(fill, 0.6 - nx * 0.3, x, y) : WICKER[0]);
  }
  if (!fill) blob(p, cx, top - 2, rx * 0.95, 3, WICKER, { cut: 0.2, noise: 0.15, seed: cx });
}

/** A grain sack, tied at the neck. */
function sack(p: Pix, cx: number, by: number, rx: number, ry: number, seed: number) {
  blob(p, cx, by - ry, rx, ry, LINEN, { noise: 0.12, seed, cut: 0.75 });
  rect(p, cx - 1, by - ry * 2 - 2, 3, 3, (x) => (x < cx ? LINEN[3] : LINEN[1]));
  rect(p, cx - 1, by - ry * 2, 3, 1, TRUNK[1]);
  line(p, cx - rx * 0.4, by - ry * 1.4, cx - rx * 0.1, by - ry * 0.4, LINEN[1]);
}

function baskets(v: number, rnd: () => number) {
  const p = new Pix(58, 36);
  const by = 33;
  const GRAIN = [0x9a7a30, 0xc8a24a, 0xe6c870];
  const DATES = [0x4a1a0c, 0x7a2e14, 0xa04a1e];
  if (v === 0) {
    basket(p, 17, by - 3, 7, 13, null);
    sack(p, 42, by - 2, 7, 7, 3);
    basket(p, 29, by, 8, 9, GRAIN);
  } else {
    sack(p, 18, by - 1, 8, 7, 5);
    sack(p, 33, by, 8, 7, 7);
    sack(p, 25, by - 11, 7, 6, 9);
    basket(p, 46, by, 6, 7, DATES);
    for (let i = 0; i < 8; i++) p.set(8 + rnd() * 6, by - 1 + rnd() * 2, GRAIN[i % 3]);
  }
  return { pix: p, ax: 29, ay: by, colliders: [{ dx: 0, dy: -6, r: 19 }], shadow: { rx: 19, ry: 3 } };
}

/** A tent: goat-hair (v0) or striped linen (v1) roof over three poles, front curtain raised in the middle. */
function tent(v: number, rnd: () => number) {
  const p = new Pix(92, 50);
  const W = 74, x0 = 9, by = 46;
  const C = v === 0 ? GOATHAIR : LINEN;
  const poles = [0.18, 0.5, 0.82].map((f) => f * W);
  const dist = (i: number) => Math.min(...poles.map((q) => Math.abs(i - q)));
  const yb = (i: number) => Math.round(7 + Math.min(7, dist(i) * 0.32));
  const yf = (i: number) => Math.round(21 + Math.min(4, dist(i) * 0.16));
  const openL = Math.round(W * 0.38), openR = Math.round(W * 0.62);
  for (let i = 0; i < W; i++) {
    const b = yb(i), f = yf(i);
    // roof
    for (let y = b; y < f; y++) {
      const u = (y - b) / Math.max(1, f - b);
      const strip = Math.floor(u * 4);
      let t = 0.72 - u * 0.2 - (i / W) * 0.18 + (strip % 2 ? -0.08 : 0.04);
      if (y === b) t += 0.15;
      let col = ramp(C, t, x0 + i, y, 0.5);
      if (v === 1 && strip % 2 === 1) col = ramp(PAINT_RED, t, x0 + i, y, 0.4);
      p.set(x0 + i, y, col);
    }
    // front curtain under the eave
    for (let y = f; y < by; y++) {
      const open = i >= openL && i < openR && y > f + 1;
      let col: number;
      if (open) {
        col = y >= by - 3 ? ((i + y) % 4 < 2 ? PAINT_RED[1] : GOLD[1]) : 0x18120c;
      } else {
        const t = 0.4 + Math.sin(i * 0.9) * 0.07 - (y === f ? -0.25 : y === f + 1 ? 0.12 : 0) - (y > by - 3 ? 0.1 : 0) - (i / W) * 0.1;
        col = ramp(C, t, x0 + i, y, 0.5);
        if (v === 1 && y > f + 2 && Math.floor((y - f) / 4) % 3 === 1) col = ramp(PAINT_RED, t, x0 + i, y, 0.4);
      }
      p.set(x0 + i, y, col);
    }
  }
  // tied-back flaps, the centre pole inside, ropes and pegs
  for (let y = yf(openL) + 1; y < by; y++) { p.set(x0 + openL, y, C[C.length - 1]); p.set(x0 + openR - 1, y, C[1]); }
  rect(p, x0 + Math.round(W * 0.5), yf(W * 0.5), 1, by - yf(W * 0.5) - 3, TRUNK[2]);
  line(p, x0, yf(0) + 1, x0 - 7, by, LINEN[2]);
  line(p, x0 + W - 1, yf(W - 1) + 1, x0 + W + 6, by, LINEN[1]);
  rect(p, x0 - 8, by - 1, 1, 2, TRUNK[1]); rect(p, x0 + W + 6, by - 1, 1, 2, TRUNK[1]);
  void rnd;
  const colliders: Collider[] = [];
  for (let k = 0; k < 4; k++) colliders.push({ dx: (-W / 2 + 10 + (k * (W - 20)) / 3) * PROP_P, dy: -14, r: 20 });
  return { pix: p, ax: x0 + W / 2, ay: by, colliders, shadow: { rx: W / 2 + 3, ry: 3 } };
}

/** A ruined temple gateway: two battered sandstone towers with a walkable gap between them. */
function pylon(v: number, rnd: () => number) {
  const p = new Pix(96, 76);
  const C = SANDSTONE, base = 72, mid = 48, G = 32, TB = 26, TT = 21;
  const tower = (c: number, TH: number, broken: boolean, inner: number) => {
    const tops: number[] = [];
    for (let x = 0; x < TB; x++) tops.push(broken ? Math.floor(hash(x >> 1, 3, 51) * 7 + Math.abs(x - TB * 0.6) * 0.4) : 0);
    for (let y = base - TH; y < base; y++) {
      const fr = (base - y) / TH;
      const half = TB / 2 - ((TB - TT) / 2) * fr;
      for (let x = Math.round(c - half); x < Math.round(c + half); x++) {
        const lx = x - Math.round(c - TB / 2);
        if (broken && y < base - TH + (tops[Math.max(0, Math.min(TB - 1, lx))] ?? 0)) continue;
        const nx = (x + 0.5 - c) / half;
        const d = base - y, course = Math.floor(d / 5), off = course % 2 ? 4 : 0;
        const joint = d % 5 === 0 || (x + off) % 9 === 0;
        let t = 0.58 + (hash(Math.floor((x + off) / 9), course, 52) - 0.5) * 0.25 - (d < 4 ? 0.12 : 0);
        if (nx < -0.86) t += 0.22; // lit torus moulding
        if (nx > 0.86) t -= 0.25;
        let col = joint ? C[2] : ramp(C, t, x, y, 0.45);
        // flagstaff niche on the inner side, hieroglyph columns on the outer
        const ix = (x - c) * inner;
        if (ix >= 4 && ix <= 6 && d > 4 && d < TH - 8) col = ix === 4 ? (inner > 0 ? C[1] : C[4]) : C[1];
        if (ix >= -8 && ix <= -6 && d > 8 && d < TH - 12 && hash(Math.floor(d / 3), ix, 53) > 0.5 && d % 3 !== 0) col = C[1];
        p.set(x, y, col);
      }
    }
    if (!broken) {
      // cavetto cornice, painted in blue / red / gold strips, over a torus roll
      for (let r = 0; r < 5; r++) {
        const y = base - TH - 1 - r, half = TT / 2 + 1 + r * 0.4;
        for (let x = Math.round(c - half); x < Math.round(c + half); x++) {
          const k = Math.floor((x - c + 40) / 2) % 3;
          const t = 0.6 - (x - c) / (half * 2.2) + (r === 4 ? 0.3 : 0);
          p.set(x, y, r === 0 ? C[1] : r === 4 ? ramp(C, t, x, y, 0.4) : v === 0 ? ramp(k === 0 ? NEMES_BLUE : k === 1 ? PAINT_RED : GOLD, t, x, y, 0.3) : ramp(C, t - 0.08, x, y, 0.4));
        }
      }
    } else {
      // tumbled blocks at its foot
      for (let i = 0; i < 6; i++) {
        const bx = Math.floor(c - 14 + rnd() * 26), byy = Math.floor(base - 3 + rnd() * 3);
        rect(p, bx, byy, 4, 3, (x, y) => ramp(C, y === byy ? 0.9 : x === bx ? 0.55 : 0.38, x, y, 0.4));
      }
    }
  };
  const lc = mid - G / 2 - TB / 2, rc = mid + G / 2 + TB / 2;
  tower(lc, 52, false, 1);
  tower(rc, v === 1 ? 38 : 52, v === 1, -1);
  // worn threshold stones in the gateway
  for (let x = mid - G / 2 + 2; x < mid + G / 2 - 2; x += 5) rect(p, x, base - 1, 4, 1, C[3]);
  const colliders: Collider[] = [];
  for (const c of [lc, rc]) for (const s of [-1, 1]) colliders.push({ dx: (c - mid) * PROP_P + s * 11, dy: -6, r: 15 });
  return { pix: p, ax: mid, ay: base, colliders, shadow: { rx: 45, ry: 3 } };
}

function burningbush(_v: number, rnd: () => number) {
  const p = new Pix(56, 40);
  const cx = 28, by = 37;
  // gnarled stems
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i / 5 - 0.5) * 2.0;
    line(p, cx, by, cx + Math.cos(a) * 13, by + Math.sin(a) * 11, (x, y) => ramp(TRUNK, 0.4, x, y), 2);
  }
  // thorny leafy clumps, unburnt green
  const clumps = [[cx - 12, by - 10, 8, 7], [cx + 11, by - 11, 8, 7], [cx, by - 17, 10, 8], [cx - 5, by - 7, 9, 6], [cx + 6, by - 7, 9, 6]];
  for (const [x, y, rx, ry] of clumps) blob(p, x, y, rx, ry, BUSH_GREEN, { rough: 0.35, seed: rnd() * 9, noise: 0.35 });
  // thorns
  for (let i = 0; i < 14; i++) {
    const x = cx - 14 + rnd() * 28, y = by - 22 + rnd() * 16;
    if (p.get(x, y) === -1) p.set(x, y, TRUNK[0]);
  }
  return { pix: p, ax: cx, ay: by, colliders: [{ dx: 0, dy: -8, r: 18 }], shadow: { rx: 15, ry: 3 } };
}

const DEFS: Record<PropKind, PropDef> = {
  boulders: { variants: 3, weight: 5, paint: boulders },
  palm: { variants: 3, weight: 4, paint: palm },
  column: { variants: 3, weight: 1.6, blocksShots: true, paint: column },
  obelisk: { variants: 3, weight: 0.7, blocksShots: true, paint: obelisk },
  pots: { variants: 2, weight: 1.4, paint: pots },
  deadtree: { variants: 2, weight: 2, paint: deadtree },
  skull: { variants: 2, weight: 1.4, flat: true, paint: skull },
  grass: { variants: 3, weight: 6, flat: true, paint: grass },
  statue: { variants: 2, weight: 0.5, blocksShots: true, paint: statue },
  wall: { variants: WALLS.length, weight: 1.8, blocksShots: true, paint: wall },
  bricks: { variants: 2, weight: 1.1, paint: bricks },
  burningbush: { variants: 1, weight: 0, paint: burningbush },
  well: { variants: 2, weight: 0.5, paint: well },
  cart: { variants: 2, weight: 0.7, paint: cart },
  papyrus: { variants: 2, weight: 1.3, paint: papyrus },
  pond: { variants: 2, weight: 0.3, flat: true, space: 68, paint: pond },
  drums: { variants: 2, weight: 1, paint: drums },
  baskets: { variants: 2, weight: 1, paint: baskets },
  tent: { variants: 2, weight: 0.45, paint: tent },
  pylon: { variants: 2, weight: 0.25, blocksShots: true, paint: pylon },
};

// ---------------------------------------------------------------- cache

type Baked = { canvas: HTMLCanvasElement | null; ax: number; ay: number; colliders: Collider[]; w: number; h: number };
const baked = new Map<string, Baked>();

function bake(kind: PropKind, variant: number): Baked {
  const key = `${kind}:${variant}`;
  const hit = baked.get(key);
  if (hit) return hit;
  const out = DEFS[kind].paint(variant, rng(1000 + variant * 77 + kind.length * 13));
  const { pix, ax, ay, colliders, shadow } = out;
  let canvas: HTMLCanvasElement | null = null;
  if (typeof document !== "undefined") {
    canvas = document.createElement("canvas");
    canvas.width = pix.w * PROP_P;
    canvas.height = pix.h * PROP_P;
    const c = canvas.getContext("2d")!;
    if (shadow) {
      // pixel shadow: dark core + ragged lighter rim, baked under the art
      for (let y = -shadow.ry; y <= shadow.ry; y++) {
        const w = shadow.rx * Math.sqrt(1 - (y * y) / ((shadow.ry + 0.5) * (shadow.ry + 0.5)));
        c.fillStyle = Math.abs(y) === shadow.ry ? "rgba(92,58,26,0.13)" : "rgba(92,58,26,0.24)";
        c.fillRect(Math.round(ax - w) * PROP_P, (ay + y - 1) * PROP_P, Math.round(w * 2) * PROP_P, PROP_P);
      }
    }
    for (let y = 0; y < pix.h; y++) for (let x = 0; x < pix.w; x++) {
      const col = pix.c[y * pix.w + x];
      if (col < 0) continue;
      c.fillStyle = "#" + col.toString(16).padStart(6, "0");
      c.fillRect(x * PROP_P, y * PROP_P, PROP_P, PROP_P);
    }
  }
  const b: Baked = { canvas, ax: ax * PROP_P, ay: ay * PROP_P, colliders, w: pix.w * PROP_P, h: pix.h * PROP_P };
  baked.set(key, b);
  return b;
}

// ---------------------------------------------------------------- placement

function wrapD(d: number, m: number) {
  return d - Math.round(d / m) * m;
}

export function makeProp(state: GameState, kind: PropKind, variant: number, flip: boolean, x: number, y: number): Prop {
  const def = bake(kind, variant);
  const base = { x, y };
  const blocks = !!DEFS[kind].blocksShots;
  const obstacles = def.colliders.map((c) => {
    const o: { pos: Vec2; r: number; tall?: boolean } = { pos: { x: x + (flip ? -c.dx : c.dx), y: y + c.dy }, r: c.r };
    if (c.tall ?? blocks) o.tall = true;
    return o;
  });
  const ent: Entity = {
    id: -1, pos: { x, y }, vel: { x: 0, y: 0 }, radius: 0, hp: 1, maxHp: 1,
    team: "decor", facing: flip ? -1 : 1, animT: 0, born: 0, kind: "prop",
    data: { prop: kind, variant, flat: !!DEFS[kind].flat },
  };
  void state;
  return { kind, variant, flip, base, obstacles, ent };
}

function pickKind(rnd: () => number): PropKind {
  const kinds = (Object.keys(DEFS) as PropKind[]).filter((k) => DEFS[k].weight > 0);
  const total = kinds.reduce((a, k) => a + DEFS[k].weight, 0);
  let r = rnd() * total;
  for (const k of kinds) { r -= DEFS[k].weight; if (r <= 0) return k; }
  return "boulders";
}

/** Radius used to keep solid props apart so there is always a path between them. */
function footprint(p: Prop): number {
  let r = 0;
  for (const o of p.obstacles) r = Math.max(r, Math.hypot(o.pos.x - p.base.x, o.pos.y - p.base.y) + o.r);
  return r;
}

/**
 * Scatter the scenery over the world: loose clusters (a ruin, an oasis, a
 * quarry) plus single props, never overlapping, always leaving a gap of at
 * least `GAP` px between solid props so foes can walk between them, and an
 * open clearing around Moses' start with the burning bush beside him.
 */
export function scatterProps(state: GameState, opts: { test?: boolean } = {}): void {
  const W = state.worldW, H = state.worldH;
  const rnd = Math.random;
  const props: Prop[] = [];
  const start = state.player.pos;
  const GAP = 56;
  const CLEAR = opts.test ? 420 : 300;

  const fits = (p: Prop) => {
    const fr = footprint(p);
    const dS = Math.hypot(wrapD(p.base.x - start.x, W), wrapD(p.base.y - start.y, H));
    if (dS < CLEAR + fr) return false;
    for (const q of props) {
      const d = Math.hypot(wrapD(p.base.x - q.base.x, W), wrapD(p.base.y - q.base.y, H));
      const need = Math.max(p.obstacles.length && q.obstacles.length ? fr + footprint(q) + GAP : 46, (DEFS[p.kind].space ?? 0) + (DEFS[q.kind].space ?? 0));
      if (d < need) return false;
    }
    return true;
  };
  const tryPlace = (kind: PropKind, x: number, y: number) => {
    const p = makeProp(state, kind, Math.floor(rnd() * DEFS[kind].variants), rnd() < 0.5, ((x % W) + W) % W, ((y % H) + H) % H);
    if (!fits(p)) return false;
    props.push(p);
    return true;
  };

  if (!opts.test) {
    // The burning bush, just right of Moses at the start (Exodus 3:2-4).
    props.push(makeProp(state, "burningbush", 0, false, start.x + 78, start.y + 6));
  }

  const scale = opts.test ? 0.35 : 1;
  const clusters = Math.round(70 * scale);
  for (let c = 0; c < clusters; c++) {
    const cx = rnd() * W, cy = rnd() * H;
    const theme = rnd();
    const oasis = theme < 0.22;
    const pool: PropKind[] = oasis ? ["palm", "palm", "papyrus", "papyrus", "well", "grass"]
      : theme < 0.44 ? ["wall", "wall", "column", "column", "pylon", "drums", "statue", "obelisk", "boulders"]
      : theme < 0.6 ? ["bricks", "bricks", "wall", "baskets", "cart", "pots", "grass"]
      : theme < 0.76 ? ["tent", "baskets", "cart", "well", "pots", "pots", "grass"]
      : ["boulders", "boulders", "deadtree", "skull", "grass", "grass"];
    // an oasis grows around its pond
    if (oasis) tryPlace("pond", cx, cy);
    const n = 3 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 6; tries++) {
        const a = rnd() * Math.PI * 2, r = 60 + rnd() * 220;
        if (tryPlace(pool[Math.floor(rnd() * pool.length)], cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8)) break;
      }
    }
  }
  const singles = Math.round(170 * scale);
  for (let i = 0; i < singles; i++) {
    for (let tries = 0; tries < 4; tries++) if (tryPlace(pickKind(rnd), rnd() * W, rnd() * H)) break;
  }

  state.props = props;
  const obs = (state.obstacles ??= []);
  for (const p of props) obs.push(...p.obstacles);
}

/** Remove the props around a spot (e.g. where Ramses' throne appears). */
export function clearPropsNear(state: GameState, pos: Vec2, r: number): void {
  if (!state.props?.length) return;
  const W = state.worldW, H = state.worldH;
  const gone = new Set<{ pos: Vec2; r: number }>();
  state.props = state.props.filter((p) => {
    if (p.kind === "burningbush") return true;
    const near = Math.hypot(wrapD(p.base.x - pos.x, W), wrapD(p.base.y - pos.y, H)) < r + footprint(p);
    if (near) for (const o of p.obstacles) gone.add(o);
    return !near;
  });
  if (gone.size && state.obstacles) state.obstacles = state.obstacles.filter((o) => !gone.has(o));
}

// ---------------------------------------------------------------- render

/**
 * Props near the camera as depth-sortable proxies (wrapped to the copy nearest
 * the camera). Flat props sort as if they were further back, so feet and
 * shadows always cover them.
 */
export function visibleProps(state: GameState, camCX: number, camCY: number, viewW: number, viewH: number, out: Entity[]): void {
  const props = state.props;
  if (!props) return;
  const W = state.worldW, H = state.worldH;
  const mx = viewW / 2 + 160, myTop = viewH / 2 + 220, myBot = viewH / 2 + 60;
  for (const p of props) {
    const dx = wrapD(p.base.x - camCX, W), dy = wrapD(p.base.y - camCY, H);
    if (dx < -mx || dx > mx || dy < -myTop || dy > myBot + 200) continue;
    const e = p.ent;
    e.pos.x = camCX + dx; e.pos.y = camCY + dy;
    e.data!.depthY = e.data!.flat ? e.pos.y - 60 : e.pos.y;
    out.push(e);
  }
}

export function drawProp(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, now: number): void {
  const kind = e.data!.prop as PropKind;
  const b = bake(kind, e.data!.variant as number);
  if (!b.canvas) return;
  const x = Math.round(e.pos.x - camX), y = Math.round(e.pos.y - camY);
  const fire = kind === "burningbush" ? bushFire(now) : 0;
  if (fire > 0) drawBushGlow(ctx, x, y - 44, now, fire);
  if (e.facing === -1) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(b.canvas, -b.ax, y - b.ay);
    ctx.restore();
  } else ctx.drawImage(b.canvas, x - b.ax, y - b.ay);
  if (fire > 0) drawBushFlamesCached(ctx, x, y, now, fire);
}

/**
 * The bush burns at full for BUSH_BURN_SECONDS of game time (Exodus 3:2), then
 * its fire dies down over BUSH_FADE_SECONDS and only the green, unconsumed bush
 * is left. Returns the fire strength 0..1.
 */
export const BUSH_BURN_SECONDS = 30;
const BUSH_FADE_SECONDS = 3;
function bushFire(now: number): number {
  return Math.max(0, Math.min(1, (BUSH_BURN_SECONDS + BUSH_FADE_SECONDS - now) / BUSH_FADE_SECONDS));
}

/**
 * The bush fire is cached so it costs one drawImage per frame: the glow is
 * baked once and only scaled, the flames are redrawn into their own canvas at
 * FLAME_FPS (pixel-art fire reads fine at that rate).
 */
const FLAME_FPS = 12;
const FLAME_W = 160, FLAME_H = 180, FLAME_OX = 80, FLAME_OY = 160;
let glowCanvas: HTMLCanvasElement | null = null;
let flameCanvas: HTMLCanvasElement | null = null;
let flameFrame = -1;
function drawBushFlamesCached(ctx: CanvasRenderingContext2D, x: number, y: number, now: number, fire: number) {
  if (typeof document === "undefined") return;
  if (!flameCanvas) {
    flameCanvas = document.createElement("canvas");
    flameCanvas.width = FLAME_W;
    flameCanvas.height = FLAME_H;
  }
  const frame = Math.floor(now * FLAME_FPS);
  if (frame !== flameFrame) {
    flameFrame = frame;
    const fc = flameCanvas.getContext("2d")!;
    fc.clearRect(0, 0, FLAME_W, FLAME_H);
    drawBushFlames(fc, FLAME_OX, FLAME_OY, frame / FLAME_FPS);
  }
  if (fire >= 1) ctx.drawImage(flameCanvas, x - FLAME_OX, y - FLAME_OY);
  else {
    // dying down: the tongues sink into the bush and fade
    const s = 0.25 + 0.75 * fire;
    ctx.globalAlpha = Math.min(1, fire * 1.4);
    ctx.drawImage(flameCanvas, x - FLAME_OX, Math.round(y - FLAME_OY * s), FLAME_W, Math.round(FLAME_H * s));
    ctx.globalAlpha = 1;
  }
}

function drawBushGlow(ctx: CanvasRenderingContext2D, x: number, y: number, now: number, fire: number) {
  if (typeof document === "undefined") return;
  if (!glowCanvas) {
    glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowCanvas.height = 240;
    const gc = glowCanvas.getContext("2d")!;
    const g = gc.createRadialGradient(120, 120, 6, 120, 120, 120);
    g.addColorStop(0, "rgba(255,200,90,0.42)");
    g.addColorStop(0.5, "rgba(255,150,40,0.16)");
    g.addColorStop(1, "rgba(255,120,20,0)");
    gc.fillStyle = g;
    gc.fillRect(0, 0, 240, 240);
  }
  const k = 0.85 + Math.sin(now * 7.3) * 0.08 + Math.sin(now * 13.1) * 0.05;
  const r = Math.round(120 * k * (0.5 + 0.5 * fire));
  if (fire < 1) ctx.globalAlpha = fire;
  ctx.drawImage(glowCanvas, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/**
 * Live pixel flames on the bush: tongues rooted along its crown that lick up,
 * sway and flicker (red rim, orange body, yellow heart, white base), plus
 * sparks rising. It burns, yet is not consumed.
 */
const FLAME_RIM = "#c83a16", FLAME_BODY = "#f5801e", FLAME_HEART = "#ffd04a", FLAME_CORE = "#fff4c8";
const TONGUES: Array<[number, number, number]> = [
  // x cell offset, crown height (cells above the anchor), base height
  [-15, 12, 9], [-10, 17, 13], [-5, 21, 16], [0, 23, 18], [5, 21, 16], [10, 18, 13], [15, 13, 10], [-2, 15, 11], [7, 14, 10],
];
function drawBushFlames(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
  const P = PROP_P;
  const cellX = (v: number) => Math.round(v / P) * P;
  const row = (cx: number, yy: number, half: number, col: string) => {
    if (half < 0.5) return;
    const l = cellX(cx - half * P), r = cellX(cx + half * P);
    ctx.fillStyle = col;
    ctx.fillRect(l, yy, Math.max(P, r - l), P);
  };
  // pass 0: red rims of every tongue, then orange bodies, then yellow hearts,
  // so neighbouring tongues merge into one fire instead of separate sticks
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < TONGUES.length; i++) {
      const [ox, oy, h0] = TONGUES[i];
      const ph = now * (6 + (i % 3) * 1.3) + i * 2.1;
      const h = h0 + Math.sin(ph) * 3 + Math.sin(ph * 2.7 + i) * 1.6;
      const w0 = 2.8 + (h0 > 14 ? 1.1 : 0.3);
      const bx = x + ox * P, by = y - (oy - 2) * P;
      for (let r = 0; r < h + 2; r++) {
        const t = r / (h + 2);
        const half = w0 * Math.pow(1 - t, 0.75) * (r < 3 ? 0.7 + r * 0.1 : 1);
        const sway = Math.sin(now * 4.1 + i * 1.3 - t * 2.4) * t * t * 3.4;
        const cx = bx + sway * P;
        const yy = Math.round((by - r * P) / P) * P;
        if (pass === 0) row(cx, yy, half, FLAME_RIM);
        else if (pass === 1) row(cx, yy, half - 1, FLAME_BODY);
        else if (t < 0.6) row(cx, yy, t < 0.2 ? half - 2.5 : half - 2, t < 0.2 ? FLAME_CORE : FLAME_HEART);
      }
    }
  }
  // sparks drifting up
  for (let i = 0; i < 9; i++) {
    const life = (now * 0.8 + i * 0.29) % 1;
    const sx = x + (((i * 53) % 30) - 15) * P + Math.sin(now * 2.3 + i) * 6;
    const sy = y - 36 * P * 0.6 - life * 70;
    ctx.globalAlpha = 1 - life;
    ctx.fillStyle = i % 2 ? FLAME_HEART : FLAME_BODY;
    ctx.fillRect(cellX(sx), cellX(sy), P, P);
  }
  ctx.globalAlpha = 1;
}
