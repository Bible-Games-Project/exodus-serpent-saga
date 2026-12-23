import type { Entity, GameState } from './types';
import { allyDef } from './allies';
import { offscreenPoint, separateIndicators, indicatorBounds, type IndicatorPoint } from './offscreenGeometry';
import ramses from '@/assets/ramses-quiet-body.png';
import { CHAMPION_FACE_CROPS, CHAMPION_PORTRAITS } from '@/components/ChampionArt';
import { offscreenChampions, offscreenTargets } from './offscreenTargets';
const championPortraitUrl = (id: string): string | undefined => CHAMPION_PORTRAITS[id];
const championFaceCrop = (id: string) => CHAMPION_FACE_CROPS[id] ?? CHAMPION_FACE_CROPS.default;
const images = new Map<string, HTMLImageElement>(), faces = new Map<string, HTMLCanvasElement>();
/** Champion faces are cropped from their shop portraits at this size and drawn smoothed into the ring. */
const CHAMPION_FACE = 64;
function loaded(url: string): HTMLImageElement | null {
  let image = images.get(url);
  if (!image) { image = new Image(); image.src = url; images.set(url, image); }
  return image.complete && image.naturalWidth ? image : null;
}
/** Duotone a face canvas in place (Ramses' enemy tint, a downed champion's grey). */
function duotone(ctx: CanvasRenderingContext2D, size: number, darkHex: string, lightHex: string) {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const dark = rgb(darkHex), light = rgb(lightHex), pixels = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const lum = (pixels.data[i] * 0.3 + pixels.data[i + 1] * 0.59 + pixels.data[i + 2] * 0.11) / 255;
    for (let c = 0; c < 3; c++) pixels.data[i + c] = dark[c] + (light[c] - dark[c]) * lum;
  }
  ctx.putImageData(pixels, 0, 0);
}
/** A champion's face from the shop portrait: natural colours, grey while downed. */
function championFace(e: Entity, dead: boolean, color: Record<string, string>) {
  const key = `${e.kind}:${dead}`, cached = faces.get(key);
  if (cached) return cached;
  const url = championPortraitUrl(e.kind);
  const image = url ? loaded(url) : null;
  if (!image) return null;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = CHAMPION_FACE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) return null;
  const crop = championFaceCrop(e.kind), w = image.naturalWidth, h = image.naturalHeight;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, crop.x * w, crop.y * h, crop.w * w, crop.w * h, 0, 0, CHAMPION_FACE, CHAMPION_FACE);
  if (dead) duotone(ctx, CHAMPION_FACE, color['dead-dark'], color['dead-light']);
  faces.set(key, canvas); return canvas;
}
let palette: Record<string, string> | null = null;
function colors() {
  if (palette) return palette;
  const css = getComputedStyle(document.documentElement);
  palette = Object.fromEntries(['ally-dark', 'ally-light', 'enemy-dark', 'enemy-light', 'dead-dark', 'dead-light', 'ink', 'health', 'critical'].map((name) => [name, css.getPropertyValue(`--indicator-${name}`).trim()]));
  return palette;
}
/** Ramses' tinted pixel face (or a champion's in-game sprite head when no portrait exists). */
function face(e: Entity, dead: boolean, color: Record<string, string>) {
  if (e.kind !== 'ramses' && championPortraitUrl(e.kind)) return championFace(e, dead, color);
  const key = `${e.kind}:${dead}`, cached = faces.get(key);
  if (cached) return cached;
  const def = e.kind === 'ramses' ? undefined : allyDef(e.kind), url = e.kind === 'ramses' ? ramses : def?.sprite.url;
  const image = url ? loaded(url) : null;
  if (!image) return null;
  const canvas = document.createElement('canvas'); canvas.width = 24; canvas.height = 24;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  if (e.kind === 'ramses') ctx.drawImage(image, 3, 0, 65, 54, 0, 0, 24, 24);
  else if (def) ctx.drawImage(image, Math.max(0, def.sprite.CX - 13), 0, 26, 30, 0, 0, 24, 24);
  const mode = dead ? 'dead' : e.kind === 'ramses' ? 'enemy' : 'ally';
  if (e.kind === 'ramses' || dead) duotone(ctx, 24, color[`${mode}-dark`], color[`${mode}-light`]);
  faces.set(key, canvas); return canvas;
}
export function drawOffscreenIndicators(ctx: CanvasRenderingContext2D, state: GameState, width: number, height: number, zoom: number) {
  if (state.gameOver || state.paused || state.levelUpPending) return;
  const size = width < 600 || height < 500 ? 36 : 44, radius = size / 2;
  const bounds = indicatorBounds(width, height, radius);
  if (bounds.bottom <= bounds.top || bounds.right <= bounds.left) return;
  const targets: Array<{ entity: Entity; point: IndicatorPoint; name: string }> = [];
  const add = (entity: Entity, name: string) => {
    const point = offscreenPoint(entity.pos, state.camera, { x: state.worldW, y: state.worldH }, { x: width, y: height }, zoom, bounds);
    if (point) targets.push({ entity, point, name });
  };
  // Ramses first: he is placed nearest his true bearing, champions make room around him.
  for (const boss of offscreenTargets(state)) add(boss, 'Ramses');
  for (const champion of offscreenChampions(state)) add(champion, allyDef(champion.kind)?.name ?? champion.kind);
  const packed = separateIndicators(targets.map((t) => t.point), bounds, size + 20), color = colors();
  ctx.save(); ctx.imageSmoothingEnabled = false;
  targets.forEach(({ entity, name }, i) => {
    const point = packed[i]; if (!point) return;
    const { x, y, angle } = point, dead = entity.hp <= 0 || entity.data?.downedUntil != null;
    const ratio = dead ? 0 : Math.max(0, Math.min(1, entity.hp / Math.max(1, entity.maxHp)));
    const mode = dead ? 'dead' : entity.kind === 'ramses' ? 'enemy' : 'ally';
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    ctx.save(); ctx.rotate(angle); ctx.fillStyle = color[`${mode}-light`];
    ctx.beginPath(); ctx.moveTo(radius + 8, 0); ctx.lineTo(radius + 2, -4); ctx.lineTo(radius + 2, 4); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = color.ink; ctx.beginPath(); ctx.arc(0, 0, radius + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color[`${mode}-dark`]; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, radius - 2, 0, Math.PI * 2); ctx.clip();
    const art = face(entity, dead, color);
    ctx.imageSmoothingEnabled = !!art && art.width > 24;
    if (art) ctx.drawImage(art, -radius + 2, -radius + 2, size - 4, size - 4); ctx.restore();
    ctx.strokeStyle = color[`${mode}-light`]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color.ink; ctx.fillRect(-radius, radius - 5, size, 7);
    ctx.fillStyle = ratio <= 0.2 ? color.critical : color.health; ctx.fillRect(-radius + 2, radius - 3, Math.round((size - 4) * ratio), 3);
    const labelY = point.edge === 'bottom' ? -radius - 16 : radius + 5;
    ctx.font = '10px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineWidth = 3; ctx.strokeStyle = color.ink;
    ctx.strokeText(name, 0, labelY, size + 14); ctx.fillStyle = color[`${mode}-light`]; ctx.fillText(name, 0, labelY, size + 14);
    if (dead) { ctx.strokeStyle = color['dead-light']; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(6, -6); ctx.lineTo(-6, 6); ctx.stroke(); }
    ctx.restore();
  });
  ctx.restore();
}
