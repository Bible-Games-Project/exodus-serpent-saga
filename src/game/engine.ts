import type { Entity, GameState, PlagueId, UpgradeChoice, Vec2 } from "./types";
import { scatterProps } from "./props";
import { tickPropLife } from "./propTown";
import { tickPlayerTerrain } from "./terrain";
import { resolveObstaclesGrid, tallObstacleAt } from "./obstacleGrid";
import { tickDialogue } from "./pharaohDialogue";
import { PLAGUES, PLAGUE_ORDER, unlockForced, attackCasts, MULTI_ATTACK_STAGGER, evolutionNote, plagueAreaMul } from "./plagues";
import { angelSwordOffset, ANGEL_FADE } from "./angelArt";
import { canRefreshRoute, markRouteRefresh, ROUTE_MIN_INTERVAL } from "./routing";
import { ALLY_POOL, ALLY_RETARGET_SECONDS, ALLY_THREAT_RADIUS, isChampionLevel, ALLY_REVIVE_SECONDS, allyDef, CHAMPION_REFERENCE_HP, type AllyDef } from "./allies";
import { BONUSES, rollBonusKind, damagePlayer, restoreShield, SHIELD_CONFIG, boostFx, pushNotification, type BonusKind } from "./bonuses";
import { PASSIVES, PASSIVE_ORDER, damageMultiplier, magnetMultiplier, passiveRank, speedMultiplier } from "./passives";
import { applyLoadout, foodRegen, magicMultiplier, summonableChampions, weaponDamage } from "./loadout";
import { applyBlessing, daggerTarget, inFrontOfMoses, isToughFoe, equippedWeapon, pendingBlessEvo, updateWeaponAim, updateWeaponEntities, weaponCooldownMul, weaponDot, weaponIsRangedOnly, weaponKnockback, weaponOnCast, weaponOnEnemyDeath, weaponOnMeleeHit, weaponReachMul, weaponSwingDurMul } from "./weapons";
import { PRINT_SLOW } from "./footwear";
import { GROUND_IMPACT_DELAY, spearAttack } from './weaponAttack';
import { updateEquipment } from "./equipment";
import { sealedAllies } from "./helmets";
import {
  broomRadiusMul, isAllyFoe, championCooldownMul, classicChampionExtras, hornKnockMul,
  resolveChampionAttack, updateChampionAlly, updateChampionEntities, wardAbsorb, wardTargets, champEvo, championRange, type ChampHelpers,
} from "./championAbilities";
import { findChampion } from "./shopCatalog";
import { ENEMY_DEFS, enemyTick, makeEnemy, pickEnemyKind, KNIGHT_LANCE_DMG, knockTaken } from "./enemies";
import { spawnRamses, tickRamses } from "./ramses";
import { spawnRamsesMorph } from "./ramsesMorphFx";
import { rallySpeedMul, tickRamsesRally } from "./ramsesRally";
import { CHAMPION_ARRIVAL_SECONDS } from "./championArrivalFx";
import { MOSES_ART, MOSES_ATTACK, mosesStaffTip, mosesSwingAngle } from "./mosesGameArt";
import { SOLDIER_PUNCH_DUR } from "./soldierArt";
import { DOG_POUNCE_DUR } from "./dogArt";
import { ARCHER_SHOOT_DUR } from "./archerArt";
import { SPEAR_THROW_DUR } from "./spearSoldierArt";
import { AXE_SWING_DUR } from "./axeSoldierArt";
import { HEAVY_SWING_DUR } from "./heavySoldierArt";
import { WOLF_LEAP_DUR } from "./wolfArt";
import { AGILE_HOP_DUR, AGILE_STAB_DUR } from "./agileSoldierArt";
import { COBRA_STRIKE_DUR } from "./cobraArt";
import { LION_MAUL_DUR } from "./lionArt";
import { MAGE_CAST_DUR } from "./mageArt";
import { CHARIOT_SHOOT_DUR } from "./chariotArt";
import { SWORD_SLASH_DUR, swordHitWindows, swordSlashCount } from "./swordSoldierArt";
import { TRIDENT_JAB_DUR, tridentHitWindows, tridentJabCount } from "./tridentSoldierArt";
import { resolvePlayerDefeat } from "./playerDefeat";
import { weaponMuzzle } from "./muzzles";
import { offscreenEnemySpawn } from "./enemySpawn";

import { snd } from "./audio/gameSound";
import { assignedSound } from "./audio/soundChoices";
import type { TestMapConfig } from "./types";
import { TEST_ATTACK_ORDER } from "./testMap";
import { applyTestEquipment } from "./testEquipment";



// Basic melee enemies attack from just beside Moses instead of overlapping him.
// `gap` = extra distance beyond the two sprite radii, `from`/`to` = the slice of
// the attack animation during which the blow actually connects.
const MELEE_ATTACKS: Record<string, { key: string; dur: number; gap: number; from: number; to: number }> = {
  soldier: { key: "punchAt", dur: SOLDIER_PUNCH_DUR, gap: 34, from: 0.4, to: 0.62 },
  jackal: { key: "pounceAt", dur: DOG_POUNCE_DUR, gap: 30, from: 0.45, to: 0.75 },
  axesoldier: { key: "axeAt", dur: AXE_SWING_DUR, gap: 34, from: 0.42, to: 0.6 },
  heavysoldier: { key: "heavyAt", dur: HEAVY_SWING_DUR, gap: 36, from: 0.59, to: 0.64 },
  wolf: { key: "leapAt", dur: WOLF_LEAP_DUR, gap: 30, from: 0.32, to: 0.58 },
  agilesoldier: { key: "stabAt", dur: AGILE_STAB_DUR, gap: 30, from: 0.35, to: 0.58 },
  cobra: { key: "strikeAt", dur: COBRA_STRIKE_DUR, gap: 26, from: 0.34, to: 0.55 },
  lion: { key: "maulAt", dur: LION_MAUL_DUR, gap: 30, from: 0.45, to: 0.75 },
  // Ranked soldiers: duration and hit windows depend on the rank (see meleeFor).
  swordsoldier: { key: "slashAt", dur: SWORD_SLASH_DUR, gap: 34, from: 0.42, to: 0.62 },
  tridentsoldier: { key: "thrustAt", dur: TRIDENT_JAB_DUR, gap: 48, from: 0.45, to: 0.62 },

};




type MeleeSpec = { key: string; dur: number; gap: number; wins: [number, number][] };

/** The melee attack of one enemy. Ranked soldiers chain 1-3 blows per attack,
 *  each with its own damage window; every other kind has a single window. */
function meleeFor(e: Entity): MeleeSpec | undefined {
  const m = MELEE_ATTACKS[e.kind];
  if (!m) return undefined;
  const tier = Number(e.data?.tier ?? 1);
  if (e.kind === "swordsoldier") return { key: m.key, gap: m.gap, dur: SWORD_SLASH_DUR * swordSlashCount(tier), wins: swordHitWindows(tier) };
  if (e.kind === "tridentsoldier") return { key: m.key, gap: m.gap, dur: TRIDENT_JAB_DUR * tridentJabCount(tier), wins: tridentHitWindows(tier) };
  return { key: m.key, gap: m.gap, dur: m.dur, wins: [[m.from, m.to]] };
}

/** Index of the damage window `prog` falls in, or -1. */
function meleeWindow(m: MeleeSpec, prog: number): number {
  return m.wins.findIndex(([a, b]) => prog >= a && prog <= b);
}

// ---------- utilities ----------
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------- infinite world wrap ----------
function wrap(v: number, m: number): number {
  const r = v % m;
  return r < 0 ? r + m : r;
}
function wrapDelta(a: number, b: number, m: number): number {
  let d = a - b;
  d = ((d + m / 2) % m + m) % m - m / 2;
  return d;
}
export function wrapPos(state: GameState, p: Vec2): void {
  p.x = wrap(p.x, state.worldW);
  p.y = wrap(p.y, state.worldH);
}
export function wrappedDelta(state: GameState, a: Vec2, b: Vec2): Vec2 {
  return { x: wrapDelta(a.x, b.x, state.worldW), y: wrapDelta(a.y, b.y, state.worldH) };
}
function wrapDist2(state: GameState, a: Vec2, b: Vec2): number {
  const dx = wrapDelta(a.x, b.x, state.worldW);
  const dy = wrapDelta(a.y, b.y, state.worldH);
  return dx * dx + dy * dy;
}


// ---------- state factory ----------
export function createInitialState(test?: TestMapConfig | null): GameState {
  const worldW = 8192; // multiple of 256 for seamless ground tiling
  const worldH = 8192;

  const player: Entity = {
    id: 1,
    pos: { x: worldW / 2, y: worldH / 2 },
    vel: { x: 0, y: 0 },
    radius: 12,
    hp: 100,
    maxHp: 100,
    team: "player",
    facing: 1,
    animT: 0,
    born: 0,
    kind: "moses",
  };
  const state: GameState = {
    now: 0,
    running: true,
    paused: false,
    levelUpPending: null,
    shield: SHIELD_CONFIG.initialMax,
    maxShield: SHIELD_CONFIG.initialMax,
    gameOver: false,
    camera: { x: player.pos.x, y: player.pos.y },
    entities: new Map(),
    nextId: 2,
    player,
    xp: 0,
    level: 1,
    xpToNext: 5,
    kills: 0,
    survivalSeconds: 0,
    plagues: new Map([["staff" as PlagueId, 1]]),
    plagueCooldown: new Map([["staff" as PlagueId, 0.3]]),
    npcs: new Map(),
    nextNpcIndex: 0,
    newPlagues: new Set<PlagueId>(),
    newNpcs: new Set(),
    input: { x: 0, y: 0 },
    worldW,
    worldH,
    passives: {},
    nextCompanionLevel: 5,
    testMap: test ?? undefined,
  };
  state.entities.set(player.id, player);
  // Desert scenery (props.ts): the Test Map stays a sparser, more open arena.
  state.obstacles = [];
  scatterProps(state, { test: !!test });
  if (!test) {
    // The run opens beside the burning bush (Exodus 3:2).
    pushNotification(state, "The bush burned with fire, yet it was not consumed. Exodus 3:2", "#ffc46a");
    state.notifications![state.notifications!.length - 1].ttl = 4.5;
  }
  // Ramses and his throne wait for the first measured viewport so their shared
  // spawn point is guaranteed to sit beyond the actual visible camera area.
  const withRamses = test ? test.ramses : true;
  state.ramsesPending = withRamses;
  if (test) applyTestMapConfig(state, test);
  else applyLoadout(state);
  return state;
}

/**
 * Test Map only: hand the session the already-implemented attacks it selected.
 * No damage, cooldown, visual or behaviour value is changed.
 */
function applyTestMapConfig(state: GameState, test: TestMapConfig) {
  applyTestEquipment(state, test);
  const upTo = Math.max(-1, Math.min(TEST_ATTACK_ORDER.length - 1, Math.floor(test.maxAttackIndex)));
  for (let i = 0; i < TEST_ATTACK_ORDER.length; i++) {
    const id = TEST_ATTACK_ORDER[i];
    // Individual ability selection, when present, is the exact unlocked set.
    const on = test.abilities ? test.abilities[id] === true : i <= upTo;
    if (!id || !on || state.plagues.has(id)) continue;
    state.plagues.set(id, 1);
    state.plagueCooldown.set(id, 0.5);
  }
  // Selected champions join through the normal recruitment path.
  for (const id of ALLY_POOL) if (test.champions?.[id]) summonCompanion(state, id);
}





// ---------- modular obstacle collision ----------
function resolveObstacles(pos: Vec2, radius: number, state: GameState, mover?: Entity) {
  resolveObstaclesGrid(pos, radius, state, mover);
}

function inViewport(state: GameState, pos: Vec2, margin = 40): boolean {
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  return (
    Math.abs(pos.x - state.camera.x) < vw / 2 - margin &&
    Math.abs(pos.y - state.camera.y) < vh / 2 - margin
  );
}

// ---------- pixel-art blood pool builder ----------
function makeBloodPoolCanvas(radius: number): HTMLCanvasElement {
  // Blobs reach up to 1.27 × radius from the centre (offset 0.55 + size 0.72),
  // plus a 10 px speckled rim: the canvas must hold all of it or the pool
  // shows straight cut edges.
  const size = Math.ceil(radius * 2.6) + 24;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const cx = size / 2;
  const cy = size / 2;
  const pixel = 3;
  const blobs: Array<[number, number, number]> = [];
  const nBlobs = 8 + Math.floor(Math.random() * 5);
  for (let i = 0; i < nBlobs; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius * 0.55;
    const rr = radius * 0.32 + Math.random() * radius * 0.4;
    blobs.push([Math.cos(a) * r, Math.sin(a) * r, rr]);
  }
  const isInside = (px: number, py: number): number => {
    let minEdge = Infinity;
    let inside = false;
    for (const [bx, by, br] of blobs) {
      const dx = px - cx - bx;
      const dy = py - cy - by;
      const d = Math.hypot(dx, dy);
      if (d < br) inside = true;
      minEdge = Math.min(minEdge, Math.abs(d - br));
    }
    return inside ? minEdge : -minEdge;
  };
  for (let y = 0; y < size; y += pixel) {
    for (let x = 0; x < size; x += pixel) {
      const edge = isInside(x, y);
      const shade = Math.random();
      if (edge >= 0) {
        let color = "#8a1010";
        if (edge < 3) color = shade < 0.55 ? "#4c0606" : "#a02222";
        else if (edge < 6) color = shade < 0.4 ? "#6a0c0c" : "#a02222";
        else if (shade < 0.14) color = "#c02828";
        else if (shade < 0.35) color = "#6a0c0c";
        g.fillStyle = color;
        g.fillRect(x, y, pixel, pixel);
      } else if (edge > -5 && Math.random() < 0.35) {
        g.fillStyle = shade < 0.5 ? "#4c0606" : "#8a1010";
        g.fillRect(x, y, pixel, pixel);
      } else if (edge > -10 && Math.random() < 0.06) {
        g.fillStyle = "#4c0606";
        g.fillRect(x, y, pixel, pixel);
      }
    }
  }
  return c;
}

// ---------- update loop ----------
export function update(state: GameState, dt: number) {
  if (state.paused || state.gameOver || state.levelUpPending) return;
  state.now += dt;
  state.survivalSeconds = state.now;

  if (state.ramsesPending && state.viewport) {
    state.ramsesPending = false;
    spawnRamses(state);
  }
  tickRamsesRally(state, (text, color) => pushNotification(state, text, color));
  tickDialogue(state);

  // Cobra venom: a 5-second damage-over-time effect. Re-bites refresh the timer
  // instead of stacking, and it stops dead when the 5 seconds are up.
  if (state.player.data) {
    const pd = state.player.data;

    const until = (pd.poisonUntil as number) ?? 0;
    if (state.now < until) {
      const dps = (pd.poisonDps as number) ?? 0;
      damagePlayer(state, dps * dt);
      resolvePlayerDefeat(state);
    } else if (pd.poisonUntil != null) {
      delete pd.poisonUntil;
      delete pd.poisonDps;
    }
  }

  // Passive health regeneration — always on, deliberately very slow
  // (0.35 HP/second, ~1 HP every 3 seconds). Stops at full health.
  if (state.player.hp > 0 && state.player.hp < state.player.maxHp) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + (0.35 + foodRegen(state)) * dt);
  }


  // Screen effect decay
  if (state.screenShake) state.screenShake = Math.max(0, state.screenShake - dt * 20);
  if (state.screenFlash) state.screenFlash = Math.max(0, state.screenFlash - dt * 2);

  // Age & cull floating notifications
  if (state.notifications && state.notifications.length) {
    state.notifications = state.notifications.filter((n) => state.now - n.born < n.ttl);
  }

  // Player movement (speed passive + lightning bonus)
  const p = state.player;
  // water and quicksand slow Moses (terrain.ts)
  const speed = 150 * speedMultiplier(state) * tickPlayerTerrain(state, dt);
  const ix = state.input.x;
  const iy = state.input.y;
  const mag = Math.hypot(ix, iy) || 1;
  p.vel.x = (ix / mag) * speed * (Math.hypot(ix, iy) > 0.05 ? 1 : 0);
  p.vel.y = (iy / mag) * speed * (Math.hypot(ix, iy) > 0.05 ? 1 : 0);
  p.pos.x = wrap(p.pos.x + p.vel.x * dt, state.worldW);
  p.pos.y = wrap(p.pos.y + p.vel.y * dt, state.worldH);
  resolveObstacles(p.pos, p.radius, state);
  // Rammed by Ramses' horse: thrown back, sliding to a stop in ~0.3 s.
  const shove = state.playerShove;
  if (shove) {
    p.pos.x = wrap(p.pos.x + shove.x * dt, state.worldW);
    p.pos.y = wrap(p.pos.y + shove.y * dt, state.worldH);
    resolveObstacles(p.pos, p.radius, state);
    const k = Math.exp(-7 * dt);
    shove.x *= k; shove.y *= k;
    if (Math.hypot(shove.x, shove.y) < 20) state.playerShove = undefined;
  }
  // A directional attack keeps Moses facing his target briefly (see FACE_LOCK_SECONDS).
  if (Math.abs(p.vel.x) > 5 && state.now >= (state.equipFx?.faceLockUntil ?? 0)) p.facing = p.vel.x > 0 ? 1 : -1;
  p.animT += dt * (Math.hypot(p.vel.x, p.vel.y) > 5 ? 6 : 0);
  updateWeaponAim(state, dt);
  // archers on Egyptian roofs (propTown.ts)
  tickPropLife(state);

  // Camera follows with wrapped delta so it never jumps at wrap seams.
  const cdx = wrapDelta(p.pos.x, state.camera.x, state.worldW);
  const cdy = wrapDelta(p.pos.y, state.camera.y, state.worldH);
  const k = Math.min(1, dt * 5);
  state.camera.x = wrap(state.camera.x + cdx * k, state.worldW);
  state.camera.y = wrap(state.camera.y + cdy * k, state.worldH);

  // World bonuses appear periodically for the player to discover.
  tickBonusSpawns(state, dt);



  // Spawn enemies over time
  const minutes = state.now / 60;
  const spawnRate = 0.9 + minutes * 0.6;
  spawnEnemies(state, dt, spawnRate);

  // Ramses boss AI
  tickRamses(state, dt, {
    resolveObstacles: (pos, r, mover) => resolveObstacles(pos, r, state, mover),
    spawnEnemyProjectile: (owner, dir, kind, spd, dmg, ttl) => spawnEnemyProjectile(state, owner, dir, kind, spd, dmg, ttl),
  });

  // Orbiting flies
  syncOrbitFlies(state, dt);

  // Shop weapons: projectiles, hazards and damage-over-time.
  updateWeaponEntities(state, dt, {
    wrapDelta,
    killEnemy: (en) => killEnemy(state, en),
    block: (shield, source) => triggerShieldBlock(state, shield, source),
    spawn: (kind, pos, ttl, data, team) => {
      const e: Entity = {
        id: state.nextId++, pos: { x: pos.x, y: pos.y }, vel: { x: 0, y: 0 },
        radius: 6, hp: 1, maxHp: 1, team: team ?? "hazard", facing: 1,
        animT: 0, born: state.now, ttl, kind, data,
      };
      state.entities.set(e.id, e);
      return e;
    },
  });
  for (const en of state.entities.values()) {
    if (en.team === "enemy") weaponDot(state, en, dt);
  }
  // Shop champion ability entities (projectiles, zones, beams, wards, birds).
  updateChampionEntities(state, dt, champHelpers(state));
  // Shop equipment abilities (staff specials, shield auras, footwear effects).
  updateEquipment(state, (kind, pos, ttl, data, team) => {
    const e: Entity = {
      id: state.nextId++, pos: { x: pos.x, y: pos.y }, vel: { x: 0, y: 0 },
      radius: 6, hp: 1, maxHp: 1, team: team ?? "hazard", facing: 1,
      animT: 0, born: state.now, ttl, kind, data,
    };
    state.entities.set(e.id, e);
    return e;
  }, (en) => killEnemy(state, en));



  // Cast plagues
  if (state.queuedCasts?.length) {
    const rest: NonNullable<GameState["queuedCasts"]> = [];
    for (const q of state.queuedCasts) {
      // Staff repeats wait for the current swing to finish (one swing at a time).
      if (q.at > state.now || (q.id === "staff" && (staffSwingActive(state) || redSeaCasting(state)))) rest.push(q);
      else if (state.plagues.has(q.id)) castPlague(state, q.id, q.level);
    }
    state.queuedCasts = rest;
  }
  for (const [id, level] of state.plagues) {
    const cd = (state.plagueCooldown.get(id) ?? 0) - dt;
    if (cd <= 0) {
      // Moses only swings the staff when a foe is actually inside his frontal
      // cone. A swing that HAS started is never cancelled: the hazard entity
      // owns the whole animation, and we simply wait for it to expire.
      if (id === "staff" && (staffSwingActive(state) || redSeaCasting(state) || !enemyInStaffCone(state))) {
        state.plagueCooldown.set(id, 0);
        continue;
      }
      // Hail alternates ice / fire on each new cast; its multi-attack repeats
      // reuse the phase of the cast they belong to.
      if (id === "hail") state.hailFirePhase = !(state.hailFirePhase ?? true);
      castPlague(state, id, level);
      // Multi-attack milestones: queue extra repeats of this cast.
      const casts = attackCasts(id, level);
      for (let k = 1; k < casts; k++) (state.queuedCasts ??= []).push({ id, level, at: state.now + k * MULTI_ATTACK_STAGGER });
      const def = PLAGUES[id];
      // White Leprosy rolls a fresh random 10–15 s cooldown after every cast.
      state.plagueCooldown.set(id, id === "leprosy" ? (5 + Math.random() * 2.5) * (1 - 0.08 * Math.min(4, level - 1)) : def.scale(level).cooldown * (id === "staff" ? weaponCooldownMul(state) : 1));
    } else {
      state.plagueCooldown.set(id, cd);
    }
  }

  tickRedSeaCast(state);

  const invuln = state.now < (state.invulnUntil ?? 0);
  // Plague of Darkness: enemies move at 25% speed. Champions never use this.
  const enemySlow = (state.darknessUntil ?? 0) > state.now ? DARKNESS_ENEMY_SLOW : 1;

  // Move entities
  for (const e of state.entities.values()) {
    if (e === p) continue;
    if (e.team === "orbit") continue;
    // Stone Staff: a petrified foe is a statue. Its animation, route, attacks
    // and position all stop until the stone wears off (nothing can push it).
    if (e.team === "enemy" && e.data?.stoneUntil != null && state.now < Number(e.data.stoneUntil)) {
      e.vel.x = 0; e.vel.y = 0;
      if (e.data.stoneX != null) { e.pos.x = Number(e.data.stoneX); e.pos.y = Number(e.data.stoneY); }
      continue;
    }
    e.animT += dt * 6;

    if (e.team === "enemy") {
      // A vanished spear (for example after TTL expiry) must never leave a
      // surviving soldier permanently empty-handed.
      if (e.kind === "spearsoldier" && e.data?.spearInFlight != null && !state.entities.has(e.data.spearInFlight as number)) {
        delete e.data.spearInFlight;
      }
      // Free-arm punch animation progress (visual only).
      if (e.kind === "soldier" && e.data?.punchAt != null) {
        const pp = (state.now - (e.data.punchAt as number)) / SOLDIER_PUNCH_DUR;
        if (pp >= 1) { delete e.data.punchAt; delete e.data.punchProgress; }
        else e.data.punchProgress = pp;
      }
      // Archer bow draw + release progress (visual only).
      if (e.kind === "archer" && e.data?.shootAt != null) {
        const pp = (state.now - (e.data.shootAt as number)) / ARCHER_SHOOT_DUR;
        if (pp >= 1) { delete e.data.shootAt; delete e.data.shootProgress; }
        else e.data.shootProgress = pp;
      }
      // Chariot archer draw + release progress (he shoots while still rolling).
      if (e.kind === "chariotarcher" && e.data?.shootAt != null) {
        const pp = (state.now - (e.data.shootAt as number)) / CHARIOT_SHOOT_DUR;
        if (pp >= 1) { delete e.data.shootAt; delete e.data.shootProgress; }
        else e.data.shootProgress = pp;
      }
      // Spear soldier throw progress (visual only; he plants while throwing).
      if (e.kind === "spearsoldier" && e.data?.shootAt != null) {
        const pp = (state.now - (e.data.shootAt as number)) / SPEAR_THROW_DUR;
        if (pp >= 1) { delete e.data.shootAt; delete e.data.shootProgress; }
        else e.data.shootProgress = pp;
      }
      // Axe soldier swing progress (visual only).
      if (e.kind === "axesoldier" && e.data?.axeAt != null) {
        const pp = (state.now - (e.data.axeAt as number)) / AXE_SWING_DUR;
        if (pp >= 1) { delete e.data.axeAt; delete e.data.axeProgress; }
        else e.data.axeProgress = pp;
      }
      // Heavy soldier sword swing progress (visual only; he plants while swinging).
      if (e.kind === "heavysoldier" && e.data?.heavyAt != null) {
        const pp = (state.now - (e.data.heavyAt as number)) / HEAVY_SWING_DUR;
        if (pp >= 1) { delete e.data.heavyAt; delete e.data.heavyProgress; }
        else e.data.heavyProgress = pp;
      }
      // Sword / trident soldier combo progress (visual only; planted while attacking).
      if ((e.kind === "swordsoldier" || e.kind === "tridentsoldier") && e.data) {
        const m = meleeFor(e)!;
        const out = e.kind === "swordsoldier" ? "slashProgress" : "thrustProgress";
        if (e.data[m.key] == null) delete e.data[out];
        else {
          const pp = (state.now - (e.data[m.key] as number)) / m.dur;
          if (pp >= 1) { delete e.data[m.key]; delete e.data[out]; }
          else e.data[out] = pp;
        }
      }
      // Agile soldier hop progress (visual only).
      if (e.kind === "agilesoldier") {
        const hopAt = (e.data?.hopAt as number | undefined) ?? null;
        if (hopAt == null) delete e.data!.hopProgress;
        else {
          const pp = (state.now - hopAt) / AGILE_HOP_DUR;
          if (pp >= 1) {
            delete e.data!.hopAt;
            delete e.data!.hopProgress;
            e.data!.jumpCount = ((e.data!.jumpCount as number) ?? 0) + 1;
            spawnVisualHazard(state, "agiledust", e.pos, 0.28, {
              seed: e.id * 131 + Math.floor(state.now * 1000), maxTtl: 0.28,
            });
          }
          else e.data!.hopProgress = pp;
        }
      }
      // Agile soldier dagger stab progress (visual only).

      if (e.kind === "agilesoldier" && e.data?.stabAt != null) {
        const pp = (state.now - (e.data.stabAt as number)) / AGILE_STAB_DUR;
        if (pp >= 1) { delete e.data.stabAt; delete e.data.stabProgress; }
        else e.data.stabProgress = pp;
      }
      // Cobra venom strike progress (visual only; the coil stays anchored).
      if (e.kind === "cobra" && e.data?.strikeAt != null) {
        const pp = (state.now - (e.data.strikeAt as number)) / COBRA_STRIKE_DUR;
        if (pp >= 1) { delete e.data.strikeAt; delete e.data.strikeProgress; }
        else e.data.strikeProgress = pp;
      }
      // Wolf leap attack progress (visual only; it plants for the whole leap).

      if (e.kind === "wolf" && e.data?.leapAt != null) {
        const pp = (state.now - (e.data.leapAt as number)) / WOLF_LEAP_DUR;
        if (pp >= 1) { delete e.data.leapAt; delete e.data.leapProgress; }
        else e.data.leapProgress = pp;
      }
      // Lion mauling pounce progress (visual only; it plants for the pounce).
      if (e.kind === "lion" && e.data?.maulAt != null) {
        const pp = (state.now - (e.data.maulAt as number)) / LION_MAUL_DUR;
        if (pp >= 1) { delete e.data.maulAt; delete e.data.maulProgress; }
        else e.data.maulProgress = pp;
      }
      // Sorcerer cast progress (visual only; he plants his feet to cast).
      if (e.kind === "mage" && e.data?.shootAt != null) {
        const pp = (state.now - (e.data.shootAt as number)) / MAGE_CAST_DUR;
        if (pp >= 1) { delete e.data.shootAt; delete e.data.shootProgress; }
        else e.data.shootProgress = pp;
      }
      // Shield soldier brace recoil after blocking a staff blow (visual only).
      if (e.kind === "shieldsoldier" && e.data?.blockAt != null) {
        const pp = (state.now - (e.data.blockAt as number)) / 0.22;
        if (pp >= 1) { delete e.data.blockAt; delete e.data.blockProgress; }
        else e.data.blockProgress = pp;
      }


      // Dog crouch + lunge bite progress (visual only).
      if (e.kind === "jackal" && e.data?.pounceAt != null) {
        const pp = (state.now - (e.data.pounceAt as number)) / DOG_POUNCE_DUR;
        if (pp >= 1) { delete e.data.pounceAt; delete e.data.pounceProgress; }
        else e.data.pounceProgress = pp;
      }

      // Light of the Covenant / Jethro: a sealed foe fights for Moses until it falls
      // (after the attack animations above have advanced, so its blows play out).
      if (e.data?.sealed) { sealedTick(state, e, dt); wrapPos(state, e.pos); continue; }
      // White Leprosy wastes the afflicted enemy away; it dies normally.
      if (tickLeprosy(state, e, dt)) continue;
      // Axe ice is a full short stun, distinct from the existing plague slow.
      // Stone Staff: a petrified foe stands still, then crumbles away. Enemy champions
      // come back to life when the stone wears off, only weakened.
      if (e.data?.stoneUntil != null) {
        e.vel.x = 0; e.vel.y = 0;
        if (state.now < Number(e.data.stoneUntil)) continue;
        if (!isToughFoe(e)) { e.hp = 0; killEnemy(state, e); continue; }
        delete e.data.stoneUntil; delete e.data.stoneAt; delete e.data.stoneX; delete e.data.stoneY;
        e.hp -= e.maxHp * STONE_TOUGH_HP_LOSS;
        if (e.hp <= 0) { killEnemy(state, e); continue; }
      }
      if (state.now < Number(e.data?.axeFreezeUntil ?? 0)) {
        e.vel.x = 0; e.vel.y = 0;
        continue;
      }
      // Ramses handled separately.
      if (e.kind === "ramses") {
        // still take contact damage handled in tickRamses; skip here.
        continue;
      }
      // Divine Light: blinded foes walk toward each other and trade blows at arm's length.
      if (Number(e.data?.brawlUntil ?? 0) > state.now) { brawlTick(state, e, dt); wrapPos(state, e.pos); continue; }
      // Target selection is refreshed every ~0.3-0.5s (staggered per enemy)
      // instead of every frame; the chosen target's live position is still
      // followed each frame so movement stays smooth.
      const ed = (e.data ??= {});
      let targetAlly: Entity | undefined;
      const cachedId = ed.tgtId as number | undefined;
      const cached = cachedId != null && cachedId !== p.id ? state.entities.get(cachedId) : undefined;
      // A cached target must still be on Moses' side (a turned foe may have turned back).
      const cachedValid = cachedId === p.id || (!!cached && (cached.team === "ally" || !!cached.data?.sealed) && !cached.data?.downedUntil &&
        !(cached.data?.summonUntil && state.now < (cached.data.summonUntil as number)));
      // Full route refreshes are gated by the shared 500 ms scheduler; an
      // invalid cached target just falls back to Moses until the next refresh.
      if (canRefreshRoute(ed, state.now) && (!cachedValid || state.now >= ((ed.tgtAt as number) ?? 0))) {
        let bestD = wrapDist2(state, e.pos, p.pos);
        for (const npcId of state.npcs.values()) {
          const n = state.entities.get(npcId);
          if (!n || n.data?.downedUntil) continue;
          if (n.data?.summonUntil && state.now < (n.data.summonUntil as number)) continue;
          const d = wrapDist2(state, e.pos, n.pos);
          if (d < bestD * 0.7) { bestD = d; targetAlly = n; }
        }
        for (const n of sealedAllies(state)) {
          const d = wrapDist2(state, e.pos, n.pos);
          if (d < bestD * 0.7) { bestD = d; targetAlly = n; }
        }
        ed.tgtId = targetAlly ? targetAlly.id : p.id;
        ed.tgtAt = state.now + ROUTE_MIN_INTERVAL;
        markRouteRefresh(ed, state.now);
      } else if (cached && cachedValid) {
        targetAlly = cached;
      }
      const tgt = targetAlly ?? p;
      const targetPos: Vec2 = { x: e.pos.x + wrapDelta(tgt.pos.x, e.pos.x, state.worldW), y: e.pos.y + wrapDelta(tgt.pos.y, e.pos.y, state.worldH) };
      const beforeEnemyMove = { x: e.pos.x, y: e.pos.y };
      enemyTick(state, e, targetPos, dt, {
        baseSlow: enemySlow
          * rallySpeedMul(state)
          * ((e.data?.slowUntil as number) > state.now ? 0.5 : 1)
          // Stepped on Moses' footprints (footwear.ts).
          * ((e.data?.printSlowUntil as number) > state.now ? 1 - PRINT_SLOW.pct / 100 : 1)
          * ((e.data?.blindUntil as number) > state.now ? 0.3 : 1),
        resolveObstacles: (pos, r, mover) => resolveObstacles(pos, r, state, mover),
        spawnEnemyProjectile: (owner, dir, kind, spd, dmg, ttl) => spawnEnemyProjectile(state, owner, dir, kind, spd, dmg, ttl),
        spawnFx: (kind, pos, ttl, data) => spawnVisualHazard(state, kind, pos, ttl, data),
      });
      const kU = e.data?.knockUntil as number | undefined;
      if (kU != null) {
        if (state.now < kU) {
          const f = (kU - state.now) / 0.22 * knockTaken(e.kind); // eases out to zero; riders resist
          e.pos.x += (e.data!.knockVx as number) * f * dt;
          e.pos.y += (e.data!.knockVy as number) * f * dt;
        } else delete e.data!.knockUntil;
      }
      // Pillar of Cloud containment: clamp after every movement source
      // (walking, dashes, knockback) so nothing can cross the boundary.
      const cg = e.data;
      if (cg?.cageUntil != null) {
        if (state.now >= (cg.cageUntil as number)) { delete cg.cageUntil; delete cg.cageX; delete cg.cageY; delete cg.cageR; }
        else {
          const cx = cg.cageX as number, cy = cg.cageY as number, cr = cg.cageR as number;
          const dx = wrapDelta(e.pos.x, cx, state.worldW), dy = wrapDelta(e.pos.y, cy, state.worldH);
          const dd = Math.hypot(dx, dy);
          if (dd > cr) { e.pos.x = cx + (dx / dd) * cr; e.pos.y = cy + (dy / dd) * cr; }
        }
      }
      wrapPos(state, e.pos);

      // Agile assassination pass: swept against Moses so the fast movement can
      // never tunnel through him. Damage is the existing 12-point contact value,
      // applied once, while the soldier keeps travelling along the locked line.
      if (!invuln && e.kind === "agilesoldier" && e.data?.specialDash && !e.data.specialDashHit) {
        const vx = wrapDelta(e.pos.x, beforeEnemyMove.x, state.worldW);
        const vy = wrapDelta(e.pos.y, beforeEnemyMove.y, state.worldH);
        const px = beforeEnemyMove.x;
        const py = beforeEnemyMove.y;
        const tx = px + wrapDelta(p.pos.x, px, state.worldW);
        const ty = py + wrapDelta(p.pos.y, py, state.worldH);
        const pathLen2 = vx * vx + vy * vy;
        const along = Math.max(0, Math.min(1, ((tx - px) * vx + (ty - py) * vy) / (pathLen2 || 1)));
        const hitX = px + vx * along;
        const hitY = py + vy * along;
        const hitRadius = e.radius + p.radius;
        if ((tx - hitX) ** 2 + (ty - hitY) ** 2 <= hitRadius * hitRadius) {
          e.data.specialDashHit = 1;
          damagePlayer(state, ((e.data.contactDmg as number) ?? 12), false, e);
          state.damageImpactKind = "normal";
          spawnVisualHazard(state, "agileslash", { x: hitX, y: hitY - 24 }, 0.24, {
            seed: e.id, maxTtl: 0.24,
            dirX: (e.data.specialDashVx as number) ?? e.facing,
            dirY: (e.data.specialDashVy as number) ?? 0,
          });
          resolvePlayerDefeat(state);
        }
      }

      // ---- melee attack: triggered from beside Moses, damage lands mid-anim ----
      const melee = meleeFor(e);
      const dd = Math.sqrt(wrapDist2(state, e.pos, p.pos));
      if (melee && targetAlly && !(e.kind === "agilesoldier" && e.data?.specialDash)) {
        // Same melee timeline, aimed at the champion this enemy is chasing.
        const n = targetAlly;
        const da = Math.sqrt(wrapDist2(state, e.pos, n.pos));
        const reach = e.radius + n.radius + melee.gap;
        const key = melee.key;
        if (e.data?.[key] == null && da < reach && state.now >= ((e.data?.atkGate as number) ?? 0)) {
          e.data!.atkGate = state.now + melee.dur + 0.3;
          e.data![key] = state.now;
          snd(state, "enemy.melee", e.pos);
          e.data!.atkHitDone = false;
          e.data!.atkHitWin = -1;
        }
        if (e.data?.[key] != null) {
          const prog = (state.now - (e.data[key] as number)) / melee.dur;
          const win = meleeWindow(melee, prog);
          if (win >= 0 && da < reach + 10) {
            const first = e.data.atkHitWin !== win;
            e.data.atkHitDone = true;
            e.data.atkHitWin = win;
            damageAlly(state, n, ((e.data?.contactDmg as number) ?? 8) * dt, first ? { x: n.pos.x, y: n.pos.y - 24 } : undefined);
          }
        }
      } else if (melee && !(e.kind === "agilesoldier" && e.data?.specialDash)) {
        const reach = e.radius + p.radius + melee.gap;
        const key = melee.key;
        const active = e.data?.[key] != null;
        if (!invuln && !active && dd < reach && state.now >= ((e.data?.atkGate as number) ?? 0)) {
          e.data!.atkGate = state.now + melee.dur + 0.3;
          e.data![key] = state.now;
          snd(state, "enemy.melee", e.pos);
          e.data!.atkHitDone = false;
          e.data!.atkHitWin = -1;
        }
        if (!invuln && e.data?.[key] != null) {
          const prog = (state.now - (e.data[key] as number)) / melee.dur;
          const win = meleeWindow(melee, prog);
          if (win >= 0 && dd < reach + 10) {
            const contactDmg = (e.data?.contactDmg as number) ?? 8;
            damagePlayer(state, contactDmg * dt, false, e);
            state.damageImpactKind = "normal";
            if (e.data.atkHitWin !== win) {
              e.data.atkHitDone = true;
              e.data.atkHitWin = win;
              const fdx = wrapDelta(p.pos.x, e.pos.x, state.worldW);
              const fdy = wrapDelta(p.pos.y, e.pos.y, state.worldH);
              const fd = Math.hypot(fdx, fdy) || 1;
              const dog = e.kind === "jackal";
              // contact point sits on Moses' body, on the side the enemy is on
              const mx = p.pos.x - (fdx / fd) * (p.radius - 2);
              const my = p.pos.y - (fdy / fd) * 4 - (dog ? 14 : 24);
              spawnVisualHazard(state, "hitspark", { x: mx, y: my }, 0.18, { seed: e.id, small: 1 });
              spawnVisualHazard(state, "bloodhit", { x: mx, y: my }, 0.45, { seed: e.id, maxTtl: 0.45 });
              if (e.kind === "swordsoldier") {
                spawnVisualHazard(state, "swordcut", { x: mx, y: my }, 0.32, {
                  seed: e.id, maxTtl: 0.32, dirX: fdx / fd, dirY: fdy / fd,
                  tier: Number(e.data.tier ?? 1), flip: e.data.atkHitWin as number % 2 === 1 ? -1 : 1,
                });
              }
              if (e.kind === "heavysoldier") {
                spawnVisualHazard(state, "heavyslash", { x: mx, y: my }, 0.3, {
                  seed: e.id,
                  maxTtl: 0.3,
                  dirX: fdx / fd,
                  dirY: fdy / fd,
                });
              }
              if (e.kind === "cobra" && p.data) {
                // Venom: refresh (never stack) a 5-second damage-over-time.
                p.data.poisonUntil = state.now + 5;
                p.data.poisonDps = 10;
              }
            }


            resolvePlayerDefeat(state);
          }
        }
      } else if (!invuln && dd < e.radius + p.radius && !(e.kind === "agilesoldier" && e.data?.specialDash)) {
        // A committed agile dash damages Moses only through its one-time swept
        // hit above; overlapping during the pass never adds contact damage.
        // Contact damage (non-melee kinds keep the original overlap behaviour).
        const contactDmg = (e.data?.contactDmg as number) ?? 8;
        damagePlayer(state, contactDmg * dt, false, e);
        state.damageImpactKind = e.kind === "ramses" ? "ramses" : "normal";
        resolvePlayerDefeat(state);
      }

      // ---- spear knight: the lance connects once per pass-through charge ----
      if (!invuln && e.kind === "spearknight" && e.data?.charging && !e.data.lanceHit) {
        const lanceReach = e.radius + p.radius + 22;
        if (dd < lanceReach) {
          e.data.lanceHit = 1;
          damagePlayer(state, KNIGHT_LANCE_DMG, false, e);
          state.damageImpactKind = "normal";
          const fdx = wrapDelta(p.pos.x, e.pos.x, state.worldW);
          const fdy = wrapDelta(p.pos.y, e.pos.y, state.worldH);
          const fd = Math.hypot(fdx, fdy) || 1;
          const mx = p.pos.x - (fdx / fd) * (p.radius - 2);
          const my = p.pos.y - (fdy / fd) * 4 - 26;
          spawnVisualHazard(state, "hitspark", { x: mx, y: my }, 0.2, { seed: e.id });
          spawnVisualHazard(state, "bloodhit", { x: mx, y: my }, 0.45, { seed: e.id, maxTtl: 0.45 });
          resolvePlayerDefeat(state);
        }
      }

      for (const n of allyBodies(state)) {
        if (wrapDist2(state, e.pos, n.pos) < (e.radius + n.radius) ** 2) {
          if (!melee) damageAlly(state, n, ((e.data?.contactDmg as number) ?? 8) * dt);
        }
      }

    } else if (e.team === "ally") {
      updateChampionAlly(state, e, dt, champHelpers(state));
      updateCompanion(state, e, dt);
      spaceChampion(state, e, dt);
    } else if (e.team === "projectile") {
      // The living serpent is viewport-bound, not timer-bound: it remains in
      // play for as long as Moses can still see any part of it.
      if (e.kind !== "serpent") e.ttl = (e.ttl ?? 0) - dt;
      if (e.kind !== "serpent" && (e.ttl ?? 0) <= 0) {
          if (e.kind === "fireball") {
          const R = (e.data?.radius as number) ?? 110;
          const fireDmg = e.dmg ?? 60;
          for (const en of state.entities.values()) {
            if (en.team !== "enemy") continue;
            if (dist2(en.pos, e.pos) < R * R) {
              if (en.kind === "ramses") {
                // Ramses takes damage but is never instakilled.
                en.hp -= fireDmg;
              } else {
                en.hp = 0;
                spawnVisualHazard(state, "corpseflame", en.pos, CORPSE_FLAME_SECONDS, { seed: en.id });
              }
              if (en.hp <= 0) killEnemy(state, en);
            }
          }
          spawnVisualHazard(state, "fireexplosion", e.pos, 0.55, { radius: R });
          snd(state, "plague.fire.explode", e.pos);
          state.screenShake = Math.max(state.screenShake ?? 0, 10);
        } else if (e.kind === "hailstone") {
          const R = (e.data?.radius as number) ?? 60;
          const freezeDur = (e.data?.freeze as number) ?? 2.5;
          for (const en of state.entities.values()) {
            if (en.team !== "enemy") continue;
            if (dist2(en.pos, e.pos) < R * R) {
              en.hp -= e.dmg ?? 0;
              if (!en.data) en.data = {};
              en.data.freezeUntil = state.now + freezeDur;
              if (en.hp <= 0) killEnemy(state, en);
            }
          }
          spawnVisualHazard(state, "hailimpact", e.pos, 0.45, { radius: R });
          snd(state, "plague.hail.impact", e.pos);
        }
        removeProjectile(state, e);
        continue;
      }
      if (e.kind === "frog") {
        const d = e.data!;
        const dur = (d.hopDur as number) ?? 0.7;
        let phase = ((d.hopT as number) ?? 0) + dt;
        if (phase >= dur) {
          phase = 0;
          const a = Math.random() * Math.PI * 2;
          const spd = 170;
          e.vel.x = Math.cos(a) * spd;
          e.vel.y = Math.sin(a) * spd;
          e.facing = e.vel.x > 0 ? 1 : -1;
        }
        d.hopT = phase;
        const norm = phase / dur;
        const airborne = norm > 0.18 && norm < 0.85;
        if (airborne) { e.pos.x += e.vel.x * dt; e.pos.y += e.vel.y * dt; }
      } else if (e.kind === "locust") {
        // Gentle S-shaped flight: steady travel plus a slow lateral sine.
        const d = e.data!;
        const age = state.now - e.born;
        e.pos.y += e.vel.y * dt;
        const prevX = e.pos.x;
        e.pos.x = (d.baseX as number) + Math.sin(age * (d.freq as number) + (d.phase as number)) * (d.amp as number);
        e.vel.x = (e.pos.x - prevX) / Math.max(dt, 1e-4);
      } else {
        e.pos.x += e.vel.x * dt;
        e.pos.y += e.vel.y * dt;
      }

      // Walls, pillars and statues stop enemy arrows and spears (maintainer,
      // 2026-12-22); magic orbs fly over them.
      if (e.data?.enemyOwned && !e.data.lofted && SHOT_BLOCKED_KINDS.has(e.kind) && tallObstacleAt(e.pos, 2, state)) {
        spawnVisualHazard(state, "hitspark", e.pos, 0.18, { seed: e.id, small: 1 });
        spawnVisualHazard(state, "deathpuff", e.pos, 0.3, { variant: e.id % 6, seed: e.id, scale: 0.4 });
        removeProjectile(state, e);
        continue;
      }

      if (e.kind === "serpent") {
        const vw = state.viewport?.w ?? 800;
        const vh = state.viewport?.h ?? 600;
        const dx = Math.abs(wrapDelta(e.pos.x, state.camera.x, state.worldW));
        const dy = Math.abs(wrapDelta(e.pos.y, state.camera.y, state.worldH));
        // The supplied art is 104x42 on screen. Cull only after the complete
        // snake has crossed an edge, never while any part remains visible.
        const halfDiagonal = Math.hypot(104, 42) / 2;
        if (dx > vw / 2 + halfDiagonal || dy > vh / 2 + halfDiagonal) {
          removeProjectile(state, e);
          continue;
        }
      }

      // Enemy-owned projectile hits player: tested against Moses' whole visible
      // body (feet → head), not just his centre point, and swept over the frame
      // so a fast arrow can never tunnel straight through him.
      if (e.data?.enemyOwned) {
        const hitPt = playerBodyHit(state, e, dt);
        if (!invuln && hitPt) {
          damagePlayer(state, (e.dmg ?? 5), true, e);
          const owner = e.ownerId == null ? undefined : state.entities.get(e.ownerId);
          state.damageImpactKind = owner?.kind === "ramses" ? "ramses" : "normal";
          // The Sorcerer's light produces a magical smoke burst, never blood.
          if (e.kind === "magelight" || e.kind === "ramsesorb") {
            spawnVisualHazard(state, "mageimpact", hitPt, 0.34, { seed: e.id, maxTtl: 0.34 });
          } else {
            spawnVisualHazard(state, "hitspark", hitPt, 0.18, { seed: e.id, small: 1 });
            spawnVisualHazard(state, "bloodhit", hitPt, 0.45, { seed: e.id, maxTtl: 0.45 });
          }
          removeProjectile(state, e);
          resolvePlayerDefeat(state);
        }
        if (!state.entities.has(e.id)) continue;
        // Otherwise the shot can strike a champion's visible body.
        for (const n of allyBodies(state)) {
          if (n.id === e.ownerId) continue;
          const bx = n.pos.x + wrapDelta(e.pos.x, n.pos.x, state.worldW) - n.pos.x;
          const by = e.pos.y - (n.pos.y - 22);
          if (Math.abs(bx) < n.radius + e.radius && Math.abs(by) < 34 + e.radius) {
            damageAlly(state, n, e.dmg ?? 5, { x: e.pos.x, y: e.pos.y }, true);
            removeProjectile(state, e);
            break;
          }
        }
        continue;
      }


      if (e.kind === "hailstone" || e.kind === "fireball") continue;
      const hit = e.data?.hit as Set<number> | undefined;
      const prev = { x: e.pos.x - e.vel.x * dt, y: e.pos.y - e.vel.y * dt };
      const vx = e.pos.x - prev.x, vy = e.pos.y - prev.y;
      const pathLen2 = vx * vx + vy * vy;
      const contacts: Array<{ en: Entity; t: number }> = [];
      for (const en of state.entities.values()) {
        if (en.team !== "enemy") continue;
        if (hit?.has(en.id)) continue;
        const wx = en.pos.x - prev.x, wy = en.pos.y - prev.y;
        const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (pathLen2 || 1)));
        const px = prev.x + vx * t, py = prev.y + vy * t;
        if ((en.pos.x - px) ** 2 + (en.pos.y - py) ** 2 < (en.radius + e.radius) ** 2) contacts.push({ en, t });
      }
      contacts.sort((a, b) => a.t - b.t);
      for (const { en } of contacts) {
        // Shields only stop Moses' snakes; every other projectile damages normally.
        if (en.kind === "shieldsoldier" && e.kind === "serpent") {
          triggerShieldBlock(state, en, e.pos);
          removeProjectile(state, e);
          break;
        }
        en.hp -= e.dmg ?? 0;
        if (hit) hit.add(en.id);
        if (e.kind === "serpent") snd(state, "plague.serpent.hit", en.pos);
        else if (e.kind === "frog" && (e.dmg ?? 0) > 0) snd(state, "plague.frogs.hit", en.pos);
        if ((e.kind === "frog" || e.kind === "locust") && (e.dmg ?? 0) > 0) {
          // Frog and locust blood bursts stay at the damaging contact point.
          // Only on a real damaging hit.
          const j = () => (Math.random() - 0.5) * 8;
          const bt = 0.32 + Math.random() * 0.22;
          spawnVisualHazard(state, "bloodhit", { x: (en.pos.x + e.pos.x) / 2 + j(), y: (en.pos.y + e.pos.y) / 2 - 14 + j() }, bt, { seed: Math.floor(Math.random() * 99999), maxTtl: bt, small: Math.random() < 0.5 ? 1 : 0 });
        }
        if (e.data?.boltKind === "allywater") {
          const R = (e.data.splashR as number) ?? 30;
          for (const o of [...state.entities.values()]) {
            if (o.team !== "enemy" || o === en) continue;
            if (wrapDist2(state, o.pos, e.pos) < R * R) { o.hp -= (e.dmg ?? 0) * 0.5; if (o.hp <= 0) killEnemy(state, o); }
          }
          // Jochebed II+: the jet pushes enemies it soaks.
          if (e.data.push) {
            for (const o of state.entities.values()) {
              if (o.team !== "enemy" || o.kind === "ramses" || wrapDist2(state, o.pos, e.pos) >= R * R) continue;
              o.data ??= {};
              o.data.knockVx = e.vel.x * 0.8; o.data.knockVy = e.vel.y * 0.8;
              o.data.knockUntil = state.now + 0.22;
            }
          }
          spawnVisualHazard(state, "allysplash", e.pos, 0.42, { seed: (e.data.seed as number) ?? 1, radius: R });
          if (en.hp <= 0) killEnemy(state, en);
        }
        if (!e.data?.pierce) { removeProjectile(state, e); break; }
        if (en.hp <= 0) killEnemy(state, en);
      }
    } else if (e.team === "hazard") {
      e.ttl = (e.ttl ?? 0) - dt;
      if (e.ttl <= 0) {
        if (e.kind === "redseatimer") redSeaBurst(state, e);
        removeProjectile(state, e);
        continue;
      }
      if (e.kind === "firstbornbolt") { tickFirstbornBolt(state, e, dt); continue; }
      if (e.kind === "pillarcloud" || e.kind === "pillarfire") { tickPillarZone(state, e, dt); continue; }
      e.pos.x += e.vel.x * dt;
      e.pos.y += e.vel.y * dt;
      if (e.kind === "livestockwave") e.pos.x = state.camera.x;
      const d = e.data!;

      // Staff swing — the hitbox follows the animated staff tip in real time
      // so the visual and collision always match, including enemies overhead.
      if (e.kind === "staffswing") {
        applyStaffSwingHits(state, e, dt);
        continue;
      }
      // Red Sea walls — moving damage walls.
      if (e.kind === "redseawall") {
        applyRedSeaWallHits(state, e);
        continue;
      }
      // Red Sea collision flash — instant central damage burst.
      if (e.kind === "redseaburst") {
        continue;
      }
      if (e.kind === "boilstrail") {
        const pp = state.player.pos;
        const dx = wrapDelta(d.lastX as number, pp.x, state.worldW);
        const dy = wrapDelta(d.lastY as number, pp.y, state.worldH);
        const moved = Math.hypot(dx, dy);
        if (moved >= BOILS_BUBBLE_SPACING) {
          const nx = -dy / moved, ny = dx / moved, off = (d.lane as number) * 7;
          const b: Entity = {
            id: state.nextId++, pos: { x: pp.x + nx * off, y: pp.y + 6 + ny * off }, vel: { x: 0, y: 0 }, radius: 9,
            hp: 1, maxHp: 1, team: "hazard", facing: 1, animT: Math.random() * 6, born: state.now,
            ttl: d.bubbleTtl as number, kind: "boilbubble",
            data: { dps: 0, dmg: d.dmg, maxTtl: d.bubbleTtl },
          };
          state.entities.set(b.id, b);
          d.lastX = pp.x; d.lastY = pp.y;
        }
        continue;
      }
      if (e.kind === "boilbubble") {
        for (const en of state.entities.values()) {
          if (en.team !== "enemy" || en.hp <= 0) continue;
          if (wrapDist2(state, en.pos, e.pos) < (en.radius + e.radius) ** 2) {
            en.hp -= (d.dmg as number) ?? 0;
            spawnVisualHazard(state, "boilpop", e.pos, 0.3, { seed: e.id });
            snd(state, "plague.boils.pop", e.pos);
            state.entities.delete(e.id);
            if (en.hp <= 0) killEnemy(state, en);
            break;
          }
        }
        continue;
      }
      // Ramses landing shockwave hazard is purely visual (damage already applied).
      if (e.kind === "firstborncloud") {
        const r = (d.radius as number) ?? 95;
        const seen = (d.seen ??= new Set<number>()) as Set<number>;
        const chance = (d.chance as number) ?? 0.5;
        for (const en of state.entities.values()) {
          if (en.team !== "enemy") continue;
          if (seen.has(en.id)) continue;
          if (dist2(en.pos, e.pos) < r * r) {
            seen.add(en.id);
            if (en.data?.immuneFirstborn) continue;
            if (Math.random() < chance) killEnemy(state, en);
          }
        }
        continue;
      }
      const dps = (d.dps as number) ?? 0;
      if (dps > 0) {
        const tick = 0.35;
        d.tickAcc = ((d.tickAcc as number) ?? tick) + dt;
        if ((d.tickAcc as number) >= tick) {
          d.tickAcc = (d.tickAcc as number) - tick;
          const r = (d.radius as number) ?? 90;
          const target = d.targetKind as string | undefined;
          // Locust swarm is a horizontal band, not a circle.
          const isBand = e.kind === "locustswarm" || e.kind === "livestockwave";
          const bw = (d.bandW as number) ?? 0;
          const bh = (d.bandH as number) ?? 0;
          for (const en of state.entities.values()) {
            if (en.team !== "enemy") continue;
            const cat = (en.data?.category as string | undefined) ?? "human";
            if (target === "animal" && cat !== "animal") continue;
            if (target === "livestock" && !LIVESTOCK_TARGET_KINDS.has(en.kind)) continue;
            if (target === "human" && cat !== "human") continue;
            let hit = false;
            if (isBand) {
              hit = Math.abs(wrapDelta(en.pos.x, e.pos.x, state.worldW)) < bw / 2 && Math.abs(wrapDelta(en.pos.y, e.pos.y, state.worldH)) < bh / 2;
            } else {
              hit = dist2(en.pos, e.pos) < r * r;
            }
            if (hit) {
              en.hp -= dps * tick;
              if (d.bleedOnce) {
                const bled = (d.bled ??= new Set<number>()) as Set<number>;
                if (!bled.has(en.id)) {
                  bled.add(en.id);
                  spawnVisualHazard(state, "bloodhit", { x: en.pos.x, y: en.pos.y - 14 }, 0.45, { seed: en.id, maxTtl: 0.45 });
                }
              }
              if (en.hp <= 0) killEnemy(state, en);
            }
          }
        }
      }
    } else if (e.team === "pickup") {
      // XP gems + coins + bonuses (wrapped so magnet works across world seam)
      const magnetR = (60 + state.level * 3) * magnetMultiplier(state);
      const dx = wrapDelta(p.pos.x, e.pos.x, state.worldW);
      const dy = wrapDelta(p.pos.y, e.pos.y, state.worldH);
      const d = Math.hypot(dx, dy);
      if (d < magnetR && d > 0.001) {
        const s = 260;
        if (!e.data?.pulled && (state.magnetBoostUntil ?? 0) > state.now) { (e.data ??= {}).pulled = 1; snd(state, "pickup.magnet"); }
        e.pos.x = wrap(e.pos.x + (dx / d) * s * dt, state.worldW);
        e.pos.y = wrap(e.pos.y + (dy / d) * s * dt, state.worldH);
      }
      if (d < 16 || (e.kind?.startsWith("bonus_") && d < 34)) {
        if (e.kind === "gem") {
          snd(state, "pickup.xp");
          state.xp += (e.data?.xp as number) ?? 1;
          while (state.xp >= state.xpToNext) levelUp(state);
        } else if (e.kind?.startsWith("bonus_")) {
          const kind = (e.data?.bonusKind as BonusKind) ?? "heart";
          BONUSES[kind].apply(state);
          snd(state, `bonus.${kind}`);
        }
        state.entities.delete(e.id);
      }
    }
  }

  // clean up dead enemies
  for (const e of Array.from(state.entities.values())) {
    if (e.team === "enemy" && e.hp <= 0) killEnemy(state, e);
  }

  // Ramses is untouchable while seated on his throne.
  if (state.ramsesId != null) {
    const r = state.entities.get(state.ramsesId);
    if (r && r.data?.seated) {
      r.hp = r.maxHp;
      // stay locked to throne position
      r.pos.x = r.data.throneX as number;
      r.pos.y = r.data.throneY as number;
    }
  }
}


// ---------- staff hitbox follows swing ----------
function applyStaffSwingHits(state: GameState, sw: Entity, _dt: number) {
  const d = sw.data!;
  // The swing always tracks Moses' CURRENT facing, so the visual staff and the
  // hit cone can never disagree (turning mid-swing flips both together).
  const facing = state.player.facing;
  d.facing = facing;
  sw.facing = facing;

  const dur = (d.dur as number) ?? MOSES_ATTACK.DUR;
  const windup = (d.windup as number) ?? MOSES_ATTACK.WINDUP;
  const fx = (d.maxTtl as number) ?? 0.18;
  // Nothing happens during the wind-up (frames 1-2): the impact — FX, hitbox
  // and damage — starts exactly when the sprite reaches frame 3.
  const elapsed = dur - (sw.ttl ?? 0);
  if (elapsed < windup) return;
  const progress = Math.max(0, Math.min(1, (elapsed - windup) / fx));
  // The hitbox is the staff's real trajectory: the segment from Moses' gripping
  // hand to the crook, using the exact same pivot and angle the renderer uses.
  const ang = mosesSwingAngle(progress);
  const { HAND, TIP, CX, H, PX } = MOSES_ART;
  const cx = state.player.pos.x + (HAND.x - CX) * PX * facing;
  const cy = state.player.pos.y + 8 - (H - HAND.y) * PX;
  const c = Math.cos(ang), s = Math.sin(ang);
  const tipX = cx + (TIP.x * c - TIP.y * s) * PX * facing;
  const tipY = cy + (TIP.x * s + TIP.y * c) * PX;


  const hit = (d.hit ??= new Set<number>()) as Set<number>;
  // Once a shield soldier has caught this swing it is spent: no enemy takes any
  // damage from it, not even the ones standing behind him.
  if (d.blocked) return;
  const stats = PLAGUES.staff.scale(state.plagues.get("staff") ?? 1);
  // Physical attack: scaled by the equipped weapon, not by the staff's magic.
  // A Staff of Moses blessing multiplies every hit of this one swing.
  const dmg = stats.dmg * damageMultiplier(state) * (weaponDamage(state) / 0.5);
  const tolerance = 14; // segment thickness
  // Frontal cone: same reach as the staff, opening slightly above and below
  // Moses' facing direction so a visually connecting swing always lands.
  const reach = (Math.hypot(tipX - cx, tipY - cy) + tolerance) * weaponReachMul(state);
  const candidates: Array<{ en: Entity; px: number; py: number }> = [];
  for (const en of state.entities.values()) {
    if (en.team !== "enemy") continue;
    if (hit.has(en.id)) continue;
    // Melee never reaches behind Moses' back.
    if (!inFrontOfMoses(state, en)) continue;
    // Distance from enemy to the staff line segment (cx,cy)-(tipX,tipY)
    const vx = tipX - cx, vy = tipY - cy;
    const wx = en.pos.x - cx, wy = en.pos.y - cy;
    const seglen2 = vx * vx + vy * vy;
    let t = (wx * vx + wy * vy) / (seglen2 || 1);
    t = Math.max(0, Math.min(1, t));
    const px = cx + vx * t, py = cy + vy * t;
    const dd = Math.hypot(en.pos.x - px, en.pos.y - py);
    // Radial melee zone centred on Moses: any direction within staff reach.
    const rx = wrapDelta(en.pos.x, state.player.pos.x, state.worldW);
    const ry = wrapDelta(en.pos.y, state.player.pos.y, state.worldH);
    // Spear collision shares the captured direction and evolved shaft reach.
    const spear = equippedWeapon(state).id === "spear";
    const aim = Number(state.equipFx?.weaponAimAngle ?? 0);
    const along = rx * Math.cos(aim) + ry * Math.sin(aim);
    const across = -rx * Math.sin(aim) + ry * Math.cos(aim);
    const inRange = spear
      ? along > 0 && along < spearAttack(equippedWeapon(state).evo).reach + en.radius * .4 && Math.abs(across) < 8 + en.radius * .6
      : dd < en.radius + tolerance || Math.hypot(rx, ry) < reach * 1.15 + en.radius;
    if (inRange) candidates.push({ en, px, py });
  }

  // A shield soldier in the swing's path stops it dead: metallic clang, sparks,
  // zero damage anywhere.

  // Weapons only sound on impact, once per swing however many foes it hits.
  // Axe and mace also sound when they hit the ground (weapons.ts).
  if (candidates.length) {
    const wid = equippedWeapon(state).id;
    // Branch keeps the staff hit; every other weapon has its own (Kenney CC0, 2026-12-04).
    const hitSound = wid === "branch" ? "weapon.staff.hit" : `weapon.${wid}.hit`;
    snd(state, hitSound, candidates[0].en.pos);
  }
  for (const { en, px, py } of candidates) {
    applyBlessing(en, sw.data);
    en.hp -= dmg;
    hit.add(en.id);
    weaponOnMeleeHit(state, en);
    // Small pixel-art blood burst on the enemy, at the staff contact point.
    // One of five variations is picked at random so hits never look identical.
    const bx = en.pos.x + (px - en.pos.x) * 0.5;
    const by = en.pos.y - en.radius * 0.6 + (py - en.pos.y) * 0.3;
    spawnVisualHazard(state, "staffblood", { x: bx, y: by }, 0.4, {
      variant: Math.floor(Math.random() * 5),
      seed: Math.floor(Math.random() * 1000),
      dirX: facing,
      maxTtl: 0.4,
    });
    // A committed agile pass cannot be displaced by the staff: contact only
    // affects health and feedback, never its locked trajectory.
    if (equippedWeapon(state).id !== 'axe' && !(en.kind === "agilesoldier" && en.data?.specialDash)) {
      const kx = en.pos.x - state.player.pos.x;
      const ky = en.pos.y - state.player.pos.y;
      const kd = Math.hypot(kx, ky) || 1;
      const kb = weaponKnockback(state);
      if (equippedWeapon(state).id === 'spear') {
        // Spear push slides over 0.22s (eased; integral = 0.11 * velocity) instead of teleporting.
        en.data ??= {};
        en.data.knockVx = (kx / kd) * kb / 0.11; en.data.knockVy = (ky / kd) * kb / 0.11;
        en.data.knockUntil = state.now + 0.22;
      } else {
        en.pos.x += (kx / kd) * kb;
        en.pos.y += (ky / kd) * kb;
      }
    }
    if (en.hp <= 0) killEnemy(state, en);
  }
}

/** Consume one incoming attack at the Shield Soldier and reuse its metal FX. */
function triggerShieldBlock(state: GameState, shield: Entity, source: Vec2) {
  shield.data ??= {};
  shield.data.blockAt = state.now;
  const sx = shield.pos.x + (source.x - shield.pos.x) * 0.42;
  const sy = shield.pos.y - shield.radius * 1.6;
  spawnVisualHazard(state, "shieldclang", { x: sx, y: sy }, 0.24, {
    seed: Math.floor(Math.random() * 1000),
    maxTtl: 0.24,
  });
  snd(state, "weapon.shield.block", shield.pos);
}


/** True while a staff swing hazard is still playing (never interrupt it). */
function staffSwingActive(state: GameState): boolean {
  for (const e of state.entities.values()) if (e.kind === "staffswing") return true;
  return false;
}

/**
 * Is at least one enemy inside Moses' frontal staff cone right now? Uses the
 * same geometry as applyStaffSwingHits, sampled at the swing's peak.
 */
function enemyInStaffCone(state: GameState): boolean {
  if (equippedWeapon(state).id === 'dagger') return daggerTarget(state) !== null;
  if (equippedWeapon(state).id === 'spear') {
    const reach = spearAttack(equippedWeapon(state).evo).reach;
    return [...state.entities.values()].some(en => en.team === 'enemy' && en.hp > 0 && wrapDist2(state, en.pos, state.player.pos) < (reach + en.radius) ** 2);
  }
  const facing = state.player.facing;
  const { HAND, TIP, CX, H, PX } = MOSES_ART;
  const cx = state.player.pos.x + (HAND.x - CX) * PX * facing;
  const cy = state.player.pos.y + 8 - (H - HAND.y) * PX;
  const ang = mosesSwingAngle(0.5);
  const c = Math.cos(ang), s = Math.sin(ang);
  const tipX = cx + (TIP.x * c - TIP.y * s) * PX * facing;
  const tipY = cy + (TIP.x * s + TIP.y * c) * PX;
  const reach = weaponIsRangedOnly(equippedWeapon(state).id) ? 360 : (Math.hypot(tipX - cx, tipY - cy) + 14) * weaponReachMul(state);
  for (const en of state.entities.values()) {
    if (en.team !== "enemy") continue;
    const ex = wrapDelta(en.pos.x, state.player.pos.x, state.worldW);
    const ey = wrapDelta(en.pos.y, state.player.pos.y, state.worldH);
    if (Math.hypot(ex, ey) < reach * 1.15 + en.radius) return true;
  }
  return false;
}

// ---------- red sea walls ----------
function applyRedSeaWallHits(state: GameState, wall: Entity) {
  const d = wall.data!;
  const hit = (d.hit ??= new Set<number>()) as Set<number>;
  const dmg = (d.dmg as number) * damageMultiplier(state) * magicMultiplier(state);
  const wallW = 60;
  for (const en of state.entities.values()) {
    if (en.team !== "enemy") continue;
    if (hit.has(en.id)) continue;
    if (Math.abs(en.pos.x - wall.pos.x) < wallW && Math.abs(en.pos.y - wall.pos.y) < (d.height as number)) {
      en.hp -= dmg;
      hit.add(en.id);
      if (en.hp <= 0) killEnemy(state, en);
    }
  }
}

function spawnEnemies(state: GameState, dt: number, ratePerSec: number) {
  const chance = ratePerSec * dt;
  if (Math.random() < chance) {
    const kind = pickEnemyKind(state);
    if (!kind) return;
    const def = ENEMY_DEFS[kind];
    const e = makeEnemy(state, kind, offscreenEnemySpawn(state, def.radius * 2));
    state.entities.set(e.id, e);
  }
}

/**
 * Moses' body box (feet → head) tested against a projectile's path this frame.
 * Returns the contact point, or null when nothing touched him.
 */
/**
 * Half-extent of what the projectile actually *draws*, so hit detection always
 * matches the pixels on screen. The sorcerer's ball of light is stamped out to
 * 3 art pixels of 3px (±9px) — its old 6px collider was smaller than the art,
 * which is why a ball could visibly touch Moses without registering.
 */
function projectileVisualRadius(e: Entity): number {
  switch (e.kind) {
    case "magelight": return 9;
    case "magebolt": return 9;
    case "ramsesorb": return 11;
    default: return e.radius ?? 4;
  }
}

/**
 * Swept world-space test of a projectile against Moses' whole visible body
 * (feet -> head), padded by the projectile's drawn size on both axes and
 * sub-stepped finely enough that a fast shot can never tunnel through him.
 * World wrapping is respected, so the check is never thrown off near a seam.
 */
function playerBodyHit(state: GameState, e: Entity, dt: number): Vec2 | null {
  const p = state.player;
  const r = projectileVisualRadius(e);
  const halfW = 13 + r;
  const top = p.pos.y - 58 - r;
  const bottom = p.pos.y + 8 + r;
  const prevX = e.pos.x - e.vel.x * dt;
  const prevY = e.pos.y - e.vel.y * dt;
  const travel = Math.hypot(e.pos.x - prevX, e.pos.y - prevY);
  // One sample every 3 world px at most — no frame-rate dependent gaps.
  const steps = Math.max(4, Math.min(64, Math.ceil(travel / 3)));
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const x = prevX + (e.pos.x - prevX) * t;
    const y = prevY + (e.pos.y - prevY) * t;
    const dx = wrapDelta(x, p.pos.x, state.worldW);
    const dy = wrapDelta(y, p.pos.y, state.worldH);
    if (Math.abs(dx) <= halfW && dy >= top - p.pos.y && dy <= bottom - p.pos.y) {
      return { x, y };
    }
  }
  return null;
}

function spawnEnemyProjectile(state: GameState, owner: Entity, dir: Vec2, kind: string, speed: number, dmg: number, ttl: number) {
  snd(state, kind === "flamingspear" ? "boss.spear" : kind === "ramsesorb" ? "enemy.mage.cast" : owner.kind === "chariotarcher" ? "enemy.chariot.shoot" : kind === "magelight" ? "enemy.mage.cast" : kind === "spear_e" ? "enemy.spear.throw" : "enemy.arrow", owner.pos);
  // Every shot leaves the weapon itself — bow string, spear tip, staff crystal —
  // never the middle of the shooter's body.
  const origin = weaponMuzzle(owner);

  const e: Entity = {
    id: state.nextId++,
    pos: { x: origin.x, y: origin.y },
    vel: { x: dir.x * speed, y: dir.y * speed },
    radius: 6,
    hp: 1, maxHp: 1,
    team: "projectile", facing: dir.x > 0 ? 1 : -1,
    animT: 0, born: state.now,
    ttl, dmg,
    ownerId: owner.id,
    kind,
    data: { enemyOwned: true, angle: Math.atan2(dir.y, dir.x) },
  };
  state.entities.set(e.id, e);
  // Sorcerer: magical energy bursts from the staff jewel on the exact frame
  // the ball is created (visual only).
  if (owner.kind === "mage") {
    spawnVisualHazard(state, "magecast", origin, 0.36, {
      seed: e.id * 53, dirX: dir.x, dirY: dir.y, maxTtl: 0.36,
    });
  }
  if (owner.kind === "spearsoldier" && kind === "spear_e") {
    owner.data!.spearInFlight = e.id;
  }
}

/**
 * White Leprosy: strike exactly one enemy — the nearest valid one to Moses.
 * Ramses is never a valid target, and an already-afflicted enemy is skipped so
 * effects can never stack. The affliction itself runs in tickLeprosy.
 */
function castLeprosy(state: GameState, duration: number): void {
  const p = state.player;
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  // Only foes Moses can actually see may be chosen.
  const maxD = Math.hypot(vw, vh) / 2;
  let best: Entity | undefined;
  let bestD = maxD * maxD;
  for (const en of state.entities.values()) {
    if (en.team !== "enemy" || en.kind === "ramses" || en.hp <= 0) continue;
    if (en.data?.leprosyUntil != null) continue;
    const d = wrapDist2(state, en.pos, p.pos);
    if (d < bestD) { bestD = d; best = en; }
  }
  if (!best) return;
  best.data ??= {};
  best.data.leprosyStart = state.now;
  best.data.leprosyUntil = state.now + duration;
  // Enough damage per second to waste the target away over the duration.
  best.data.leprosyDps = Math.max(1, best.hp) / duration;
  state.leprosyGlowStart = state.now;
  state.leprosyGlowUntil = state.now + 0.9;
  const tx = p.pos.x + wrapDelta(best.pos.x, p.pos.x, state.worldW);
  const ty = p.pos.y + wrapDelta(best.pos.y, p.pos.y, state.worldH);
  spawnVisualHazard(state, "leprosybeam", { x: p.pos.x, y: p.pos.y }, 0.45, {
    tx, ty, seed: best.id, maxTtl: 0.45,
  });
}

/** Per-frame White Leprosy affliction: slow wasting damage, then normal death. */
function tickLeprosy(state: GameState, en: Entity, dt: number): boolean {
  const until = en.data?.leprosyUntil as number | undefined;
  if (until == null) return false;
  if (en.kind === "ramses") { delete en.data!.leprosyUntil; return false; }
  en.hp -= ((en.data!.leprosyDps as number) ?? 0) * dt;
  if (en.hp <= 0 || state.now >= until) {
    delete en.data!.leprosyUntil;
    delete en.data!.leprosyStart;
    delete en.data!.leprosyDps;
    killEnemy(state, en);
    return true;
  }
  return false;
}

/** Enemy projectiles that tall props stop (arrows and spears, not magic). */
const SHOT_BLOCKED_KINDS = new Set(["arrow", "spear_e", "flamingspear"]);

function removeProjectile(state: GameState, projectile: Entity): void {
  state.entities.delete(projectile.id);
  if (projectile.ownerId == null) return;
  const owner = state.entities.get(projectile.ownerId);
  if (owner?.kind === "spearsoldier" && owner.data?.spearInFlight === projectile.id) {
    delete owner.data.spearInFlight;
  }
}

function castPlague(state: GameState, id: PlagueId, level: number) {
  const def = PLAGUES[id];
  const stats = def.scale(level);
  const dmul = damageMultiplier(state) * magicMultiplier(state);
  const p = state.player.pos;

  if (id === "leprosy") {
    castLeprosy(state, stats.ttl);
    snd(state, "plague.leprosy.cast");
    return;
  }
  const CAST_SOUND: Partial<Record<PlagueId, string>> = {
    serpent: "plague.serpent.cast", frogs: "plague.frogs.cast", gnats: "plague.gnats.cast", livestock: "plague.livestock.cast",
    locusts: "plague.locusts.cast", firstborn: "plague.firstborn.cast", darkness: "plague.darkness.cast", cloudpillar: "plague.pillar.cast", firepillar: "plague.firepillar.cast",
    fire: "plague.fire.cast",
  };
  const castSound = id === "hail" ? (state.hailFirePhase ? "plague.fire.cast" : null) : CAST_SOUND[id];
  if (castSound) snd(state, castSound);

  if (id === "staff") {
    // Damage handled per-frame in applyStaffSwingHits — spawn hazard only.
    const facing = state.player.facing;
    const range = (def.base.extra?.range ?? 70) + Math.min(level, 10) * 4;
    const halfArc = (def.base.extra?.arc ?? 1.05);
    const durMul = weaponSwingDurMul(state);
    const ranged = weaponIsRangedOnly(equippedWeapon(state).id);
    const sw: Entity = {
      id: state.nextId++,
      pos: { x: p.x, y: p.y },
      vel: { x: 0, y: 0 },
      radius: range,
      hp: 1, maxHp: 1,
      team: "hazard", facing,
      animT: 0, born: state.now,
      // The entity spans the whole attack cycle so the sprite animation can be
      // driven from it; the wind FX + hitbox only live inside the impact window
      // that starts when the sprite reaches frame 3.
      ttl: MOSES_ATTACK.DUR * durMul,
      kind: "staffswing",
      data: {
        range, halfArc, facing, dps: 0, staffLen: 60, hit: new Set<number>(),
        dur: MOSES_ATTACK.DUR * durMul, windup: ['axe', 'mace'].includes(equippedWeapon(state).id) ? GROUND_IMPACT_DELAY : equippedWeapon(state).id === 'spear' ? MOSES_ATTACK.DUR * durMul * .2 : MOSES_ATTACK.WINDUP * durMul, maxTtl: 0.18 * durMul,
        // Thrown-only weapons keep the throwing animation but deal no melee.
        blocked: ranged || equippedWeapon(state).id === 'dagger' ? 1 : 0,
        noFx: ranged || ['dagger', 'spear'].includes(equippedWeapon(state).id) ? 1 : 0,
        // Read before weaponOnCast spends the blessing.
        blessEvo: pendingBlessEvo(state), blessId: Number(state.equipFx?.blessId ?? 0),
      },
    };
    state.entities.set(sw.id, sw);
    // The equipped shop weapon adds its own projectiles / hazards / shockwaves.
    weaponOnCast(state, (kind, pos, ttl, data, team) => {
      const e: Entity = {
        id: state.nextId++, pos: { x: pos.x, y: pos.y }, vel: { x: 0, y: 0 },
        radius: 6, hp: 1, maxHp: 1, team: team ?? "projectile", facing: state.player.facing,
        animT: 0, born: state.now, ttl, kind, data,
      };
      state.entities.set(e.id, e);
      return e;
    }, stats.dmg * damageMultiplier(state) * (weaponDamage(state) / .5));
  } else if (id === "serpent") {
    let nearest: Entity | null = null;
    let bestD = Infinity;
    for (const en of state.entities.values()) {
      if (en.team !== "enemy") continue;
      const d2 = dist2(en.pos, p);
      if (d2 < bestD) { bestD = d2; nearest = en; }
    }
    const baseAngle = nearest
      ? Math.atan2(nearest.pos.y - p.y, nearest.pos.x - p.x)
      : (state.player.facing === 1 ? 0 : Math.PI);
    for (let i = 0; i < stats.count; i++) {
      const spread = (i - (stats.count - 1) / 2) * 0.14;
      const ang = baseAngle + spread;
      const e: Entity = {
        id: state.nextId++,
        // Serpents emerge from the foot of the staff in Moses' rear hand.
        pos: { x: p.x - state.player.facing * 14, y: p.y + 6 },
        vel: { x: Math.cos(ang) * stats.speed, y: Math.sin(ang) * stats.speed },
        radius: 10,
        hp: 1, maxHp: 1,
        team: "projectile", facing: Math.cos(ang) > 0 ? 1 : -1,
        animT: 0, born: state.now,
        dmg: stats.dmg * dmul,
        kind: "serpent",
        data: { pierce: 1, hit: new Set<number>(), angle: ang },
      };
      state.entities.set(e.id, e);
    }
  } else if (id === "flies") {
    return;
  } else if (id === "frogs") {
    for (let i = 0; i < stats.count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const e: Entity = {
        id: state.nextId++,
        pos: { x: p.x, y: p.y },
        vel: { x: Math.cos(ang) * stats.speed, y: Math.sin(ang) * stats.speed },
        radius: 12,
        hp: 1, maxHp: 1,
        team: "projectile", facing: Math.cos(ang) > 0 ? 1 : -1,
        animT: 0, born: state.now,
        ttl: stats.ttl, dmg: stats.dmg * dmul,
        kind: "frog",
        data: { pierce: 1, hit: new Set<number>(), hopT: 0, hopDur: 0.65 },
      };
      state.entities.set(e.id, e);
    }
  } else if (id === "gnats") {
    const count = Math.max(1, stats.count);
    for (let k = 0; k < count; k++) {
      const ang = Math.random() * Math.PI * 2;
      const radius = (def.base.extra?.radius ?? 55) + level * 4;
      const lobes: Array<{ cx: number; cy: number; r: number }> = [];
      const nLobes = 4 + Math.floor(Math.random() * 4);
      for (let li = 0; li < nLobes; li++) {
        const la = Math.random() * Math.PI * 2;
        const lr = Math.random() * radius * 0.85;
        lobes.push({ cx: Math.cos(la) * lr, cy: Math.sin(la) * lr * 0.75, r: radius * (0.28 + Math.random() * 0.4) });
      }
      const particles: Array<{ ox: number; oy: number; phase: number; amp: number }> = [];
      const nP = 40 + Math.floor(Math.random() * 18);
      for (let i = 0; i < nP; i++) {
        const lobe = lobes[Math.floor(Math.random() * lobes.length)];
        const rr = Math.sqrt(Math.random()) * lobe.r;
        const aa = Math.random() * Math.PI * 2;
        particles.push({ ox: lobe.cx + Math.cos(aa) * rr, oy: lobe.cy + Math.sin(aa) * rr, phase: Math.random() * Math.PI * 2, amp: 2 + Math.random() * 4 });
      }
      const e: Entity = {
        id: state.nextId++,
        pos: { x: p.x, y: p.y },
        vel: { x: Math.cos(ang) * stats.speed, y: Math.sin(ang) * stats.speed },
        radius,
        hp: 1, maxHp: 1,
        team: "hazard", facing: 1,
        animT: Math.random() * 10, born: state.now,
        ttl: stats.ttl,
        kind: "gnatswarm",
        data: { radius, dps: stats.dmg * dmul, tickAcc: 0, particles, lobes, maxTtl: stats.ttl, bleedOnce: true },
      };
      state.entities.set(e.id, e);
    }
  } else if (id === "blood") {
    const radius = Math.round(((def.base.extra?.radius ?? 65) + level * 4) * 0.5);
    const canvas = makeBloodPoolCanvas(radius);
    // Spawn on a random eligible enemy; never on empty ground.
    const target = pickRandomEnemy(state);
    if (!target) return;
    const px = target.pos.x, py = target.pos.y;
    snd(state, "plague.blood.cast", target.pos);
    const e: Entity = {
      id: state.nextId++,
      pos: { x: px, y: py },
      vel: { x: 0, y: 0 },
      radius,
      hp: 1, maxHp: 1,
      team: "hazard", facing: 1,
      animT: 0, born: state.now,
      ttl: stats.ttl,
      kind: "bloodpool",
      data: { radius, dps: stats.dmg * dmul, tickAcc: 0, canvas, maxTtl: stats.ttl, bleedOnce: true },
    };
    state.entities.set(e.id, e);
  } else if (id === "livestock") {
    spawnLivestockWave(state, { dps: stats.dmg * dmul, ttl: stats.ttl, bandH: 140 * plagueAreaMul(id, level) });
  } else if (id === "boils") {
    // Invisible emitter that follows Moses and drops red bubbles along his path.
    const lane = (state.entities.size % 3) - 1;
    const em: Entity = {
      id: state.nextId++, pos: { x: p.x, y: p.y }, vel: { x: 0, y: 0 }, radius: 1,
      hp: 1, maxHp: 1, team: "hazard", facing: 1, animT: 0, born: state.now,
      ttl: BOILS_TRAIL_SECONDS, kind: "boilstrail",
      data: { dps: 0, lastX: p.x, lastY: p.y, lane, dmg: stats.dmg * 2 * dmul, bubbleTtl: stats.ttl },
    };
    state.entities.set(em.id, em);
  } else if (id === "hail") {
    const stones = Math.max(1, stats.count);
    const R = (def.base.extra?.radius ?? 70) * plagueAreaMul(id, level);
    const freeze = (def.base.extra?.freeze ?? 2.5);
    if (state.hailFirePhase) {
      // Fire phase: the former Fire from Heaven, scaled by Hail's own level.
      const fs = PLAGUES.fire.scale(level);
      for (let i = 0; i < Math.max(1, fs.count); i++) spawnFireball(state, { dmg: fs.dmg * dmul, speed: fs.speed }, (PLAGUES.fire.base.extra?.radius ?? 110) * plagueAreaMul("hail", level));
    } else {
      for (let i = 0; i < stones; i++) spawnHailstone(state, { dmg: stats.dmg * dmul, speed: stats.speed, ttl: stats.ttl }, R, freeze);
    }
  } else if (id === "fire") {
    spawnFireball(state, { dmg: stats.dmg * dmul, speed: stats.speed }, (def.base.extra?.radius ?? 90) * plagueAreaMul(id, level));
  } else if (id === "locusts") {
    spawnLocustFlight(state, { dmg: stats.dmg * dmul, speed: stats.speed });
  } else if (id === "firstborn") {
    castFirstborn(state, stats, (def.base.extra?.ramsesDmg ?? 600) * dmul);
  } else if (id === "darkness") {
    state.darknessStart = state.now;
    state.darknessUntil = state.now + stats.ttl;
    state.darknessDur = stats.ttl;
  } else if (id === "redsea") {
    // Moses first raises and strikes his staff; the walls start at the strike.
    snd(state, "magic.special.charge");
    state.redSeaCast = { start: state.now, slamAt: state.now + RED_SEA_RAISE + RED_SEA_STRIKE, end: state.now + RED_SEA_RAISE + RED_SEA_STRIKE + RED_SEA_HOLD, stats, dmul };
  } else if (id === "cloudpillar" || id === "firepillar") {
    castPillar(state, id, stats, (def.base.extra?.radius ?? 80) * plagueAreaMul(id, level), dmul);
  }
}

// ---------- Red Sea miracle ----------
function castRedSea(state: GameState, stats: { dmg: number; speed: number; ttl: number }, dmul: number) {
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  const cx = state.camera.x;
  const cy = state.camera.y;
  const height = vh + 200;
  // left wall starts left of screen, moves right; right wall mirrors.
  const travel = vw / 2 + 40;
  const dur = travel / stats.speed;
  const leftFrom = cx - vw / 2 - 40;
  const rightFrom = cx + vw / 2 + 40;
  const target = cx;
  const mkWall = (fromX: number, sign: number) => {
    const e: Entity = {
      id: state.nextId++,
      pos: { x: fromX, y: cy },
      vel: { x: sign * stats.speed, y: 0 },
      radius: 30,
      hp: 1, maxHp: 1,
      team: "hazard", facing: 1,
      animT: 0, born: state.now,
      ttl: dur,
      kind: "redseawall",
      data: { dmg: stats.dmg, height: height / 2, hit: new Set<number>(), maxTtl: dur, sign, targetX: target },
    };
    state.entities.set(e.id, e);
  };
  mkWall(leftFrom, +1);
  mkWall(rightFrom, -1);
  // Central collision burst runs on game time (pause-safe) via a timer hazard.
  spawnVisualHazard(state, "redseatimer", { x: cx, y: cy }, dur, { height, wideDmg: stats.dmg * dmul, dmul });
}

function redSeaBurst(state: GameState, timer: Entity) {
  const d = timer.data!;
  snd(state, "plague.redsea.crash");
  const cx = timer.pos.x, cy = timer.pos.y;
  const height = d.height as number;
  const lv = state.plagues.get("redsea") ?? 1;
  const centerDmg = (PLAGUES.redsea.base.extra?.centerDmg ?? 440) * (1 + 0.25 * (Math.min(lv, 5) - 1) + 0.1 * Math.max(0, lv - 5)) * (d.dmul as number);
  const R = 180 * plagueAreaMul("redsea", lv);
  for (const en of [...state.entities.values()]) {
    if (en.team !== "enemy") continue;
    if (dist2(en.pos, { x: cx, y: cy }) < R * R) en.hp -= centerDmg;
    if (Math.abs(en.pos.y - cy) < height / 2) en.hp -= (d.wideDmg as number) * 0.5;
    if (en.hp <= 0) killEnemy(state, en);
  }
  spawnVisualHazard(state, "redseaburst", { x: cx, y: cy }, 0.7, { radius: 220, height, maxTtl: 0.7 });
  state.screenShake = Math.max(state.screenShake ?? 0, 22);
  state.screenFlash = Math.max(state.screenFlash ?? 0, 0.4);
}

// ---------- shared: pixel-particle cloud ----------
function buildCloudParticles(radius: number) {
  const lobes: Array<{ cx: number; cy: number; r: number }> = [];
  const nLobes = 4 + Math.floor(Math.random() * 4);
  for (let li = 0; li < nLobes; li++) {
    const la = Math.random() * Math.PI * 2;
    const lr = Math.random() * radius * 0.7;
    lobes.push({ cx: Math.cos(la) * lr, cy: Math.sin(la) * lr * 0.75, r: radius * (0.32 + Math.random() * 0.45) });
  }
  const particles: Array<{ ox: number; oy: number; phase: number; amp: number; size: number }> = [];
  const nP = 60 + Math.floor(Math.random() * 30);
  for (let i = 0; i < nP; i++) {
    const lobe = lobes[Math.floor(Math.random() * lobes.length)];
    const rr = Math.sqrt(Math.random()) * lobe.r;
    const aa = Math.random() * Math.PI * 2;
    particles.push({ ox: lobe.cx + Math.cos(aa) * rr, oy: lobe.cy + Math.sin(aa) * rr, phase: Math.random() * Math.PI * 2, amp: 1.5 + Math.random() * 3.5, size: Math.random() < 0.35 ? 3 : 2 });
  }
  return particles;
}

// Plague on Livestock: a full-screen-width band of particles sweeping from
// the top of the view to the bottom. It follows the camera horizontally so it
// always spans the whole screen; damage uses the shared 0.35 s band tick.
function spawnLivestockWave(state: GameState, opts: { dps: number; ttl: number; bandH: number }) {
  const vw = state.viewport?.w ?? 1280;
  const vh = state.viewport?.h ?? 720;
  const bandW = vw + 240;
  const bandH = opts.bandH;
  const travel = vh + bandH + 80;
  const particles: Array<{ ox: number; oy: number; phase: number; amp: number; size: number }> = [];
  const nP = Math.round((bandW * bandH) / 240);
  for (let i = 0; i < nP; i++) {
    // Denser in the middle rows, thinning toward the leading/trailing edges.
    const v = (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
    particles.push({ ox: (Math.random() - 0.5) * bandW, oy: v * bandH, phase: Math.random() * Math.PI * 2, amp: 1.5 + Math.random() * 3.5, size: Math.random() < 0.35 ? 3 : 2 });
  }
  const e: Entity = {
    id: state.nextId++,
    pos: { x: state.camera.x, y: state.camera.y - vh / 2 - bandH / 2 - 40 },
    vel: { x: 0, y: travel / opts.ttl },
    radius: 1, hp: 1, maxHp: 1,
    team: "hazard", facing: 1, animT: 0, born: state.now,
    ttl: opts.ttl,
    kind: "livestockwave",
    data: { dps: opts.dps, tickAcc: 0, particles, maxTtl: opts.ttl, targetKind: "livestock", bandW, bandH },
  };
  state.entities.set(e.id, e);
}

function spawnDriftingCloud(state: GameState, opts: { kind: string; radius: number; dps: number; ttl: number; speed: number; targetKind?: string; chance?: number }) {
  const p = state.player.pos;
  const ang = Math.random() * Math.PI * 2;
  const spawnR = 220 + Math.random() * 60;
  const particles = buildCloudParticles(opts.radius);
  const driftAng = Math.random() * Math.PI * 2;
  const e: Entity = {
    id: state.nextId++,
    pos: { x: p.x + Math.cos(ang) * spawnR, y: p.y + Math.sin(ang) * spawnR },
    vel: { x: Math.cos(driftAng) * opts.speed, y: Math.sin(driftAng) * opts.speed },
    radius: opts.radius,
    hp: 1, maxHp: 1,
    team: "hazard", facing: 1,
    animT: Math.random() * 10, born: state.now,
    ttl: opts.ttl,
    kind: opts.kind,
    data: { radius: opts.radius, dps: opts.dps, tickAcc: 0, particles, maxTtl: opts.ttl, targetKind: opts.targetKind, chance: opts.chance },
  };
  state.entities.set(e.id, e);
}

function spawnHailstone(state: GameState, stats: { dmg: number; speed: number; ttl: number }, impactRadius = 70, freezeDur = 2.5) {
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  const tx = state.camera.x + rand(-vw / 2 + 40, vw / 2 - 40);
  const ty = state.camera.y + rand(-vh / 2 + 40, vh / 2 - 40);
  const fallDist = 240 + Math.random() * 70;
  const startX = tx - fallDist * 0.3;
  const startY = ty - fallDist;
  const ttl = fallDist / stats.speed;
  const e: Entity = {
    id: state.nextId++,
    pos: { x: startX, y: startY },
    vel: { x: (tx - startX) / ttl, y: (ty - startY) / ttl },
    radius: 8,
    hp: 1, maxHp: 1,
    team: "projectile", facing: 1,
    animT: 0, born: state.now,
    ttl, dmg: stats.dmg,
    kind: "hailstone",
    data: { impactY: ty, radius: impactRadius, freeze: freezeDur },
  };
  state.entities.set(e.id, e);
}

function spawnFireball(state: GameState, stats: { dmg: number; speed: number }, radius: number) {
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  const tx = state.camera.x + rand(-vw / 2 + 60, vw / 2 - 60);
  const ty = state.camera.y + rand(-vh / 2 + 60, vh / 2 - 60);
  const fallDist = 300 + Math.random() * 80;
  const startX = tx - fallDist * 0.4;
  const startY = ty - fallDist;
  const ttl = fallDist / stats.speed;
  const e: Entity = {
    id: state.nextId++,
    pos: { x: startX, y: startY },
    vel: { x: (tx - startX) / ttl, y: (ty - startY) / ttl },
    radius: 10,
    hp: 1, maxHp: 1,
    team: "projectile", facing: 1,
    animT: 0, born: state.now,
    ttl, dmg: stats.dmg,
    kind: "fireball",
    data: { impactY: ty, radius },
  };
  state.entities.set(e.id, e);
}

function spawnVisualHazard(state: GameState, kind: string, pos: Vec2, ttl: number, data: Record<string, unknown>) {
  const e: Entity = {
    id: state.nextId++,
    pos: { x: pos.x, y: pos.y },
    vel: { x: 0, y: 0 },
    radius: 4,
    hp: 1, maxHp: 1,
    team: "hazard", facing: 1,
    animT: 0, born: state.now,
    ttl,
    kind,
    data: { ...data, dps: 0, maxTtl: ttl },
  };
  state.entities.set(e.id, e);
}

/** Plague of Darkness movement multiplier for enemies (champions unaffected). */
export const DARKNESS_ENEMY_SLOW = 0.25;
/** Lifetime of the cosmetic flame left where a fire-killed enemy fell. */
const CORPSE_FLAME_SECONDS = 2;
/** Red Sea casting pose timings (seconds): raise, strike down, hold on the ground. */
export const RED_SEA_RAISE = 0.55;
export const RED_SEA_STRIKE = 0.14;
export const RED_SEA_HOLD = 0.35;
/** Locusts per side (top and bottom) in one attack. */
const LOCUSTS_PER_SIDE = 3;

export function redSeaCasting(state: GameState): boolean {
  return !!state.redSeaCast && state.now < state.redSeaCast.end;
}

function tickRedSeaCast(state: GameState) {
  const rc = state.redSeaCast;
  if (!rc) return;
  if (!rc.spawned && state.now >= rc.slamAt) {
    rc.spawned = true;
    castRedSea(state, rc.stats, rc.dmul);
    snd(state, "plague.redsea.slam");
    state.screenShake = Math.max(state.screenShake ?? 0, 8);
    const p = state.player;
    spawnVisualHazard(state, "agiledust", { x: p.pos.x + p.facing * 22, y: p.pos.y + 6 }, 0.4, { seed: p.id, scale: 1.4 });
  }
  if (state.now >= rc.end) delete state.redSeaCast;
}

/** Three locusts dive from the top edge and three climb from the bottom. */
function spawnLocustFlight(state: GameState, stats: { dmg: number; speed: number }) {
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  const cam = state.camera;
  const ttl = (vh + 180) / stats.speed;
  for (const dir of [1, -1] as const) {
    for (let i = 0; i < LOCUSTS_PER_SIDE; i++) {
      const lane = (i + 0.5) / LOCUSTS_PER_SIDE - 0.5;
      const baseX = cam.x + lane * vw * 0.8 + rand(-40, 40);
      const e: Entity = {
        id: state.nextId++,
        pos: { x: baseX, y: cam.y - dir * (vh / 2 + 70) + rand(-20, 20) },
        vel: { x: 0, y: dir * stats.speed * rand(0.9, 1.1) },
        radius: 16,
        hp: 1, maxHp: 1,
        team: "projectile", facing: dir === 1 ? 1 : -1,
        animT: Math.random() * 10, born: state.now,
        ttl, dmg: stats.dmg,
        kind: "locust",
        // dir 1 = flying down (front-facing art), -1 = flying up (back art).
        data: { dir, baseX, amp: rand(28, 52), freq: rand(1.3, 2.1), phase: Math.random() * Math.PI * 2, hit: new Set<number>(), pierce: true },
      };
      state.entities.set(e.id, e);
    }
  }
}

// ---------- Death of the Firstborn: branching white discharges ----------
function castFirstborn(state: GameState, stats: { count: number; speed: number; ttl: number }, ramsesDmg: number) {
  const p = state.player;
  // The Angel of Light appears beside Moses, stays anchored there, and every
  // branch grows from the tip of its sword.
  const angelPos = { x: p.pos.x - p.facing * 64, y: p.pos.y - 6 };
  spawnVisualHazard(state, "firstbornangel", angelPos, stats.ttl + ANGEL_FADE, {});
  const so = angelSwordOffset();
  const tip = { x: angelPos.x + so.x, y: angelPos.y + so.y };
  const claimed = firstbornClaims(state);
  const targets: Entity[] = [];
  const pool: Array<{ en: Entity; d: number }> = [];
  for (const en of state.entities.values()) {
    if (en.team !== "enemy" || en.hp <= 0 || en.data?.seated || en.data?.downedUntil != null || claimed.has(en.id)) continue;
    pool.push({ en, d: wrapDist2(state, en.pos, p.pos) });
  }
  pool.sort((a, b) => a.d - b.d);
  for (const { en } of pool) { if (targets.length >= stats.count) break; targets.push(en); }
  for (let i = 0; i < stats.count; i++) {
    const tgt = targets[i];
    const ang = -Math.PI / 2 + (i - (stats.count - 1) / 2) * 0.55;
    const e: Entity = {
      id: state.nextId++,
      pos: { x: tip.x, y: tip.y },
      vel: { x: 0, y: 0 },
      radius: 6, hp: 1, maxHp: 1,
      team: "hazard", facing: 1,
      animT: 0, born: state.now,
      ttl: stats.ttl,
      kind: "firstbornbolt",
      data: {
        dps: 0, maxTtl: stats.ttl, targetId: tgt?.id, speed: stats.speed, ramsesDmg,
        heading: ang, seed: Math.floor(Math.random() * 1e6),
        path: [{ x: tip.x, y: tip.y }], walk: 0,
      },
    };
    state.entities.set(e.id, e);
  }
}

function firstbornClaims(state: GameState): Set<number> {
  const set = new Set<number>();
  for (const b of state.entities.values()) {
    if (b.kind === "firstbornbolt" && !b.data?.done && b.data?.targetId != null) set.add(b.data.targetId as number);
  }
  return set;
}

function tickFirstbornBolt(state: GameState, e: Entity, dt: number) {
  const d = e.data!;
  if (d.done) return;
  let tgt = d.targetId != null ? state.entities.get(d.targetId as number) : undefined;
  if (!tgt || tgt.team !== "enemy" || tgt.hp <= 0 || tgt.data?.downedUntil != null) {
    // Target gone: pick the nearest unclaimed enemy, if any is in reach.
    d.targetId = undefined;
    const claimed = firstbornClaims(state);
    let best: Entity | undefined, bd = 420 * 420;
    for (const en of state.entities.values()) {
      if (en.team !== "enemy" || en.hp <= 0 || en.data?.seated || en.data?.downedUntil != null || claimed.has(en.id)) continue;
      const dd = wrapDist2(state, en.pos, e.pos);
      if (dd < bd) { bd = dd; best = en; }
    }
    tgt = best;
    if (tgt) d.targetId = tgt.id;
  }
  // Steer gently toward the target's body with a slow crackling wander.
  let heading = d.heading as number;
  if (tgt) {
    const dx = wrapDelta(tgt.pos.x, e.pos.x, state.worldW);
    const dy = wrapDelta(tgt.pos.y - 14, e.pos.y, state.worldH);
    const want = Math.atan2(dy, dx);
    let diff = want - heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    heading += Math.max(-4 * dt, Math.min(4 * dt, diff));
  }
  const wander = Math.sin(state.now * 9 + (d.seed as number)) * 0.9;
  const dir = heading + wander * 0.35;
  const sp = d.speed as number;
  e.pos.x += Math.cos(dir) * sp * dt;
  e.pos.y += Math.sin(dir) * sp * dt;
  d.heading = heading;
  const path = d.path as Vec2[];
  const last = path[path.length - 1];
  if (Math.hypot(e.pos.x - last.x, e.pos.y - last.y) >= 9) {
    path.push({ x: e.pos.x, y: e.pos.y });
    if (path.length > 70) path.shift();
  }
  if (!tgt) return;
  const hx = wrapDelta(tgt.pos.x, e.pos.x, state.worldW);
  const hy = wrapDelta(tgt.pos.y - 14, e.pos.y, state.worldH);
  if (hx * hx + hy * hy < (tgt.radius + 10) ** 2) {
    // One strike per branch, one branch per target: the branch is done now.
    d.done = true;
    path.push({ x: tgt.pos.x, y: tgt.pos.y - 14 });
    e.ttl = Math.min(e.ttl ?? 0, 0.3);
    d.fadeFrom = e.ttl;
    spawnVisualHazard(state, "firstbornhit", { x: tgt.pos.x, y: tgt.pos.y - 14 }, 0.35, { seed: tgt.id });
    snd(state, "plague.firstborn.strike", tgt.pos);
    if (tgt.kind === "ramses") {
      tgt.hp -= d.ramsesDmg as number;
      if (tgt.hp <= 0) killEnemy(state, tgt);
    } else {
      killEnemy(state, tgt);
    }
  }
}

// ---------- Pillar of Cloud (containment) & Pillar of Fire (burning) ----------
// Two separate attacks: each cast raises one zone on a random enemy (or beside
// Moses when no enemy is around).
function castPillar(state: GameState, id: "cloudpillar" | "firepillar", stats: { dmg: number; ttl: number }, radius: number, dmul: number) {
  const p = state.player.pos;
  const en = pickRandomEnemy(state);
  const side = id === "cloudpillar" ? -1 : 1;
  const pos: Vec2 = en ? { x: en.pos.x, y: en.pos.y } : { x: p.x + side * 150, y: p.y + rand(-40, 40) };
  const extra: Record<string, unknown> = id === "firepillar" ? { burnDps: stats.dmg * dmul, tickAcc: 0 } : {};
  const z: Entity = {
    id: state.nextId++, pos, vel: { x: 0, y: 0 }, radius,
    hp: 1, maxHp: 1, team: "hazard", facing: 1, animT: Math.random() * 10, born: state.now,
    ttl: stats.ttl, kind: id === "cloudpillar" ? "pillarcloud" : "pillarfire",
    data: { radius, maxTtl: stats.ttl, endAt: state.now + stats.ttl, seed: Math.floor(Math.random() * 1e6), dps: 0, ...extra },
  };
  state.entities.set(z.id, z);
}

function tickPillarZone(state: GameState, z: Entity, dt: number) {
  const d = z.data!;
  const r = d.radius as number;
  const endAt = d.endAt as number;
  if (z.kind === "pillarcloud") {
    // Anyone inside the cloud is trapped until the cloud lifts.
    for (const en of state.entities.values()) {
      if (en.team !== "enemy" || en.kind === "ramses" || en.data?.cageUntil != null) continue;
      if (wrapDist2(state, en.pos, z.pos) < r * r) {
        const ed = (en.data ??= {});
        ed.cageUntil = endAt; ed.cageX = z.pos.x; ed.cageY = z.pos.y; ed.cageR = Math.max(4, r - en.radius * 0.5);
      }
    }
    return;
  }
  // Fire: entering marks an enemy as burning until the fire dies; burning
  // enemies take the zone's damage once per tick, inside or outside.
  const tick = 0.35;
  d.tickAcc = ((d.tickAcc as number) ?? 0) + dt;
  const doTick = (d.tickAcc as number) >= tick;
  if (doTick) d.tickAcc = (d.tickAcc as number) - tick;
  for (const en of [...state.entities.values()]) {
    if (en.team !== "enemy") continue;
    const ed = (en.data ??= {});
    if (wrapDist2(state, en.pos, z.pos) < r * r) { ed.burnUntil = endAt; ed.burnZone = z.id; }
    if (doTick && ed.burnZone === z.id && state.now < (ed.burnUntil as number)) {
      en.hp -= (d.burnDps as number) * tick;
      if (en.hp <= 0) killEnemy(state, en);
    }
  }
}

// ---------- orbiting flies ----------
/** Enemy kinds the Plague on Livestock can harm (dogs, wolves, lions, camels, horse knights, chariots). */
const LIVESTOCK_TARGET_KINDS = new Set(["jackal", "wolf", "lion", "camel", "spearknight", "chariotarcher"]);
const FLY_INTERCEPT_RADIUS = 14;
/** Radius of the flies' circle around Moses (was 58 until 2026-12-22). */
const FLY_ORBIT_RADIUS = 72;
/** A foe touched by a fly is stung (Flies damage) and slowed; one sting per foe per FLY_STING_GAP seconds. */
const FLY_STING_GAP = 0.4;
const FLY_SLOW_SECONDS = 1.2;
const BOILS_TRAIL_SECONDS = 4;
const BOILS_BUBBLE_SPACING = 30;

function syncOrbitFlies(state: GameState, dt: number) {
  const targetCount = state.plagues.get("flies") ?? 0;
  const ids = (state.orbitFlyIds ??= []);
  for (let i = ids.length - 1; i >= 0; i--) if (!state.entities.has(ids[i])) ids.splice(i, 1);
  while (ids.length < targetCount) {
    const e: Entity = {
      id: state.nextId++,
      pos: { x: state.player.pos.x, y: state.player.pos.y },
      vel: { x: 0, y: 0 },
      radius: 8,
      hp: 1, maxHp: 1,
      team: "orbit", facing: 1,
      animT: Math.random() * 10, born: state.now,
      kind: "fly",
      data: { hitCd: new Map<number, number>() },
    };
    state.entities.set(e.id, e);
    ids.push(e.id);
  }
  while (ids.length > targetCount) {
    const id = ids.pop();
    if (id != null) state.entities.delete(id);
  }
  const count = ids.length;
  if (count === 0) return;
  const orbitSpeed = 2.4;
  const radius = FLY_ORBIT_RADIUS;
  const t = state.now;
  for (let i = 0; i < count; i++) {
    const e = state.entities.get(ids[i]);
    if (!e) continue;
    const a = t * orbitSpeed + (i / count) * Math.PI * 2;
    e.pos.x = state.player.pos.x + Math.cos(a) * radius;
    e.pos.y = state.player.pos.y + Math.sin(a) * radius;
    e.facing = Math.cos(a) > 0 ? 1 : -1;
    e.animT = t * 14;
  }
  // Flies are a shield: they destroy enemy projectiles they touch and never die.
  for (const pr of state.entities.values()) {
    if (pr.team !== "projectile" || !pr.data?.enemyOwned) continue;
    for (let i = 0; i < count; i++) {
      const f = state.entities.get(ids[i]);
      if (!f) continue;
      if (wrapDist2(state, pr.pos, f.pos) < (pr.radius + FLY_INTERCEPT_RADIUS) ** 2) {
        spawnVisualHazard(state, "deathpuff", pr.pos, 0.36, { variant: Math.floor(Math.random() * 6), seed: pr.id, scale: 0.55 });
        snd(state, "plague.flies.block", pr.pos);
        removeProjectile(state, pr);
        break;
      }
    }
  }
  // Foes that walk into the circle are stung and slowed (one check per foe near the ring).
  const sting = PLAGUES.flies.scale(targetCount).dmg * damageMultiplier(state) * magicMultiplier(state);
  const reach = radius + 40;
  for (const en of state.entities.values()) {
    if (en.team !== "enemy" || en.hp <= 0 || en.data?.seated || isAllyFoe(en)) continue;
    if (wrapDist2(state, en.pos, state.player.pos) > reach * reach) continue;
    const ed = (en.data ??= {});
    if (state.now - ((ed.flyStingAt as number) ?? -9) < FLY_STING_GAP) continue;
    for (let i = 0; i < count; i++) {
      const f = state.entities.get(ids[i]);
      if (!f || wrapDist2(state, en.pos, f.pos) > (en.radius + FLY_INTERCEPT_RADIUS) ** 2) continue;
      ed.flyStingAt = state.now;
      ed.slowUntil = Math.max(Number(ed.slowUntil ?? 0), state.now + FLY_SLOW_SECONDS);
      en.hp -= sting;
      if (en.hp <= 0) killEnemy(state, en);
      break;
    }
  }
}

/** Random living enemy, preferring ones on screen; Ramses on his throne excluded. */
function pickRandomEnemy(state: GameState): Entity | undefined {
  const vw = (state.viewport?.w ?? 800) / 2, vh = (state.viewport?.h ?? 600) / 2;
  const onScreen: Entity[] = [], all: Entity[] = [];
  for (const en of state.entities.values()) {
    if (en.team !== "enemy" || en.hp <= 0 || en.data?.seated) continue;
    all.push(en);
    if (Math.abs(wrapDelta(state.camera.x, en.pos.x, state.worldW)) < vw && Math.abs(wrapDelta(state.camera.y, en.pos.y, state.worldH)) < vh) onScreen.push(en);
  }
  const pool = onScreen.length ? onScreen : all;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : undefined;
}

/** How long a dead foe's body takes to fade away (see "corpse" in GameCanvas). */
export const DEATH_FADE_SECONDS = 0.45;

function killEnemy(state: GameState, e: Entity) {
  // Ramses cannot die from normal death — clamp.
  if (e.kind === "ramses") {
    // Ramses falls into a pyramid tomb and revives after the champion revive time.
    if (e.data && e.data.downedUntil == null) {
      e.hp = 0;
      snd(state, "boss.defeated");
      spawnRamsesMorph(state, e, "death");
      e.data.downedUntil = state.now + ALLY_REVIVE_SECONDS;
      e.data.downedAt = state.now;
      e.data.leapPhase = "idle"; e.data.atkPhase = "idle";
    }
    return;
  }
  if (!state.entities.has(e.id)) return;
  // Moses' own attacks never kill a sealed ally; only enemy blows do.
  if (e.data?.sealed && !e.data.sealFall) { e.hp = Math.max(1, Number(e.data.sealHp ?? e.maxHp)); return; }
  weaponOnEnemyDeath(state, e, (kind, pos, ttl, data, team) => {
    const x: Entity = {
      id: state.nextId++, pos: { x: pos.x, y: pos.y }, vel: { x: 0, y: 0 },
      radius: 6, hp: 1, maxHp: 1, team: team ?? "hazard", facing: 1,
      animT: 0, born: state.now, ttl, kind, data,
    };
    state.entities.set(x.id, x);
    return x;
  }, (a, b) => wrapDist2(state, a, b));
  state.entities.delete(e.id);
  state.kills++;
  snd(state, e.kind === "chariotarcher" ? "enemy.death.elite" : e.radius >= 24 ? "enemy.death.large" : e.radius >= 13 ? "enemy.death.medium" : "enemy.death.small", e.pos);
  // Death: the body fades out, sinking a little, inside a puff of dust. A statue
  // (Stone Staff) has already faded and just crumbles into grey dust instead.
  const stoneDeath = e.data?.stoneUntil != null;
  if (!stoneDeath) {
    const snap: Entity = { ...e, pos: { ...e.pos }, vel: { x: 0, y: 0 }, hp: e.maxHp, data: { ...e.data } };
    for (const k of ["blindUntil", "bleedDps", "liftAt", "brawlHitAt", "axeFreezeUntil", "knockUntil"]) delete snap.data![k];
    spawnVisualHazard(state, "corpse", e.pos, DEATH_FADE_SECONDS, { snap });
  }
  // Mantle of the Cloud: the foe crumbles into dust in the helmet colour.
  const dustTint = e.data?.dustTint as string | undefined;
  spawnVisualHazard(state, "deathpuff", e.pos, dustTint ? 0.9 : 0.7, {
    variant: Math.floor(Math.random() * 6),
    seed: Math.floor(Math.random() * 100000),
    scale: Math.max(0.75, Math.min(1.35, e.radius / 16)),
    kind: e.kind, stone: stoneDeath ? 1 : 0, tint: dustTint,
  });
  const gem: Entity = {
    id: state.nextId++,
    pos: { x: e.pos.x, y: e.pos.y },
    vel: { x: 0, y: 0 },
    radius: 8,
    hp: 1, maxHp: 1,
    team: "pickup", facing: 1,
    animT: 0, born: state.now,
    kind: "gem",
    data: { xp: (e.data?.xp as number) ?? 1 },
  };
  state.entities.set(gem.id, gem);
  // (bonuses now spawn randomly in the world, not from kills)
}

// ---------- world bonus spawner ----------
function tickBonusSpawns(state: GameState, dt: number) {
  let cd = (state.bonusSpawnCd ?? 12) - dt;
  if (cd <= 0) {
    cd = 22 + Math.random() * 18;
    // count current bonuses
    let count = 0;
    for (const e of state.entities.values()) {
      if (e.team === "pickup" && typeof e.kind === "string" && e.kind.startsWith("bonus_")) count++;
    }
    if (count < 5) {
      const p = state.player.pos;
      const ang = Math.random() * Math.PI * 2;
      const r = 260 + Math.random() * 260;
      const kind = rollBonusKind();
      snd(state, "pickup.bonus.appear");
      const b: Entity = {
        id: state.nextId++,
        pos: { x: wrap(p.x + Math.cos(ang) * r, state.worldW), y: wrap(p.y + Math.sin(ang) * r, state.worldH) },
        vel: { x: 0, y: 0 },
        radius: 14,
        hp: 1, maxHp: 1,
        team: "pickup", facing: 1,
        animT: Math.random() * 10, born: state.now,
        kind: `bonus_${kind}`,
        data: { bonusKind: kind },
      };
      resolveObstacles(b.pos, b.radius + 12, state);
      state.entities.set(b.id, b);
    }
  }
  state.bonusSpawnCd = cd;
}


// ---------- allied champions (common system; data in allies.ts) ----------
/** Brawl spacing (px between the two bodies) and pace for Divine Light. */
const BRAWL_GAP = 14, BRAWL_SPEED = 60, BRAWL_HIT_EVERY = .7;
/** Each brawl blow also takes this share of the victim's max HP, so fights end in deaths. */
const BRAWL_MAXHP_PER_HIT = .14;
/** Stone Staff: share of max HP an enemy champion loses when its stone wears off. */
const STONE_TOUGH_HP_LOSS = .4;
function brawlTick(state: GameState, e: Entity, dt: number, pick?: (o: Entity) => boolean, maxD = Infinity): Entity | null {
  const d = e.data!;
  let foe: Entity | null = null, best = maxD * maxD;
  for (const o of state.entities.values()) {
    if (o === e || o.team !== "enemy" || o.hp <= 0) continue;
    if (pick ? !pick(o) : !(Number(o.data?.brawlUntil ?? 0) > state.now)) continue;
    const d2 = wrapDist2(state, e.pos, o.pos);
    if (d2 < best) { best = d2; foe = o; }
  }
  e.vel.x = 0; e.vel.y = 0;
  if (foe) {
    const vx = wrapDelta(foe.pos.x, e.pos.x, state.worldW), vy = wrapDelta(foe.pos.y, e.pos.y, state.worldH);
    const dist = Math.hypot(vx, vy) || 1;
    const reach = e.radius + foe.radius + BRAWL_GAP;
    e.facing = vx > 0 ? 1 : -1;
    if (dist > reach) {
      // A blind, wary walk: never snapped together.
      const step = Math.min(BRAWL_SPEED * dt, dist - reach);
      e.vel.x = vx / dist * BRAWL_SPEED; e.vel.y = vy / dist * BRAWL_SPEED;
      e.pos.x += vx / dist * step; e.pos.y += vy / dist * step;
      e.animT += dt;
    } else if (d.brawlStrikeAt == null && state.now >= Number(d.brawlNext ?? 0)) {
      // Wind up the enemy's own attack animation; the blow lands mid-swing.
      const melee = meleeFor(e);
      const dur = melee?.dur ?? .3;
      if (melee) { d[melee.key] = state.now; d.atkHitDone = true; }
      d.brawlNext = state.now + Math.max(BRAWL_HIT_EVERY, dur) + Math.random() * .25;
      d.brawlStrikeAt = state.now + dur * (melee ? (melee.wins[0][0] + melee.wins[0][1]) / 2 : .4);
      d.brawlFoeId = foe.id;
      d.brawlDirX = vx / dist; d.brawlDirY = vy / dist;
      if (!melee) d.brawlHitAt = state.now; // no attack animation: lunge instead (see GameCanvas)
    }
  }
  if (d.brawlStrikeAt != null && state.now >= Number(d.brawlStrikeAt)) {
    delete d.brawlStrikeAt;
    const target = state.entities.get(Number(d.brawlFoeId));
    if (target && target.team === "enemy" && target.hp > 0) {
      const tx = wrapDelta(target.pos.x, e.pos.x, state.worldW), ty = wrapDelta(target.pos.y, e.pos.y, state.worldH);
      const td = Math.hypot(tx, ty) || 1;
      if (td <= e.radius + target.radius + BRAWL_GAP + 24) {
        target.hp -= Number(d.brawlDmg ?? 5) + (isToughFoe(target) ? 0 : target.maxHp * BRAWL_MAXHP_PER_HIT);
        target.data ??= {};
        target.data.knockVx = tx / td * 10 / .11; target.data.knockVy = ty / td * 10 / .11;
        target.data.knockUntil = state.now + .22;
        spawnVisualHazard(state, "hitspark", { x: target.pos.x, y: target.pos.y - 14 }, .18, { seed: target.id, small: 1, maxTtl: .18 });
        spawnVisualHazard(state, "staffblood", { x: target.pos.x, y: target.pos.y - 14 }, .4, {
          variant: Math.floor(Math.random() * 5), seed: Math.floor(Math.random() * 1000), dirX: tx >= 0 ? 1 : -1, maxTtl: .4,
        });
        if (target.hp <= 0) killEnemy(state, target);
        if (target.data?.sealed) { target.data.sealHp = target.hp; }
      }
    }
  }
  // Knockback still slides a brawler, eased like everywhere else.
  const kU = d.knockUntil as number | undefined;
  if (kU != null) {
    if (state.now < kU) {
      const f = (kU - state.now) / .22 * knockTaken(e.kind);
      e.pos.x += Number(d.knockVx) * f * dt; e.pos.y += Number(d.knockVy) * f * dt;
    } else delete d.knockUntil;
  }
  resolveObstacles(e.pos, e.radius, state, e);
  return foe;
}

/**
 * Light of the Covenant: a sealed foe hunts the nearest enemy with its own
 * attack (the Divine Light brawl), or walks back beside Moses when none is
 * near. Damage from Moses' side is undone here: its health is `sealHp`.
 */
function sealedTick(state: GameState, e: Entity, dt: number): void {
  const d = e.data!;
  if (d.sealUntil != null && state.now >= Number(d.sealUntil)) {
    // Jethro's conversion wore off: an enemy again, with the health it has left.
    for (const k of ["sealed", "sealUntil", "sealAt", "sealHp", "convertedUntil", "brawlStrikeAt", "brawlFoeId", "brawlHitAt", "tgtId", "tgtAt"]) delete d[k];
    return;
  }
  e.hp = Math.min(e.maxHp, Number(d.sealHp ?? e.hp));
  d.sealHp = e.hp;
  delete d.stoneUntil; delete d.stoneAt; delete d.axeFreezeUntil; delete d.brawlUntil; delete d.blindUntil;
  const foe = brawlTick(state, e, dt, (o) => !o.data?.sealed && !(o.kind === "ramses" && (o.data?.seated || o.data?.downedUntil != null)), 520);
  if (foe || d.brawlStrikeAt != null) return;
  const p = state.player;
  const vx = wrapDelta(p.pos.x, e.pos.x, state.worldW), vy = wrapDelta(p.pos.y, e.pos.y, state.worldH);
  const dist = Math.hypot(vx, vy) || 1;
  if (dist > 90) {
    const sp = 95;
    e.vel.x = vx / dist * sp; e.vel.y = vy / dist * sp;
    e.pos.x += e.vel.x * dt; e.pos.y += e.vel.y * dt;
    e.facing = vx > 0 ? 1 : -1;
    resolveObstacles(e.pos, e.radius, state, e);
  }
}

function champHelpers(state: GameState): ChampHelpers {
  return {
    wrapDelta,
    killEnemy: (en) => killEnemy(state, en),
    spawn: (kind, pos, ttl, data) => {
      const e: Entity = {
        id: state.nextId++, pos: { x: pos.x, y: pos.y }, vel: { x: 0, y: 0 },
        radius: 6, hp: 1, maxHp: 1, team: "hazard", facing: 1,
        animT: 0, born: state.now, ttl, kind, data: { maxTtl: ttl, ...data },
      };
      state.entities.set(e.id, e);
      return e;
    },
  };
}

function allyTargetValid(state: GameState, id: number | undefined): Entity | undefined {
  if (id == null) return undefined;
  const t = state.entities.get(id);
  if (!t || t.team !== "enemy" || t.hp <= 0) return undefined;
  if (t.kind === "ramses" && (t.data?.seated || t.data?.downedUntil != null)) return undefined;
  if (isAllyFoe(t)) return undefined; // turned by Jethro: on Moses' side now
  return t;
}

function updateCompanion(state: GameState, e: Entity, dt: number) {
  const d = (e.data ??= {});
  const def = allyDef(e.kind);
  e.vel.x = 0; e.vel.y = 0;
  if (!def) return;
  // Invocation lockout — the champion is untouchable while the summon light plays.
  if (d.summonUntil && state.now < (d.summonUntil as number)) return;
  // Fallen: a grave stays where they fell until the revival timer expires.
  if (d.downedUntil) {
    if (state.now < (d.downedUntil as number)) return;
    d.downedUntil = undefined;
    snd(state, "event.champion.revive", e.pos);
    d.standupUntil = state.now + 0.6;
    e.hp = e.maxHp;
    d.targetId = undefined;
  }
  if (d.standupUntil && state.now < (d.standupUntil as number)) return;
  if (d.standupUntil) d.standupUntil = undefined;

  // Attack timeline in progress: stand still until it finishes.
  if (d.attackT != null) {
    const prevT = d.attackT as number;
    const t = Math.max(0, prevT - dt);
    d.attackT = t;
    const total = def.windup + def.action;
    const impactAt = total - def.windup - def.action * (def.impactFrac ?? 0);
    if (!d.attackResolved && t <= impactAt) {
      resolveAllyAttack(state, e, def);
      d.attackResolved = true;
    }
    if (t <= 0) delete d.attackT;
    return;
  }

  // Off-screen recovery: walk back toward the player's visible area (camera
  // centre), never teleport. Normal behaviour resumes once visible again.
  if (!inViewport(state, e.pos, 0)) {
    // The way back is worked out at most every ROUTE_MIN_INTERVAL, then followed.
    if (canRefreshRoute(d, state.now) || !d.homeDir) {
      markRouteRefresh(d, state.now, Math.random() * 0.1);
      const dx = wrapDelta(state.camera.x, e.pos.x, state.worldW);
      const dy = wrapDelta(state.camera.y, e.pos.y, state.worldH);
      const dd = Math.hypot(dx, dy) || 1;
      d.homeDir = { x: dx / dd, y: dy / dd };
    }
    const home = d.homeDir as Vec2;
    const spd = def.moveSpeed * 1.6;
    e.vel.x = home.x * spd; e.vel.y = home.y * spd;
    e.pos.x += e.vel.x * dt; e.pos.y += e.vel.y * dt;
    faceAlly(e, home.x, state.now);
    resolveObstacles(e.pos, e.radius, state, e);
    wrapPos(state, e.pos);
    d.atkCd = Math.max(0, ((d.atkCd as number) ?? 0) - dt);
    return;
  }

  // Re-evaluate target and path every ALLY_RETARGET_SECONDS (staggered per champion).
  if (d.routeAt == null) d.routeAt = state.now - ROUTE_MIN_INTERVAL + Math.random() * ALLY_RETARGET_SECONDS;
  let target = allyTargetValid(state, d.targetId as number | undefined);
  // Lost targets wait for the next permitted refresh (never every frame).
  if (canRefreshRoute(d, state.now)) {
    markRouteRefresh(d, state.now, Math.random() * 0.1);
    let best: Entity | undefined;
    let bestD = 900 * 900;
    for (const en of state.entities.values()) {
      if (en.team !== "enemy" || en.hp <= 0) continue;
      if (en.kind === "ramses" && (en.data?.seated || en.data?.downedUntil != null)) continue;
      // Enemies Jethro turned fight for Moses: no champion goes after them, and Jethro skips Ramses.
      if (isAllyFoe(en) || (def.attack === "convert" && en.kind === "ramses")) continue;
      const d2 = wrapDist2(state, en.pos, e.pos);
      if (d2 < bestD) { bestD = d2; best = en; }
    }
    target = best;
    d.targetId = best?.id;
    d.retreatDir = allyRetreatDir(state, e);
    // The heading toward the target is fixed until the next refresh.
    if (best) {
      const cx = wrapDelta(best.pos.x, e.pos.x, state.worldW), cy = wrapDelta(best.pos.y, e.pos.y, state.worldH);
      const cd = Math.hypot(cx, cy) || 1;
      d.chaseDir = { x: cx / cd, y: cy / cd };
    } else d.chaseDir = undefined;
  }

  d.atkCd = ((d.atkCd as number) ?? 0) - dt;
  if (def.attack === "trail") {
    // Abihu never attacks: he roams at random, leaving flames behind him
    // (championAbilities.updateChampionAlly); they hit with his shop damage.
    d.lastDmg = staffStrikeDamage(state) * (((d.atkPct as number) ?? 100) / 100);
    allyWander(e, def, dt, true);
    resolveObstacles(e.pos, e.radius, state, e);
    wrapPos(state, e.pos);
    return;
  }
  if (def.attack === "heal" || def.attack === "ward") {
    // Ithamar only casts when he or the nearest champion has no shield.
    if ((d.atkCd as number) <= 0 && (def.attack !== "ward" || wardTargets(state, champHelpers(state), e).length > 0)) {
      d.attackT = def.windup + def.action;
      d.attackResolved = false;
      d.atkCd = def.cooldown;
    } else allyRetreat(e, def, dt);
    return;
  }
  if (target) {
    const dx = wrapDelta(target.pos.x, e.pos.x, state.worldW);
    const dy = wrapDelta(target.pos.y, e.pos.y, state.worldH);
    const dd = Math.hypot(dx, dy) || 1;
    faceAlly(e, dx, state.now, 6);
    const reach = championRange(e, def) + target.radius;
    if (dd <= reach) {
      if ((d.atkCd as number) <= 0) {
        // The blow always faces its target, whatever the turn hold says.
        e.facing = dx > 0 ? 1 : -1;
        d.faceAt = state.now;
        d.attackT = def.windup + def.action;
        d.attackTMax = def.windup + def.action;
        d.attackWindup = def.windup;
        d.attackSwing = def.action;
        d.attackResolved = false;
        d.attackDir = { x: dx / dd, y: dy / dd };
        d.attackTarget = { x: e.pos.x + dx, y: e.pos.y + dy };
        d.attackNearestId = target.id;
        d.atkCd = def.cooldown * championCooldownMul(e);
        d.fxSeed = Math.floor(Math.random() * 100000);
      } else {
        allyRetreat(e, def, dt);
      }
    } else if ((d.atkCd as number) > 0) {
      // Between attacks: back away from nearby threats instead of standing idle.
      allyRetreat(e, def, dt);
    } else {
      // Walk along the heading chosen at the last route refresh (not re-aimed every frame).
      const c = (d.chaseDir as Vec2 | undefined) ?? (d.chaseDir = { x: dx / dd, y: dy / dd });
      e.vel.x = c.x * def.moveSpeed; e.vel.y = c.y * def.moveSpeed;
      e.pos.x += e.vel.x * dt; e.pos.y += e.vel.y * dt;
      faceAlly(e, c.x, state.now);
    }
  } else {
    // No valid target until the next permitted refresh: keep moving.
    allyRetreat(e, def, dt);
  }
  resolveObstacles(e.pos, e.radius, state, e);
  wrapPos(state, e.pos);
}

/** Champions closer than this (px) to each other drift apart. */
const CHAMPION_SPACING = 72;

/**
 * Champions tend to pick the same target and flee the same threats, so they
 * walk as a group. Keep the group, but give each one some room: a soft push
 * away from any other standing champion inside CHAMPION_SPACING.
 */
function spaceChampion(state: GameState, e: Entity, dt: number) {
  const d = e.data;
  if (!d || d.downedUntil || d.attackT != null || d.standupUntil || (d.summonUntil && state.now < (d.summonUntil as number))) return;
  let px = 0, py = 0;
  for (const npcId of state.npcs.values()) {
    if (npcId === e.id) continue;
    const o = state.entities.get(npcId);
    if (!o || o.data?.downedUntil) continue;
    const dx = wrapDelta(e.pos.x, o.pos.x, state.worldW);
    const dy = wrapDelta(e.pos.y, o.pos.y, state.worldH);
    const dd = Math.hypot(dx, dy);
    if (dd >= CHAMPION_SPACING) continue;
    const w = 1 - dd / CHAMPION_SPACING;
    // Exactly on top of each other: split along a direction fixed by the ids.
    const ux = dd > 0.01 ? dx / dd : Math.cos(e.id * 2.4), uy = dd > 0.01 ? dy / dd : Math.sin(e.id * 2.4);
    px += ux * w; py += uy * w;
  }
  if (!px && !py) return;
  const pl = Math.hypot(px, py);
  const spd = 90 * Math.min(1, pl);
  e.pos.x += (px / pl) * spd * dt; e.pos.y += (py / pl) * spd * dt;
  resolveObstacles(e.pos, e.radius, state, e);
  wrapPos(state, e.pos);
}

/**
 * Retreat heading away from nearby enemies (closer ones weigh more). Picks the
 * best of 12 headings that is not blocked by an obstacle. Undefined = no threat.
 */
function allyRetreatDir(state: GameState, e: Entity): Vec2 | undefined {
  let fx = 0, fy = 0;
  const R2 = ALLY_THREAT_RADIUS * ALLY_THREAT_RADIUS;
  for (const en of state.entities.values()) {
    if (en.team !== "enemy" || en.hp <= 0) continue;
    const dx = wrapDelta(e.pos.x, en.pos.x, state.worldW);
    const dy = wrapDelta(e.pos.y, en.pos.y, state.worldH);
    const d2 = dx * dx + dy * dy;
    if (d2 > R2 || d2 < 1) continue;
    const w = 1 / d2;
    fx += dx * w; fy += dy * w;
  }
  const fl = Math.hypot(fx, fy);
  if (fl < 1e-9) return undefined;
  fx /= fl; fy /= fl;
  const obs = state.obstacles ?? [];
  let best: Vec2 | undefined, bestScore = -Infinity;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cx = Math.cos(a), cy = Math.sin(a);
    const probe = { x: e.pos.x + cx * 40, y: e.pos.y + cy * 40 };
    const blocked = obs.some((o) => wrapDist2(state, o.pos, probe) < (o.r + e.radius) ** 2);
    const score = cx * fx + cy * fy - (blocked ? 3 : 0);
    if (score > bestScore) { bestScore = score; best = { x: cx, y: cy }; }
  }
  return best;
}

/** Between attacks: move away from threats; roam when nothing is close. */
/** A champion turns around at most once per ALLY_TURN_HOLD and ignores tiny sideways offsets, so a foe crossing in front no longer flips the sprite several times a second. */
const ALLY_TURN_HOLD = 0.35;
function faceAlly(e: Entity, dx: number, now: number, deadZone = 0.15) {
  const want = dx > 0 ? 1 : -1;
  if (want === e.facing || Math.abs(dx) < deadZone) return;
  const d = e.data!;
  if (now - ((d.faceAt as number) ?? -9) < ALLY_TURN_HOLD) return;
  e.facing = want;
  d.faceAt = now;
}

function allyRetreat(e: Entity, def: AllyDef, dt: number) {
  const d = e.data!;
  const r = d.retreatDir as Vec2 | undefined;
  if (!r) return allyWander(e, def, dt);
  // smooth turning toward the latest retreat heading
  const goal = Math.atan2(r.y, r.x);
  let a = (d.wanderAng as number) ?? goal;
  let diff = Math.atan2(Math.sin(goal - a), Math.cos(goal - a));
  a += Math.sign(diff) * Math.min(Math.abs(diff), 6 * dt);
  d.wanderAng = a;
  e.vel.x = Math.cos(a) * def.moveSpeed; e.vel.y = Math.sin(a) * def.moveSpeed;
  e.pos.x += e.vel.x * dt; e.pos.y += e.vel.y * dt;
}

/** Randomized, smoothly-turning roam used while an attack is on cooldown. */
function allyWander(e: Entity, def: AllyDef, dt: number, keepWalking = false) {
  const d = e.data!;
  d.wanderT = ((d.wanderT as number) ?? 0) - dt;
  if ((d.wanderT as number) <= 0) {
    d.wanderGoal = Math.random() * Math.PI * 2;
    d.wanderT = 0.6 + Math.random() * 1.4;
    d.wanderPause = !keepWalking && Math.random() < 0.2;
  }
  let a = (d.wanderAng as number) ?? (d.wanderGoal as number);
  let diff = (d.wanderGoal as number) - a;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  a += Math.sign(diff) * Math.min(Math.abs(diff), 3 * dt);
  d.wanderAng = a;
  if (d.wanderPause) return;
  const spd = def.moveSpeed * 0.6;
  e.vel.x = Math.cos(a) * spd; e.vel.y = Math.sin(a) * spd;
  e.pos.x += e.vel.x * dt; e.pos.y += e.vel.y * dt;
}

function allyHitEnemy(state: GameState, en: Entity, dmg: number) {
    en.hp -= dmg;
  spawnVisualHazard(state, "hitspark", { x: en.pos.x, y: en.pos.y - 14 }, 0.18, { seed: Math.floor(Math.random() * 99999), small: 1 });
  if (en.hp <= 0) killEnemy(state, en);
}

function staffStrikeDamage(state: GameState): number {
  // Weapon damage is relative to the free starter (Branch of the Tree of Life,
  // 0.5), so the default loadout leaves the classic staff strike unchanged.
  return PLAGUES.staff.scale(state.plagues.get("staff") ?? 1).dmg * damageMultiplier(state) * (weaponDamage(state) / 0.5);
}

function resolveAllyAttack(state: GameState, ally: Entity, def: AllyDef) {
  const d = ally.data!;
  const dir = (d.attackDir as Vec2) ?? { x: ally.facing, y: 0 };
  // Every champion hits for a percentage of Miriam's broom (= Staff of Moses
  // strike) taken from the purchased shop evolution.
  const dmg = staffStrikeDamage(state) * (((d.atkPct as number) ?? 100) / 100);
  d.lastDmg = dmg;
  const seed = (d.fxSeed as number) ?? 1;
  const H = champHelpers(state);
  if (resolveChampionAttack(state, ally, def, dmg, H)) return;
  if (def.attack === "broom") {
    // The broom head is the hit: its reach at full swing defines the contact
    // point, never the champion's own body.
    const c = { x: ally.pos.x + dir.x * def.range, y: ally.pos.y + dir.y * def.range };
    const hr = def.hitRadius * broomRadiusMul(ally);
    for (const en of [...state.entities.values()]) {
      if (en.team !== "enemy" || en.hp <= 0) continue;
      if (en.kind === "ramses" && (en.data?.seated || en.data?.downedUntil != null)) continue;
      if (wrapDist2(state, en.pos, c) < (hr + en.radius) ** 2) allyHitEnemy(state, en, dmg);
    }
    spawnVisualHazard(state, "allydust", c, 0.5, { seed, radius: hr });
    classicChampionExtras(state, ally, def, dmg, c, H);
  } else if (def.attack === "water") {
    // Water leaves the basket and travels to the target as a real projectile.
    const evo = champEvo(ally);
    const spd = 300;
    // Each level throws farther (I 1.5 s, II 1.75 s, III 2 s of flight) and hits harder.
    const flight = 1.25 + 0.25 * evo;
    const jetDmg = dmg * (1.3 + 0.2 * evo);
    // Spawn exactly at the basket in the sprite (scaled, mirrored by facing);
    // `lift` is the basket's height above the ground point for the renderer.
    const sc = def.sprite.scale ?? 1;
    const origin = { x: ally.pos.x + (def.sprite.FX.x - def.sprite.CX) * sc * ally.facing, y: ally.pos.y };
    const lift0 = (def.sprite.H - def.sprite.FX.y) * sc - 10;
    const w: Entity = {
      id: state.nextId++,
      pos: origin,
      vel: { x: dir.x * spd, y: dir.y * spd },
      radius: 9,
      hp: 1, maxHp: 1,
      team: "projectile", facing: ally.facing,
      animT: 0, born: state.now,
      ttl: flight, dmg: jetDmg,
      kind: "bolt",
      data: { hit: new Set<number>(), boltKind: "allywater", lift0, seed, ttl0: flight, len: 8 + 3 * evo, angle: Math.atan2(dir.y, dir.x), splashR: def.hitRadius * (champEvo(ally) >= 2 ? 1.4 : 1), push: champEvo(ally) >= 2 ? 1 : 0 },
    };
    state.entities.set(w.id, w);
    classicChampionExtras(state, ally, def, dmg, origin, H);
  } else if (def.attack === "horn") {
    // Sound waves expand forward from the horn in a cone.
    const R = def.hitRadius;
    for (const en of [...state.entities.values()]) {
      if (en.team !== "enemy") continue;
      if (en.kind === "ramses" && (en.data?.seated || en.data?.downedUntil != null)) continue;
      const dx = wrapDelta(en.pos.x, ally.pos.x, state.worldW);
      const dy = wrapDelta(en.pos.y, ally.pos.y, state.worldH);
      const dd = Math.hypot(dx, dy);
      if (dd > R + en.radius) continue;
      if (dd > 1 && (dx * dir.x + dy * dir.y) / dd < 0.45) continue;
      allyHitEnemy(state, en, dmg);
      // Short, smooth push away from the horn; Ramses and a committed agile
      // dash are not displaced.
      if (en.kind !== "ramses" && !(en.kind === "agilesoldier" && en.data?.specialDash)) {
        en.data ??= {};
        const k = dd > 1 ? dd : 1;
        en.data.knockVx = (dd > 1 ? dx / k : dir.x) * 260 * hornKnockMul(ally);
        en.data.knockVy = (dd > 1 ? dy / k : dir.y) * 260 * hornKnockMul(ally);
        en.data.knockUntil = state.now + 0.22;
      }
    }
    spawnVisualHazard(state, "allyhorn", { x: ally.pos.x, y: ally.pos.y }, 0.6, {
      seed, radius: R, angle: Math.atan2(dir.y, dir.x), allyId: ally.id,
    });
  }
}

function downCompanion(state: GameState, n: Entity) {
  if (n.data?.downedUntil) return;
  n.hp = 0;
  if (!n.data) n.data = {};
  snd(state, "event.champion.down", n.pos);
  n.data.downedUntil = state.now + ALLY_REVIVE_SECONDS;
  delete n.data.attackT;
}

// ---------- leveling ----------
function levelUp(state: GameState) {
  state.xp -= state.xpToNext;
  state.level++;
  state.xpToNext = Math.floor(5 + state.level * 3 + state.level ** 1.35);
  state.player.maxHp += 5;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 15);
  restoreShield(state, SHIELD_CONFIG.levelUpRestore);
  boostFx(state, "heal", "shieldUp");
  offerUpgrades(state);
  snd(state, "event.levelup");
}

/** Shared champion damage: real HP loss, hit feedback, and the death/grave path. */
/** Champions plus sealed foes: everything enemies may strike besides Moses. */
function allyBodies(state: GameState): Entity[] {
  const out: Entity[] = [];
  for (const npcId of state.npcs.values()) {
    const n = state.entities.get(npcId);
    if (!n || n.data?.downedUntil) continue;
    if (n.data?.summonUntil && state.now < (n.data.summonUntil as number)) continue;
    out.push(n);
  }
  for (const n of sealedAllies(state)) out.push(n);
  return out;
}

function damageAlly(state: GameState, n: Entity, dmg: number, fxAt?: Vec2, projectile = false) {
  if (n.data?.sealed) {
    // A sealed foe only loses health to enemy blows (see sealedTick).
    n.data.sealHp = Number(n.data.sealHp ?? n.hp) - dmg;
    n.hp = n.data.sealHp as number;
    if (fxAt) spawnVisualHazard(state, "hitspark", fxAt, 0.18, { seed: n.id, small: 1 });
    if (n.hp <= 0) { n.data.sealFall = 1; killEnemy(state, n); }
    return;
  }
  if (n.data?.downedUntil) return;
  if (wardAbsorb(state, n, projectile)) return;
  n.hp -= dmg;
  if (fxAt) spawnVisualHazard(state, "hitspark", fxAt, 0.18, { seed: n.id, small: 1 });
  if (n.hp <= 0) downCompanion(state, n);
}

function testChampionLevel(state: GameState, npcId: string): number {
  return Math.max(1, Math.min(3, Math.floor(Number(state.testMap?.championLevels?.[npcId] ?? 1)) || 1));
}

/** Entities a champion spawned for itself (birds, beams...), removed with it. */
function dropChampionEntities(state: GameState, allyId: number): void {
  for (const [id, e] of state.entities) if (e.data?.ownerId === allyId) state.entities.delete(id);
}

/** Test Map: send a recruited champion away. */
export function dismissCompanion(state: GameState, npcId: import("./types").NpcId): void {
  const allyId = state.npcs.get(npcId);
  if (allyId == null) return;
  dropChampionEntities(state, allyId);
  state.entities.delete(allyId);
  state.npcs.delete(npcId);
  state.newNpcs.delete(npcId);
}

/** Test Map: switch a recruited champion to another evolution in place. */
export function setCompanionLevel(state: GameState, npcId: import("./types").NpcId, evo: number): void {
  const ally = state.entities.get(state.npcs.get(npcId) ?? -1);
  if (!ally) return;
  const d = (ally.data ??= {});
  if (Number(d.evo ?? 1) === evo) return;
  const ce = findChampion(npcId)?.evolutions[evo - 1];
  const ratio = ally.maxHp > 0 ? ally.hp / ally.maxHp : 1;
  if (ce) ally.maxHp = Math.round(CHAMPION_REFERENCE_HP * ce.healthPct / 100);
  ally.hp = Math.max(1, Math.round(ally.maxHp * ratio));
  d.evo = evo;
  d.atkPct = ce?.attackPct ?? 100;
  // Level-bound helpers (Aaron's birds...) are rebuilt for the new level.
  dropChampionEntities(state, ally.id);
  delete d.birdsSpawned;
}

export function summonCompanion(state: GameState, npcId: import("./types").NpcId) {
  const def = allyDef(npcId);
  if (!def || state.npcs.has(npcId)) return;
  const vw = state.viewport?.w ?? 800;
  const vh = state.viewport?.h ?? 600;
  const m = 80;
  const px = state.camera.x + rand(-vw / 2 + m, vw / 2 - m);
  const py = state.camera.y + rand(-vh / 2 + m, vh / 2 - m);
  // Stats come from the purchased (selected) shop evolution; the Test Map uses its chosen level.
  const evo = state.testMap ? testChampionLevel(state, npcId) : (summonableChampions().find((c) => c.id === npcId)?.evolution ?? 1);
  const ce = findChampion(npcId)?.evolutions[evo - 1];
  const maxHp = ce ? Math.round(CHAMPION_REFERENCE_HP * ce.healthPct / 100) : def.maxHp;
  const ally: Entity = {
    id: state.nextId++,
    pos: { x: px, y: py },
    vel: { x: 0, y: 0 },
    radius: 12,
    hp: maxHp, maxHp,
    team: "ally", facing: 1,
    animT: 0, born: state.now,
    kind: npcId,
    data: { atkCd: 1.0, summonUntil: state.now + 1.0, evo, atkPct: ce?.attackPct ?? 100 },
  };
  state.entities.set(ally.id, ally);
  state.npcs.set(npcId, ally.id);
  state.newNpcs.add(npcId);
  // One-shot invocation blast: clears ordinary enemies around the arrival point.
  for (const en of [...state.entities.values()]) {
    if (en.team !== "enemy" || en.kind === "ramses") continue;
    if (wrapDist2(state, en.pos, ally.pos) < def.invokeRadius * def.invokeRadius) {
      en.hp = 0;
      killEnemy(state, en);
    }
  }
  spawnVisualHazard(state, "allyinvoke", ally.pos, CHAMPION_ARRIVAL_SECONDS, { seed: Math.floor(Math.random() * 99999), radius: def.invokeRadius });
  pushNotification(state, `+ ${def.name}`, "#ffd070");
  snd(state, "event.champion.summon");
}

function offerUpgrades(state: GameState) {
  const choices: UpgradeChoice[] = [];
  const active = state.plagues;

  // Plague level-ups.
  // Each plague evolves independently with no cap.
  for (const [id, lvl] of active) {
    const def = PLAGUES[id];
    choices.push({
      id: `${id}-up-${lvl + 1}`,
      plague: id,
      title: `${def.name} — Evolution ${lvl + 1}`,
      description: evolutionNote(id, lvl + 1),
      apply: (s) => s.plagues.set(id, (s.plagues.get(id) ?? 1) + 1),
    });
  }

  // Plague unlock (only next in biblical order). The card is guaranteed once
  // within its unlock window (unlockForced); otherwise it competes with the
  // other cards. Test Map runs with an explicit ability selection never
  // unlock anything beyond it.
  let forcedUnlock: UpgradeChoice | null = null;
  if (!state.testMap?.abilities) for (const id of PLAGUE_ORDER) {
    if (active.has(id)) continue;
    const def = PLAGUES[id];
    if (state.level < def.unlockLevel) break;
    const card: UpgradeChoice = {
      id: `${id}-unlock`,
      plague: id,
      title: `Unlock: ${def.name}`,
      description: def.description,
      scripture: def.scripture,
      isUnlock: true,
      apply: (s) => {
        s.plagues.set(id, 1);
        s.plagueCooldown.set(id, 0.5);
        s.newPlagues.add(id);
        pushNotification(s, `Unlocked: ${def.name}`, "#c4a24a");
      },
    };
    if (unlockForced(def, state.level)) forcedUnlock = card;
    else choices.push(card);
    break;
  }

  // Passive upgrades.
  for (const pid of PASSIVE_ORDER) {
    const def = PASSIVES[pid];
    if (passiveRank(state, pid) >= def.maxRank) continue;
    choices.push({
      id: `passive-${pid}-${state.level}`,
      title: def.title,
      description: def.description,
      apply: (s) => def.apply(s),
    });
  }

  // Champion — a summoning opportunity opens every 15 levels (isChampionLevel)
  // and persists until a champion is recruited. In a normal run the player
  // chooses among ALL the champions they own in the shop and haven't summoned
  // yet (maintainer, 2026-12-22: not just the first three); owning none leaves
  // the opportunity untouched. The Test Map keeps the random pick.
  let companion: UpgradeChoice[] = [];
  if (isChampionLevel(state.level)) state.championOfferPending = true;
  if (state.championOfferPending) {
    if (state.testMap) {
      const available = ALLY_POOL.filter((id) => !state.npcs.has(id));
      if (available.length) {
        const npcId = available[Math.floor(Math.random() * available.length)];
        const def = allyDef(npcId)!;
        companion = [{
          id: `npc-${npcId}-${state.level}`,
          npc: npcId,
          isCompanion: true,
          isUnlock: true,
          title: `Champion: ${def.name}`,
          description: def.description,
          scripture: def.scripture,
          apply: (s) => { s.championOfferPending = false; summonCompanion(s, npcId); },
        }];
      }
    } else {
      const owned = summonableChampions()
        .map((c) => c.id as import("./types").NpcId)
        .filter((id) => ALLY_POOL.includes(id) && !state.npcs.has(id));
      companion = owned.map((npcId) => {
        const def = allyDef(npcId)!;
        return {
          id: `npc-${npcId}-${state.level}`,
          npc: npcId,
          isCompanion: true,
          isUnlock: true,
          title: `Champion: ${def.name}`,
          description: def.description,
          scripture: def.scripture,
          apply: (s: GameState) => { s.championOfferPending = false; summonCompanion(s, npcId); },
        };
      });
    }
  }

  // Shuffle non-companion choices; cap to 3 (or fewer when champions are offered).
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  const picks = choices.slice(0, Math.max(0, 3 - companion.length - (forcedUnlock && companion.length < 3 ? 1 : 0)));
  if (forcedUnlock && companion.length < 3) picks.splice(Math.floor(Math.random() * (picks.length + 1)), 0, forcedUnlock);
  picks.push(...companion);
  if (picks.length === 0) return;
  state.levelUpPending = picks;
}

export function applyUpgrade(state: GameState, choice: UpgradeChoice) {
  choice.apply(state);
  // Champion picks play their arrival from summonCompanion.
  if (!choice.npc) snd(state, choice.isUnlock ? "event.plague.unlock" : choice.plague ? "event.plague.evolve" : "event.blessing");
  state.levelUpPending = null;
}

export function dismissNewPlague(state: GameState, id: PlagueId) {
  state.newPlagues.delete(id);
}

export function dismissNewNpc(state: GameState, id: import("./types").NpcId) {
  state.newNpcs.delete(id);
}

// Re-export for callers who might need enemy defs (unused today, keeps tree-shake happy).
export { ENEMY_DEFS };
