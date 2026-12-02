// Desert wolf — the supplied pixel-art sprite, split once into five layers so it
// can wait, run and leap without a single pixel being redrawn:
//
//   body   — head, ears, neck, torso, tail and hips (down to the leg cut)
//   legRN  — near hind leg      legRF — far hind leg
//   legFN  — near front leg     legFF — far front leg
//
// v2 layers (2026-11-25): two stray pieces moved to the right layer (a belly
// bit from the far hind leg into the body, a toe from the far fore leg into the
// near fore leg) and the legs upscaled x4 with their diagonal pixel joints
// bridged, so they stay whole when they swing. The original wolf-*.png files
// are kept untouched.
import bodyAsset from "@/assets/wolf-v2-body.png";
import legRNAsset from "@/assets/wolf-v2-legrn.png";
import legRFAsset from "@/assets/wolf-v2-legrf.png";
import legFNAsset from "@/assets/wolf-v2-legfn.png";
import legFFAsset from "@/assets/wolf-v2-legff.png";

export const WOLF_ART = {
  /** sprite-pixel size of the shared layer canvas */
  W: 52,
  H: 27,
  /** screen pixels per sprite pixel */
  PX: 1.0,
  /** x of the body centre inside the sprite */
  CX: 26,
} as const;

/** Top of each leg (where it meets the body), the pivot of the gallop swing. */
const LEG_PIVOT = {
  RN: { x: 14, y: 15.5 }, RF: { x: 21.5, y: 15.5 },
  FN: { x: 37, y: 15.5 }, FF: { x: 42, y: 17.5 },
} as const;

/**
 * Running gallop (2026-12-02, maintainer: the old run, every leg swinging like
 * a pendulum, did not look right). A dog's double-suspension gallop: both hind
 * paws land and push, the body flies stretched out, both fore paws land, then
 * it flies gathered with all legs tucked under. Each rigid leg turns about its
 * hip/shoulder and is shortened along its own axis, which reads as the joints
 * folding in the swing and keeps every planted paw on the ground.
 *
 * len: pivot-to-paw length (sprite px); paw: the art's paw direction (radians
 * from straight down, + = forward), both measured from the v2 layers.
 */
const LEG_GEOM = {
  RN: { len: 10.8, paw: -0.85 }, RF: { len: 10.9, paw: 0.49 },
  FN: { len: 12.8, paw: 0.48 }, FF: { len: 8.9, paw: 0.55 },
} as const;
/** Fraction of the stride each paw is on the ground. */
const RUN_DUTY = 0.3;
/** Where each leg's stance starts in the stride (hind pair, then fore pair). */
const RUN_OFFSET = { RN: 0, RF: 0.08, FF: 0.48, FN: 0.56 } as const;
/** Paw angle at touch-down and at lift-off (radians, + = forward). */
const RUN_REACH = { hind: [0.55, -0.75], fore: [0.85, -0.45] } as const;
/** Ground covered by one stride (sprite px): drives the cycle from distance. */
export const WOLF_STRIDE_PX = 45;

/** duration (seconds) of the pouncing leap attack */
export const WOLF_LEAP_DUR = 0.5;

type Layers = {
  body: HTMLImageElement;
  legRN: HTMLImageElement;
  legRF: HTMLImageElement;
  legFN: HTMLImageElement;
  legFF: HTMLImageElement;
};
let layers: Layers | null = null;

function load(url: string): HTMLImageElement {
  const img = new Image();
  img.src = url;
  return img;
}

export function ensureWolfArt(): boolean {
  if (typeof document === "undefined") return false;
  if (!layers) {
    layers = {
      body: load(bodyAsset),
      legRN: load(legRNAsset),
      legRF: load(legRFAsset),
      legFN: load(legFNAsset),
      legFF: load(legFFAsset),
    };
  }
  const l = layers;
  return [l.body, l.legRN, l.legRF, l.legFN, l.legFF].every((i) => i.complete && i.naturalWidth > 0);
}

/** Body offset (sprite px) through the crouch → leap → land curve. */
function leapOffset(p: number): { dx: number; dy: number } {
  const t = Math.max(0, Math.min(1, p));
  if (t < 0.26) {
    const k = t / 0.26;            // gather: settle back and low
    return { dx: -3 * k, dy: 2 * k };
  }
  if (t < 0.62) {
    const k = (t - 0.26) / 0.36;   // spring forward and high
    return { dx: -3 + 12 * k, dy: 2 - 9 * k };
  }
  const k = (t - 0.62) / 0.38;     // land
  return { dx: 9 * (1 - k), dy: -7 * (1 - k) };
}

/** Body height (sprite px, + = down) through the gallop: low while paws carry
 * it, floating up in the two flights (u 0.38-0.48 and 0.86-1). */
function wolfRunBodyDY(u: number): number {
  u -= Math.floor(u);
  const bump = (a: number, b: number) => (u > a && u < b ? Math.sin((Math.PI * (u - a)) / (b - a)) : 0);
  return 0.8 - 2.4 * Math.max(bump(0.33, 0.53), bump(0.81, 1.05), u < 0.05 ? Math.sin((Math.PI * (u + 1 - 0.81)) / 0.24) : 0);
}

export type WolfPose = {
  /** screen position of the paws (ground contact point) */
  x: number;
  groundY: number;
  flip: 1 | -1;
  walkPhase: number;
  /** true while running toward Moses */
  running: boolean;
  /** 0..1 progress of the leap attack; null = not leaping */
  leap?: number | null;
};

export function drawWolfArt(ctx: CanvasRenderingContext2D, pose: WolfPose): void {
  if (!ensureWolfArt() || !layers) return;
  const { W, H, PX, CX } = WOLF_ART;
  const l = layers;

  const leaping = pose.leap != null && pose.leap > 0 && pose.leap < 1;
  const o = leaping ? leapOffset(pose.leap as number) : { dx: 0, dy: 0 };

  // Running: a gallop. Each leg swings from its own hip/shoulder (never slides
  // under the body), hind pair against the front pair, far legs a beat late.
  const running = pose.running && !leaping;
  const ph = pose.walkPhase;
  // Waiting: a slow breath, one pixel, plus the same for the planted legs.
  const idleBreath = !pose.running && !leaping
    ? (Math.sin(pose.walkPhase * 0.25) > 0.6 ? -1 : 0)
    : 0;
  const bodyDY = running ? wolfRunBodyDY(ph / (Math.PI * 2)) : idleBreath;
  const idle = !pose.running && !leaping;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(pose.x), Math.round(pose.groundY));
  if (pose.flip === -1) ctx.scale(-1, 1);
  ctx.translate(-CX * PX, -H * PX);

  const stamp = (img: HTMLImageElement, dx: number, dy: number) => {
    ctx.drawImage(img, (dx + o.dx) * PX, (dy + o.dy) * PX, W * PX, H * PX);
  };

  const stampIdleLeg = (img: HTMLImageElement, pivotX: number, pivotY: number, angle: number, dy: number) => {
    ctx.save();
    ctx.translate(pivotX * PX, pivotY * PX);
    ctx.rotate(angle);
    ctx.translate(-pivotX * PX, -pivotY * PX);
    ctx.drawImage(img, 0, dy * PX, W * PX, H * PX);
    ctx.restore();
  };

  if (idle) {
    // Plant each paw directly below its shoulder/hip. The intact body is drawn
    // last, covering the small joint overlap exactly as it does while running.
    stampIdleLeg(l.legRF, 22, 15, Math.PI / 6, 2);
    stampIdleLeg(l.legFF, 43, 17, Math.PI / 9, 0);
    stampIdleLeg(l.legRN, 13, 15, -Math.PI / 4.5, 4);
    stampIdleLeg(l.legFN, 37, 15, Math.PI / 12, 0);
  } else if (running) {
    const u = ph / (Math.PI * 2) - Math.floor(ph / (Math.PI * 2));
    // Stretched out in the first flight, bunched up in the second; the nose
    // rises while the hind legs push and dips as the fore legs take the weight.
    const stretch = 1 + 0.045 * Math.cos(Math.PI * 2 * (u - 0.43));
    const pitch = 0.05 * Math.cos(Math.PI * 2 * (u - 0.67));
    ctx.translate(CX * PX, 15.5 * PX);
    ctx.rotate(pitch);
    ctx.scale(stretch, 1);
    ctx.translate(-CX * PX, -15.5 * PX);
    for (const id of ["RF", "FF", "RN", "FN"] as const) {
      const img = id === "RF" ? l.legRF : id === "FF" ? l.legFF : id === "RN" ? l.legRN : l.legFN;
      const pv = LEG_PIVOT[id], g = LEG_GEOM[id];
      const [front, back] = id[0] === "R" ? RUN_REACH.hind : RUN_REACH.fore;
      const p = u - RUN_OFFSET[id] - Math.floor(u - RUN_OFFSET[id]);
      let psi: number, k: number;
      if (p < RUN_DUTY) {
        // Planted: sweep back, and reach exactly down to the ground.
        psi = front + (back - front) * (p / RUN_DUTY);
        k = Math.max(0.78, Math.min(1.15, (H - pv.y - bodyDY) / (g.len * Math.cos(psi))));
      } else {
        // Swing: the paw comes forward, folded up under the body.
        const s = (p - RUN_DUTY) / (1 - RUN_DUTY);
        const e = s * s * (3 - 2 * s);
        psi = back + (front - back) * e;
        k = 1 - 0.36 * Math.sin(Math.PI * s);
      }
      ctx.save();
      ctx.translate(pv.x * PX, (pv.y + bodyDY) * PX);
      ctx.rotate(-psi);
      ctx.scale(1, k);
      ctx.rotate(g.paw);
      ctx.translate(-pv.x * PX, -pv.y * PX);
      ctx.drawImage(img, 0, 0, W * PX, H * PX);
      ctx.restore();
    }
  } else {
    stamp(l.legRF, 0, 0);
    stamp(l.legFF, 0, 0);
    stamp(l.legRN, 0, 0);
    stamp(l.legFN, 0, 0);
  }
  stamp(l.body, 0, bodyDY);
  ctx.restore();
}
