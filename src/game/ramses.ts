// Ramses world boss. Sits idle on his throne near spawn until player reaches
// level 10, then activates and pursues Moses. Leap attack only unlocks after
// the player learns the Death of the Firstborn plague.
import type { Entity, GameState, Vec2 } from "./types";
import { snd } from "./audio/gameSound";
import { clearPropsNear } from "./props";
import { damagePlayer } from "./bonuses";
import { resolvePlayerDefeat } from "./playerDefeat";
import { offscreenEnemySpawn } from "./enemySpawn";
import { weaponMuzzle } from "./muzzles";
import { RAMSES_CAST_WINDUP as CAST_WINDUP, RAMSES_CHARGE_REAR as CHARGE_REAR, RAMSES_HORSE_GALLOP_RAD_PER_PX, RAMSES_HORSE_WALK_RAD_PER_PX } from "./ramsesHorseArt";
import { spawnRamsesMorph } from "./ramsesMorphFx";
import { buildRamsesPalace, removeRamsesPalace } from "./ramsesPalace";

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

// ---- Phase 4: Ramses on horseback (maintainer, 2026-12-04: replaces the chariot) ----
/** Hit area of the horse around Ramses' ground point (ellipse half-widths, world px). */
const HORSE_HALF_W = 80, HORSE_HALF_H = 26;
/** Spell (after CAST_WINDUP): a fan of fire orbs thrown from the staff's crook. */
const ORB_SPEED = 250, ORB_DMG = 18, ORB_TTL = 3, ORB_SPREAD = 0.24;
/** Charge: the horse rears (CHARGE_REAR, warning), then gallops straight through where Moses was. */
const CHARGE_DASH = 0.8, CHARGE_SPEED = 520;
/** Ram: the horse knocks Moses away when it touches him. */
const RAM_DMG = 24, CHARGE_RAM_DMG = 40, RAM_PUSH = 700, CHARGE_RAM_PUSH = 800, RAM_CD = 0.9, RAM_HOLD = 0.7;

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
  // The palace hall reaches ~280 px around the throne: place it fully off screen.
  const spawn = offscreenEnemySpawn(state, 290);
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
      mounted: false,        // rides his horse from player level 50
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
  clearPropsNear(state, thronePos, 150);
  state.obstacles?.push({ pos: thronePos, r: 40 });
  buildRamsesPalace(state, cx, cy);
}

/** Test Map: take Ramses (and his throne) off the map; turning him back on spawns a fresh one. */
export function removeRamses(state: GameState): void {
  state.ramsesPending = false;
  if (state.ramsesId != null) state.entities.delete(state.ramsesId);
  state.ramsesId = undefined;
  removeRamsesPalace(state);
  for (const [id, e] of state.entities) {
    if (e.kind !== "throne") continue;
    state.entities.delete(id);
    if (state.obstacles) state.obstacles = state.obstacles.filter((o) => o.pos !== e.pos);
  }
}

// Called every frame in engine update.
export function tickRamses(state: GameState, dt: number, helpers: { resolveObstacles: (pos: Vec2, r: number, mover?: Entity) => void; spawnEnemyProjectile: (owner: Entity, dir: Vec2, kind: string, spd: number, dmg: number, ttl: number) => void }): void {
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
    spawnRamsesMorph(state, r, "morph");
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
      if (d.seated) spawnRamsesMorph(state, r, "morph");
      d.seated = false;
      d.guard = false;
      d.leapCd = 5;
      d.atkPhase = "idle";
      d.atkT = 0;
      d.atkCd = 1.5;
    }
    d.leapUnlocked = lvl >= 3;
    // Lower levels chosen mid-run: back to his throne / off the horse.
    if (lvl === 1 && d.active && d.leapPhase !== "airborne") {
      d.active = false;
      d.seated = true;
      d.guard = false;
      d.guardReturn = false;
      d.leapPhase = "idle";
      d.atkPhase = "idle";
      r.pos.x = d.throneX as number;
      r.pos.y = d.throneY as number;
      r.facing = -1;
    }
    if (lvl < 4 && d.mounted) { dismount(r); spawnRamsesMorph(state, r, "morph"); }
    if (lvl >= 4 && !d.mounted) { mount(r); spawnRamsesMorph(state, r, "morph"); }
  } else {
    // Activation trigger — player reaches level 18: Ramses leaves his throne.
    if (!d.active && state.level >= 18) {
      d.active = true;
      snd(state, "boss.appear"); snd(state, "boss.wake", r.pos);
      if (d.seated) spawnRamsesMorph(state, r, "morph");
      d.seated = false;
      d.guard = false;
      d.leapCd = 5;
      d.atkPhase = "idle";
      d.atkT = 0;
      d.atkCd = 1.5;
    }
    // Leap (jumping) attack unlocks at player level 36.
    if (!d.leapUnlocked && state.level >= 36) {
      d.leapUnlocked = true;
    }
    // Player level 50: Ramses rides his horse.
    if (!d.mounted && state.level >= 50) { mount(r); spawnRamsesMorph(state, r, "morph"); }
  }
  // Before he takes the field he guards his throne: Moses walking up to it
  // makes him rise and fight on foot until Moses leaves, then he sits again.
  if (!d.active && !throneGuard(state, r, dt, helpers)) {
    return;
  }
  const guardMul = d.active ? 1 : GUARD_DMG_MUL;


  const phase = d.leapPhase as string;
  const mounted = !!d.mounted;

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
          damagePlayer(state, 38 * guardMul, false, r);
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
    if (mounted) {
      tickMounted(state, r, dt, dx, dy, dd, helpers);
      if (d.chargePhase !== "idle" || (d.castT as number) > 0) return;
    }
    if (!mounted && dd < MELEE_RANGE && cdA <= 0) {
      d.atkPhase = "windup";
      d.atkT = 0.55;
      return;
    }

    // Chase Moses (on horseback tickMounted moves him).
    const spd = 70;
    if (!mounted && dd > MELEE_RANGE * 0.8) {
      r.pos.x += (dx / dd) * spd * dt;
      r.pos.y += (dy / dd) * spd * dt;
      helpers.resolveObstacles(r.pos, r.radius, r);
      r.pos.x = wrapTo(r.pos.x, W); r.pos.y = wrapTo(r.pos.y, H);
    }

    // Contact damage (on foot; the horse rams instead, see tickMounted)
    if (!mounted && dist2(r.pos, p.pos) < (r.radius + p.radius) ** 2 && !isInvuln(state)) {
      damagePlayer(state, 30 * dt * guardMul, false, r);
      state.damageImpactKind = "ramses";
      resolvePlayerDefeat(state);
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

/**
 * Throne guard (2026-12-23: a seated Ramses defends himself when Moses comes
 * close). Before Ramses takes the field, Moses coming within GUARD_WAKE of
 * the throne makes him rise (same flash as his later awakening); he then
 * fights with his normal on-foot staff smash, at GUARD_DMG_MUL damage. Once
 * Moses is GUARD_LEASH away he walks back (GUARD_WALK px/s; after
 * GUARD_RETURN_MAX seconds he reappears on the throne in a flash) and sits
 * down again (healed by the throne lock in engine.ts), staying seated at
 * least GUARD_REST seconds. Returns true while the on-foot combat code should
 * run this frame.
 */
const GUARD_WAKE = 240, GUARD_LEASH = 470, GUARD_REST = 2, GUARD_WALK = 80, GUARD_RETURN_MAX = 8;
const GUARD_DMG_MUL = 0.7;
function throneGuard(
  state: GameState, r: Entity, dt: number,
  helpers: { resolveObstacles: (pos: Vec2, r: number, mover?: Entity) => void },
): boolean {
  const d = r.data!;
  if (d.downedUntil != null || d.mounted) return false;
  const W = state.worldW, H = state.worldH;
  const tx = d.throneX as number, ty = d.throneY as number;
  const mosesD = Math.hypot(wrapD(state.player.pos.x, tx, W), wrapD(state.player.pos.y, ty, H));
  if (d.seated) {
    if (mosesD < GUARD_WAKE && state.now >= ((d.guardRestUntil as number) ?? 0) && state.player.hp > 0) {
      d.seated = false;
      d.guard = true;
      d.guardReturn = false;
      d.atkPhase = "idle";
      d.atkT = 0;
      d.atkCd = 0.9; // a moment to see him stand before the first blow
      d.leapPhase = "idle";
      snd(state, "boss.wake", r.pos);
      spawnRamsesMorph(state, r, "morph");
    }
    return false;
  }
  if (!d.guard) return false;
  if (mosesD > GUARD_LEASH) {
    if (!d.guardReturn) d.guardReturnAt = state.now;
    d.guardReturn = true;
  } else if (mosesD < GUARD_WAKE) d.guardReturn = false;
  // A blow already under way finishes first.
  if (!d.guardReturn || ((d.atkPhase as string) ?? "idle") !== "idle") return true;
  const dx = wrapD(tx, r.pos.x, W), dy = wrapD(ty, r.pos.y, H);
  const dd = Math.hypot(dx, dy);
  // Walls in the way (e.g. lured behind the palace): after a while he simply
  // reappears on his throne in a flash instead of pushing into them forever.
  const stuck = state.now - ((d.guardReturnAt as number) ?? state.now) > GUARD_RETURN_MAX;
  if (dd < 4 || stuck) {
    d.seated = true;
    d.guard = false;
    d.guardReturn = false;
    d.guardRestUntil = state.now + GUARD_REST;
    r.pos.x = tx; r.pos.y = ty;
    r.facing = -1;
    spawnRamsesMorph(state, r, "morph");
    return false;
  }
  const step = Math.min(dd, GUARD_WALK * dt);
  r.pos.x += (dx / dd) * step;
  r.pos.y += (dy / dd) * step;
  r.facing = dx > 0 ? 1 : -1;
  // The last stretch onto the dais ignores the throne's own collider.
  if (dd > 90) helpers.resolveObstacles(r.pos, r.radius, r);
  r.pos.x = wrapTo(r.pos.x, W); r.pos.y = wrapTo(r.pos.y, H);
  return false;
}

function mount(r: Entity): void {
  const d = r.data!;
  d.mounted = true;
  r.radius = 40;
  d.contactDmg = 32;
  d.castCd = 2;
  d.castT = 0;
  d.chargeCd = 4;
  d.chargePhase = "idle";
  d.ramCd = 0;
}

function dismount(r: Entity): void {
  const d = r.data!;
  d.mounted = false;
  r.radius = 28;
  d.contactDmg = 20;
  d.chargePhase = "idle";
  d.castT = 0;
}

/**
 * Ramses on horseback, while no leap is under way: he rides after Moses (a
 * walk when close, a gallop when far), stops to cast fire orbs from his staff,
 * now and then rears and charges straight at him, and the horse rams Moses
 * away whenever it touches him.
 */
function tickMounted(
  state: GameState, r: Entity, dt: number, dx: number, dy: number, dd: number,
  helpers: { resolveObstacles: (pos: Vec2, r: number, mover?: Entity) => void; spawnEnemyProjectile: (owner: Entity, dir: Vec2, kind: string, spd: number, dmg: number, ttl: number) => void },
): void {
  const d = r.data!;
  const p = state.player;
  const W = state.worldW, H = state.worldH;
  let vx = 0, vy = 0, gallop = false;
  const charge = (d.chargePhase as string) ?? "idle";
  d.ramCd = Math.max(0, ((d.ramCd as number) ?? 0) - dt);

  if (charge === "rear") {
    d.chargeT = (d.chargeT as number) - dt;
    if ((d.chargeT as number) <= 0) {
      d.chargePhase = "dash";
      d.chargeT = CHARGE_DASH;
      d.chargeDir = { x: dx / dd, y: dy / dd };
      snd(state, "boss.leap", r.pos);
    }
  } else if (charge === "dash") {
    const dir = d.chargeDir as Vec2;
    vx = dir.x * CHARGE_SPEED; vy = dir.y * CHARGE_SPEED; gallop = true;
    r.facing = dir.x > 0 ? 1 : -1;
    d.chargeT = (d.chargeT as number) - dt;
    if ((d.chargeT as number) <= 0) {
      d.chargePhase = "idle";
      d.chargeCd = 5 + Math.random() * 2.5;
    }
  } else if ((d.castT as number) > 0) {
    // Staff drawn back, light gathering at the crook: he holds still.
    d.castT = (d.castT as number) - dt;
    if ((d.castT as number) <= 0) {
      d.castT = 0;
      d.castAt = state.now;
      d.castCd = 3 + Math.random() * 1.5;
      castOrbs(state, r, helpers);
    }
  } else {
    d.castCd = ((d.castCd as number) ?? 0) - dt;
    d.chargeCd = ((d.chargeCd as number) ?? 0) - dt;
    if ((d.chargeCd as number) <= 0 && dd > 160 && dd < 620) {
      d.chargePhase = "rear";
      d.chargeT = CHARGE_REAR;
      snd(state, "boss.wake", r.pos);
    } else if ((d.castCd as number) <= 0 && dd < 720) {
      d.castT = CAST_WINDUP;
    } else if (dd > HORSE_HALF_W * 0.6 && state.now - ((d.ramAt as number) ?? -9) > RAM_HOLD) {
      // (After a ram the horse stops for a moment, so Moses lands clear of it.)
      gallop = dd > 330;
      const spd = gallop ? 150 : 85;
      vx = (dx / dd) * spd; vy = (dy / dd) * spd;
    }
  }

  if (vx || vy) {
    const x0 = r.pos.x, y0 = r.pos.y;
    r.pos.x += vx * dt; r.pos.y += vy * dt;
    helpers.resolveObstacles(r.pos, r.radius, r);
    r.pos.x = wrapTo(r.pos.x, W); r.pos.y = wrapTo(r.pos.y, H);
    const moved = Math.hypot(wrapD(r.pos.x, x0, W), wrapD(r.pos.y, y0, H));
    d.stride = ((d.stride as number) ?? 0) + moved * (gallop ? RAMSES_HORSE_GALLOP_RAD_PER_PX : RAMSES_HORSE_WALK_RAD_PER_PX);
  }
  d.moving = !!(vx || vy);
  d.gallop = gallop;

  // Ram: the horse knocks Moses away (harder during a charge).
  const ex = wrapD(p.pos.x, r.pos.x, W), ey = wrapD(p.pos.y, r.pos.y, H);
  const inHorse = (ex / (HORSE_HALF_W + p.radius)) ** 2 + (ey / (HORSE_HALF_H + p.radius)) ** 2 < 1;
  if (inHorse && (d.ramCd as number) <= 0) {
    const dashing = d.chargePhase === "dash";
    const len = Math.hypot(ex, ey);
    // Right under the horse (e.g. after a leap landed on him): thrown out ahead of it.
    let nx = len > 6 ? ex / len : (r.facing === -1 ? -1 : 1), ny = len > 6 ? ey / len : 0;
    if (dashing) {
      // Thrown forward along the charge and out to the side he stands on.
      const dir = d.chargeDir as Vec2;
      nx = dir.x * 0.7 + nx * 0.5; ny = dir.y * 0.7 + ny * 0.5;
      const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
    }
    const push = dashing ? CHARGE_RAM_PUSH : RAM_PUSH;
    state.playerShove = { x: nx * push, y: ny * push };
    d.ramCd = RAM_CD;
    d.ramAt = state.now;
    state.screenShake = Math.max(state.screenShake ?? 0, dashing ? 12 : 8);
    snd(state, "boss.land", p.pos);
    if (!isInvuln(state)) {
      damagePlayer(state, dashing ? CHARGE_RAM_DMG : RAM_DMG, false, r);
      state.damageImpactKind = "ramses";
      resolvePlayerDefeat(state);
    }
  }
}

/** Three fire orbs fanned out from the staff's crook toward Moses. */
function castOrbs(state: GameState, r: Entity, helpers: { spawnEnemyProjectile: (owner: Entity, dir: Vec2, kind: string, spd: number, dmg: number, ttl: number) => void }): void {
  const p = state.player;
  const tip = weaponMuzzle(r);
  const ax = wrapD(p.pos.x, tip.x, state.worldW), ay = wrapD(p.pos.y - 22, tip.y, state.worldH);
  const base = Math.atan2(ay, ax);
  for (const k of [-1, 0, 1]) {
    const a = base + k * ORB_SPREAD;
    helpers.spawnEnemyProjectile(r, { x: Math.cos(a), y: Math.sin(a) }, "ramsesorb", ORB_SPEED, ORB_DMG, ORB_TTL);
  }
}

function isInvuln(state: GameState): boolean {
  return state.now < (state.invulnUntil ?? 0);
}

// Returns true when Ramses is currently untouchable by player attacks.
export function ramsesImmune(e: Entity): boolean {
  return !!(e.data && e.data.seated);
}

