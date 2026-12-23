import type { Entity, GameState } from "./types";
import { snd } from "./audio/gameSound";
import { queueRallyLine } from "./pharaohDialogue";

/**
 * Every RALLY_EVERY player levels Ramses rallies his army (maintainer,
 * 2026-12-22): from then on every foe — those on the map and those still to
 * come — hits a little harder and moves a little faster. A rally never adds
 * health or shield (maintainer, 2026-12-23: only attack and movement speed).
 * Rallies stack. The Test Map never rallies (it sets its own difficulty).
 */
export const RALLY_EVERY = 10;
/** Per rally: +8% damage dealt, +5% speed (additive). */
export const RALLY_DMG = 0.08;
export const RALLY_SPEED = 0.05;
/** How long the war-cry wave lasts (rallyFx.ts draws it). */
export const RALLY_FX_SECONDS = 1.6;
/** How long a foe's "stronger" mark shows, after the wave reaches it. */
export const RALLY_MARK_SECONDS = 1.35;
/** World px per second at which the war cry reaches the foes (delays their marks). */
const RALLY_WAVE_SPEED = 900;
const RALLY_MARK_MAX_DELAY = 0.55;

export const rallyCount = (s: GameState) => s.ramsesRallies ?? 0;
export const rallyDmgMul = (s: GameState) => 1 + RALLY_DMG * rallyCount(s);
export const rallySpeedMul = (s: GameState) => 1 + RALLY_SPEED * rallyCount(s);

/** Rallies the player's level has earned. */
export function ralliesDue(level: number): number {
  return Math.floor(level / RALLY_EVERY);
}

/** Damage from a foe or a foe's projectile is raised by the rallies. */
export function rallyDamage(s: GameState, amount: number, src?: Entity): number {
  if (!src || !rallyCount(s)) return amount;
  const foe = src.team === "enemy" || !!src.data?.enemyOwned;
  return foe ? amount * rallyDmgMul(s) : amount;
}

/**
 * Called every frame: runs any rally the level has earned. Damage and speed are
 * read live from `rallyCount`, so nothing on the foes changes here. A red war
 * cry spreads from Ramses (or the screen centre if he is far away) and every
 * foe on screen shows a "stronger" mark once the wave reaches it.
 */
export function tickRamsesRally(s: GameState, notify: (text: string, color: string) => void): void {
  if (s.testMap) return;
  const due = ralliesDue(s.level);
  if (rallyCount(s) >= due) return;
  s.ramsesRallies = due;
  const vw = (s.viewport?.w ?? 800) / 2 + 40, vh = (s.viewport?.h ?? 600) / 2 + 40;
  const onScreen = (p: { x: number; y: number }) => Math.abs(wrapD(p.x, s.camera.x, s.worldW)) < vw && Math.abs(wrapD(p.y, s.camera.y, s.worldH)) < vh;
  const r = s.ramsesId != null ? s.entities.get(s.ramsesId) : undefined;
  const nearR = !!r && onScreen(r.pos);
  const origin = nearR ? r!.pos : s.camera;
  for (const e of s.entities.values()) {
    if (e.team !== "enemy" || e.kind === "ramses" || e.hp <= 0 || e.data?.sealed || !onScreen(e.pos)) continue;
    const dist = Math.hypot(wrapD(e.pos.x, origin.x, s.worldW), wrapD(e.pos.y, origin.y, s.worldH));
    const delay = Math.min(RALLY_MARK_MAX_DELAY, dist / RALLY_WAVE_SPEED);
    addFx(s, "rallymark", e.pos, RALLY_MARK_SECONDS + delay, { follow: e.id, seed: e.id, delay });
  }
  addFx(s, "rallywave", origin, RALLY_FX_SECONDS, { follow: nearR ? r!.id : undefined, seed: due });
  s.screenShake = Math.max(s.screenShake ?? 0, 6);
  snd(s, "boss.appear");
  notify("Ramses rallies his army! Foes hit harder and move faster", "#ff6a4a");
  queueRallyLine(s, due);
}

function wrapD(a: number, b: number, size: number): number {
  let d = a - b;
  if (d > size / 2) d -= size;
  else if (d < -size / 2) d += size;
  return d;
}

function addFx(s: GameState, kind: string, pos: { x: number; y: number }, ttl: number, data: Record<string, unknown>) {
  const e: Entity = {
    id: s.nextId++,
    pos: { x: pos.x, y: pos.y },
    vel: { x: 0, y: 0 },
    radius: 4,
    hp: 1, maxHp: 1,
    team: "hazard", facing: 1,
    animT: 0, born: s.now,
    ttl,
    kind,
    data: { ...data, dps: 0, maxTtl: ttl },
  };
  s.entities.set(e.id, e);
}
