// Twenty general melee-attack hits for Moses' staff, generated with the
// ElevenLabs sound-effects API (2026-11-30: the maintainer still disliked the
// staff hit after the Kenney options and asked for ~20 general attack sounds).
//
//   bun scripts/claude-sounds/eleven-attacks.ts <raw-dir>
//   bun scripts/build-sound-library.ts
//
// Raw takes are written to <raw-dir> (outside the repo); each one is then
// trimmed with ffmpeg (leading silence removed, at most 0.7 s, short fade-out,
// peak normalised to -2 dBFS) into public/audio/Library/AttackOptions, which
// also gets its pack.json (Sound testing) and is listed on
// public/sound-options/attack.html for listening.
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const RAW = process.argv[2];
if (!RAW) throw new Error("usage: eleven-attacks.ts <raw-dir>");
const KEYS = [process.env.ELEVENLABS_API_KEY_2, process.env.ELEVENLABS_API_KEY].filter(Boolean) as string[];
let k = 0;
const FFMPEG = join(import.meta.dir, "..", "reels", "node_modules", "@ffmpeg-installer", "linux-arm64", "ffmpeg");
const OUT = join(import.meta.dir, "..", "..", "public", "audio", "Library", "AttackOptions");
mkdirSync(RAW, { recursive: true });
mkdirSync(OUT, { recursive: true });

const TAIL = ", single short video game sound effect, dry, no voice, no music";
export const ATTACKS: Array<[name: string, text: string]> = [
  ["Punchy arcade hit", "Punchy arcade melee hit, a quick whoosh into a solid thud"],
  ["Retro 8-bit hit", "Retro 8-bit chiptune hit, short crunchy damage blip"],
  ["Heavy blunt smack", "Heavy blunt smack, deep and meaty body impact"],
  ["Crisp snap hit", "Crisp snappy slap hit with a short sharp crack"],
  ["Whoosh + crunch", "Fast swoosh followed by a crunchy impact"],
  ["Cartoon bonk", "Cartoon bonk on the head, bouncy and funny"],
  ["Muffled punch", "Soft muffled punch into a body, close and warm"],
  ["Whip crack strike", "Sharp whip-like strike, a fast crack"],
  ["RPG critical hit", "Fantasy RPG critical hit, strong impact with a short bright metallic ring"],
  ["Low bass thump", "Low bass thump of a heavy blow with a puff of dust"],
  ["Stick swing + clack", "Stick swung through the air with a short dry clack on impact"],
  ["Double tap hit", "Two very fast hits in a row, tap-tap"],
  ["Punching bag thump", "Leather punching bag thump, firm and round"],
  ["Holy strike", "Holy strike: short whoosh and a soft chime on impact"],
  ["Stone thud", "Dull thud of a blow landing like a rock on hard ground"],
  ["JRPG battle hit", "Snappy Japanese RPG battle hit, clean and satisfying"],
  ["Gritty impact", "Gritty crunchy impact, heavy and textured, no gore"],
  ["Air punch + tap", "Quick air punch whoosh ending in a light tap"],
  ["Overhead smash", "Mighty overhead smash with a short low rumble"],
  ["Classic beat-em-up", "Classic 90s beat-em-up arcade punch hit"],
];

const file = (i: number) => `attack-${String(i + 1).padStart(2, "0")}.mp3`;

async function generate(i: number) {
  const raw = join(RAW, file(i));
  if (existsSync(raw)) return true;
  for (let attempt = 0; attempt < 6 && k < KEYS.length; attempt++) {
    const r = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
      method: "POST",
      headers: { "xi-api-key": KEYS[k], "content-type": "application/json" },
      body: JSON.stringify({ text: ATTACKS[i][1] + TAIL, duration_seconds: 0.6, prompt_influence: 0.6, model_id: "eleven_text_to_sound_v2" }),
    });
    if (r.ok) { writeFileSync(raw, Buffer.from(await r.arrayBuffer())); return true; }
    console.log(file(i), r.status, (await r.text()).slice(0, 200));
    if ((r.status === 401 || r.status === 402) && k + 1 < KEYS.length) { k++; continue; }
    if (r.status !== 429 && r.status < 500) return false;
    await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
  }
  return false;
}

function ff(args: string[]) {
  const p = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", ...args], { encoding: "utf8" });
  if (p.status !== 0) throw new Error(p.stderr.slice(-400));
  return p.stderr;
}

const rawPeak = (raw: string) => Number(/max_volume: (-?[\d.]+) dB/.exec(ff(["-i", raw, "-af", "volumedetect", "-f", "null", "-"]))?.[1] ?? -99);

// Some takes come back nearly silent: drop them and ask again (up to 3 times).
async function generateAudible(i: number) {
  for (let t = 0; t < 3; t++) {
    if (!(await generate(i))) return false;
    const raw = join(RAW, file(i));
    if (rawPeak(raw) > -30) return true;
    console.log(file(i), "nearly silent, asking again");
    unlinkSync(raw);
  }
  return false;
}

function finish(i: number) {
  const raw = join(RAW, file(i));
  const trim = "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:0.7,afade=t=out:st=0.5:d=0.2";
  const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(ff(["-i", raw, "-af", `${trim},volumedetect`, "-f", "null", "-"]))?.[1] ?? 0);
  ff(["-y", "-i", raw, "-af", `${trim},volume=${(-2 - peak).toFixed(2)}dB`, "-ac", "1", "-b:a", "128k", join(OUT, file(i))]);
}

for (let i = 0; i < ATTACKS.length; i += 4) {
  const batch = ATTACKS.slice(i, i + 4).map((_, j) => i + j);
  const ok = await Promise.all(batch.map(generateAudible));
  batch.forEach((n, j) => { if (ok[j]) { finish(n); console.log("ok", file(n)); } });
}
const sounds = ATTACKS.map(([name], i) => ({ file: file(i), name: `Attack ${i + 1}: ${name}`, group: "Weapons (attack options)", action: "weapon.staff.hit" }))
  .filter((s) => existsSync(join(OUT, s.file)));
writeFileSync(join(OUT, "pack.json"), JSON.stringify({ source: "ElevenLabs", license: "Generated for this game with the ElevenLabs sound-effects API", sounds }, null, 2) + "\n");
console.log(sounds.length, "sounds");
