// Four subtle variations of the chosen staff hit (Attack 4: crisp snap hit),
// so repeated hits don't sound identical (2026-11-30, maintainer request).
// Each one is a small pitch / tone change of the original; the game picks one
// of the five at random on every hit (SOUND_VARIANTS in audio/soundChoices.ts).
//
//   bun scripts/claude-sounds/attack-variants.ts
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const FFMPEG = join(import.meta.dir, "..", "reels", "node_modules", "@ffmpeg-installer", "linux-arm64", "ffmpeg");
const DIR = join(import.meta.dir, "..", "..", "public", "audio", "Library", "AttackOptions");
const SRC = join(DIR, "attack-04.mp3");
const pitch = (f: number) => `asetrate=44100*${f},aresample=44100`;
const VARIANTS = [
  `${pitch(0.97)},bass=g=2:f=180`, // a touch lower and rounder
  `${pitch(1.03)},treble=g=1.5:f=4000`, // a touch higher and brighter
  `${pitch(0.985)},lowpass=f=9000,volume=0.95`, // slightly warmer
  `${pitch(1.015)},equalizer=f=1800:t=q:w=1.2:g=2`, // a little more snap in the mids
];

VARIANTS.forEach((af, i) => {
  const out = join(DIR, `attack-04-v${i + 1}.mp3`);
  const p = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", SRC, "-af", `${af},alimiter=limit=0.8`, "-ac", "1", "-b:a", "128k", out], { encoding: "utf8" });
  if (p.status !== 0) throw new Error(p.stderr);
  console.log("ok", out);
});
