// Menu ambience loops and new staff hits, generated with the ElevenLabs
// sound-effects API (2026-11-30, the maintainer asked for sea sound on the
// home screen, tavern sound in the shop and a different staff hit).
//
//   bun scripts/claude-sounds/eleven-ambience.ts
//   bun scripts/build-sound-library.ts
//
// Ambience loops go to public/audio/Ambience (played by audioManager.ts per
// screen); the staff hits to the ElevenStaff library pack (Sound testing).
// After generating, the loops were made seamless with ffmpeg (last 2 s crossfaded
// into the start, loudnorm -24 LUFS) and the sea was mixed down to mono: in
// stereo the surf moved from ear to ear and made the maintainer dizzy.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Falls back to the second key when the first runs out of credits.
const KEYS = [process.env.ELEVENLABS_API_KEY, process.env.ELEVENLABS_API_KEY_2].filter(Boolean) as string[];
let k = 0;
const PUBLIC = join(import.meta.dir, "..", "..", "public", "audio");
const AMB = join(PUBLIC, "Ambience");
const STAFF = join(PUBLIC, "Library", "ElevenStaff");
mkdirSync(AMB, { recursive: true });
mkdirSync(STAFF, { recursive: true });

type Take = { out: string; d: number; loop?: boolean; text: string; name?: string };
const AMBIENCE: Take[] = [
  { out: join(AMB, "sea.mp3"), d: 30, loop: true,
    text: "Calm seaside ambience: gentle ocean waves rolling and washing on a sandy shore, soft distant surf, light breeze, steady and relaxing, no music, no voices, no seagulls" },
  { out: join(AMB, "tavern.mp3"), d: 30, loop: true,
    text: "Cozy ancient tavern ambience: quiet murmur of a small crowd talking softly, occasional clay cups clinking, a crackling fireplace, warm and calm, no music, no clear words" },
];
const HITS: Take[] = [
  { out: join(STAFF, "staff-hit-1.mp3"), d: 0.5, name: "Staff hit: wooden thwack",
    text: "Single short punchy hit of a thick wooden staff striking a soldier, solid wooden thwack with a soft body thump, video game impact, dry, no voice, no music" },
  { out: join(STAFF, "staff-hit-2.mp3"), d: 0.5, name: "Staff hit: deep wooden knock",
    text: "One quick deep wooden knock, a shepherd's staff hitting an enemy, warm low impact, arcade game sound effect, no metal, no voice, no music" },
  { out: join(STAFF, "staff-hit-3.mp3"), d: 0.5, name: "Staff hit: light bonk",
    text: "Short light cartoon bonk of a wooden stick hitting someone, playful and soft, casual video game hit sound, no voice, no music" },
];

async function make(t: Take) {
  if (existsSync(t.out)) return;
  for (let attempt = 0; attempt < 6 && k < KEYS.length; attempt++) {
    const r = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
      method: "POST",
      headers: { "xi-api-key": KEYS[k], "content-type": "application/json" },
      body: JSON.stringify({ text: t.text, duration_seconds: t.d, prompt_influence: 0.5, model_id: "eleven_text_to_sound_v2", ...(t.loop ? { loop: true } : {}) }),
    });
    if (r.ok) { writeFileSync(t.out, Buffer.from(await r.arrayBuffer())); console.log("ok", t.out); return; }
    console.log(t.out, r.status, (await r.text()).slice(0, 200));
    if ((r.status === 401 || r.status === 402) && k + 1 < KEYS.length) { k++; continue; }
    if (r.status !== 429 && r.status < 500) return;
    await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
  }
}

for (const t of [...AMBIENCE, ...HITS]) await make(t);
const sounds = HITS.filter((t) => existsSync(t.out)).map((t) => ({ file: t.out.split("/").pop()!, name: t.name!, group: "Weapons (ElevenLabs)", action: "weapon.staff.hit" }));
writeFileSync(join(STAFF, "pack.json"), JSON.stringify({ source: "ElevenLabs", license: "Generated for this game with the ElevenLabs sound-effects API", sounds }, null, 2) + "\n");
