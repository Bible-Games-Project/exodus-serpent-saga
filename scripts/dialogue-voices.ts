// Renders the Moses–Ramses dialogue voices (src/game/pharaohDialogue.ts) with
// ElevenLabs text-to-speech into src/assets/dialogue/<line id>.mp3.
//
//   bun scripts/dialogue-voices.ts [--only id,id] [--force]
//
// Uses ELEVENLABS_API_KEY_2 (the first key ran out of credits), falling back
// to ELEVENLABS_API_KEY. Existing files are skipped unless --force.
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { EXCHANGES, RALLY_LINES, spokenText, type DialogueLine, type Speaker } from "../src/game/pharaohDialogue";

const KEYS = [process.env.ELEVENLABS_API_KEY_2, process.env.ELEVENLABS_API_KEY].filter(Boolean) as string[];
const OUT = join(import.meta.dir, "..", "src", "assets", "dialogue");

// Premade / library voices available to the account.
const VOICES: Record<Speaker, { id: string; settings: Record<string, number | boolean> }> = {
  // "Michael Moody – Grandfatherly and warm": an old, calm, wise voice.
  moses: { id: "PerZoH0r6nxBZXCoIPpv", settings: { stability: 0.55, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true } },
  // "Adam – Dominant, Firm": a commanding, proud king.
  ramses: { id: "pNInz6obpgDQGcFmaJgB", settings: { stability: 0.4, similarity_boost: 0.8, style: 0.45, use_speaker_boost: true } },
};

const args = process.argv.slice(2);
const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(",")) : null;
const force = args.includes("--force");

const lines: DialogueLine[] = [...EXCHANGES.flatMap((e) => e.lines), ...RALLY_LINES];
mkdirSync(OUT, { recursive: true });
let chars = 0;
for (const l of lines) {
  if (only && !only.has(l.id)) continue;
  const file = join(OUT, `${l.id}.mp3`);
  if (existsSync(file) && !force) continue;
  const v = VOICES[l.who];
  const text = spokenText(l.text);
  let ok = false;
  for (const key of KEYS) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${v.id}?output_format=mp3_44100_96`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", voice_settings: v.settings }),
    });
    if (!r.ok) { console.log(l.id, r.status, (await r.text()).slice(0, 200)); continue; }
    await Bun.write(file, await r.arrayBuffer());
    ok = true;
    break;
  }
  if (!ok) throw new Error(`could not render ${l.id}`);
  chars += text.length;
  console.log(l.id, text.length, "chars");
}
console.log(`${chars} characters rendered`);
