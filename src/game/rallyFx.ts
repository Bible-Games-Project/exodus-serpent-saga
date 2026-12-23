import type { Entity, GameState } from "./types";

/**
 * Ramses' rally visuals (ramsesRally.ts), drawn above everyone after the
 * depth-sorted pass (maintainer, 2026-12-23: the old pixel rings and chevrons
 * looked too crude):
 * - `rallywave`: a red war-cry shockwave — smooth glowing ellipses spreading
 *   over the ground from Ramses (or the screen centre), a hot flash where it
 *   starts and a soft red pulse at the screen edges;
 * - `rallymark`: when the wave reaches a foe, a crisp double chevron pops up
 *   over its head and rises while a thin ring flares at its feet.
 * Everything soft (glows, chevrons, vignette) is pre-rendered once into small
 * canvases and only stamped; per foe that is one image and two ellipse strokes.
 */

/** Sprites are rendered at this multiple of world px so they stay sharp when zoomed. */
const RES = 3;

let glowSprite: HTMLCanvasElement | null = null;
let chevronSprite: HTMLCanvasElement | null = null;
let vignetteSprite: HTMLCanvasElement | null = null;

const CHEV_W = 24, CHEV_H = 26;

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/** Soft red-orange radial glow, 128 px. */
function glow(): HTMLCanvasElement {
  if (glowSprite) return glowSprite;
  const c = canvas(128, 128), g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,236,200,1)");
  gr.addColorStop(0.18, "rgba(255,150,90,0.85)");
  gr.addColorStop(0.45, "rgba(230,50,30,0.38)");
  gr.addColorStop(1, "rgba(200,20,10,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return (glowSprite = c);
}

/** Two stacked upward chevrons: dark outline, hot gradient body, a light top edge. */
function chevrons(): HTMLCanvasElement {
  if (chevronSprite) return chevronSprite;
  const c = canvas(CHEV_W * RES, CHEV_H * RES), g = c.getContext("2d")!;
  g.scale(RES, RES);
  const cx = CHEV_W / 2;
  // soft halo behind
  const halo = g.createRadialGradient(cx, CHEV_H / 2, 1, cx, CHEV_H / 2, CHEV_H / 2);
  halo.addColorStop(0, "rgba(255,90,50,0.45)");
  halo.addColorStop(1, "rgba(255,40,20,0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, CHEV_W, CHEV_H);
  g.lineJoin = "miter";
  g.lineCap = "butt";
  const path = (y: number) => {
    g.beginPath();
    g.moveTo(cx - 7.5, y + 4.5);
    g.lineTo(cx, y - 3);
    g.lineTo(cx + 7.5, y + 4.5);
  };
  const rows = [8, 15.5];
  for (let i = rows.length - 1; i >= 0; i--) {
    const y = rows[i];
    path(y + 0.6); g.lineWidth = 7.2; g.strokeStyle = "rgba(48,6,4,0.92)"; g.stroke();
    const body = g.createLinearGradient(0, y - 4, 0, y + 5);
    if (i === 0) { body.addColorStop(0, "#fff0d6"); body.addColorStop(0.35, "#ff8a4c"); body.addColorStop(1, "#d8261a"); }
    else { body.addColorStop(0, "#ffb27a"); body.addColorStop(0.4, "#f0482c"); body.addColorStop(1, "#a81412"); }
    path(y); g.lineWidth = 4.2; g.strokeStyle = body; g.stroke();
    path(y - 1); g.lineWidth = 1; g.strokeStyle = i === 0 ? "rgba(255,250,235,0.9)" : "rgba(255,215,180,0.6)"; g.stroke();
  }
  return (chevronSprite = c);
}

/** Red screen-edge vignette, stretched over the view. */
function vignette(): HTMLCanvasElement {
  if (vignetteSprite) return vignetteSprite;
  const c = canvas(160, 90), g = c.getContext("2d")!;
  const gr = g.createRadialGradient(80, 45, 20, 80, 45, 92);
  gr.addColorStop(0, "rgba(150,10,6,0)");
  gr.addColorStop(0.55, "rgba(150,10,6,0.12)");
  gr.addColorStop(1, "rgba(120,4,2,0.75)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 160, 90);
  return (vignetteSprite = c);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeOutBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, width: number, color: string, alpha: number) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawRallyFx(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number): void {
  if (typeof document === "undefined") return;
  const d = e.data!;
  const f = d.follow != null ? s.entities.get(d.follow as number) : undefined;
  const pos = f ?? e;
  const total = (d.maxTtl as number) ?? 1.6;
  const elapsed = total - (e.ttl ?? 0);
  const x = pos.pos.x - camX;
  const y = pos.pos.y - camY;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  if (e.kind === "rallywave") drawWave(ctx, s, x, y, clamp01(elapsed / total), f?.kind === "ramses");
  else drawMark(ctx, pos, x, y, (elapsed - ((d.delay as number) ?? 0)) / (total - ((d.delay as number) ?? 0)));
  ctx.restore();
}

function drawWave(ctx: CanvasRenderingContext2D, s: GameState, x: number, y: number, t: number, fromRamses: boolean) {
  const ground = y + 10;
  // Screen edges pulse red once (in fast, out slow).
  const pulse = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
  const vw = s.viewport?.w ?? 800, vh = s.viewport?.h ?? 600;
  ctx.globalAlpha = 0.55 * pulse * pulse;
  ctx.drawImage(vignette(), -30, -30, vw + 60, vh + 60);

  // Hot flash where the cry starts (Ramses' chest, or the ground at screen centre).
  const ft = clamp01(t / 0.32);
  if (ft < 1) {
    const r = (fromRamses ? 70 : 50) + 90 * easeOutCubic(ft);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (1 - ft) ** 2 * 0.9;
    ctx.drawImage(glow(), x - r, (fromRamses ? y - 70 : ground) - r, r * 2, r * 2);
    ctx.globalCompositeOperation = "source-over";
  }

  // Shockwave: two glowing ellipses on the ground, easing out.
  for (let k = 0; k < 2; k++) {
    const tt = clamp01((t - k * 0.13) / (1 - k * 0.13));
    if (tt <= 0 || tt >= 1) continue;
    const r = 30 + (k ? 470 : 560) * easeOutCubic(tt);
    const ry = r * 0.5;
    const a = (1 - tt) ** 1.4 * (k ? 0.7 : 1);
    ring(ctx, x, ground, r, ry, 22, "#b3140c", a * 0.12);
    ring(ctx, x, ground, r, ry, 10, "#e0301c", a * 0.28);
    ring(ctx, x, ground, r, ry, 4, "#ff5a32", a * 0.75);
    ring(ctx, x, ground, r - 0.5, ry - 0.5, 1.5, "#ffe2c8", a * 0.9);
  }
  ctx.globalAlpha = 1;
}

function drawMark(ctx: CanvasRenderingContext2D, foe: Entity, x: number, y: number, u: number) {
  if (u <= 0 || u >= 1) return;
  // Flare at the feet as the wave hits.
  const fu = clamp01(u / 0.42);
  if (fu < 1) {
    const r = foe.radius + 4 + 22 * easeOutCubic(fu);
    const a = (1 - fu) ** 1.5;
    ring(ctx, x, y + 9, r, r * 0.42, 6, "#d8261a", a * 0.25);
    ring(ctx, x, y + 9, r, r * 0.42, 2, "#ff6a40", a * 0.9);
  }
  // Double chevron over the head: pops in, rises, fades out.
  const pop = easeOutBack(clamp01(u / 0.2));
  const fade = u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1;
  const sc = Math.max(0.01, pop);
  const head = Math.max(46, foe.radius * 3.2 + 20);
  const cy = y - head - 14 * easeOutCubic(u) + Math.sin(u * Math.PI * 4) * 1.2;
  const w = CHEV_W * sc, h = CHEV_H * sc;
  ctx.globalAlpha = clamp01(fade) * clamp01(u / 0.08);
  ctx.drawImage(chevrons(), x - w / 2, cy - h / 2, w, h);
  ctx.globalAlpha = 1;
}
