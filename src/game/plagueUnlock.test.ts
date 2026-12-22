import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { PLAGUES, unlockDeadline, unlockForced } from "./plagues";
import { ralliesDue } from "./ramsesRally";

test("serpent unlocks between levels 3 and 5, leprosy between 6 and 10", () => {
  assert.equal(PLAGUES.serpent.unlockLevel, 3);
  assert.equal(unlockDeadline(PLAGUES.serpent), 5);
  assert.equal(PLAGUES.leprosy.unlockLevel, 6);
  assert.equal(unlockDeadline(PLAGUES.leprosy), 10);
});

test("the unlock card is never forced early and always forced by the deadline", () => {
  const never = () => 0.999;
  assert.equal(unlockForced(PLAGUES.serpent, 2, () => 0), false);
  assert.equal(unlockForced(PLAGUES.serpent, 3, never), false);
  assert.equal(unlockForced(PLAGUES.serpent, 5, never), true);
  assert.equal(unlockForced(PLAGUES.serpent, 7, never), true);
});

test("each level of the window is equally likely", () => {
  // Over levels 6..10 the chance at each step is 1/(levels left): uniform overall.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hits = [0, 0, 0, 0, 0];
  for (let i = 0; i < 20000; i++) {
    for (let lvl = 6; lvl <= 10; lvl++) if (unlockForced(PLAGUES.leprosy, lvl, rnd)) { hits[lvl - 6]++; break; }
  }
  for (const h of hits) assert.ok(Math.abs(h / 20000 - 0.2) < 0.02);
});

test("Ramses rallies every 10 levels", () => {
  assert.equal(ralliesDue(9), 0);
  assert.equal(ralliesDue(10), 1);
  assert.equal(ralliesDue(25), 2);
});
