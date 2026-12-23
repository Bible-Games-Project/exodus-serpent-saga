/**
 * Shared pixel painter for the desert props (props.ts, propTown.ts,
 * propGround.ts): a cell buffer, dithered colour ramps, shaded blobs, lines and
 * rectangles, and the palettes. One cell is PROP_P screen px.
 */

export const PROP_P = 2;

export class Pix {
  c: Int32Array;
  /** 1 where the cell is ground cover (wet sand, a drift, chips) that casts no shadow. */
  g: Uint8Array;
  /** While true, every cell set is marked as ground cover. */
  ground = false;
  constructor(public w: number, public h: number) {
    this.c = new Int32Array(w * h).fill(-1);
    this.g = new Uint8Array(w * h);
  }
  get(x: number, y: number) { x |= 0; y |= 0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.c[y * this.w + x]; }
  set(x: number, y: number, col: number) {
    x = Math.floor(x); y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) { const i = y * this.w + x; this.c[i] = col; this.g[i] = this.ground ? 1 : 0; }
  }
  clear(x: number, y: number) { this.set(x, y, -1); }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Pick a colour from a dark→light ramp for light value t (0..1), dithered. */
export function ramp(cols: number[], t: number, x: number, y: number, dither = 0.7): number {
  const n = cols.length;
  const v = Math.max(0, Math.min(0.999, t)) * n + (bayer(x, y) - 0.5) * dither;
  return cols[Math.max(0, Math.min(n - 1, Math.floor(v)))];
}

export function hash(x: number, y: number, s = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export function rng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Light from the upper left, slightly toward the viewer.
const LX = -0.52, LY = -0.6, LZ = 0.6;

/** Shaded rounded blob (boulder, bush, pot body). `rough` wobbles the edge; `cut` flattens the bottom (0..1 of ry). */
export function blob(p: Pix, cx: number, cy: number, rx: number, ry: number, cols: number[], o: { rough?: number; seed?: number; noise?: number; cut?: number; bias?: number } = {}) {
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

export function line(p: Pix, x0: number, y0: number, x1: number, y1: number, col: number | ((x: number, y: number, t: number) => number), w = 1) {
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

export function rect(p: Pix, x: number, y: number, w: number, h: number, col: number | ((x: number, y: number) => number)) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, typeof col === "number" ? col : col(x + i, y + j));
}

export function mix(a: number, b: number, t: number) {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t;
  const g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t;
  const bl = (a & 255) * (1 - t) + (b & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Paint a Pix into a new canvas (PROP_P px per cell), or null outside a browser. */
export function pixCanvas(p: Pix, pad = { l: 0, t: 0, r: 0, b: 0 }): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = (p.w + pad.l + pad.r) * PROP_P;
  canvas.height = (p.h + pad.t + pad.b) * PROP_P;
  const c = canvas.getContext("2d")!;
  paintPix(c, p, pad.l, pad.t);
  return canvas;
}

/** Stamp a Pix's cells into a 2D context at cell offset (ox, oy), merging horizontal runs of one colour. */
export function paintPix(c: CanvasRenderingContext2D, p: Pix, ox = 0, oy = 0) {
  for (let y = 0; y < p.h; y++) {
    let x = 0;
    while (x < p.w) {
      const col = p.c[y * p.w + x];
      if (col < 0) { x++; continue; }
      let e = x + 1;
      while (e < p.w && p.c[y * p.w + e] === col) e++;
      c.fillStyle = "#" + col.toString(16).padStart(6, "0");
      c.fillRect((x + ox) * PROP_P, (y + oy) * PROP_P, (e - x) * PROP_P, PROP_P);
      x = e;
    }
  }
}

// ---------------------------------------------------------------- palettes

export const SANDSTONE = [0x6e4626, 0x8f5f36, 0xb07c4a, 0xcd9c62, 0xe4bd84, 0xf3d9a6];
export const LIMESTONE = [0x7c6248, 0xa2845e, 0xc3a87e, 0xdcc6a0, 0xefe2c4];
export const GRANITE = [0x4e2219, 0x74362a, 0x98503b, 0xb86c50, 0xd08c6c];
export const GOLD = [0x7a4c10, 0xb07a1c, 0xd8a634, 0xf2cf6a, 0xfff0b0];
export const TERRACOTTA = [0x5e2c14, 0x86401e, 0xaa5a2a, 0xc87a40, 0xe09c62];
export const MUD = [0x553a22, 0x74502f, 0x93693f, 0xae8553, 0xc8a36e];
export const PALM_GREEN = [0x26401a, 0x365e22, 0x4c7e2c, 0x6aa03a, 0x8fc050];
export const BUSH_GREEN = [0x2a3e1a, 0x3e5a26, 0x587a32, 0x789a44];
export const TRUNK = [0x4e301a, 0x6e4626, 0x8c5e34, 0xa87a48];
export const DEADWOOD = [0x463626, 0x645038, 0x84704e, 0xa48e6a, 0xbeac88];
export const BONE = [0x857660, 0xaea086, 0xd0c4a8, 0xebe3d0];
export const DRYGRASS = [0x6e5e22, 0x94802e, 0xb8a048, 0xd4be6a];
export const SAND = [0xc9a46a, 0xdcbc84, 0xebd3a2, 0xf6e6c4];
export const MOUND = [0xb08650, 0xc49c64, 0xd4b07a, 0xe0c290];
export const NEMES_BLUE = [0x1c2c5a, 0x2c4482, 0x4462a8];
export const PAINT_RED = [0x7a2a1c, 0xa83c26, 0xc8583a];
export const LOTUS_GREEN = [0x2e5a36, 0x427a46, 0x5e9a58];
export const WATER = [0x1e4656, 0x285e70, 0x367888, 0x5296a2, 0x86c0c0];
export const WET_SAND = [0x8e6c42, 0xa6844e, 0xbc9a62];
export const PAPYRUS = [0x2c461a, 0x41622a, 0x5c8236, 0x7ea24a, 0xa4c062];
export const WICKER = [0x5a4020, 0x7c5c2a, 0x9e7c3a, 0xbe9a56, 0xd8b878];
export const LINEN = [0x7a6a52, 0x9c8a6c, 0xbcaa88, 0xd8caa8, 0xeee2c6];
export const GOATHAIR = [0x1e1812, 0x2e241a, 0x403226, 0x56442f, 0x6e5a40];
export const QUICK = [0x5a3e22, 0x6c4c2a, 0x7e5a34, 0x91693e, 0xa47a4a];

// ---------------------------------------------------------------- painted prop

/** Obstacle circle in world px from the anchor (unflipped); `tall` overrides the kind's `blocksShots`. */
export type Collider = { dx: number; dy: number; r: number; tall?: boolean };
/** Ground area with an effect on Moses (terrain.ts), world px from the anchor (unflipped). */
export type ZoneDef = { dx: number; dy: number; rx: number; ry: number; type: "water" | "sand" };
/**
 * Live layer drawn on top of the cached art (quicksand ripples, people on a
 * roof). Called in the prop's own transform: when `flip` is set the context is
 * already mirrored around the anchor, so `x` is 0 there.
 */
export type PropHook = (ctx: CanvasRenderingContext2D, x: number, y: number, now: number, e: import("./types").Entity, flip: boolean) => void;
export type Painted = {
  pix: Pix; ax: number; ay: number; colliders: Collider[];
  /** Contact shadow under the art (default on); `skew` stretches it toward the lower right, away from the light. */
  shadow?: false | { skew?: number };
  zones?: ZoneDef[];
  draw?: PropHook;
};
