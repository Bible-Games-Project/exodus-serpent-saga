import { test } from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "./engine";
import { spawnRamses, removeRamses, tickRamses } from "./ramses";

const helpers = { resolveObstacles: () => {}, spawnEnemyProjectile: () => {} };

function arena() {
  const state = createInitialState(null);
  state.viewport = { w: 1280, h: 720 };
  if (state.ramsesId != null) removeRamses(state);
  spawnRamses(state);
  const r = state.entities.get(state.ramsesId!)!;
  return { state, r, d: r.data! };
}

test("a seated Ramses rises when Moses comes close and sits again once he leaves", () => {
  const { state, r, d } = arena();
  const tx = d.throneX as number, ty = d.throneY as number;
  state.player.pos = { x: tx, y: ty + 600 };
  tickRamses(state, 1 / 60, helpers);
  assert.equal(d.seated, true);
  state.player.pos = { x: tx, y: ty + 150 };
  tickRamses(state, 1 / 60, helpers);
  assert.equal(d.seated, false);
  assert.equal(d.guard, true);
  assert.equal(d.active, false);
  // Moses walks away: Ramses goes back and sits down.
  state.player.pos = { x: tx, y: ty + 900 };
  for (let i = 0; i < 60 * 12 && !d.seated; i++) { state.now += 1 / 60; tickRamses(state, 1 / 60, helpers); }
  assert.equal(d.seated, true);
  assert.equal(r.pos.x, tx);
  assert.equal(r.pos.y, ty);
  // ...and stays seated for a moment even if Moses comes straight back.
  state.player.pos = { x: tx, y: ty + 150 };
  tickRamses(state, 1 / 60, helpers);
  assert.equal(d.seated, true);
});

test("the palace adds tall colliders and is removed with Ramses", () => {
  const { state } = arena();
  const palace = state.palace!;
  assert.ok(palace);
  assert.ok(palace.obstacles.length > 10);
  assert.ok(palace.obstacles.some((o) => o.tall));
  for (const o of palace.obstacles) assert.ok(state.obstacles!.includes(o));
  // The front is open: nothing blocks the carpet in front of the throne.
  const blocked = state.obstacles!.some((o) => Math.hypot(o.pos.x - palace.x, o.pos.y - (palace.y + 100)) < o.r + 14);
  assert.equal(blocked, false);
  removeRamses(state);
  assert.equal(state.palace, undefined);
  for (const o of palace.obstacles) assert.ok(!state.obstacles!.includes(o));
});
