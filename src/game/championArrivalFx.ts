import type { Entity, GameState } from "./types";

/**
 * Champion arrival ("allyinvoke", spawned by `summonCompanion`), drawn above
 * everyone after the depth-sorted pass (2026-12-23: the old pale pillar was
 * easy to miss). About a second long:
 * - a column of golden light drops from the top of the screen onto the spot;
 * - on impact a soft gold flash washes the screen, a star burst of rays and a
 *   hot glow open on the ground and two shockwave rings run out to the
 *   invocation radius (the foes it clears);
 * - the column holds, then narrows and fades while sparks rise through it.
 * Soft shapes (beam, glow, spark) are rendered once into small canvases and
 * only stamped; per frame that is a dozen images and a few ellipse strokes.
 */

export const CHAMPION_ARRIVAL_SECONDS = 1.1;

let beamSprite: HTMLCanvasElement | null = null;
let glowSprite: HTMLCanvasElement | null = null;
let sparkSprite: HTMLCanvasElement | null = null;

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/** Vertical light shaft: soft across, fading out toward the top. */
function beam(): HTMLCanvasElement {
  if (beamSprite) return beamSprite;
  const c = canvas(64, 256), g = c.getContext("2d")!;
  const across = g.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, "rgba(255,190,80,0)");
  across.addColorStop(0.22, "rgba(255,200,90,0.35)");
  across.addColorStop(0.4, "rgba(255,236,170,0.85)");
  across.addColorStop(0.5, "rgba(255,252,236,1)");
  across.addColorStop(0.6, "rgba(255,236,170,0.85)");
  across.addColorStop(0.78, "rgba(255,200,90,0.35)");
  across.addColorStop(1, "rgba(255,190,80,0)");
  g.fillStyle = across;
  g.fillRect(0, 0, 64, 256);
  // fade toward the sky so the top edge never shows
  g.globalCompositeOperation = "destination-in";
  const down = g.createLinearGradient(0, 0, 0, 256);
  down.addColorStop(0, "rgba(0,0,0,0)");
  down.addColorStop(0.3, "rgba(0,0,0,0.75)");
  down.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = down;
  g.fillRect(0, 0, 64, 256);
  return (beamSprite = c);
}

/** Warm radial glow. */
function glow(): HTMLCanvasElement {
  if (glowSprite) return glowSprite;
  const c = canvas(128, 128), g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,252,236,1)");
  gr.addColorStop(0.2, "rgba(255,226,140,0.85)");
  gr.addColorStop(0.5, "rgba(250,170,50,0.32)");
  gr.addColorStop(1, "rgba(240,140,20,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return (glowSprite = c);
}

/** Four-point sparkle with a soft core. */
function spark(): HTMLCanvasElement {
  if (sparkSprite) return sparkSprite;
  const c = canvas(32, 32), g = c.getContext("2d")!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 9);
  gr.addColorStop(0, "rgba(255,255,240,1)");
  gr.addColorStop(1, "rgba(255,210,110,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = "rgba(255,246,210,0.95)";
  g.beginPath();
  g.moveTo(16, 1); g.quadraticCurveTo(17.2, 14.8, 31, 16); g.quadraticCurveTo(17.2, 17.2, 16, 31);
  g.quadraticCurveTo(14.8, 17.2, 1, 16); g.quadraticCurveTo(14.8, 14.8, 16, 1);
  g.fill();
  return (sparkSprite = c);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInCubic = (t: number) => t * t * t;
const rnd = (seed: number, i: number) => { const n = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return n - Math.floor(n); };

/** When the column touches the ground (fraction of the effect). */
const IMPACT = 0.11;

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, width: number, color: string, alpha: number) {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.45, 0, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawChampionArrival(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number): void {
  if (typeof document === "undefined") return;
  const d = e.data ?? {};
  const total = (d.maxTtl as number) ?? CHAMPION_ARRIVAL_SECONDS;
  const t = clamp01((total - (e.ttl ?? 0)) / total);
  const seed = (d.seed as number) ?? 1;
  const R = (d.radius as number) ?? 150;
  const x = e.pos.x - camX, ground = e.pos.y - camY + 8;
  const top = -40;
  const vw = s.viewport?.w ?? 800, vh = s.viewport?.h ?? 600;
  const hit = clamp01((t - IMPACT) / (1 - IMPACT));

  ctx.save();
  ctx.imageSmoothingEnabled = true;

  // Soft golden flash over the whole view on impact.
  if (t >= IMPACT && hit < 0.4) {
    ctx.globalAlpha = 0.22 * (1 - hit / 0.4) ** 2;
    ctx.fillStyle = "#ffe6a0";
    ctx.fillRect(-20, -20, vw + 40, vh + 40);
  }

  ctx.globalCompositeOperation = "lighter";
  // Column: falls from the sky, holds, then narrows away.
  const fall = easeOutCubic(clamp01(t / IMPACT));
  const bottom = top + (ground - top) * fall;
  const hold = t < 0.55 ? 1 : 1 - easeInCubic(clamp01((t - 0.55) / 0.4));
  if (hold > 0 && bottom > top) {
    const w = 52 * (t < IMPACT ? 0.6 + 0.4 * fall : 1 + 0.25 * Math.sin(hit * Math.PI) * (1 - hit)) * (0.25 + 0.75 * hold);
    ctx.globalAlpha = 0.85 * hold;
    ctx.drawImage(beam(), x - w, top, w * 2, bottom - top);
    ctx.globalAlpha = hold;
    ctx.drawImage(beam(), x - w * 0.3, top, w * 0.6, bottom - top);
  }

  if (t >= IMPACT) {
    // Ground glow: a hot pool where the light lands.
    const gr = 46 + 60 * easeOutCubic(clamp01(hit / 0.3));
    ctx.globalAlpha = (hit < 0.3 ? 1 : 1 - (hit - 0.3) / 0.7) * 0.9;
    ctx.drawImage(glow(), x - gr * 1.4, ground - gr * 0.6, gr * 2.8, gr * 1.2);
    // Star burst of rays on impact.
    const bu = clamp01(hit / 0.38);
    if (bu < 1) {
      ctx.globalAlpha = (1 - bu) ** 1.5;
      ctx.strokeStyle = "#ffe8a8";
      ctx.lineCap = "round";
      const rays = 12;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + rnd(seed, i) * 0.3;
        const r0 = 10 + 60 * easeOutCubic(bu), r1 = r0 + 26 + 34 * rnd(seed, i + 20) * (1 - bu);
        ctx.lineWidth = 3 * (1 - bu) + 1;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r0, ground - 26 + Math.sin(a) * r0 * 0.7);
        ctx.lineTo(x + Math.cos(a) * r1, ground - 26 + Math.sin(a) * r1 * 0.7);
        ctx.stroke();
      }
    }
    // Rising sparks inside the column.
    for (let i = 0; i < 16; i++) {
      const start = rnd(seed, i + 40) * 0.45;
      const u = (hit - start) / 0.5;
      if (u <= 0 || u >= 1) continue;
      const sx = x + (rnd(seed, i + 60) - 0.5) * 70 * (0.5 + u * 0.5);
      const sy = ground - 6 - u * (90 + rnd(seed, i + 80) * 110);
      const sz = 8 + rnd(seed, i + 90) * 10;
      ctx.globalAlpha = Math.sin(u * Math.PI);
      ctx.drawImage(spark(), sx - sz / 2, sy - sz / 2, sz, sz);
    }
  }
  ctx.globalCompositeOperation = "source-over";

  // Shockwave rings out to the invocation radius.
  for (let k = 0; k < 2; k++) {
    const u = clamp01((hit - k * 0.12) / 0.62);
    if (u <= 0 || u >= 1) continue;
    const r = 18 + (R - 18) * easeOutCubic(u) * (k ? 0.82 : 1);
    const a = (1 - u) ** 1.3 * (k ? 0.7 : 1);
    ring(ctx, x, ground, r, 12, "#d88a1c", a * 0.2);
    ring(ctx, x, ground, r, 5, "#f6c24a", a * 0.6);
    ring(ctx, x, ground, r, 1.5, "#fff6d8", a * 0.95);
  }
  ctx.restore();
}
