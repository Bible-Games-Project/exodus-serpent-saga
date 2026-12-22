import type { Entity, GameState, Vec2 } from "./types";

/**
 * Desert scenery (maintainer, 2026-12-22: "a less monotonous map, in the
 * game's style, with colliders, and NPCs must not get stuck, without lag").
 *
 * Props are NOT entities: they live in `state.props` so the engine's per-frame
 * entity loops never see them. Each one is painted once, procedurally, as
 * pixel art (2 screen px per art pixel, light from the upper left, a thin dark
 * outline) into a cached canvas; the renderer only stamps the ones on screen
 * and slots them into the depth-sorted pass. Solid props add circles to
 * `state.obstacles` (looked up through the grid in obstacleGrid.ts).
 *
 * The run starts with Moses beside the burning bush (Exodus 3:2), whose flames
 * are drawn live on top of its cached bush.
 */

export const PROP_P = 2;

export type PropKind =
  | "boulders" | "palm" | "column" | "obelisk" | "pots" | "deadtree"
  | "skull" | "grass" | "statue" | "wall" | "bricks" | "burningbush";

export type Prop = {
  kind: PropKind;
  variant: number;
  flip: boolean;
  /** World position of the prop's ground anchor (bottom centre). */
  base: Vec2;
  /** Obstacle circles this prop added (removed together with it). */
  obstacles: Array<{ pos: Vec2; r: number }>;
  /** Render proxy: the depth-sorted pass works on entities. */
  ent: Entity;
};

type Collider = { dx: number; dy: number; r: number };

type PropDef = {
  variants: number;
  /** Relative frequency when scattering. */
  weight: number;
  /** Flat on the ground: drawn under anything standing near it. */
  flat?: boolean;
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

/** Dark outline around every filled cell (a darkened tone of its neighbour). */
function outline(p: Pix, k = 0.5) {
  const src = p.c.slice();
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : src[y * p.w + x]);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (at(x, y) !== -1) continue;
    const n = at(x, y + 1) !== -1 ? at(x, y + 1) : at(x - 1, y) !== -1 ? at(x - 1, y) : at(x + 1, y) !== -1 ? at(x + 1, y) : at(x, y - 1);
    if (n === -1) continue;
    p.set(x, y, mix(n, 0x24140a, k + 0.25));
  }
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
  outline(p);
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
  const p = new Pix(76, 96);
  if (v === 0) palmTree(p, 38, 92, 54 + rnd() * 10, (rnd() - 0.5) * 12, rnd);
  else {
    palmTree(p, 30, 90, 40 + rnd() * 6, -6 - rnd() * 4, rnd);
    palmTree(p, 44, 93, 58 + rnd() * 8, 4 + rnd() * 6, rnd);
  }
  // a small bush at the foot
  blob(p, 38 + (v ? 0 : 6), 90, 7, 4, BUSH_GREEN, { rough: 0.25, seed: rnd() * 9, noise: 0.25, cut: 0.7 });
  outline(p);
  const colliders = v === 0 ? [{ dx: 0, dy: -4, r: 9 }] : [{ dx: -16, dy: -6, r: 8 }, { dx: 12, dy: -2, r: 8 }];
  return { pix: p, ax: 38, ay: 93, colliders, shadow: { rx: v ? 18 : 10, ry: 3 } };
}

function column(v: number, rnd: () => number) {
  const p = new Pix(52, 66);
  const cx = 22, base = 60, w = 12;
  const h = v === 0 ? 40 + rnd() * 8 : 24 + rnd() * 6;
  // plinth
  rect(p, cx - 8, base - 4, 17, 4, (x, y) => ramp(LIMESTONE, y === base - 4 ? 0.95 : 0.4 + (x < cx ? 0.2 : 0), x, y));
  // shaft with a jagged broken top
  const tops: number[] = [];
  for (let i = 0; i < w; i++) tops.push(base - 4 - h + Math.floor((Math.sin(i * 1.7 + v * 3) * 0.5 + rnd()) * 4));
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
    p.set(cx - 6 + i, tops[i], LIMESTONE[4]);
  }
  // fallen drum lying beside it
  const dx0 = cx + 12, dy0 = base - 6;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) {
    const ny = (y + 0.5) / 8 * 2 - 1;
    p.set(dx0 + x, dy0 - 4 + y, ramp(LIMESTONE, 0.6 - ny * 0.35 + (hash(x, y, 9) - 0.5) * 0.1, x, y));
  }
  blob(p, dx0 + 12.5, dy0, 2.5, 4, [LIMESTONE[2], LIMESTONE[3], LIMESTONE[4]], { bias: 0.1 });
  if (v === 1) for (let i = 0; i < 4; i++) rect(p, cx - 12 + Math.floor(rnd() * 4), base - 2 - i * 2, 3, 2, LIMESTONE[1 + (i % 3)]);
  outline(p);
  return { pix: p, ax: cx, ay: base, colliders: [{ dx: 0, dy: -5, r: 15 }, { dx: 36, dy: -6, r: 8 }], shadow: { rx: 18, ry: 3 } };
}

function obelisk(v: number, rnd: () => number) {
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
  // gilded pyramidion
  for (let k = 0; k < 6; k++) for (let x = -k + 0; x <= k * 0.7; x++) {
    const xx = Math.round(cx + x), yy = top - 6 + k;
    p.set(xx, yy, ramp(GOLD, xx < cx + 1 ? 0.85 : 0.35, xx, yy, 0.3));
  }
  void rnd;
  outline(p);
  return { pix: p, ax: cx, ay: base, colliders: [{ dx: 0, dy: -5, r: 15 }], shadow: { rx: 11, ry: 3 } };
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
  outline(p);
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
  outline(p);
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
  outline(p, 0.3);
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
  outline(p, 0.2);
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
  outline(p, 0.35);
  return { pix: p, ax: cx, ay: 51, colliders: [{ dx: 0, dy: -14, r: 30 }], shadow: { rx: 26, ry: 3 } };
}

function wall(v: number, rnd: () => number) {
  const W = 64, p = new Pix(W + 8, 44);
  const base = 38, x0 = 4;
  // brick-quantised ragged top (taller toward one end)
  const heights: number[] = [];
  for (let b = 0; b < W / 4; b++) {
    const t = b / (W / 4 - 1);
    const hgt = 10 + (v === 0 ? (1 - t) : t) * 14 + rnd() * 8;
    heights.push(Math.round(hgt / 3) * 3);
  }
  for (let i = 0; i < W; i++) {
    const hh = heights[Math.floor(i / 4)];
    for (let y = base - hh; y < base; y++) {
      const row = Math.floor((base - y) / 3);
      const off = row % 2 ? 3 : 0;
      const mortar = (base - y) % 3 === 0 || (i + off) % 7 === 0;
      const t = 0.55 + (hash(Math.floor((i + off) / 7), row, 4) - 0.5) * 0.35 - (y > base - 4 ? 0.15 : 0);
      p.set(x0 + i, y, mortar ? MUD[1] : ramp(MUD, t, x0 + i, y, 0.5));
    }
    // top surface catches the light
    p.set(x0 + i, base - hh, MUD[4]);
    p.set(x0 + i, base - hh + 1, MUD[3]);
  }
  // fallen bricks at the foot
  for (let i = 0; i < 6; i++) {
    const bx = x0 + 2 + rnd() * (W - 8), by = base + 1 + rnd() * 3;
    rect(p, bx, by, 4, 2, (x, y) => ramp(MUD, y === Math.floor(by) ? 0.9 : 0.45, x, y));
  }
  outline(p, 0.45);
  const ax = x0 + W / 2;
  const colliders: Collider[] = [];
  for (let k = 0; k < 4; k++) colliders.push({ dx: (-W / 2 + 8 + k * (W - 16) / 3) * PROP_P, dy: -5, r: 13 });
  return { pix: p, ax, ay: base + 1, colliders, shadow: { rx: W / 2 + 2, ry: 3 } };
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
  outline(p, 0.4);
  return { pix: p, ax: 28, ay: by, colliders: [{ dx: -6, dy: -8, r: 22 }], shadow: { rx: 24, ry: 3 } };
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
  outline(p, 0.4);
  return { pix: p, ax: cx, ay: by, colliders: [{ dx: 0, dy: -8, r: 18 }], shadow: { rx: 15, ry: 3 } };
}

const DEFS: Record<PropKind, PropDef> = {
  boulders: { variants: 3, weight: 5, paint: boulders },
  palm: { variants: 2, weight: 4, paint: palm },
  column: { variants: 2, weight: 1.6, paint: column },
  obelisk: { variants: 2, weight: 0.7, paint: obelisk },
  pots: { variants: 2, weight: 1.6, paint: pots },
  deadtree: { variants: 2, weight: 2, paint: deadtree },
  skull: { variants: 2, weight: 1.6, flat: true, paint: skull },
  grass: { variants: 3, weight: 6, flat: true, paint: grass },
  statue: { variants: 2, weight: 0.5, paint: statue },
  wall: { variants: 2, weight: 1.2, paint: wall },
  bricks: { variants: 2, weight: 1.2, paint: bricks },
  burningbush: { variants: 1, weight: 0, paint: burningbush },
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

function makeProp(state: GameState, kind: PropKind, variant: number, flip: boolean, x: number, y: number): Prop {
  const def = bake(kind, variant);
  const base = { x, y };
  const obstacles = def.colliders.map((c) => ({ pos: { x: x + (flip ? -c.dx : c.dx), y: y + c.dy }, r: c.r }));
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
      const need = p.obstacles.length && q.obstacles.length ? fr + footprint(q) + GAP : 46;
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
    const pool: PropKind[] = theme < 0.3 ? ["palm", "palm", "grass", "grass", "boulders", "pots"]
      : theme < 0.55 ? ["column", "wall", "obelisk", "statue", "boulders", "grass"]
      : theme < 0.75 ? ["bricks", "bricks", "pots", "wall", "grass", "skull"]
      : ["boulders", "boulders", "deadtree", "skull", "grass", "grass"];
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
  if (kind === "burningbush") drawBushGlow(ctx, x, y - 44, now);
  if (e.facing === -1) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(b.canvas, -b.ax, y - b.ay);
    ctx.restore();
  } else ctx.drawImage(b.canvas, x - b.ax, y - b.ay);
  if (kind === "burningbush") drawBushFlamesCached(ctx, x, y, now);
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
function drawBushFlamesCached(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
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
  ctx.drawImage(flameCanvas, x - FLAME_OX, y - FLAME_OY);
}

function drawBushGlow(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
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
  const r = Math.round(120 * k);
  ctx.drawImage(glowCanvas, x - r, y - r, r * 2, r * 2);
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
