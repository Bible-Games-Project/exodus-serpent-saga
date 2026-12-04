// Hit sounds for every Moses weapon except the staff/branch (which keeps Attack 4),
// built from free Kenney CC0 packs (maintainer request 2026-12-04: "use free sounds").
// Each sound layers two Kenney samples, is trimmed, faded and levelled to the same
// loudness, and is written to public/audio/Library/KenneyWeapons/ with a pack.json.
//
//   bun scripts/claude-sounds/kenney-weapons.ts <dir with the unzipped packs>
//
// The packs (kenney.nl/assets/rpg-audio, /impact-sounds, /sci-fi-sounds) are not kept
// in the repo; download and unzip them anywhere and pass that folder. Then rebuild
// the library: bun scripts/build-sound-library.ts
import { join } from "node:path";
import { readdirSync, statSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const FFMPEG = join(import.meta.dir, "..", "reels", "node_modules", "@ffmpeg-installer", "linux-arm64", "ffmpeg");
const OUT = join(import.meta.dir, "..", "..", "public", "audio", "Library", "KenneyWeapons");
const SRC = process.argv[2];
if (!SRC) throw new Error("pass the folder with the unzipped Kenney packs");

const files = new Map<string, string>();
const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".ogg")) files.set(f.replace(/\.ogg$/, ""), p); } };
walk(SRC);
const src = (n: string) => { const p = files.get(n); if (!p) throw new Error("missing Kenney sample " + n); return p; };

type Recipe = { file: string; name: string; action: string; a: string; b: string; bVol: number; len: number };
const RECIPES: Recipe[] = [
  { file: "spear-hit.mp3", name: "Spear hit: piercing stab + thud", action: "weapon.spear.hit", a: "knifeSlice2", b: "impactPunch_medium_001", bVol: 0.8, len: 0.5 },
  { file: "sword-hit.mp3", name: "Sword hit: blade slice + light metal", action: "weapon.sword.hit", a: "knifeSlice", b: "impactMetal_light_002", bVol: 0.5, len: 0.5 },
  { file: "sword-crit.mp3", name: "Sword critical: heavy metal ring + slice", action: "weapon.sword.crit", a: "impactMetal_heavy_001", b: "knifeSlice2", bVol: 0.7, len: 0.7 },
  { file: "dagger-hit.mp3", name: "Dagger hit: small metal stab", action: "weapon.dagger.hit", a: "impactMetal_light_000", b: "impactSoft_medium_000", bVol: 0.8, len: 0.35 },
  { file: "axe-hit.mp3", name: "Axe hit: chop into wood", action: "weapon.axe.hit", a: "chop", b: "impactWood_heavy_001", bVol: 0.6, len: 0.45 },
  { file: "axe-impact.mp3", name: "Axe ground cut: pick into rock + thump", action: "weapon.axe.impact", a: "impactMining_003", b: "impactPunch_heavy_000", bVol: 0.7, len: 0.6 },
  { file: "mace-hit.mp3", name: "Mace hit: heavy blow + metal", action: "weapon.mace.hit", a: "impactPunch_heavy_002", b: "impactMetal_medium_002", bVol: 0.5, len: 0.5 },
  { file: "mace-impact.mp3", name: "Mace ground slam: heavy thump + crunch", action: "weapon.mace.impact", a: "impactPunch_heavy_004", b: "explosionCrunch_000", bVol: 0.45, len: 0.6 },
  { file: "harpoon-hit.mp3", name: "Harpoon hit: sharp point thunk", action: "weapon.harpoon.hit", a: "impactMining_001", b: "impactPunch_medium_002", bVol: 0.6, len: 0.5 },
  { file: "boomerang-hit.mp3", name: "Boomerang hit: wooden thwack", action: "weapon.boomerang.hit", a: "impactWood_light_002", b: "impactPunch_medium_003", bVol: 0.7, len: 0.4 },
  { file: "ring-hit.mp3", name: "Ring hit: bright metal ping", action: "weapon.ring.hit", a: "impactPlate_light_002", b: "impactGlass_light_001", bVol: 0.4, len: 0.5 },
];

/** Every sound is levelled to this mean loudness (dB) before a peak limiter. */
const TARGET_MEAN = -19;

function ff(args: string[]): string {
  const p = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", ...args], { encoding: "utf8" });
  if (p.status !== 0) throw new Error(p.stderr);
  return p.stderr;
}

mkdirSync(OUT, { recursive: true });
const tmp = join(OUT, ".tmp.wav");
for (const r of RECIPES) {
  const fade = Math.min(0.08, r.len / 4);
  const mix = `[1:a]volume=${r.bVol}[b];[0:a][b]amix=inputs=2:duration=longest,atrim=0:${r.len},afade=t=out:st=${(r.len - fade).toFixed(3)}:d=${fade.toFixed(3)}`;
  ff(["-loglevel", "error", "-y", "-i", src(r.a), "-i", src(r.b), "-filter_complex", mix, "-ac", "1", "-ar", "44100", tmp]);
  const mean = Number(/mean_volume: (-?[\d.]+)/.exec(ff(["-i", tmp, "-af", "volumedetect", "-f", "null", "-"]))?.[1] ?? TARGET_MEAN);
  ff(["-loglevel", "error", "-y", "-i", tmp, "-af", `volume=${(TARGET_MEAN - mean).toFixed(1)}dB,alimiter=limit=0.89`, "-b:a", "128k", join(OUT, r.file)]);
  console.log("ok", r.file, `(was ${mean} dB)`);
}
spawnSync("rm", ["-f", tmp]);
writeFileSync(join(OUT, "pack.json"), JSON.stringify({
  source: "Kenney (RPG Audio, Impact Sounds, Sci-fi Sounds)",
  license: "CC0 1.0 (public domain); each sound is a blend of two Kenney samples, see scripts/claude-sounds/kenney-weapons.ts",
  sounds: RECIPES.map((r) => ({ file: r.file, name: r.name, group: "Weapons (Kenney, CC0)", action: r.action, author: "Kenney", url: "https://kenney.nl/assets" })),
}, null, 2) + "\n");
copyFileSync(join(import.meta.dir, "..", "..", "public", "audio", "Library", "Kenney", "License.txt"), join(OUT, "License.txt"));
