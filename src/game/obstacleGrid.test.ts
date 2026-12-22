import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { resolveObstaclesGrid, tallObstacleAt } from "./obstacleGrid";
import type { GameState } from "./types";

const world = (obstacles: Array<{ pos: { x: number; y: number }; r: number; tall?: boolean }>) =>
  ({ worldW: 8192, worldH: 8192, obstacles } as unknown as GameState);

/** A foe walking straight at its target, as enemies do, until it arrives or gives up. */
function chase(s: GameState, from: { x: number; y: number }, to: { x: number; y: number }, radius = 14) {
  const pos = { ...from };
  const mover = { id: 7, data: {} } as never;
  for (let i = 0; i < 60 * 20; i++) {
    const dx = to.x - pos.x, dy = to.y - pos.y, d = Math.hypot(dx, dy);
    if (d < 10) return i;
    pos.x += (dx / d) * 90 / 60; pos.y += (dy / d) * 90 / 60;
    resolveObstaclesGrid(pos, radius, s, mover);
  }
  return -1;
}

describe("obstacle collision", () => {
  test("pushes a circle out of an obstacle", () => {
    const s = world([{ pos: { x: 500, y: 500 }, r: 30 }]);
    const p = { x: 510, y: 500 };
    resolveObstaclesGrid(p, 10, s);
    assert.ok(Math.hypot(p.x - 500, p.y - 500) >= 39.9);
  });

  test("a foe heading straight into a boulder slides around it", () => {
    const s = world([{ pos: { x: 1000, y: 1000 }, r: 30 }]);
    assert.ok(chase(s, { x: 1000, y: 800 }, { x: 1000, y: 1200 }) > 0);
  });

  test("a foe gets past a wall of circles", () => {
    const s = world([0, 1, 2, 3].map((k) => ({ pos: { x: 940 + k * 40, y: 1000 }, r: 26 })));
    assert.ok(chase(s, { x: 1000, y: 850 }, { x: 1000, y: 1150 }) > 0);
  });

  test("a long wall with the target right behind it", () => {
    const s = world([0, 1, 2, 3, 4, 5].map((k) => ({ pos: { x: 900 + k * 40, y: 1000 }, r: 26 })));
    assert.ok(chase(s, { x: 1010, y: 940 }, { x: 1010, y: 1040 }) > 0);
    assert.ok(chase(s, { x: 1010, y: 1060 }, { x: 1010, y: 960 }) > 0);
  });

  test("works across the world seam", () => {
    const s = world([{ pos: { x: 8180, y: 4000 }, r: 30 }]);
    const p = { x: 5, y: 4000 };
    resolveObstaclesGrid(p, 10, s);
    assert.ok(p.x >= 8180 + 40 - 8192 - 0.01);
  });
});

describe("projectiles and tall props", () => {
  test("only tall obstacles stop shots, also across the world seam", () => {
    const s = world([{ pos: { x: 500, y: 500 }, r: 13, tall: true }, { pos: { x: 900, y: 500 }, r: 20 }, { pos: { x: 8190, y: 40 }, r: 13, tall: true }]);
    assert.ok(tallObstacleAt({ x: 510, y: 505 }, 2, s));
    assert.equal(tallObstacleAt({ x: 540, y: 500 }, 2, s), null);
    assert.equal(tallObstacleAt({ x: 900, y: 500 }, 2, s), null, "a boulder lets the arrow fly over");
    assert.ok(tallObstacleAt({ x: 4, y: 40 }, 2, s));
  });
});
