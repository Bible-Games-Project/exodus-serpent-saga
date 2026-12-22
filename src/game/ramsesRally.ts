import type { Entity, GameState } from "./types";
import { snd } from "./audio/gameSound";
import { queueRallyLine } from "./pharaohDialogue";

/**
 * Every RALLY_EVERY player levels Ramses rallies his army (maintainer,
 * 2026-12-22): from then on every foe — those on the map and those still to
 * come — is a little tougher, hits a little harder and moves a little faster.
 * Rallies stack. The Test Map never rallies (it sets its own difficulty).
 */
export const RALLY_EVERY = 10;
/** Per rally: +8% HP, +8% damage dealt, +5% speed (additive). */
export const RALLY_HP = 0.08;
export const RALLY_DMG = 0.08;
export const RALLY_SPEED = 0.05;
export const RALLY_FX_SECONDS = 1.6;

export const rallyCount = (s: GameState) => s.ramsesRallies ?? 0;
export const rallyHpMul = (s: GameState) => 1 + RALLY_HP * rallyCount(s);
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

/** A freshly spawned foe gets the current rally HP. */
export function applyRallyToNewEnemy(s: GameState, e: Entity): void {
  const k = rallyHpMul(s);
  if (k === 1 || e.kind === "ramses") return;
  e.maxHp *= k;
  e.hp *= k;
}

/**
 * Called every frame: runs any rally the level has earned. Foes already on the
 * map get the extra HP too; a red war cry spreads from Ramses (or the screen
 * centre if he is far away) and every foe on screen shows red chevrons.
 */
export function tickRamsesRally(s: GameState, notify: (text: string, color: string) => void): void {
  if (s.testMap) return;
  const due = ralliesDue(s.level);
  if (rallyCount(s) >= due) return;
  const before = rallyHpMul(s);
  s.ramsesRallies = due;
  const ratio = rallyHpMul(s) / before;
  const vw = (s.viewport?.w ?? 800) / 2 + 40, vh = (s.viewport?.h ?? 600) / 2 + 40;
  for (const e of s.entities.values()) {
    if (e.team !== "enemy" || e.kind === "ramses" || e.hp <= 0 || e.data?.sealed) continue;
    e.maxHp *= ratio;
    e.hp *= ratio;
    if (Math.abs(wrapD(e.pos.x, s.camera.x, s.worldW)) < vw && Math.abs(wrapD(e.pos.y, s.camera.y, s.worldH)) < vh) addFx(s, "rallymark", e.pos, { follow: e.id, seed: e.id });
  }
  const r = s.ramsesId != null ? s.entities.get(s.ramsesId) : undefined;
  const nearR = r && Math.abs(wrapD(r.pos.x, s.camera.x, s.worldW)) < vw && Math.abs(wrapD(r.pos.y, s.camera.y, s.worldH)) < vh;
  addFx(s, "rallywave", nearR ? r!.pos : s.camera, { follow: nearR ? r!.id : undefined });
  s.screenShake = Math.max(s.screenShake ?? 0, 6);
  snd(s, "boss.appear");
  notify("Ramses rallies his army! Foes grow stronger and faster", "#ff6a4a");
  queueRallyLine(s, due);
}

function wrapD(a: number, b: number, size: number): number {
  let d = a - b;
  if (d > size / 2) d -= size;
  else if (d < -size / 2) d += size;
  return d;
}

function addFx(s: GameState, kind: string, pos: { x: number; y: number }, data: Record<string, unknown>) {
  const e: Entity = {
    id: s.nextId++,
    pos: { x: pos.x, y: pos.y },
    vel: { x: 0, y: 0 },
    radius: 4,
    hp: 1, maxHp: 1,
    team: "hazard", facing: 1,
    animT: 0, born: s.now,
    ttl: RALLY_FX_SECONDS,
    kind,
    data: { ...data, dps: 0, maxTtl: RALLY_FX_SECONDS },
  };
  s.entities.set(e.id, e);
}
