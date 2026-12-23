import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { makeProp, scatterProps, type PropKind } from "./props";
import { resolveObstaclesGrid } from "./obstacleGrid";
import type { GameState } from "./types";

const S = {} as GameState;

/** Walk a foe of `radius` from `from` toward `to`; true if it gets there. */
function walks(obstacles: GameState["obstacles"], from: { x: number; y: number }, to: { x: number; y: number }, radius = 14) {
  const s = { worldW: 8192, worldH: 8192, obstacles } as unknown as GameState;
  const pos = { ...from };
  for (let i = 0; i < 60 * 10; i++) {
    const dx = to.x - pos.x, dy = to.y - pos.y, d = Math.hypot(dx, dy);
    if (d < 10) return true;
    pos.x += (dx / d) * 90 / 60; pos.y += (dy / d) * 90 / 60;
    resolveObstaclesGrid(pos, radius, s, { id: 1, data: {} } as never);
  }
  return false;
}

describe("desert props", () => {
  test("tall props stop shots, low ones do not", () => {
    const tall: Array<[PropKind, number]> = [["wall", 0], ["wall", 7], ["column", 2], ["obelisk", 0], ["statue", 1], ["pylon", 0]];
    for (const [k, v] of tall) {
      const p = makeProp(S, k, v, false, 1000, 1000);
      assert.ok(p.obstacles.length > 0 && p.obstacles.every((o) => o.tall), `${k} ${v}`);
    }
    for (const k of ["boulders", "pots", "palm", "well", "cart", "baskets", "tent", "drums", "burningbush"] as PropKind[]) {
      assert.ok(makeProp(S, k, 0, false, 1000, 1000).obstacles.every((o) => !o.tall), k);
    }
    // the fallen drum beside a broken column and the lying half of an obelisk are low
    assert.equal(makeProp(S, "column", 0, false, 0, 0).obstacles.filter((o) => o.tall).length, 1);
    assert.equal(makeProp(S, "obelisk", 2, false, 0, 0).obstacles.filter((o) => o.tall).length, 1);
  });

  test("a foe can walk through a pylon's gateway and a wall's doorway", () => {
    for (const flip of [false, true]) {
      for (const [k, v] of [["pylon", 0], ["pylon", 1], ["wall", 4], ["wall", 7]] as Array<[PropKind, number]>) {
        const p = makeProp(S, k, v, flip, 1000, 1000);
        // the opening is centred on the anchor
        assert.ok(walks(p.obstacles, { x: 1000, y: 900 }, { x: 1000, y: 1100 }), `${k} ${v} flip ${flip}`);
      }
    }
    const xs = makeProp(S, "pylon", 0, false, 0, 0).obstacles.map((o) => [o.pos.x - o.r, o.pos.x + o.r]);
    const innerL = Math.max(...xs.filter(([a]) => a < 0).map(([, b]) => b));
    const innerR = Math.min(...xs.filter(([a]) => a > 0).map(([a]) => a));
    assert.ok(innerR - innerL >= 60, `pylon gap ${innerR - innerL}`);
  });

  test("every kind and variant paints, and scattering keeps the start clear", () => {
    const all: Array<[PropKind, number]> = [["wall", 8], ["pylon", 2], ["column", 3], ["obelisk", 3], ["palm", 3], ["well", 2], ["cart", 2], ["papyrus", 2], ["pond", 2], ["drums", 2], ["baskets", 2], ["tent", 2]];
    for (const [k, n] of all) for (let v = 0; v < n; v++) assert.ok(makeProp(S, k, v, v % 2 === 1, 0, 0), `${k} ${v}`);
    assert.equal(makeProp(S, "pond", 0, false, 0, 0).obstacles.length, 0);
    const state = { worldW: 4096, worldH: 4096, player: { pos: { x: 2048, y: 2048 } }, obstacles: [] } as unknown as GameState;
    scatterProps(state);
    const props = state.props!;
    assert.ok(props.length > 100);
    assert.ok(props.some((p) => p.kind === "burningbush"));
    for (const p of props) {
      if (p.kind === "burningbush") continue;
      assert.ok(Math.hypot(p.base.x - 2048, p.base.y - 2048) > 300, p.kind);
    }
  });

  test("houses are solid and tall, ponds and quicksand are flat zones away from the start", () => {
    for (const [k, n] of [["house", 3], ["egyhouse", 3], ["tent", 8], ["pond", 5], ["quicksand", 2]] as Array<[PropKind, number]>) {
      for (let v = 0; v < n; v++) for (const flip of [false, true]) {
        const p = makeProp(S, k, v, flip, 1000, 1000);
        if (k === "house" || k === "egyhouse") assert.ok(p.obstacles.length > 0 && p.obstacles.every((o) => o.tall), `${k} ${v}`);
        if (k === "pond" || k === "quicksand") {
          assert.equal(p.obstacles.length, 0, `${k} ${v}`);
          assert.ok(p.zones.length > 0 && p.zones.every((z) => z.type === (k === "pond" ? "water" : "sand")), `${k} ${v} zones`);
        }
      }
    }
    const state = { worldW: 8192, worldH: 8192, player: { pos: { x: 4096, y: 4096 } }, obstacles: [] } as unknown as GameState;
    scatterProps(state);
    const props = state.props!;
    for (const k of ["quicksand", "house", "egyhouse", "tent"] as PropKind[]) assert.ok(props.some((p) => p.kind === k), k);
    for (const p of props) {
      const d = Math.hypot(p.base.x - 4096, p.base.y - 4096);
      if (p.kind === "quicksand") assert.ok(d > 900, `quicksand ${d}`);
      if (p.kind === "egyhouse") assert.ok(d > 760, `egyhouse ${d}`);
    }
  });
});
