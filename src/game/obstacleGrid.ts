import type { Entity, GameState, Vec2 } from "./types";

/**
 * Spatial grid over `state.obstacles` so collision only looks at the few
 * obstacles near a position instead of all of them (the map has hundreds of
 * props since 2026-12-22). Rebuilt automatically whenever the obstacle list is
 * replaced or grows. Obstacle circle + mover radius must stay under CELL.
 */
const CELL = 256;
type Obstacle = { pos: Vec2; r: number };
type Grid = { src: Obstacle[]; len: number; cols: number; rows: number; cells: Obstacle[][] };
let cache: Grid | null = null;

function grid(state: GameState): Grid | null {
  const obs = state.obstacles;
  if (!obs || !obs.length) return null;
  if (cache && cache.src === obs && cache.len === obs.length) return cache;
  const cols = Math.ceil(state.worldW / CELL), rows = Math.ceil(state.worldH / CELL);
  const cells: Obstacle[][] = Array.from({ length: cols * rows }, () => []);
  for (const o of obs) {
    const cx = ((Math.floor(o.pos.x / CELL) % cols) + cols) % cols;
    const cy = ((Math.floor(o.pos.y / CELL) % rows) + rows) % rows;
    cells[cy * cols + cx].push(o);
  }
  cache = { src: obs, len: obs.length, cols, rows, cells };
  return cache;
}

/** Fraction of the overlap also applied sideways when no mover is given (projectiles, pickups). */
const SLIDE = 0.55;
/** Frames a mover keeps going round the same way after losing contact. */
const HOLD_FRAMES = 30;

/**
 * Push a circle (pos, radius) out of every obstacle it overlaps. Positions stay
 * wrapped inside the world.
 *
 * With a mover entity, a foe that walks into a prop commits to one side (the
 * way it was already drifting, else by id) and slides round it by as much as
 * it stepped this frame, so it always gets past, even a long wall with its
 * target right behind. That costs two numbers in its data, no pathfinding.
 */
export function resolveObstaclesGrid(pos: Vec2, radius: number, state: GameState, mover?: Entity): void {
  const g = grid(state);
  if (!g) return;
  const W = state.worldW, H = state.worldH;
  const d = mover?.data;
  const x0 = pos.x, y0 = pos.y;
  // pass 1: push out of everything; remember the overall contact normal
  const c1 = pushOut(g, pos, radius, W, H, d ? 0 : SLIDE);
  let moved = c1.moved;
  if (d) {
    const ox = d.obsX as number | undefined, oy = d.obsY as number | undefined;
    let sx = 0, sy = 0;
    if (ox != null && oy != null) {
      sx = x0 - ox; sy = y0 - oy;
      sx -= Math.round(sx / W) * W; sy -= Math.round(sy / H) * H;
    }
    const step = Math.min(40, Math.hypot(sx, sy));
    const nl = Math.hypot(c1.nx, c1.ny);
    if (c1.pen > 0.05 && nl > 1e-6) {
      const tx = -c1.ny / nl, ty = c1.nx / nl;
      let side = (d.obsSide as number) || 0;
      if (!side) {
        const along = sx * tx + sy * ty;
        side = Math.abs(along) > step * 0.15 ? Math.sign(along) : (mover!.id % 2 ? 1 : -1);
      }
      const slide = Math.max(step, c1.pen);
      pos.x += tx * side * slide;
      pos.y += ty * side * slide;
      // pass 2: the slide may have touched a neighbouring circle
      pushOut(g, pos, radius, W, H, 0);
      d.obsSide = side;
      d.obsHold = HOLD_FRAMES;
      moved = true;
    } else if (d.obsSide) {
      const h = ((d.obsHold as number) ?? 0) - 1;
      d.obsHold = h;
      if (h <= 0) d.obsSide = 0;
    }
  }
  if (moved) {
    if (pos.x < 0 || pos.x >= W) pos.x = ((pos.x % W) + W) % W;
    if (pos.y < 0 || pos.y >= H) pos.y = ((pos.y % H) + H) % H;
  }
  if (d) { d.obsX = pos.x; d.obsY = pos.y; }
}

/** Push pos out of the obstacles around it; returns the deepest overlap and the overlap-weighted contact normal. */
function pushOut(g: Grid, pos: Vec2, radius: number, W: number, H: number, slide: number) {
  const gx = Math.floor(pos.x / CELL), gy = Math.floor(pos.y / CELL);
  let moved = false, pen = 0, nx = 0, ny = 0;
  for (let j = -1; j <= 1; j++) {
    const row = (((gy + j) % g.rows) + g.rows) % g.rows;
    for (let i = -1; i <= 1; i++) {
      const cell = g.cells[row * g.cols + ((((gx + i) % g.cols) + g.cols) % g.cols)];
      for (let k = 0; k < cell.length; k++) {
        const o = cell[k];
        let dx = pos.x - o.pos.x, dy = pos.y - o.pos.y;
        dx -= Math.round(dx / W) * W;
        dy -= Math.round(dy / H) * H;
        const min = o.r + radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        moved = true;
        if (d2 <= 0.0001) { pos.x += min; continue; }
        const dist = Math.sqrt(d2);
        const p = min - dist, ux = dx / dist, uy = dy / dist;
        pos.x += ux * p - uy * p * slide;
        pos.y += uy * p + ux * p * slide;
        if (p > pen) pen = p;
        nx += ux * p; ny += uy * p;
      }
    }
  }
  return { moved, pen, nx, ny };
}

/**
 * The tall obstacle (wall, pillar, statue: `tall` on the obstacle) a projectile
 * at `pos` is touching, if any — enemy arrows and spears stop on them.
 */
export function tallObstacleAt(pos: Vec2, radius: number, state: GameState): (Obstacle & { tall?: boolean }) | null {
  const g = grid(state);
  if (!g) return null;
  const W = state.worldW, H = state.worldH;
  const gx = Math.floor(pos.x / CELL), gy = Math.floor(pos.y / CELL);
  for (let j = -1; j <= 1; j++) {
    const row = (((gy + j) % g.rows) + g.rows) % g.rows;
    for (let i = -1; i <= 1; i++) {
      const cell = g.cells[row * g.cols + ((((gx + i) % g.cols) + g.cols) % g.cols)];
      for (let k = 0; k < cell.length; k++) {
        const o = cell[k] as Obstacle & { tall?: boolean };
        if (!o.tall) continue;
        let dx = pos.x - o.pos.x, dy = pos.y - o.pos.y;
        dx -= Math.round(dx / W) * W;
        dy -= Math.round(dy / H) * H;
        const min = o.r + radius;
        if (dx * dx + dy * dy < min * min) return o;
      }
    }
  }
  return null;
}
