// WebP copies of the images the shop, the game background and the blessing
// popup show, so they load fast (2026-12-01: the maintainer saw them appear
// late; the 15 shop portraits alone were ~20 MB of PNG).
//
//   bun scripts/optimize-images.ts
//
// Writes <name>.webp next to each <name>.png / .jpg in src/assets; the code
// imports the .webp, the originals stay as the editable sources. Re-run after
// adding or redrawing any of these images (only stale files are rebuilt).
//   - big paintings: lossy quality 90 with alpha (visually identical, ~8x smaller)
//   - small pixel-art icons: lossless (pixel-exact, ~30-45% smaller)
import { readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const FFMPEG = join(import.meta.dir, "reels", "node_modules", "@ffmpeg-installer", "linux-arm64", "ffmpeg");
const ASSETS = join(import.meta.dir, "..", "src", "assets");

const LOSSY: RegExp[] = [/^shop-portrait-v3-[a-z]+\.png$/, /^dialogue-[a-z]+\.png$/, /^tile-desert\.png$/, /^shop-background\.jpg$/];
const LOSSLESS: RegExp[] = [/^shop-icon-[a-z]+-[a-z]+\.png$/, /^shop-staff-v4-[a-z]+-\d\.png$/, /^equip-[a-z]+-[a-z]+-\d(-clean)?\.png$/, /^icon-v2-[a-z-]+\.png$/];

let made = 0;
for (const f of readdirSync(ASSETS).sort()) {
  const lossy = LOSSY.some((r) => r.test(f));
  if (!lossy && !LOSSLESS.some((r) => r.test(f))) continue;
  const src = join(ASSETS, f);
  const out = src.replace(/\.(png|jpg)$/, ".webp");
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) continue;
  const codec = lossy
    ? ["-c:v", "libwebp", "-quality", "90", ...(f.endsWith(".png") ? ["-pix_fmt", "yuva420p"] : [])]
    : ["-c:v", "libwebp", "-lossless", "1", "-compression_level", "6"];
  const p = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", src, ...codec, out], { encoding: "utf8" });
  if (p.status !== 0) throw new Error(`${f}: ${p.stderr}`);
  made++;
}
console.log(`${made} webp files written`);
