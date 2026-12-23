import type { GameState } from "./types";
import type { PropZone } from "./props";

/**
 * What the ground does to Moses (player only): oasis water slows him and
 * splashes around his feet, and leaves a few wet footprints once he is out;
 * quicksand slows him and, while he stands still, slowly swallows him: the
 * deeper he is, the slower he goes, and walking (even slowly) pulls him back
 * out. The sinking is capped (TERRAIN.sinkPx) and never hurts him, so he can
 * never be stuck or killed by it. Every effect is drawn from small cached
 * canvases.
 */
export const TERRAIN = {
  /** Speed multiplier in water. */
  waterMul: 0.7,
  /** Speed multiplier on quicksand before sinking, and how much of it full depth takes away. */
  sandMul: 0.62, sinkSlow: 0.5,
  /** Depth gained per second standing still / lost per second walking on it / lost per second off it (0..1). */
  sinkRate: 0.22, riseRate: 0.32, climbRate: 1.5,
  /** Full depth in screen px (Moses is about 70 px tall). */
  sinkPx: 30,
  /** Wet prints left after the water, one every `printStep` px, fading over `printFade` s. */
  wetPrints: 8, printStep: 20, printFade: 4, maxPrints: 16,
};

type Print = { x: number; y: number; a: number; at: number; k: number };
type Terrain = {
  mode: "none" | "water" | "sand";
  sink: number;
  wet: number; acc: number; side: number;
  lastX: number; lastY: number;
  prints: Print[];
};
const terr = new WeakMap<GameState, Terrain>();
const zonesOf = new WeakMap<object, PropZone[]>();

function terrainOf(s: GameState): Terrain {
  let t = terr.get(s);
  if (!t) { t = { mode: "none", sink: 0, wet: 0, acc: 0, side: 1, lastX: s.player.pos.x, lastY: s.player.pos.y, prints: [] }; terr.set(s, t); }
  return t;
}

const wrapD = (d: number, m: number) => d - Math.round(d / m) * m;

function zoneAt(s: GameState, x: number, y: number): PropZone["type"] | null {
  const props = s.props;
  if (!props?.length) return null;
  let zs = zonesOf.get(props);
  if (!zs) { zs = props.flatMap((p) => p.zones ?? []); zonesOf.set(props, zs); }
  for (const z of zs) {
    const dx = wrapD(x - z.x, s.worldW) / z.rx, dy = wrapD(y - z.y, s.worldH) / z.ry;
    if (dx * dx + dy * dy < 1) return z.type;
  }
  return null;
}

/** Update Moses' terrain state (before he moves) and return his speed multiplier. */
export function tickPlayerTerrain(s: GameState, dt: number): number {
  const t = terrainOf(s), p = s.player;
  const moving = Math.hypot(s.input.x, s.input.y) > 0.05;
  const was = t.mode;
  t.mode = zoneAt(s, p.pos.x, p.pos.y + 6) ?? "none";
  // wet prints once out of the water
  if (t.mode === "water") { t.wet = TERRAIN.wetPrints; t.acc = TERRAIN.printStep * 0.6; }
  else if (t.wet > 0) {
    const dx = wrapD(p.pos.x - t.lastX, s.worldW), dy = wrapD(p.pos.y - t.lastY, s.worldH);
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 60) {
      t.acc += d;
      if (t.acc >= TERRAIN.printStep) {
        t.acc = 0;
        const a = Math.atan2(dy, dx);
        t.side = -t.side;
        t.prints.push({ x: p.pos.x - Math.sin(a) * 3 * t.side, y: p.pos.y + 7 + Math.cos(a) * 2 * t.side, a, at: s.now, k: t.wet / TERRAIN.wetPrints });
        if (t.prints.length > TERRAIN.maxPrints) t.prints.shift();
        t.wet--;
      }
    }
  }
  t.lastX = p.pos.x; t.lastY = p.pos.y;
  if (t.prints.length && s.now - t.prints[0].at > TERRAIN.printFade) t.prints = t.prints.filter((q) => s.now - q.at <= TERRAIN.printFade);
  void was;
  // quicksand
  if (t.mode === "sand") t.sink = Math.min(1, Math.max(0, t.sink + (moving ? -TERRAIN.riseRate : TERRAIN.sinkRate) * dt));
  else t.sink = Math.max(0, t.sink - TERRAIN.climbRate * dt);
  if (t.mode === "water") return TERRAIN.waterMul;
  if (t.mode === "sand") return TERRAIN.sandMul * (1 - TERRAIN.sinkSlow * t.sink);
  return 1 - 0.3 * t.sink;
}

/** Moses' current terrain and depth (0..1), e.g. for tests or other effects. */
export function playerTerrain(s: GameState): { mode: Terrain["mode"]; sink: number } {
  const t = terr.get(s);
  return { mode: t?.mode ?? "none", sink: t?.sink ?? 0 };
}

// ---------------------------------------------------------------- drawing

const P = 2; // effect cell size, as the props
let printCanvas: HTMLCanvasElement | null = null;
function printSprite(): HTMLCanvasElement {
  if (printCanvas) return printCanvas;
  const c = document.createElement("canvas");
  c.width = 14; c.height = 8;
  const g = c.getContext("2d")!;
  // a wet sole, toes forward (+x): darker sand
  g.fillStyle = "#6e5232"; g.fillRect(6, 1, 7, 6); g.fillRect(0, 2, 5, 4);
  g.fillStyle = "#7e6040"; g.fillRect(7, 2, 5, 4); g.fillRect(1, 3, 3, 2);
  printCanvas = c;
  return c;
}

/** Ground pass: the wet prints Moses leaves after wading. */
export function drawTerrainPrints(ctx: CanvasRenderingContext2D, s: GameState, camX: number, camY: number): void {
  const t = terr.get(s);
  if (!t?.prints.length || typeof document === "undefined") return;
  const img = printSprite();
  for (const q of t.prints) {
    const age = (s.now - q.at) / TERRAIN.printFade;
    if (age >= 1 || age < 0) continue;
    ctx.save();
    ctx.globalAlpha = (1 - age) * (0.3 + 0.4 * q.k);
    ctx.translate(Math.round(q.x - camX), Math.round(q.y - camY));
    ctx.scale(1, 0.6); ctx.rotate(q.a);
    ctx.drawImage(img, -7, -4);
    ctx.restore();
  }
}

// Water ripples (back half / front half of each ring), splash droplets, the sand collar.
const RW = 34, RH = 13; // cells
const RIP_FRAMES = 8, SPLASH_FRAMES = 6, SAND_FRAMES = 4;
type Pair = [HTMLCanvasElement, HTMLCanvasElement];
let ripples: Pair[] | null = null, splashes: HTMLCanvasElement[] | null = null, sands: Pair[] | null = null;

function cellCanvas(w: number, h: number, paint: (set: (x: number, y: number, col: string) => void) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w * P; c.height = h * P;
  const g = c.getContext("2d")!;
  paint((x, y, col) => { g.fillStyle = col; g.fillRect(Math.floor(x) * P, Math.floor(y) * P, P, P); });
  return c;
}

function ring(set: (x: number, y: number, col: string) => void, half: "back" | "front", rx: number, ry: number, w: number, col: string) {
  const cx = RW / 2, cy = RH / 2;
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
    if ((ny < 0) !== (half === "back")) continue;
    const r = Math.hypot(nx, ny);
    if (Math.abs(r - 1) < w / rx) set(x, y, col);
  }
}

function buildRipples(): Pair[] {
  const out: Pair[] = [];
  for (let f = 0; f < RIP_FRAMES; f++) {
    const pair = (["back", "front"] as const).map((half) => cellCanvas(RW, RH, (set) => {
      // the water line hugging his legs
      ring(set, half, 5.5, 2.2, 0.7, "rgba(232,246,244,0.85)");
      // two rings spreading out
      for (const o of [0, 0.5]) {
        const ph = (f / RIP_FRAMES + o) % 1;
        const rx = 7 + ph * 9, a = (1 - ph) * 0.6;
        ring(set, half, rx, rx * 0.36, 0.55, `rgba(206,236,236,${a.toFixed(2)})`);
      }
    })) as Pair;
    out.push(pair);
  }
  return out;
}

function buildSplashes(): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let f = 0; f < SPLASH_FRAMES; f++) {
    out.push(cellCanvas(RW, RH + 10, (set) => {
      const t = (f + 1) / SPLASH_FRAMES;
      // droplets thrown up and out by the step, then falling back
      for (const [dir, sp, up] of [[-1, 9, 9], [-1, 5, 12], [1, 8, 10], [1, 11, 7], [-1, 12, 6], [1, 4, 13]]) {
        const x = RW / 2 + dir * (3 + sp * t), y = RH / 2 + 10 - up * t + 14 * t * t;
        if (y > RH / 2 + 11) continue;
        set(x, y, t < 0.6 ? "rgba(240,250,250,0.95)" : "rgba(170,214,218,0.8)");
      }
      // foam at the feet
      if (f < 3) for (let i = -4; i <= 4; i += 2) set(RW / 2 + i + (f % 2), RH / 2 + 10 + (Math.abs(i) > 2 ? 0 : 1), "rgba(244,252,250,0.9)");
    }));
  }
  return out;
}

const QS_DARK = "#4a3219", QS_MID = "#7e5a34", QS_LIGHT = "#a47a4a", QS_HI = "#b88c58";
function buildSands(): Pair[] {
  const out: Pair[] = [];
  for (let f = 0; f < SAND_FRAMES; f++) {
    const back = cellCanvas(RW, RH, (set) => {
      // the dimple he has dug, shaded on the far side
      const cx = RW / 2, cy = RH / 2;
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const nx = (x + 0.5 - cx) / 13, ny = (y + 0.5 - cy) / 4.6;
        const r = Math.hypot(nx, ny);
        if (r > 1) continue;
        set(x, y, r > 0.82 ? (ny < 0 ? QS_DARK : QS_LIGHT) : ny < 0 ? QS_MID : "#6c4c2a");
      }
    });
    const front = cellCanvas(RW, RH, (set) => {
      // sand heaped round him over the cut line, grains slipping
      const cx = RW / 2, cy = RH / 2;
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        const nx = (x + 0.5 - cx) / 9.5, ny = (y + 0.5 - cy) / 3.2;
        if (ny < -0.2) continue;
        const r = Math.hypot(nx, ny);
        if (r > 1 || r < 0.45 && ny < 0.35) continue;
        const lump = ((x * 7 + y * 3 + f * 5) % 9) / 9;
        set(x, y, r > 0.85 ? QS_MID : lump > 0.7 ? QS_HI : nx < 0 ? QS_LIGHT : QS_MID);
      }
      for (let k = 0; k < 3; k++) set(cx - 6 + ((k * 5 + f * 3) % 12), cy - 1 + ((k + f) % 3), QS_HI);
    });
    out.push([back, front]);
  }
  return out;
}

/**
 * Under Moses, before his body: ripples or the sand dimple. Returns whether
 * his usual ground shadow should still be drawn (not in water or deep sand).
 */
export function mosesTerrainBack(ctx: CanvasRenderingContext2D, s: GameState, x: number, groundY: number): boolean {
  const t = terr.get(s);
  if (!t || t.mode === "none" || typeof document === "undefined") return true;
  const X = Math.round(x - (RW * P) / 2), Y = Math.round(groundY - (RH * P) / 2);
  if (t.mode === "water") {
    ripples ??= buildRipples();
    ctx.drawImage(ripples[Math.floor(s.now * 7) % RIP_FRAMES][0], X, Y);
    return false;
  }
  if (t.sink < 0.06) return true;
  sands ??= buildSands();
  ctx.drawImage(sands[Math.floor(s.now * 5) % SAND_FRAMES][0], X, Y);
  return false;
}

/** Start drawing Moses' body: in water or quicksand he is drawn lower and cut at the surface. Pair with mosesTerrainEnd. */
export function mosesTerrainBegin(ctx: CanvasRenderingContext2D, s: GameState, x: number, groundY: number): void {
  ctx.save();
  const t = terr.get(s);
  if (!t || (t.mode === "none" && t.sink <= 0)) return;
  const down = t.mode === "water" ? 4 : 2 + Math.round(t.sink * TERRAIN.sinkPx);
  const cut = Math.round(groundY) - (t.mode === "water" ? 2 : 1);
  ctx.beginPath();
  ctx.rect(x - 200, cut - 600, 400, 600);
  ctx.clip();
  ctx.translate(0, down);
}

/** Finish Moses' body and draw what goes in front of it: the near ripples, splashes, or the heaped sand. */
export function mosesTerrainEnd(ctx: CanvasRenderingContext2D, s: GameState, x: number, groundY: number, walking: boolean): void {
  ctx.restore();
  const t = terr.get(s);
  if (!t || t.mode === "none" || typeof document === "undefined") return;
  const X = Math.round(x - (RW * P) / 2), Y = Math.round(groundY - (RH * P) / 2);
  if (t.mode === "water") {
    ripples ??= buildRipples();
    ctx.drawImage(ripples[Math.floor(s.now * 7) % RIP_FRAMES][1], X, Y);
    if (walking) {
      splashes ??= buildSplashes();
      ctx.drawImage(splashes[Math.floor(s.now * 12) % SPLASH_FRAMES], X, Y - 10 * P);
    }
    return;
  }
  if (t.sink < 0.06) return;
  sands ??= buildSands();
  ctx.drawImage(sands[Math.floor(s.now * 5) % SAND_FRAMES][1], X, Y - P);
}
