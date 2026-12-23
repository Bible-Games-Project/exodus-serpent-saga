import { test } from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "./engine";
import { rallyCount, rallyDamage, rallySpeedMul, tickRamsesRally, RALLY_DMG, RALLY_SPEED } from "./ramsesRally";
import type { Entity } from "./types";

function foe(state: ReturnType<typeof createInitialState>, dx: number): Entity {
  const e: Entity = {
    id: state.nextId++, kind: "soldier", team: "enemy",
    pos: { x: state.camera.x + dx, y: state.camera.y }, vel: { x: 0, y: 0 },
    hp: 40, maxHp: 50, radius: 12, facing: 1, animT: 0, born: 0, data: {},
  };
  state.entities.set(e.id, e);
  return e;
}

test("a rally raises damage and speed but never health", () => {
  const state = createInitialState(null);
  state.viewport = { w: 1280, h: 720 };
  const near = foe(state, 100), far = foe(state, 3000);
  state.level = 20;
  const notes: string[] = [];
  tickRamsesRally(state, (t) => notes.push(t));
  assert.equal(rallyCount(state), 2);
  for (const e of [near, far]) {
    assert.equal(e.hp, 40);
    assert.equal(e.maxHp, 50);
  }
  assert.ok(Math.abs(rallyDamage(state, 10, near) - 10 * (1 + 2 * RALLY_DMG)) < 1e-9);
  assert.equal(rallyDamage(state, 10, state.player), 10);
  assert.ok(Math.abs(rallySpeedMul(state) - (1 + 2 * RALLY_SPEED)) < 1e-9);
  assert.equal(notes.length, 1);
  assert.ok(!/tough|health|shield/i.test(notes[0]));
  // Only the foe on screen gets a mark; the wave is spawned once.
  const marks = [...state.entities.values()].filter((e) => e.kind === "rallymark");
  assert.deepEqual(marks.map((m) => m.data?.follow), [near.id]);
  assert.equal([...state.entities.values()].filter((e) => e.kind === "rallywave").length, 1);
  // Nothing happens again until the next rally is due.
  tickRamsesRally(state, (t) => notes.push(t));
  assert.equal(notes.length, 1);
});
