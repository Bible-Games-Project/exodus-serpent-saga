// Ramses on horseback (maintainer art, 2026-12-04: replaces the war chariot).
// Splits the supplied PNG (kept as src/assets/ramses-horse-supplied.png) into
// layers for src/game/ramsesHorseArt.ts:
//   ramses-horse-body.png       horse + rider without the four lower legs and the staff arm
//   ramses-horse-arm.png        raised forearm, fist and staff (turns at the shoulder cut)
//   ramses-horse-leg-<id>-a/b/c.png   each leg cut at the knee / hock and the fetlock
//                               (same rig as the spear knight, see horseGait.ts)
// The source is first scaled to 606 px wide (half size); every coordinate below
// is in that half-size space.
//
//   NODE_PATH=.tmp-gen/node_modules bun scripts/enemy-redraw/split-ramses-horse.mjs
//
// Prints the rig (segment boxes, knee and fetlock pivots) used by ramsesHorseArt.ts.
import fs from "fs";
import { spawnSync } from "child_process";
import { PNG } from "pngjs";

const ROOT = new URL("../../", import.meta.url).pathname;
const A = ROOT + "src/assets/";
const FFMPEG = ROOT + "scripts/reels/node_modules/@ffmpeg-installer/linux-arm64/ffmpeg";
const SRC = A + "ramses-horse-supplied.png";
const HALF = ROOT + ".tmp-gen/ramses-horse-half.png";
fs.mkdirSync(ROOT + ".tmp-gen", { recursive: true });
const ff = spawnSync(FFMPEG, ["-nostdin", "-loglevel", "error", "-y", "-i", SRC, "-vf", "scale=606:-1:flags=lanczos", "-pix_fmt", "rgba", HALF]);
if (ff.status !== 0) throw new Error(String(ff.stderr));
const im = PNG.sync.read(fs.readFileSync(HALF));
const { width: W, height: H } = im;
const alpha = (x, y) => im.data[(y * W + x) * 4 + 3];

/**
 * Legs: below `cut` every opaque pixel in [x0(y), x1(y)] belongs to the leg.
 * Above the row where the legs part, a slanted divider follows the painted
 * contour between them (hind) and the tail is kept out (x >= 103).
 * h1/f1 are the far legs (drawn first), h2/f2 the near ones.
 */
/**
 * Where two legs stand apart, the divider is the middle of the widest
 * transparent gap between them on that row, so a hoof that reaches past
 * the other leg's column stays whole (2026-12-04: fixed straight dividers
 * that cut the near hind hoof and the front hooves).
 */
function gapDiv(y, lo, hi, fallback) {
  let best = 0, at = fallback, s = -1;
  for (let x = lo; x <= hi + 1; x++) {
    const clear = x <= hi && alpha(x, y) < 8;
    if (clear && s < 0) s = x;
    if (!clear && s >= 0) { if (x - s > best) { best = x - s; at = (s + x) / 2; } s = -1; }
  }
  return at;
}
const memo = (fn) => { const m = new Map(); return (y) => (m.has(y) ? m.get(y) : (m.set(y, fn(y)), m.get(y))); };
const hindDiv = memo((y) => (y < 505 ? 159 - (y - 480) * 0.6 : y < 560 ? 143 : gapDiv(y, 138, 172, 143)));
const foreDiv = memo((y) => (y < 522 ? 443.5 : gapDiv(y, 430, 470, 461)));
const LEGS = {
  h1: { kind: "hind", cut: 480, knee: 522, fetlock: 588, x0: (y) => hindDiv(y), x1: (y) => (y < 540 ? 232 : 260) },
  h2: { kind: "hind", cut: 480, knee: 520, fetlock: 588, x0: (y) => (y < 505 ? 104 : y < 562 ? 99 : 90), x1: (y) => hindDiv(y) },
  f1: { kind: "fore", cut: 472, knee: 515, fetlock: 585, x0: () => 400, x1: (y) => foreDiv(y) },
  f2: { kind: "fore", cut: 472, knee: 515, fetlock: 585, x0: (y) => foreDiv(y), x1: () => 520 },
};
/** Staff arm: forearm + fist above the shoulder cut, and the staff's lower end left of the cape. */
const ARM = { cut: 150, pivot: { x: 238, y: 150, r: 14 } };
const inArm = (x, y) => (y < ARM.cut && x <= 253) || (y < 212 && x < (y < 185 ? 214 : 199));

const blank = () => new PNG({ width: W, height: H });
const copyPx = (dst, x, y) => im.data.copy(dst.data, (y * W + x) * 4, (y * W + x) * 4, (y * W + x + 1) * 4);

const body = blank();
const legLayers = Object.fromEntries(Object.keys(LEGS).map((k) => [k, blank()]));
const arm = blank();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!alpha(x, y)) continue;
  let owner = null;
  for (const [id, l] of Object.entries(LEGS)) if (y >= l.cut && x >= l.x0(y) && x < l.x1(y)) { owner = id; break; }
  if (owner) { copyPx(legLayers[owner], x, y); continue; }
  if (inArm(x, y)) { copyPx(arm, x, y); continue; }
  copyPx(body, x, y);
}
// The arm carries a round cap of the sleeve below its cut, so the shoulder
// stays closed while it turns (the body keeps those pixels too).
const P = ARM.pivot;
for (let y = P.y; y < P.y + P.r; y++) for (let x = P.x - P.r; x <= P.x + P.r; x++)
  if (Math.hypot(x + 0.5 - P.x, y + 0.5 - P.y) <= P.r && alpha(x, y)) copyPx(arm, x, y);

/** Bounding-box crop of a layer. */
function trim(png) {
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) if (png.data[(y * png.width + x) * 4 + 3]) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const o = new PNG({ width: x1 - x0 + 1, height: y1 - y0 + 1 });
  for (let y = y0; y <= y1; y++) png.data.copy(o.data, (y - y0) * o.width * 4, (y * png.width + x0) * 4, (y * png.width + x1 + 1) * 4);
  return { png: o, x: x0, y: y0 };
}

// ---- leg segments (same method as split-horse-legs.mjs) ----
const opaque = (L, x, y) => L.data[(y * L.width + x) * 4 + 3] > 100;
function rowSpan(L, y) {
  let x0 = -1, x1 = -1;
  for (let x = 0; x < L.width; x++) if (opaque(L, x, y)) { if (x0 < 0) x0 = x; x1 = x; }
  return [x0, x1];
}
function crop(L, y0, y1, cap) {
  const keep = (x, y) => (y >= y0 && y < y1) || (cap && Math.hypot(x + 0.5 - cap.x, y + 0.5 - cap.y) <= cap.r);
  const o = blank();
  for (let y = 0; y < Math.min(H, y1); y++) for (let x = 0; x < W; x++)
    if (L.data[(y * W + x) * 4 + 3] && keep(x, y)) L.data.copy(o.data, (y * W + x) * 4, (y * W + x) * 4, (y * W + x + 1) * 4);
  return trim(o);
}
/** A feathered strip of coat above the upper piece, only where the body covers it, so no gap opens when it swings. */
function extendUp(seg, E) {
  const { png, x: sx, y: sy } = seg;
  const o = new PNG({ width: png.width, height: png.height + E });
  const covered = (x, y) => {
    let m = 255;
    for (let dy = -6; dy <= 0; dy += 2) for (let dx = -6; dx <= 6; dx += 2) {
      const X = x + dx, Y = y + dy;
      m = Math.min(m, X < 0 || Y < 0 || X >= W || Y >= H ? 0 : body.data[(Y * W + X) * 4 + 3]);
    }
    return m / 255;
  };
  for (let x = 0; x < png.width; x++) {
    const i = (2 * png.width + x) * 4;
    if (png.data[i + 3] < 200) continue;
    for (let k = 0; k < E; k++) {
      const a = Math.min(1, (k + 1) / (E * 0.6)) * covered(x + sx, sy - E + k);
      if (a <= 0) continue;
      const oi = (k * png.width + x) * 4;
      png.data.copy(o.data, oi, i, i + 3);
      o.data[oi + 3] = Math.round(255 * a);
    }
  }
  png.data.copy(o.data, E * png.width * 4);
  return { png: o, x: sx, y: sy - E };
}

const rig = {};
for (const [id, l] of Object.entries(LEGS)) {
  const L = legLayers[id];
  const [k0, k1] = rowSpan(L, l.knee), [f0, f1] = rowSpan(L, l.fetlock);
  const knee = { x: (k0 + k1 + 1) / 2, y: l.knee, r: (k1 - k0 + 1) / 2 };
  const fet = { x: (f0 + f1 + 1) / 2, y: l.fetlock, r: (f1 - f0 + 1) / 2 };
  const [c0, c1] = rowSpan(L, l.cut + 1);
  const segs = [extendUp(crop(L, 0, l.knee), 14), crop(L, l.knee, l.fetlock, knee), crop(L, l.fetlock, H, fet)];
  segs.forEach((s, k) => fs.writeFileSync(A + `ramses-horse-leg-${id}-${"abc"[k]}.png`, PNG.sync.write(s.png)));
  rig[id] = { kind: l.kind, hip: { x: (c0 + c1 + 1) / 2, y: l.cut }, knee: [knee.x, knee.y], fetlock: [fet.x, fet.y], seg: segs.map((s) => [s.x, s.y, s.png.width, s.png.height]) };
}
const b = trim(body), a = trim(arm);
if (b.x !== 0 || b.y !== 0) console.warn("body is not at 0,0:", b.x, b.y, "- drawn at full size below");
fs.writeFileSync(A + "ramses-horse-body.png", PNG.sync.write(body));
fs.writeFileSync(A + "ramses-horse-arm.png", PNG.sync.write(a.png));
console.log(JSON.stringify({ W, H, arm: { x: a.x, y: a.y, w: a.png.width, h: a.png.height, pivot: [P.x, P.y] }, legs: rig }));
