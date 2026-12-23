import {
  PROP_P, Pix, ramp, hash, blob, line, rect, bayer, pixCanvas,
  SANDSTONE, LOTUS_GREEN, WATER, WET_SAND, PAPYRUS, MOUND, BONE, TRUNK, TERRACOTTA, GOLD, QUICK,
  type Painted, type ZoneDef,
} from "./propPaint";

/**
 * Flat ground props with an effect on Moses (terrain.ts): oasis ponds (water
 * slows him and splashes) and quicksand (slows him and swallows him while he
 * stands still). Both are painted flat, cast no shadow and have no collider.
 */

// ---------------------------------------------------------------- ponds

type Lobe = { cx: number; cy: number; rx: number; ry: number };
type PondSpec = {
  w: number; h: number; lobes: Lobe[]; wob: number;
  pads?: Array<[number, number, number]>; flowers?: Array<[number, number]>;
  stones?: Array<[number, number, number]>; reeds?: Array<[number, number, number]>;
};

/** v0/v1 small (the first ponds), v2 large round, v3 large double, v4 long curved pool. */
const PONDS: PondSpec[] = [
  { w: 76, h: 32, lobes: [{ cx: 38, cy: 15, rx: 30, ry: 11 }], wob: 0.06, pads: [[26, 18, 2.5], [47, 12, 2.5], [53, 19, 2.5]], flowers: [[47, 11]] },
  { w: 76, h: 32, lobes: [{ cx: 38, cy: 15, rx: 33, ry: 10 }], wob: 0.14, stones: [[7, 18, 3], [67, 11, 2.5], [63, 24, 3.5], [30, 26, 2.5]] },
  {
    w: 128, h: 50, lobes: [{ cx: 64, cy: 23, rx: 54, ry: 19 }], wob: 0.08,
    pads: [[30, 28, 3], [36, 31, 2.5], [86, 16, 3], [93, 20, 2.5], [80, 33, 3.5], [52, 14, 2.5]],
    flowers: [[37, 30], [86, 15], [81, 32]],
    stones: [[12, 30, 3.5], [117, 17, 3], [108, 38, 4], [58, 44, 2.5]],
    reeds: [[14, 22, 9], [114, 28, 8], [20, 37, 6]],
  },
  {
    w: 146, h: 54, lobes: [{ cx: 50, cy: 24, rx: 40, ry: 17 }, { cx: 100, cy: 30, rx: 34, ry: 15 }], wob: 0.07,
    pads: [[36, 20, 3], [42, 24, 2.5], [104, 34, 3], [112, 28, 2.5], [70, 30, 2.5]],
    flowers: [[42, 23], [105, 33]],
    stones: [[10, 22, 3], [132, 36, 3.5], [74, 45, 3], [70, 12, 2.5]],
    reeds: [[12, 30, 9], [134, 26, 8], [76, 16, 6]],
  },
  {
    w: 158, h: 44, lobes: [{ cx: 34, cy: 18, rx: 28, ry: 11 }, { cx: 78, cy: 25, rx: 36, ry: 13 }, { cx: 124, cy: 19, rx: 28, ry: 11 }], wob: 0.09,
    pads: [[28, 20, 2.5], [86, 27, 3], [92, 24, 2.5], [128, 21, 2.5]],
    flowers: [[86, 26], [128, 20]],
    stones: [[6, 20, 3], [152, 18, 3], [60, 36, 3], [104, 34, 2.5]],
    reeds: [[8, 13, 7], [150, 24, 8]],
  },
];
export const POND_VARIANTS = PONDS.length;

function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function pond(v: number, rnd: () => number): Painted {
  const s = PONDS[v % PONDS.length];
  const p = new Pix(s.w, s.h);
  p.ground = true;
  const seed = rnd() * 9;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    // distance field: union of wobbly ellipses, the necks blended smoothly
    let r = 9, ny = 0;
    for (const l of s.lobes) {
      const nx = (x + 0.5 - l.cx) / l.rx, my = (y + 0.5 - l.cy) / l.ry;
      const a = Math.atan2(my, nx);
      const wob = 1 + s.wob * Math.sin(a * 2 + seed + l.cx) + 0.05 * Math.sin(a * 5 + seed * 2);
      const rr = Math.hypot(nx, my) / wob;
      if (rr < r) ny = my;
      r = smin(r, rr, 0.35);
    }
    if (r > 1.16) continue;
    let col: number;
    if (r > 1) col = ramp(WET_SAND, 0.75 - (1.16 - r) * 2, x, y, 0.6);
    else if (r > 0.86 && ny < 0) col = ramp(WET_SAND, 0.15 + (r - 0.86) * 2, x, y, 0.5); // shaded far bank
    else if (r > 0.92) col = ramp(WET_SAND, 0.5, x, y, 0.5);
    else col = ramp(WATER, 0.45 + ny * 0.28 - (1 - r) * 0.25, x, y, 0.55);
    p.set(x, y, col);
  }
  // ripples catching the sky
  const n = Math.round(s.w / 12);
  for (let i = 0; i < n; i++) {
    const l = s.lobes[i % s.lobes.length];
    const x = l.cx - l.rx * 0.55 + rnd() * l.rx * 1.1, y = l.cy - l.ry * 0.3 + rnd() * l.ry * 0.7;
    rect(p, x, y, 2 + Math.floor(rnd() * 3), 1, i % 2 ? WATER[4] : WATER[3]);
  }
  for (const [lx, ly, r] of s.pads ?? []) {
    blob(p, lx, ly, r, r * 0.6, LOTUS_GREEN, { bias: 0.1 });
    p.set(lx + 1, ly, WATER[1]);
  }
  for (const [fx, fy] of s.flowers ?? []) { p.set(fx, fy, 0xf0e6f0); p.set(fx + 1, fy, 0xe8b0c8); p.set(fx, fy - 1, 0xfaf2f6); }
  for (const [sx, sy, r] of s.stones ?? []) blob(p, sx, sy, r, r * 0.7, SANDSTONE, { noise: 0.15, seed: sx });
  // short reed tufts on the banks (kept low: the pond is drawn under everyone)
  for (const [bx, by, h] of s.reeds ?? []) {
    for (let k = 0; k < 7; k++) {
      const x0 = bx + (k - 3) * 1.1, lean = (k - 3) * 0.6 + (rnd() - 0.5);
      const hh = h * (0.6 + rnd() * 0.4);
      line(p, x0, by, x0 + lean, by - hh, (x, y, t) => ramp(PAPYRUS, 0.35 + t * 0.4 + (k < 3 ? 0.15 : 0), x, y, 0.4));
      if (k % 3 === 1) rect(p, Math.round(x0 + lean) - 1, Math.round(by - hh), 2, 3, TRUNK[1]);
    }
  }
  const ax = Math.round(s.w / 2);
  const bottom = Math.max(...s.lobes.map((l) => l.cy + l.ry)) + 2;
  const ay = Math.min(s.h, Math.round(bottom));
  const zones: ZoneDef[] = s.lobes.map((l) => ({ dx: (l.cx - ax) * PROP_P, dy: (l.cy - ay) * PROP_P, rx: l.rx * 0.9 * PROP_P, ry: l.ry * 0.84 * PROP_P, type: "water" }));
  return { pix: p, ax, ay, colliders: [], shadow: false, zones };
}

// ---------------------------------------------------------------- quicksand

type QuickSpec = { w: number; h: number; rx: number; ry: number };
const QUICKS: QuickSpec[] = [
  { w: 80, h: 34, rx: 33, ry: 12.5 },
  { w: 106, h: 44, rx: 45, ry: 16.5 },
];
export const QUICKSAND_VARIANTS = QUICKS.length;
const QS_FPS = 6, QS_FRAMES = 12, QS_INNER = 0.86;

/** Normalised distance from the patch centre (1 = the wet lip), with a stable wobble. */
function qsR(s: QuickSpec, v: number, x: number, y: number) {
  const cx = s.w / 2, cy = s.h / 2 - 1;
  const nx = (x + 0.5 - cx) / s.rx, ny = (y + 0.5 - cy) / s.ry;
  const a = Math.atan2(ny, nx);
  const wob = 1 + 0.07 * Math.sin(a * 3 + v * 2.1) + 0.04 * Math.sin(a * 7 + v * 4.3);
  return { r: Math.hypot(nx, ny) / wob, nx, ny, a };
}

/** A sunken patch of dark, wet sand: dry cracked crust round a soft centre that slowly churns. */
export function quicksand(v: number, rnd: () => number): Painted {
  const s = QUICKS[v % QUICKS.length];
  const p = new Pix(s.w, s.h);
  p.ground = true;
  const cx = s.w / 2, cy = s.h / 2 - 1;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const { r, nx, ny, a } = qsR(s, v, x, y);
    if (r > 1.26) continue;
    let col: number;
    if (r > 1.06) {
      // dry crust fading into the desert, crazed with dark cracks
      if ((r - 1.06) / 0.2 > bayer(x, y) * 0.95 + 0.05) continue;
      const crack = Math.abs(Math.sin(a * 9 + v * 3 + Math.sin(r * 14) * 0.6)) < 0.09 && r < 1.2;
      col = crack ? 0x8a6640 : ramp(MOUND, 0.3 + (hash(x, y, 61) - 0.5) * 0.25 + (ny > 0 ? 0.12 : -0.05), x, y, 0.6);
    } else if (r > 0.9) {
      // the wet lip: in shade on the far side, catching the light on the near one
      col = ramp(QUICK, ny < 0 ? 0.12 : 0.62 + nx * 0.1, x, y, 0.5);
    } else {
      // a shallow bowl: the far inner wall shaded, faint static swirl
      let t = 0.5 + ny * 0.22 + nx * 0.06 + (hash(x, y, 62) - 0.5) * 0.14 + Math.sin(r * 20 + a * 0.5) * 0.05;
      if (r < 0.14) t -= 0.25;
      col = ramp(QUICK, t, x, y, 0.6);
    }
    p.set(x, y, col);
  }
  // what it already swallowed
  if (v === 0) {
    // a broken spear shaft leaning out of the sand, bronze head up
    const bx = cx + 10, by = cy + 2;
    line(p, bx, by, bx + 6, by - 13, (x, y, t) => ramp(TRUNK, 0.4 + t * 0.4, x, y, 0.3), 1);
    rect(p, bx + 6, by - 16, 1, 3, GOLD[2]); p.set(bx + 5, by - 14, GOLD[3]);
    for (let i = -2; i <= 2; i++) p.set(bx + i, by + 1, QUICK[0]);
    // half-sunk ribs near the lip
    for (let i = 0; i < 4; i++) line(p, cx - 18 + i * 3, cy + 5, cx - 17 + i * 3, cy + 2, BONE[1 + (i % 2)]);
  } else {
    // the mouth of a sinking jar and a horned skull's tip
    blob(p, cx - 12, cy + 3, 4, 2, TERRACOTTA, { bias: 0.1 });
    rect(p, cx - 14, cy + 2, 4, 1, 0x2a140a);
    line(p, cx + 14, cy - 1, cx + 19, cy - 5, BONE[2]);
    line(p, cx + 15, cy, cx + 21, cy - 2, BONE[1]);
    rect(p, cx + 13, cy, 4, 2, BONE[2]);
  }
  void rnd;
  const ax = Math.round(cx), ay = Math.round(cy + s.ry + 4);
  const zones: ZoneDef[] = [{ dx: (cx - ax) * PROP_P, dy: (cy - ay) * PROP_P, rx: s.rx * 0.88 * PROP_P, ry: s.ry * 0.84 * PROP_P, type: "sand" }];
  return {
    pix: p, ax, ay, colliders: [], shadow: false, zones,
    draw: (ctx, x, y, now, e) => {
      const frames = quicksandFrames(v);
      if (!frames) return;
      const f = (Math.floor(now * QS_FPS) + ((e.data?.seed as number) ?? 0)) % QS_FRAMES;
      ctx.drawImage(frames[f], x - ax * PROP_P, y - ay * PROP_P);
    },
  };
}

/**
 * The churn: rings that close slowly toward a dark dimple in the middle, and a
 * bubble now and then. Painted once per variant into QS_FRAMES small canvases.
 */
const qsFrames = new Map<number, HTMLCanvasElement[]>();
function quicksandFrames(v: number): HTMLCanvasElement[] | null {
  if (typeof document === "undefined") return null;
  const hit = qsFrames.get(v);
  if (hit) return hit;
  const s = QUICKS[v % QUICKS.length];
  const out: HTMLCanvasElement[] = [];
  const bubbles = [[-0.35, 0.2, 2], [0.42, -0.15, 7], [0.1, 0.45, 10], [-0.15, -0.4, 5]];
  for (let f = 0; f < QS_FRAMES; f++) {
    const p = new Pix(s.w, s.h);
    const ph = f / QS_FRAMES;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const { r, ny } = qsR(s, v, x, y);
      if (r > QS_INNER) continue;
      for (let k = 0; k < 3; k++) {
        const rr = ((k + 1 - ph) / 3) * QS_INNER;
        if (rr < 0.16) continue;
        const d = r - rr;
        // a ring is a fold: lit on its near side, shaded on its far side
        if (d > -0.035 && d < 0.035) p.set(x, y, (ny > 0) === (d > 0) ? QUICK[4] : QUICK[0]);
      }
      if (r < 0.1 + 0.04 * Math.sin(ph * Math.PI * 2)) p.set(x, y, QUICK[0]);
    }
    const cx = s.w / 2, cy = s.h / 2 - 1;
    for (const [bx, by, at] of bubbles) {
      const age = (f - at + QS_FRAMES) % QS_FRAMES;
      const x = Math.round(cx + bx * s.rx), y = Math.round(cy + by * s.ry);
      if (age === 0) { rect(p, x - 1, y, 3, 1, QUICK[0]); p.set(x, y - 1, QUICK[4]); }
      else if (age === 1) { p.set(x - 2, y, QUICK[0]); p.set(x + 2, y, QUICK[0]); p.set(x, y, QUICK[3]); }
    }
    out.push(pixCanvas(p)!);
  }
  qsFrames.set(v, out);
  return out;
}
