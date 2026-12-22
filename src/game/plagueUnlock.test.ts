import { test, expect } from "bun:test";
import { PLAGUES, unlockDeadline, unlockForced } from "./plagues";
import { ralliesDue } from "./ramsesRally";

test("serpent unlocks between levels 3 and 5, leprosy between 6 and 10", () => {
  expect(PLAGUES.serpent.unlockLevel).toBe(3);
  expect(unlockDeadline(PLAGUES.serpent)).toBe(5);
  expect(PLAGUES.leprosy.unlockLevel).toBe(6);
  expect(unlockDeadline(PLAGUES.leprosy)).toBe(10);
});

test("the unlock card is never forced early and always forced by the deadline", () => {
  const never = () => 0.999;
  expect(unlockForced(PLAGUES.serpent, 2, () => 0)).toBe(false);
  expect(unlockForced(PLAGUES.serpent, 3, never)).toBe(false);
  expect(unlockForced(PLAGUES.serpent, 5, never)).toBe(true);
  expect(unlockForced(PLAGUES.serpent, 7, never)).toBe(true);
});

test("each level of the window is equally likely", () => {
  // Over levels 6..10 the chance at each step is 1/(levels left): uniform overall.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hits = [0, 0, 0, 0, 0];
  for (let i = 0; i < 20000; i++) {
    for (let lvl = 6; lvl <= 10; lvl++) if (unlockForced(PLAGUES.leprosy, lvl, rnd)) { hits[lvl - 6]++; break; }
  }
  for (const h of hits) expect(Math.abs(h / 20000 - 0.2)).toBeLessThan(0.02);
});

test("Ramses rallies every 10 levels", () => {
  expect(ralliesDue(9)).toBe(0);
  expect(ralliesDue(10)).toBe(1);
  expect(ralliesDue(25)).toBe(2);
});
