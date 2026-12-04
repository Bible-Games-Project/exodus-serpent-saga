// Ramses world boss. Sits idle on his throne near spawn until player reaches
// level 10, then activates and pursues Moses. Leap attack only unlocks after
// the player learns the Death of the Firstborn plague.
import type { Entity, GameState, Vec2 } from "./types";
import { snd } from "./audio/gameSound";
import { damagePlayer } from "./bonuses";
import { resolvePlayerDefeat } from "./playerDefeat";
import { offscreenEnemySpawn } from "./enemySpawn";

/**
 * Top-down tilt of the leap landing marker: the target is drawn squashed to
 * this height so it lies on the ground, and the landing hit area is the same
 * ellipse (maintainer, 2026-12-02).
 */
export const LEAP_TILT = 0.68;
/** Normal leap flight time (s); long catch-up leaps fly longer, see leapDuration. */
export const LEAP_AIR = 0.75;
/** Beyond this distance Ramses treats Moses as far away and leaps sooner to catch up. */
const FAR_DIST = 650;
/** Longest single leap; farther than this he lands this far along the way and leaps again. */
const MAX_LEAP = 1400;

/** Shortest offset across the wrapping world edge (the map repeats). */
function wrapD(a: number, b: number, size: number): number {
  return ((a - b + size / 2) % size + size) % size - size / 2;
}
const wrapTo = (v: number, size: number) => ((v % size) + size) % size;

/** Flight time for a leap of this length: 0.75 s up to ~1.35 s for the longest. */
export function leapDuration(len: number): number {
  return LEAP_AIR + Math.max(0, Math.min(0.6, (len - 400) / 1700));
}

export function spawnRamses(state: GameState): void {
  const spawn = offscreenEnemySpawn(state, 72);
  const cx = spawn.x;
  const cy = spawn.y;

  const r: Entity = {
    id: state.nextId++,
    pos: { x: cx, y: cy },
    vel: { x: 0, y: 0 },
    radius: 28,
    hp: 5000, maxHp: 5000,
    team: "enemy",
    facing: -1,
    animT: 0,
    born: state.now,
    kind: "ramses",
    data: {
      category: "human",
      speed: 70,
      contactDmg: 20,
      xp: 0,
      seated: true,
      active: false,
      throneX: cx,
      throneY: cy,
      leapCd: 8,
      leapUnlocked: false,   // unlocks at player level 36
      chariot: false,        // mounts war chariot at player level 50
      spearCd: 0,
      smashR: 110,
      crackT: 0,
      crackSeed: 1,
      leapPhase: "idle",
      leapT: 0,
      leapTarget: { x: cx, y: cy } as Vec2,
      leapFrom: { x: cx, y: cy } as Vec2,
      landRadius: 100,
      landDmg: 45,
      immuneFirstborn: true,
      immuneFire: false,     // Fire from Heaven damages but does not kill Ramses
    },
  };
  state.entities.set(r.id, r);
  state.ramsesId = r.id;
  const thronePos = { x: cx, y: cy - 20 };
  const throne: Entity = {
    id: state.nextId++,
    pos: thronePos,
    vel: { x: 0, y: 0 },
    radius: 0,
    hp: 1, maxHp: 1,
    team: "decor", facing: 1, animT: 0, born: state.now,
    kind: "throne",
    data: {},
  };
  state.entities.set(throne.id, throne);
  state.obstacles?.push({ pos: thronePos, r: 40 });
}

/** Test Map: take Ramses (and his throne) off the map; turning him back on spawns a fresh one. */
export function removeRamses(state: GameState): void {
  state.ramsesPending = false;
  if (state.ramsesId != null) state.entities.delete(state.ramsesId);
  state.ramsesId = undefined;
  for (const [id, e] of state.entities) {
    if (e.kind !== "throne") continue;
    state.entities.delete(id);
    if (state.obstacles) state.obstacles = state.obstacles.filter((o) => o.pos !== e.pos);
  }
}

// Called every frame in engine update.
export function tickRamses(state: GameState, dt: number, helpers: { resolveObstacles: (pos: Vec2, r: number) => void; spawnEnemyProjectile: (owner: Entity, dir: Vec2, kind: string, spd: number, dmg: number, ttl: number) => void }): void {
  const id = state.ramsesId;
  if (id == null) return;
  const r = state.entities.get(id);
  if (!r) return;
  const d = r.data!;
  const p = state.player;
  const W = state.worldW, H = state.worldH;
  const dist2 = (a: Vec2, b: Vec2) => wrapD(a.x, b.x, W) ** 2 + wrapD(a.y, b.y, H) ** 2;
  /** Leap aim: Moses' position expressed next to Ramses (never across the world). */
  const aimAtMoses = (): Vec2 => {
    let ax = wrapD(p.pos.x, r.pos.x, W), ay = wrapD(p.pos.y, r.pos.y, H);
    const len = Math.hypot(ax, ay);
    if (len > MAX_LEAP) { ax *= MAX_LEAP / len; ay *= MAX_LEAP / len; }
    return { x: r.pos.x + ax, y: r.pos.y + ay };
  };

  // Pyramid tomb: Ramses stays down for the revive time, then returns at full HP.
  if (d.downedUntil != null) {
    if (state.now < (d.downedUntil as number)) return;
    d.downedUntil = undefined;
    d.downedAt = undefined;
    r.hp = r.maxHp;
    snd(state, "boss.revive", r.pos);
    d.atkCd = 1.5;
    d.leapCd = 5;
  }

  // Test Map: the chosen phase is forced regardless of Moses' level. The normal
  // game keeps its untouched level-based progression below.
  const tm = state.testMap;
  if (tm) {
    const lvl = tm.ramsesLevel;
    const shouldBeActive = lvl >= 2;
    if (shouldBeActive && !d.active) {
      d.active = true;
      snd(state, "boss.appear"); snd(state, "boss.wake", r.pos);
      d.seated = false;
      d.leapCd = 5;
      d.atkPhase = "idle";
      d.atkT = 0;
      d.atkCd = 1.5;
    }
    d.leapUnlocked = lvl >= 3;
    // Lower levels chosen mid-run: back to his throne / off the chariot.
    if (lvl === 1 && d.active && d.leapPhase !== "airborne") {
      d.active = false;
      d.seated = true;
      d.leapPhase = "idle";
      d.atkPhase = "idle";
      r.pos.x = d.throneX as number;
      r.pos.y = d.throneY as number;
      r.facing = -1;
    }
    if (lvl < 4 && d.chariot) {
      d.chariot = false;
      r.radius = 28;
      d.contactDmg = 20;
    }
    if (lvl >= 4 && !d.chariot) {
      d.chariot = true;
      r.radius = 34;
      d.spearCd = 2;
      d.contactDmg = 32;
    }
  } else {
    // Activation trigger — player reaches level 18: Ramses leaves his throne.
    if (!d.active && state.level >= 18) {
      d.active = true;
      snd(state, "boss.appear"); snd(state, "boss.wake", r.pos);
      d.seated = false;
      d.leapCd = 5;
      d.atkPhase = "idle";
      d.atkT = 0;
      d.atkCd = 1.5;
    }
    // Leap (jumping) attack unlocks at player level 36.
    if (!d.leapUnlocked && state.level >= 36) {
      d.leapUnlocked = true;
    }
    // Chariot unlocks at player level 50 — Ramses mounts a war chariot.
    if (!d.chariot && state.level >= 50) {
      d.chariot = true;
      r.radius = 34;
      d.spearCd = 2;
      d.contactDmg = 32;
    }
  }
  if (!d.active) {
    return;
  }


  const phase = d.leapPhase as string;
  const chariot = !!d.chariot;

  // ---- Ground smash ----
  // Wind-up (staff raised overhead) → smash into the ground (damage in a radius
  // at that instant, cracks + dust + screen shake) → recover, then a cooldown.
  // He stands still for the whole attack so it is readable.
  const atk = (d.atkPhase as string) ?? "idle";
  const MELEE_RANGE = r.radius + p.radius + 34;
  const SMASH_R = (d.smashR as number) ?? 110;
  // Ground cracks/dust linger briefly after the impact, then vanish.
  if ((d.crackT as number) > 0) d.crackT = (d.crackT as number) - dt;
  if (phase === "idle" && atk !== "idle") {
    d.atkT = ((d.atkT as number) ?? 0) - dt;
    if ((d.atkT as number) <= 0) {
      if (atk === "windup") {
        // The staff drives down (drawn over these 0.12 s); nothing hurts yet.
        d.atkPhase = "smash";
        d.atkT = 0.12;
      } else if (atk === "smash") {
        // Staff hits the ground: damage, cracks, sound and shake happen only
        // now, not while it is still overhead (maintainer, 2026-12-02).
        d.atkPhase = "recover";
        d.atkT = 0.45;
        d.crackT = 0.55;
        d.crackSeed = 1 + Math.random() * 999;
        snd(state, "boss.smash", r.pos);
        if (dist2(r.pos, p.pos) < SMASH_R * SMASH_R && !isInvuln(state)) {
          damagePlayer(state, 38, false, r);
          state.damageImpactKind = "ramses";
          resolvePlayerDefeat(state);
        }
        state.screenShake = Math.max(state.screenShake ?? 0, 11);
      } else {
        d.atkPhase = "idle";
        d.atkCd = 1.8 + Math.random() * 0.9;
      }
    }
    return;
  }

  if (phase === "idle") {
    const dx = wrapD(p.pos.x, r.pos.x, W);
    const dy = wrapD(p.pos.y, r.pos.y, H);
    const dd = Math.hypot(dx, dy) || 1;
    r.facing = dx > 0 ? 1 : -1;

    // Start a strike when close enough and off cooldown; otherwise chase.
    const cdA = ((d.atkCd as number) ?? 0) - dt;
    d.atkCd = cdA;
    if (!chariot && dd < MELEE_RANGE && cdA <= 0) {
      d.atkPhase = "windup";
      d.atkT = 0.55;
      return;
    }

    // Chase Moses. Faster and heavier when mounted on the chariot.
    const spd = chariot ? 140 : 70;
    if (dd > MELEE_RANGE * 0.8 || chariot) {
      r.pos.x += (dx / dd) * spd * dt;
      r.pos.y += (dy / dd) * spd * dt;
      helpers.resolveObstacles(r.pos, r.radius);
      r.pos.x = wrapTo(r.pos.x, W); r.pos.y = wrapTo(r.pos.y, H);
    }

    // Contact damage
    if (dist2(r.pos, p.pos) < (r.radius + p.radius) ** 2 && !isInvuln(state)) {
      damagePlayer(state, (chariot ? 45 : 30) * dt, false, r);
      state.damageImpactKind = "ramses";
      resolvePlayerDefeat(state);
    }

    // Chariot: throw flaming spears at Moses.
    if (chariot) {
      const scd = ((d.spearCd as number) ?? 2) - dt;
      if (scd <= 0 && dd < 520) {
        helpers.spawnEnemyProjectile(r, { x: dx / dd, y: dy / dd }, "flamingspear", 340, 22, 1.6);
        d.spearCd = 2.4 + Math.random() * 0.9;
      } else {
        d.spearCd = scd;
      }
    }

    if (d.leapUnlocked) {
      // Far from Moses he doesn't trudge after him: the leap comes much sooner
      // so he keeps hunting him by jumping (maintainer, 2026-12-02).
      const far = dd > FAR_DIST;
      let cd = ((d.leapCd as number) ?? 0) - dt;
      if (far) cd = Math.min(cd, 1.2);
      if (cd <= 0) {
        d.leapPhase = "telegraph";
        d.leapT = 0.9;
        d.leapTarget = aimAtMoses();
        d.leapFrom = { x: r.pos.x, y: r.pos.y };
      } else {
        d.leapCd = cd;
      }
    }
  } else if (phase === "telegraph") {

    d.leapT = ((d.leapT as number) ?? 0) - dt;
    const tp = d.leapTarget as Vec2;
    if ((d.leapT as number) > 0.45) {
      const aim = aimAtMoses();
      tp.x = tp.x * 0.75 + aim.x * 0.25;
      tp.y = tp.y * 0.75 + aim.y * 0.25;
    }
    if ((d.leapT as number) <= 0) {
      d.leapPhase = "airborne";
      d.leapDur = leapDuration(Math.hypot(tp.x - r.pos.x, tp.y - r.pos.y));
      d.leapT = d.leapDur;
      snd(state, "boss.leap", r.pos);
      d.leapFrom = { x: r.pos.x, y: r.pos.y };
    }
  } else if (phase === "airborne") {
    d.leapT = ((d.leapT as number) ?? 0) - dt;
    const total = (d.leapDur as number) ?? LEAP_AIR;
    const t = 1 - Math.max(0, Math.min(1, (d.leapT as number) / total));
    const from = d.leapFrom as Vec2;
    const to = d.leapTarget as Vec2;
    r.pos.x = from.x + (to.x - from.x) * t;
    r.pos.y = from.y + (to.y - from.y) * t;
    if ((d.leapT as number) <= 0) {
      d.leapPhase = "land";
      d.leapT = 0.4;
      r.pos.x = wrapTo(to.x, W); r.pos.y = wrapTo(to.y, H);
      to.x = r.pos.x; to.y = r.pos.y;
      snd(state, "boss.land", r.pos);
      const R = d.landRadius as number;
      // Hit area = the tilted marker the player saw (an ellipse on the ground).
      const lx = wrapD(p.pos.x, r.pos.x, W) / R, ly = wrapD(p.pos.y, r.pos.y, H) / (R * LEAP_TILT);
      if (lx * lx + ly * ly < 1 && !isInvuln(state)) {
        damagePlayer(state, (d.landDmg as number), false, r);
        state.damageImpactKind = "ramses";
        resolvePlayerDefeat(state);
      }
      state.screenShake = Math.max(state.screenShake ?? 0, 16);
    }
  } else if (phase === "land") {
    d.leapT = ((d.leapT as number) ?? 0) - dt;
    if ((d.leapT as number) <= 0) {
      d.leapPhase = "idle";
      d.leapCd = 7 + Math.random() * 3;
      d.leapDur = LEAP_AIR;
    }
  }
}

function isInvuln(state: GameState): boolean {
  return state.now < (state.invulnUntil ?? 0);
}

// Returns true when Ramses is currently untouchable by player attacks.
export function ramsesImmune(e: Entity): boolean {
  return !!(e.data && e.data.seated);
}

