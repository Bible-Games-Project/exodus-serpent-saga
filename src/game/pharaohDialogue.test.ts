import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DIALOGUE_EVERY, DIALOGUE_FIRST, EXCHANGES, INTRO_AT, INTRO_LINES, RALLY_LINES, queueRallyLine, tickDialogue } from "./pharaohDialogue";
import type { GameState } from "./types";

const fresh = () => ({ survivalSeconds: 0 }) as unknown as GameState;

test("exchanges are queued in story order, one per interval", () => {
  const s = fresh();
  tickDialogue(s);
  assert.equal(s.dialogueQueue, undefined);
  s.survivalSeconds = DIALOGUE_FIRST;
  tickDialogue(s);
  tickDialogue(s);
  assert.deepEqual(s.dialogueQueue!.map((l) => l.id), [...INTRO_LINES, ...EXCHANGES[0].lines].map((l) => l.id));
  s.survivalSeconds = DIALOGUE_FIRST + DIALOGUE_EVERY;
  tickDialogue(s);
  assert.equal(s.dialogueQueue!.at(-1)!.id, EXCHANGES[1].lines.at(-1)!.id);
});

test("the burning-bush intro is queued once, right after the start", () => {
  const s = fresh();
  s.survivalSeconds = INTRO_AT;
  tickDialogue(s);
  tickDialogue(s);
  assert.deepEqual(s.dialogueQueue!.map((l) => l.id), INTRO_LINES.map((l) => l.id));
  assert.ok(s.dialogueQueue!.every((l) => l.intro));
  assert.equal(s.dialogueQueue![0].who, "god");
});

test("a rally shout goes to the front; the Test Map stays quiet", () => {
  const s = fresh();
  s.survivalSeconds = DIALOGUE_FIRST;
  tickDialogue(s);
  queueRallyLine(s, 2);
  assert.equal(s.dialogueQueue![0].id, RALLY_LINES[1].id);
  assert.equal(s.dialogueQueue![0].rally, true);
  const t = { ...fresh(), testMap: {}, survivalSeconds: 999 } as unknown as GameState;
  tickDialogue(t);
  queueRallyLine(t, 1);
  assert.equal(t.dialogueQueue, undefined);
});

test("every line has its voice file", () => {
  for (const l of [...INTRO_LINES, ...EXCHANGES.flatMap((e) => e.lines), ...RALLY_LINES])
    assert.ok(existsSync(join(import.meta.dir, "..", "assets", "dialogue", `${l.id}.mp3`)), l.id);
});
