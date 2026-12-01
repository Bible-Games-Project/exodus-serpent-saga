import { test } from "node:test";
import assert from "node:assert/strict";
import { pickVariant, soundVariants, SOUND_VARIANTS } from "./soundChoices";

const base = "audio/Library/AttackOptions/attack-04.mp3";

test("the chosen staff hit has the original plus four variations", () => {
  assert.equal(soundVariants(base).length, 5);
  assert.equal(soundVariants(base)[0], base);
});

test("variations never repeat twice in a row and all of them get used", () => {
  let last = "";
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const p = pickVariant(base);
    assert.notEqual(p, last);
    last = p;
    seen.add(p);
  }
  assert.equal(seen.size, 5);
});

test("a sound without variations always plays itself", () => {
  assert.equal(SOUND_VARIANTS["x.mp3"], undefined);
  assert.equal(pickVariant("x.mp3"), "x.mp3");
});
