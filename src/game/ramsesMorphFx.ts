import type { Entity, GameState } from "./types";

/**
 * Ramses' transition effects, a `ramsesmorph` visual hazard drawn above
 * everyone (GameCanvas, after the depth-sorted pass):
 * - "morph": he rises from his throne, mounts his horse or comes back from his
 *   tomb — a white-gold flash hides the sprite swap, then a pillar of light,
 *   a ring of sand and sparks rising;
 * - "death": he falls — a dark dust burst with gold flecks that settles while
 *   the pyramid tomb appears.
 * Pixel-art cells like the rest of the game; game time only.
 */
export type RamsesMorphVariant = "morph" | "death";

export const RAMSES_MORPH_SECONDS = 1.1;

export function spawnRamsesMorph(state: GameState, r: Entity, variant: RamsesMorphVariant): void {
  const e: Entity = {
    id: state.nextId++,
    pos: { x: r.pos.x, y: r.pos.y },
    vel: { x: 0, y: 0 },
    radius: 4,
    hp: 1, maxHp: 1,
    team: "hazard", facing: 1,
    animT: 0, born: state.now,
    ttl: RAMSES_MORPH_SECONDS,
    kind: "ramsesmorph",
    data: { variant, seed: Math.floor(Math.random() * 99999), big: r.data?.mounted ? 1 : 0, dps: 0, maxTtl: RAMSES_MORPH_SECONDS },
  };
  state.entities.set(e.id, e);
  state.screenShake = Math.max(state.screenShake ?? 0, variant === "death" ? 12 : 7);
}

const P = 3;
const cell = (v: number) => Math.round(v / P) * P;

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function pixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  for (let y = -ry; y <= ry; y += P) {
    const w = rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)));
    ctx.fillRect(cell(cx - w), cell(cy + y), cell(w * 2) || P, P);
  }
}

function pixelRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, seed: number, keep = 1) {
  const n = Math.max(12, Math.round((rx + ry) / 3));
  const rnd = rand(seed);
  for (let i = 0; i < n; i++) {
    if (rnd() > keep) continue;
    const a = (i / n) * Math.PI * 2;
    ctx.fillRect(cell(cx + Math.cos(a) * rx), cell(cy + Math.sin(a) * ry), P, P);
  }
}

export function drawRamsesMorph(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): void {
  const d = e.data!;
  const total = (d.maxTtl as number) ?? RAMSES_MORPH_SECONDS;
  const t = Math.max(0, Math.min(1, 1 - (e.ttl ?? 0) / total));
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const seed = (d.seed as number) ?? 1;
  const big = d.big ? 1.35 : 1;
  ctx.save();
  if (d.variant === "death") drawDeath(ctx, x, y, t, seed, big);
  else drawMorph(ctx, x, y, t, seed, big);
  ctx.restore();
}

function drawMorph(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number, big: number) {
  const ground = y + 14;
  // 1) Ring of sand blown outward on the ground.
  const ringR = (30 + 120 * Math.sqrt(t)) * big;
  ctx.globalAlpha = Math.max(0, 1 - t) * 0.85;
  ctx.fillStyle = "#a87c3e";
  pixelRing(ctx, x, ground, ringR, ringR * 0.38, seed, 0.85);
  ctx.fillStyle = "#6e4f26";
  pixelRing(ctx, x, ground + P, ringR * 0.86, ringR * 0.32, seed + 7, 0.6);
  // 2) Pillar of light, widest at the start, narrowing as it fades.
  const pillarA = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.7);
  if (pillarA > 0) {
    const w = (34 - 18 * t) * big;
    const h = 150 * big;
    ctx.globalAlpha = pillarA * 0.7;
    ctx.fillStyle = "#ffc93a";
    ctx.fillRect(cell(x - w / 2), cell(ground - h), cell(w), cell(h));
    ctx.globalAlpha = pillarA * 0.85;
    ctx.fillStyle = "#fff8e0";
    ctx.fillRect(cell(x - w / 5), cell(ground - h), cell(w / 2.5) || P, cell(h));
  }
  // 3) Flash that hides the sprite swap (first 0.25 of the effect).
  if (t < 0.28) {
    const k = 1 - t / 0.28;
    ctx.globalAlpha = k * 0.9;
    ctx.fillStyle = "#fffbe8";
    pixelDisc(ctx, x, y - 26 * big, 46 * big, 56 * big);
    ctx.globalAlpha = k * 0.6;
    ctx.fillStyle = "#ffb52e";
    pixelDisc(ctx, x, y - 26 * big, 66 * big, 74 * big);
  }
  // 4) Sparks rising and drifting out.
  const rnd = rand(seed + 13);
  ctx.globalAlpha = Math.max(0, 1 - t * 1.05);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const sp = 30 + rnd() * 70;
    const rise = 40 + rnd() * 110;
    const delay = rnd() * 0.3;
    const k = Math.max(0, (t - delay) / (1 - delay));
    if (k <= 0) continue;
    const px = x + Math.cos(a) * sp * k * big;
    const py = ground - 10 - rise * k * big + Math.sin(a) * 10;
    ctx.fillStyle = "#7a4a12";
    ctx.fillRect(cell(px), cell(py) + P, P * 2, P);
    ctx.fillStyle = i % 3 === 0 ? "#fff3c4" : i % 3 === 1 ? "#ffc94a" : "#e89a2a";
    ctx.fillRect(cell(px), cell(py), P * 2, P);
  }
}

function drawDeath(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number, big: number) {
  const ground = y + 12;
  // 1) Red-gold flash at the moment he falls.
  if (t < 0.2) {
    const k = 1 - t / 0.2;
    ctx.globalAlpha = k * 0.8;
    ctx.fillStyle = "#ffdf9a";
    pixelDisc(ctx, x, y - 24 * big, 40 * big, 50 * big);
    ctx.globalAlpha = k * 0.5;
    ctx.fillStyle = "#c0392b";
    pixelDisc(ctx, x, y - 24 * big, 58 * big, 64 * big);
  }
  // 2) Billowing dust clouds that swell then thin out.
  const rnd = rand(seed);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.4;
    const dist = (18 + rnd() * 40) * Math.sqrt(t) * 1.6 * big;
    const r = (10 + rnd() * 14) * (0.5 + t * 0.9) * big;
    const cx = x + Math.cos(a) * dist;
    const cy = ground - 8 + Math.sin(a) * dist * 0.4 - t * 18 * rnd();
    ctx.globalAlpha = Math.max(0, 1 - t) * 0.75;
    ctx.fillStyle = i % 2 ? "#8a6a3e" : "#a8854e";
    pixelDisc(ctx, cx, cy, r, r * 0.8);
    ctx.globalAlpha = Math.max(0, 1 - t) * 0.5;
    ctx.fillStyle = "#5a4024";
    pixelDisc(ctx, cx + r * 0.3, cy + r * 0.3, r * 0.5, r * 0.4);
  }
  // 3) Gold flecks of his crown and armour scattering and falling.
  const fl = rand(seed + 29);
  ctx.globalAlpha = Math.max(0, 1 - t * 1.1);
  for (let i = 0; i < 18; i++) {
    const vx = (fl() - 0.5) * 220 * big;
    const vy = -(60 + fl() * 120) * big;
    const tt = t * 0.9;
    const px = x + vx * tt;
    const py = y - 30 * big + vy * tt + 260 * tt * tt;
    if (py > ground + 4) continue;
    ctx.fillStyle = i % 2 ? "#ffd34a" : "#c48a1e";
    ctx.fillRect(cell(px), cell(py), P, P);
  }
}

/**
 * Ramses' rally (ramsesRally.ts): `rallywave` is a red war-cry ring spreading
 * from him; `rallymark` floats red chevrons over each foe that got stronger.
 * Both follow the entity in `data.follow` while it exists.
 */
export function drawRallyFx(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number): void {
  const d = e.data!;
  const f = d.follow != null ? s.entities.get(d.follow as number) : undefined;
  const pos = f ?? e;
  const total = (d.maxTtl as number) ?? 1.6;
  const t = Math.max(0, Math.min(1, 1 - (e.ttl ?? 0) / total));
  const x = Math.round(pos.pos.x - camX);
  const y = Math.round(pos.pos.y - camY);
  ctx.save();
  if (e.kind === "rallywave") {
    for (let k = 0; k < 3; k++) {
      const tt = t - k * 0.16;
      if (tt <= 0) continue;
      const r = 40 + 420 * tt;
      ctx.globalAlpha = Math.max(0, 1 - tt) * 0.8;
      ctx.fillStyle = k === 0 ? "#ff5a3a" : "#b8261a";
      pixelRing(ctx, x, y, r, r * 0.6, ((d.seed as number) ?? 3) + k, 0.9);
    }
  } else {
    const hop = Math.sin(t * Math.PI * 3) * 2;
    ctx.globalAlpha = t < 0.8 ? 1 : Math.max(0, (1 - t) / 0.2);
    const top = y - 58 - t * 10 + hop;
    for (let i = 0; i < 2; i++) {
      const cy = top + i * 7;
      ctx.fillStyle = "#3a0a06";
      chevron(ctx, x, cy + 1);
      ctx.fillStyle = i === 0 ? "#ff6a4a" : "#d6322a";
      chevron(ctx, x, cy);
    }
  }
  ctx.restore();
}

function chevron(ctx: CanvasRenderingContext2D, x: number, y: number) {
  for (let k = 0; k < 3; k++) {
    ctx.fillRect(cell(x - (k + 1) * P), cell(y + k * P), P, P);
    ctx.fillRect(cell(x + k * P), cell(y + k * P), P, P);
  }
}
