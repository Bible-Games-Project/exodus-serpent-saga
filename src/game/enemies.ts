import { ROUTE_MIN_INTERVAL } from "./routing";
// Modular enemy registry. Each entry defines stats + behaviour hook.
// New enemies can be added purely as data; engine dispatches by `behavior`.
import type { Entity, GameState, Vec2 } from "./types";
import { snd } from "./audio/gameSound";
import { ARCHER_SHOOT_DUR } from "./archerArt";
import { SPEAR_THROW_DUR } from "./spearSoldierArt";
import { SPEAR_KNIGHT_ART } from "./spearKnightArt";
import { gaitRadPerPx, KNIGHT_GALLOP, KNIGHT_WALK } from "./horseGait";

const KNIGHT_WALK_RAD_PER_PX = gaitRadPerPx(KNIGHT_WALK, 1, SPEAR_KNIGHT_ART.PX);
const KNIGHT_RUN_RAD_PER_PX = gaitRadPerPx(KNIGHT_GALLOP, 1, SPEAR_KNIGHT_ART.PX);
import { MAGE_CAST_DUR } from "./mageArt";


export type EnemyBehavior =
  | "chase"       // classic melee chase
  | "ranged"      // keep distance, shoot projectiles
  | "charge"      // periodic dash toward target
  | "erratic"     // jittery flying (bats)
  | "pack"        // wolves cluster with peers
  | "ambush"      // waits motionless, then sprints once the target is close
  | "skirmish"    // erratic hops, dash in, hit, dash out
  | "flyover"     // ignores obstacles
  | "prowl"       // slow irregular stalking with sudden high-speed bursts
  | "cavalry"     // gallops straight through the target and keeps running
  | "chariot"     // never stops rolling; shoots on the move, hurts on contact
  | "neutral";    // peaceful wanderer, never chases or attacks


export type EnemyDef = {
  kind: string;
  category: "human" | "animal";
  radius: number;
  baseHp: number;
  hpPerMinute: number;
  speed: number;
  contactDmg: number;
  xp: number;
  minMinute: number; // earliest spawn time in survival minutes
  weight: number;    // relative spawn weight once eligible
  behavior: EnemyBehavior;
  ignoresObstacles?: boolean;
  attack?: {
    cooldown: number;
    range: number;
    projectileSpeed: number;
    projectileDmg: number;
    projectileKind: string; // rendered by GameCanvas
    projectileTtl: number;
  };
  // For charge behaviour
  chargeCooldown?: number;
  chargeSpeed?: number;
  chargeDuration?: number;
};

export const ENEMY_DEFS: Record<string, EnemyDef> = {
  // Roster is deliberately limited to the three basic foes (plus Ramses, who
  // lives outside this table). More types will be added one by one later.
  soldier: {
    kind: "soldier", category: "human",
    radius: 12, baseHp: 26, hpPerMinute: 24, speed: 55, contactDmg: 30, xp: 3,
    minMinute: 0, weight: 6, behavior: "chase",
  },
  jackal: {
    kind: "jackal", category: "animal",
    radius: 10, baseHp: 14, hpPerMinute: 14, speed: 95, contactDmg: 36, xp: 2,
    minMinute: 1.5, weight: 5, behavior: "chase",
  },
  archer: {
    kind: "archer", category: "human",
    radius: 12, baseHp: 30, hpPerMinute: 22, speed: 50, contactDmg: 8, xp: 4,
    minMinute: 0, weight: 2, behavior: "ranged",
    attack: {
      cooldown: 4.8, range: 330, projectileSpeed: 270,
      projectileDmg: 4.5, projectileKind: "arrow", projectileTtl: 2.4,
    },
  },
  axesoldier: {
    kind: "axesoldier", category: "human",
    // Exactly twice the basic soldier's staff damage (10 -> 20).
    // Radius follows the requested exact 1.25x visual scale; gameplay stats stay fixed.
    radius: 16.25, baseHp: 40, hpPerMinute: 26, speed: 52, contactDmg: 20, xp: 5,
    minMinute: 0, weight: 4, behavior: "chase",
  },
  shieldsoldier: {
    kind: "shieldsoldier", category: "human",
    // Purely defensive: he closes in but never attacks (contactDmg 0).
    // Radius follows the requested 1.25x visual replacement; all stats stay fixed.
    radius: 17.5, baseHp: 60, hpPerMinute: 30, speed: 34.5, contactDmg: 0, xp: 5,
    minMinute: 0, weight: 3, behavior: "chase",
  },
  bat: {
    kind: "bat", category: "animal",
    // Glass cannon: one hit always kills it, but it flies at twice the dog's
    // speed (95 -> 190) and straight through every obstacle.
    radius: 9, baseHp: 1, hpPerMinute: 0, speed: 190, contactDmg: 6, xp: 2,
    minMinute: 0, weight: 4, behavior: "flyover", ignoresObstacles: true,
  },
  heavysoldier: {
    kind: "heavysoldier", category: "human",
    // Half the basic soldier's speed (55 -> 27.5), four times his damage
    // (10 -> 40, i.e. twice the axe soldier's 20) and ten times his health
    // (26 base / 24 per minute -> 260 / 240).
    // Radius doubled alongside his 2x render scale so the hitbox still matches
    // the visible body; HP, damage and speed are unchanged.
    radius: 30, baseHp: 260, hpPerMinute: 240, speed: 27.5, contactDmg: 40, xp: 8,
    minMinute: 0, weight: 3, behavior: "chase",
  },
  wolf: {
    kind: "wolf", category: "animal",
    // Lies in wait, then sprints at 80% of the bat's speed (190 -> 152), which
    // is 1.6x the dog's 95.
    radius: 12, baseHp: 34, hpPerMinute: 20, speed: 152, contactDmg: 16, xp: 4,
    minMinute: 0, weight: 4, behavior: "ambush",
  },
  agilesoldier: {
    kind: "agilesoldier", category: "human",
    // The heavy soldier's opposite: paper-thin, very fast, damage barely above
    // the basic soldier's 10. Radius is exactly 3x its former value so the
    // collision area follows the exactly 3x artwork without changing its stats.
    radius: 13.5, baseHp: 42, hpPerMinute: 27, speed: 165, contactDmg: 12, xp: 5,
    minMinute: 0, weight: 4, behavior: "skirmish",
  },
  cobra: {
    kind: "cobra", category: "animal",
    // Ordinary approach, but its bite poisons for 5 seconds.
    radius: 11, baseHp: 30, hpPerMinute: 20, speed: 62, contactDmg: 4, xp: 5,
    minMinute: 0, weight: 3, behavior: "chase",
  },
  spearsoldier: {
    kind: "spearsoldier", category: "human",
    // Behaves like the archer, but hurls spears instead of loosing arrows.
    radius: 12, baseHp: 34, hpPerMinute: 24, speed: 50, contactDmg: 10, xp: 6,
    minMinute: 0, weight: 4, behavior: "ranged",
    attack: {
      cooldown: 2.8, range: 320, projectileSpeed: 240,
      projectileDmg: 14, projectileKind: "spear_e", projectileTtl: 2.4,
    },
  },
  camel: {
    kind: "camel", category: "animal",
    // Completely neutral: wanders the desert, never attacks, and lends nearby
    // Egyptian soldiers a +10% movement-speed aura.
    radius: 16, baseHp: 70, hpPerMinute: 30, speed: 34, contactDmg: 0, xp: 4,
    minMinute: 0, weight: 2, behavior: "neutral",
  },
  lion: {
    kind: "lion", category: "animal",
    // A larger, stronger Dog: exactly 3× Dog HP scaling and bite damage, with
    // the same approach speed and chase rhythm rather than the old burst AI.
    radius: 24, baseHp: 42, hpPerMinute: 42, speed: 95, contactDmg: 36, xp: 12,
    minMinute: 0, weight: 3, behavior: "chase",
  },
  swordsoldier: {
    kind: "swordsoldier", category: "human",
    // Egyptian swordsman: a quick foot soldier whose rank (data.tier) decides
    // the combo — one slash, two, or three with a lunge (see swordSoldierArt).
    radius: 13, baseHp: 38, hpPerMinute: 25, speed: 62, contactDmg: 22, xp: 6,
    minMinute: 0, weight: 4, behavior: "chase",
  },
  tridentsoldier: {
    kind: "tridentsoldier", category: "human",
    // Slower and tougher; jabs from beyond sword reach. Rank = 1-3 jabs.
    // Radius follows his art, drawn 20% smaller than the sword soldier's scale.
    radius: 12, baseHp: 50, hpPerMinute: 28, speed: 48, contactDmg: 26, xp: 7,
    minMinute: 0, weight: 3, behavior: "chase",
  },
  spearknight: {
    kind: "spearknight", category: "human",
    // Mounted lancer: never trades blows, he gallops clean through Moses and
    // keeps going. All of his damage comes from the pass-through lance hit.
    // Walking speed 150 -> 65 (2026-12-02, maintainer: walk slower); the
    // charge keeps its 440.
    radius: 34, baseHp: 66, hpPerMinute: 34, speed: 65, contactDmg: 0, xp: 12,
    minMinute: 0, weight: 3, behavior: "cavalry",
    chargeCooldown: 2.2, chargeSpeed: 440, chargeDuration: 1.5,
  },
  mage: {
    kind: "mage", category: "human",
    // Egyptian sorcerer: plants his feet to cast, and one ball of light hits for
    // exactly three archer arrows (9 -> 27).
    // Radius follows the 40% larger visible body (12 -> 17); HP, damage, speed,
    // cooldown and AI are unchanged.
    radius: 17, baseHp: 46, hpPerMinute: 26, speed: 14.6652, contactDmg: 6, xp: 12,
    minMinute: 0, weight: 3, behavior: "ranged",
    attack: {
      cooldown: 3.1, range: 340, projectileSpeed: 225,
      projectileDmg: 27, projectileKind: "magelight", projectileTtl: 2.8,
    },
  },
  chariotarcher: {
    kind: "chariotarcher", category: "human",
    // Mounted archer: the rig never stops rolling, looses arrows on the move,
    // and the chariot itself runs Moses down on contact.
    // Speed lowered 135 -> 95 so the rig reads as a heavy cart, not a dart,
    // then 95 -> 70 (2026-12-02, maintainer: slower chariot).
    radius: 60, baseHp: 80, hpPerMinute: 40, speed: 70, contactDmg: 30, xp: 14,
    minMinute: 0, weight: 3, behavior: "chariot",
    attack: {
      // Same arrow as the archer on foot (9 damage), fired while driving.
      cooldown: 2.2, range: 400, projectileSpeed: 290,
      projectileDmg: 9, projectileKind: "arrow", projectileTtl: 2.4,
    },
  },
};

/** Fixed damage of one spear-knight pass-through lance hit. */
export const KNIGHT_LANCE_DMG = 34;

// Introduction order. Exactly ONE new enemy type unlocks every 3 player levels.
export const ENEMY_ORDER = [
  "soldier",
  "jackal",
  "archer",
  "axesoldier",
  "shieldsoldier",
  "bat",
  "heavysoldier",
  "wolf",
  "agilesoldier",
  "cobra",
  "spearsoldier",
  "swordsoldier",
  "tridentsoldier",
  "spearknight",
  "mage",
  "chariotarcher",
];

/** Display names for menus. Unknown kinds fall back to a prettified key. */
const ENEMY_LABELS: Record<string, string> = {
  soldier: "Egyptian Soldier",
  jackal: "Desert Dog",
  archer: "Egyptian Archer",
  axesoldier: "Axe Soldier",
  shieldsoldier: "Shield Soldier",
  bat: "Desert Bat",
  heavysoldier: "Heavy Soldier",
  wolf: "Desert Wolf",
  agilesoldier: "Agile Soldier",
  cobra: "Cobra",
  spearsoldier: "Spear Soldier",
  swordsoldier: "Sword Soldier",
  tridentsoldier: "Trident Soldier",
  camel: "Camel",
  lion: "Desert Lion",
  spearknight: "Spear Knight",
  mage: "Egyptian Sorcerer",
  chariotarcher: "Archer Chariot",
};

export function enemyLabel(kind: string): string {
  return ENEMY_LABELS[kind] ?? kind.charAt(0).toUpperCase() + kind.slice(1);
}






/** Enemies taken out of the game. Their code and art stay for rollback, but
 *  they never spawn and are hidden from the Test Map. */
export const RETIRED_ENEMIES = new Set(["camel", "lion"]);

/** Enemies that come in ranks I-III (data.tier). */
export const RANKED_ENEMIES = new Set(["swordsoldier", "tridentsoldier"]);

/** Per-rank multipliers: health, speed, xp and body size. */
const RANK_STATS = [
  { hp: 1, speed: 1, xp: 1, size: 1 },
  { hp: 1.6, speed: 1.08, xp: 1.5, size: 1 },
  { hp: 2.3, speed: 1.15, xp: 2.2, size: 1.12 },
] as const;

/** Rank of a new ranked soldier. The Test Map mixes all three evenly; in the
 *  normal game higher ranks grow more common the longer the type is unlocked. */
export function rollEnemyTier(state: GameState, kind: string): number {
  const r = Math.random();
  if (state.testMap) return r < 1 / 3 ? 1 : r < 2 / 3 ? 2 : 3;
  const since = Math.max(0, state.level - enemyUnlockLevel(kind));
  const p3 = Math.min(0.35, 0.08 + since / 50);
  const p2 = Math.min(0.45, 0.25 + since / 60);
  return r < p3 ? 3 : r < p3 + p2 ? 2 : 1;
}

/** Levels between each newly introduced enemy type. */
export const ENEMY_UNLOCK_INTERVAL = 5;

/** Player level at which an enemy type is first allowed to spawn. */
export function enemyUnlockLevel(kind: string): number {
  const i = ENEMY_ORDER.indexOf(kind);
  return i < 0 ? 0 : i * ENEMY_UNLOCK_INTERVAL;
}

// Weighted random selection filtered by player level (one new type every ENEMY_UNLOCK_INTERVAL levels).
function camelAllowed(state: GameState): boolean {
  const st = state as unknown as { __camelLevel?: number };
  if (st.__camelLevel === state.level) return false;
  for (const e of state.entities.values()) if (e.kind === "camel") return false;
  return true;
}

export function pickEnemyKind(state: GameState): string {
  // In the Test Map the session config decides what may spawn; the normal game
  // keeps its untouched level-based unlock rule.
  const tm = state.testMap;
  const allowed = (k: string) =>
    !RETIRED_ENEMIES.has(k)
    && (tm ? tm.enemies[k] === true : enemyUnlockLevel(k) <= state.level)
    && (k !== "camel" || camelAllowed(state));
  const eligible = ENEMY_ORDER.filter(allowed);
  if (eligible.length === 0) return "";
  const total = eligible.reduce((s, k) => s + ENEMY_DEFS[k].weight, 0);
  let r = Math.random() * total;
  for (const k of eligible) {
    r -= ENEMY_DEFS[k].weight;
    if (r <= 0) return k;
  }
  return eligible[0];

}

// ----- behaviour tick helpers (called from engine) -----
/** AGILE_ATTACK_DASH travel speed (world px/s): one very fast committed pass. */
const AGILE_DASH_SPEED = 900;
/** Distance the dash keeps travelling beyond Moses before disengaging. */
const AGILE_DASH_OVERSHOOT = 300;

const dist2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export function enemyTick(
  state: GameState,
  e: Entity,
  target: Vec2,
  dt: number,
  helpers: {
    baseSlow: number;
    resolveObstacles: (pos: Vec2, r: number, mover?: Entity) => void;
    spawnEnemyProjectile: (owner: Entity, dir: Vec2, kind: string, speed: number, dmg: number, ttl: number) => void;
    spawnFx: (kind: string, pos: Vec2, ttl: number, data: Record<string, unknown>) => void;
  },
): void {
  const def = ENEMY_DEFS[e.kind];
  if (!def) return;
  const dx = target.x - e.pos.x;
  const dy = target.y - e.pos.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d, ny = dy / d;
  const frozen = state.now < ((e.data?.freezeUntil as number) ?? 0);
  const freezeMul = frozen ? 0.3 : 1;

  // White Leprosy: the afflicted enemy still moves, but dramatically slower.
  const leprous = e.data?.leprosyUntil != null && state.now < (e.data.leprosyUntil as number);
  const leprosyMul = leprous ? 0.12 : 1;
  const move = (vx: number, vy: number) => {
    e.pos.x += vx * leprosyMul * dt;
    e.pos.y += vy * leprosyMul * dt;
    // Distance walked: horses drive their leg cycle from it (hooves match the ground).
    if (e.data) e.data.travel = ((e.data.travel as number) ?? 0) + Math.hypot(vx, vy) * leprosyMul * dt;
    if (!def.ignoresObstacles) helpers.resolveObstacles(e.pos, e.radius, e);
  };

  // Camel aura: nearby Egyptian soldiers move 10% faster for a short while.
  const aura = def.category === "human" && state.now < ((e.data?.auraUntil as number) ?? 0) ? 1.1 : 1;
  // Ranked soldiers carry their rank's speed in data.speed.
  const baseSpeed = RANKED_ENEMIES.has(e.kind) ? Number(e.data?.speed ?? def.speed) : def.speed;
  const spd = baseSpeed * helpers.baseSlow * freezeMul * aura;

  if (def.behavior === "chase" || def.behavior === "pack") {
    let mvx = nx, mvy = ny;
    if (def.behavior === "pack") {
      // slight cohesion toward other wolves — the pack centre is part of the
      // route and is recomputed at most every ROUTE_MIN_INTERVAL seconds.
      const pd = (e.data ??= {});
      if (pd.packAt == null || state.now - (pd.packAt as number) >= ROUTE_MIN_INTERVAL) {
        pd.packAt = state.now;
        let sx = 0, sy = 0, cnt = 0;
        for (const other of state.entities.values()) {
          if (other === e || other.kind !== e.kind) continue;
          const d2 = dist2(other.pos, e.pos);
          if (d2 < 40000) { sx += other.pos.x; sy += other.pos.y; cnt++; }
        }
        pd.packN = cnt; pd.packCx = cnt ? sx / cnt : 0; pd.packCy = cnt ? sy / cnt : 0;
      }
      const n = (pd.packN as number) ?? 0;
      const cx = (pd.packCx as number) ?? 0, cy = (pd.packCy as number) ?? 0;
      if (n > 0) {
        const bx = cx - e.pos.x, by = cy - e.pos.y;
        const bd = Math.hypot(bx, by) || 1;
        mvx = nx * 0.7 + (bx / bd) * 0.3;
        mvy = ny * 0.7 + (by / bd) * 0.3;
        const m = Math.hypot(mvx, mvy) || 1;
        mvx /= m; mvy /= m;
      }
    }
    // Stop just beside the target so the melee animation can reach it without
    // the sprites overlapping.
    // The trident soldier holds his distance at the length of his trident.
    const standoff = e.kind === "tridentsoldier" ? e.radius + 50 : e.radius + 36;
    // The heavy soldier plants his boots for the whole sword swing; the cobra
    // anchors its coil while it strikes; the ranked soldiers stand for their combo.
    const planted = (e.kind === "heavysoldier" && e.data?.heavyAt != null)
      || (e.kind === "cobra" && e.data?.strikeAt != null)
      || (e.kind === "swordsoldier" && e.data?.slashAt != null)
      || (e.kind === "tridentsoldier" && e.data?.thrustAt != null);

    const stepping = d > standoff && !planted;
    if (stepping) move(mvx * spd, mvy * spd);
    // Ranked soldiers only play their walk cycle while actually walking.
    if (RANKED_ENEMIES.has(e.kind)) e.data!.stepping = stepping ? 1 : 0;

    // Melee swing anim for humans in close range.
    if (def.category === "human" && d < e.radius + 26) {
      const swingCd = ((e.data!.swingCd as number) ?? 0) - dt;
      if (swingCd <= 0) {
        e.data!.swingUntil = state.now + 0.28;
        e.data!.swingCd = 1.1;
      } else {
        e.data!.swingCd = swingCd;
      }
    }
  } else if (def.behavior === "ambush") {
    // Waits in place like a wild animal until the target strays close enough,
    // then commits and sprints straight at him for good.
    const dw = e.data!;
    const TRIGGER = 260;
    if (!dw.awake && d < TRIGGER) { dw.awake = 1; if (e.kind === "wolf") snd(state, "enemy.wolf.howl", e.pos); }
    if (dw.awake) {
      // Plant the paws for the whole leap animation.
      const leaping = dw.leapAt != null;
      const standoff = e.radius + 26;
      if (!leaping && d > standoff) { move(nx * spd, ny * spd); dw.ranAt = state.now; }
      // Drawn standing (not frozen mid-stride) once it stops beside the target.
      dw.running = state.now - ((dw.ranAt as number) ?? -1) < 0.2 ? 1 : 0;
    }
  } else if (def.behavior === "skirmish") {
    // Agile soldier: every displacement is a short jump. Each takeoff chooses
    // a fresh direction — toward the target, sideways, or away — while attacks
    // remain planted so the existing stab timing and contact stay unchanged.
    const ds = e.data!;
    if (ds.jumpTarget == null) ds.jumpTarget = 15 + Math.floor(Math.random() * 6);
    // AGILE_ATTACK_DASH: while active, movement is owned exclusively by the
    // dash. The direction is locked once at trigger time and nothing else in
    // this tick may run — previously the hop logic below kept running during
    // the dash and re-triggered it every frame with a fresh direction toward
    // Moses, which made the soldier home in on him and stick there.
    if (ds.specialDash) {
      const dashVx = (ds.specialDashVx as number) ?? nx;
      const dashVy = (ds.specialDashVy as number) ?? ny;
      // Freeze/slow effects must never pin a committed dash on top of Moses.
      const dashSpeed = AGILE_DASH_SPEED;
      e.pos.x += dashVx * dashSpeed * dt;
      e.pos.y += dashVy * dashSpeed * dt;
      ds.specialDashRemaining = ((ds.specialDashRemaining as number) ?? 0) - dashSpeed * dt;
      ds.dashing = 1;
      e.facing = dashVx >= 0 ? 1 : -1;
      if ((ds.specialDashRemaining as number) <= 0) {
        ds.specialDash = 0;
        ds.specialDashHit = 0;
        ds.jumpCount = 0;
        ds.jumpTarget = 15 + Math.floor(Math.random() * 6);
        ds.nextHopAt = state.now + 0.12;
        ds.dashing = 0;
        delete ds.hopAt;
        delete ds.stabAt;
        ds.pendingRetreat = 0;
        ds.forceAwayHop = 0;
      }
      return;
    }
    if (ds.stabAt != null) {
      ds.pendingRetreat = 1;
      ds.dashing = 0;
    } else if (ds.pendingRetreat) {
      ds.pendingRetreat = 0;
      ds.forceAwayHop = 1;
      delete ds.hopAt;
    }
    if (ds.stabAt != null) {
      // Plant during the stab so the blow reads as contact, not a slide.
      ds.dashing = 0;
    } else {
      const hopAt = ds.hopAt as number | undefined;
      const elapsed = hopAt == null ? Infinity : state.now - hopAt;
      const hopDur = 0.42;
      const readyAt = (ds.nextHopAt as number) ?? 0;
      if (hopAt == null && state.now >= readyAt) {
        if (!leprous && ((ds.jumpCount as number) ?? 0) >= (ds.jumpTarget as number)) {
          const pdx = ((state.player.pos.x - e.pos.x + state.worldW / 2) % state.worldW + state.worldW) % state.worldW - state.worldW / 2;
          const pdy = ((state.player.pos.y - e.pos.y + state.worldH / 2) % state.worldH + state.worldH) % state.worldH - state.worldH / 2;
          const pd = Math.hypot(pdx, pdy) || 1;
          const dashVx = pdx / pd;
          const dashVy = pdy / pd;
          // Enter AGILE_ATTACK_DASH: direction locked once, travel distance is
          // the gap to Moses plus a clear overshoot beyond him. Moses' position
          // is never a destination; the wrapping world never blocks the ray.
          ds.specialDash = 1;
          snd(state, "enemy.agile.dash", e.pos);
          ds.specialDashVx = dashVx;
          ds.specialDashVy = dashVy;
          ds.specialDashRemaining = pd + AGILE_DASH_OVERSHOOT;
          ds.specialDashHit = 0;
          ds.dashing = 1;
          e.facing = pdx >= 0 ? 1 : -1;
          return;
        }
        const toward = Math.atan2(ny, nx);
        const forcedAway = !!ds.forceAwayHop;
        const choice = Math.random();
        const a = forcedAway
          ? toward + Math.PI + (Math.random() - 0.5) * 0.55
          : choice < (d > 230 ? 0.58 : 0.36)
            ? toward + (Math.random() - 0.5) * 0.7
            : choice < 0.78
              ? toward + (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 2 + (Math.random() - 0.5) * 0.55)
              : toward + Math.PI + (Math.random() - 0.5) * 0.7;
        ds.hopAt = state.now;
        ds.nextHopAt = state.now + hopDur + 0.06 + Math.random() * 0.12;
        ds.hvx = Math.cos(a) * spd * (forcedAway ? 1.7 : 1.45);
        ds.hvy = Math.sin(a) * spd * (forcedAway ? 1.7 : 1.45);
        ds.forceAwayHop = 0;
        ds.dashing = 1;
        helpers.spawnFx("agiledust", e.pos, 0.28, {
          seed: e.id * 97 + Math.floor(state.now * 1000), maxTtl: 0.28,
        });
      } else if (hopAt != null && elapsed < hopDur) {
        const travelEase = Math.sin(Math.PI * Math.max(0, Math.min(1, elapsed / hopDur)));
        move(((ds.hvx as number) ?? 0) * travelEase, ((ds.hvy as number) ?? 0) * travelEase);
        ds.dashing = 1;
      } else {
        ds.dashing = 0;
      }
    }
  } else if (def.behavior === "neutral") {
    // Peaceful desert wanderer: picks a random heading, strolls, pauses, repeats.
    const dn = e.data!;
    const until = (dn.wanderUntil as number) ?? 0;
    if (state.now >= until) {
      const walking = !dn.wanderWalk;
      dn.wanderWalk = walking ? 1 : 0;
      dn.wanderUntil = state.now + (walking ? 1.4 + Math.random() * 2.2 : 0.8 + Math.random() * 1.6);
      if (walking) {
        const a = Math.random() * Math.PI * 2;
        dn.wvx = Math.cos(a) * spd;
        dn.wvy = Math.sin(a) * spd;
      }
    }
    if (dn.wanderWalk) {
      const wvx = (dn.wvx as number) ?? 0;
      const wvy = (dn.wvy as number) ?? 0;
      move(wvx, wvy);
      e.facing = wvx > 0 ? 1 : -1;
    }
    // Grant the speed aura to soldiers standing close by (rechecked on the
    // route cadence, not every frame; the aura outlasts one interval).
    if (dn.auraScanAt == null || state.now - Number(dn.auraScanAt) >= ROUTE_MIN_INTERVAL) {
      dn.auraScanAt = state.now;
      for (const other of state.entities.values()) {
        if (other === e || other.team !== "enemy") continue;
        if (ENEMY_DEFS[other.kind]?.category !== "human") continue;
        if (dist2(other.pos, e.pos) < 200 * 200) {
          if (other.data) other.data.auraUntil = state.now + ROUTE_MIN_INTERVAL + 0.15;
        }
      }
    }
    return;
  } else if (def.behavior === "flyover") {

    move(nx * spd, ny * spd);
    // gentle vertical bob
    e.pos.y += Math.sin(state.now * 4 + e.id) * 6 * dt;
  } else if (def.behavior === "erratic") {
    const d2 = e.data!;
    d2.jitterT = ((d2.jitterT as number) ?? 0) - dt;
    if ((d2.jitterT as number) <= 0) {
      const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 2.4;
      d2.jvx = Math.cos(a) * spd;
      d2.jvy = Math.sin(a) * spd;
      d2.jitterT = 0.2 + Math.random() * 0.25;
    }
    move((d2.jvx as number) ?? nx * spd, (d2.jvy as number) ?? ny * spd);
  } else if (def.behavior === "ranged") {
    const preferred = (def.attack?.range ?? 200) * 0.7;
    let mvx = nx, mvy = ny;
    if (d < preferred - 20) { mvx = -nx; mvy = -ny; }
    else if (d < preferred + 20) { mvx = -ny; mvy = nx; }
    // Plant himself while the aim/shoot animation is playing: no sliding.
    const shootUntil = (e.data!.shootHoldUntil as number) ?? 0;
    const rangedMoving = state.now >= shootUntil && Math.hypot(mvx, mvy) > 0.01;
    if (rangedMoving) move(mvx * spd, mvy * spd);
    if (e.kind === "mage") e.data!.mageMoving = rangedMoving ? 1 : 0;

    const cd = ((e.data!.atkCd as number) ?? 0) - dt;
    // Trigger a short windup before firing (the archer draws his bow here).
    const waitingForSpear = e.kind === "spearsoldier" && e.data!.spearInFlight != null;
    if (!waitingForSpear && def.attack && d < def.attack.range && cd < 0.35 && cd > 0 && !(e.data!.windupUntil as number | undefined)) {
      e.data!.windupUntil = state.now + cd;
      e.data!.shootAt = state.now;
      e.data!.shootHoldUntil = state.now + (
        e.kind === "spearsoldier" ? SPEAR_THROW_DUR
          : e.kind === "mage" ? MAGE_CAST_DUR
            : ARCHER_SHOOT_DUR
      );
    }

    if (!waitingForSpear && cd <= 0 && def.attack && d < def.attack.range) {
      helpers.spawnEnemyProjectile(e, { x: nx, y: ny }, def.attack.projectileKind, def.attack.projectileSpeed, def.attack.projectileDmg, def.attack.projectileTtl);
      e.data!.atkCd = def.attack.cooldown;
      e.data!.lastAtkAt = state.now;
      e.data!.windupUntil = 0;
    } else {
      e.data!.atkCd = cd;
    }
  } else if (def.behavior === "charge") {
    const d3 = e.data!;
    const chargingUntil = (d3.chargingUntil as number) ?? 0;
    const windupUntil = (d3.chargeWindupUntil as number) ?? 0;
    if (state.now < windupUntil) {
      // Anticipation — stand still and telegraph.
    } else if (state.now < chargingUntil) {
      const cvx = d3.chargeVx as number;
      const cvy = d3.chargeVy as number;
      move(cvx * freezeMul, cvy * freezeMul);
    } else {
      const cd = ((d3.chargeCd as number) ?? 0) - dt;
      if (cd <= 0 && d < 320) {
        d3.chargeVx = nx * (def.chargeSpeed ?? 240);
        d3.chargeVy = ny * (def.chargeSpeed ?? 240);
        d3.chargeWindupUntil = state.now + 0.45;
        d3.chargingUntil = state.now + 0.45 + (def.chargeDuration ?? 0.8);
        d3.chargeCd = def.chargeCooldown ?? 4;
      } else {
        d3.chargeCd = cd;
        move(nx * spd * 0.6, ny * spd * 0.6);
      }
    }
  } else if (def.behavior === "prowl") {
    // Lion: pads about slowly on an irregular heading, and every few seconds
    // explodes into a short high-speed run straight at its prey.
    const dl = e.data!;
    const bursting = state.now < ((dl.burstUntil as number) ?? 0);
    const pouncing = dl.maulAt != null;

    if (pouncing) {
      // Planted for the whole mauling pounce.
      dl.lionRunning = 1;
    } else if (bursting) {
      dl.lionRunning = 1;
      const standoff = e.radius + 26;
      if (d > standoff) move(nx * (def.chargeSpeed ?? 300) * helpers.baseSlow * freezeMul, ny * (def.chargeSpeed ?? 300) * helpers.baseSlow * freezeMul);
    } else {
      const cd = ((dl.burstCd as number) ?? 0) - dt;
      if (cd <= 0 && d < 430) {
        dl.burstUntil = state.now + (def.chargeDuration ?? 1.1) * (0.7 + Math.random() * 0.6);
        if (e.kind === "lion") snd(state, "enemy.lion.roar", e.pos);
        dl.burstCd = (def.chargeCooldown ?? 3.2) * (0.75 + Math.random() * 0.9);
      } else {
        dl.burstCd = cd;
        // Slow, wavering stalk: heading re-picked often, with pauses.
        const until = (dl.stalkUntil as number) ?? 0;
        if (state.now >= until) {
          const walking = !dl.stalkWalk;
          dl.stalkWalk = walking ? 1 : 0;
          dl.stalkUntil = state.now + (walking ? 0.7 + Math.random() * 1.3 : 0.3 + Math.random() * 0.7);
          if (walking) {
            const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.5;
            dl.svx = Math.cos(a) * spd * (0.5 + Math.random() * 0.45);
            dl.svy = Math.sin(a) * spd * (0.5 + Math.random() * 0.45);
          }
        }
        if (dl.stalkWalk && d > e.radius + 26) {
          move((dl.svx as number) ?? 0, (dl.svy as number) ?? 0);
          dl.lionRunning = 1;
        } else {
          dl.lionRunning = 0;
        }
      }
    }
  } else if (def.behavior === "cavalry") {
    // Spear knight: a cavalry pass. He lines up, gallops clean through the
    // target without ever slowing, runs on, then wheels round for another pass.
    const dk = e.data!;
    const chargingUntil = (dk.chargingUntil as number) ?? 0;
    const windupUntil = (dk.chargeWindupUntil as number) ?? 0;
    const chargeSpd = (def.chargeSpeed ?? 440) * helpers.baseSlow * freezeMul;
    const travelBefore = (dk.travel as number) ?? 0;

    if (state.now < windupUntil) {
      // Short rear-up before the lance drops — he still trots forward.
      dk.charging = 0;
      move(nx * spd * 0.35, ny * spd * 0.35);
    } else if (state.now < chargingUntil) {
      dk.charging = 1;
      const cvx = (dk.chargeVx as number) ?? nx;
      const cvy = (dk.chargeVy as number) ?? ny;
      move(cvx * chargeSpd, cvy * chargeSpd);
    } else {
      dk.charging = 0;
      if (dk.chargeVx != null) {
        // Charge just ended: forget this pass so the next one can hit again.
        dk.lanceHit = 0;
        dk.chargeVx = null;
        dk.chargeVy = null;
      }
      const cd = ((dk.chargeCd as number) ?? 0) - dt;
      if (cd <= 0 && d < 560 && d > 90) {
        // Aim at where the target stands and commit to that straight line.
        dk.chargeVx = nx;
        dk.chargeVy = ny;
        dk.lanceHit = 0;
        dk.chargeWindupUntil = state.now + 0.3;
        snd(state, "enemy.knight.charge", e.pos);
        dk.chargingUntil = state.now + 0.3 + (def.chargeDuration ?? 1.5);
        dk.chargeCd = def.chargeCooldown ?? 2.2;
      } else {
        dk.chargeCd = cd;
        // Wheel around: keep circling at a lance-run distance, never standing.
        const ring = 300;
        const radial = d > ring + 40 ? 1 : d < ring - 40 ? -1 : 0;
        const tx = -ny, ty = nx;
        const mvx = nx * radial * 0.9 + tx * 0.8;
        const mvy = ny * radial * 0.9 + ty * 0.8;
        const m = Math.hypot(mvx, mvy) || 1;
        move((mvx / m) * spd, (mvy / m) * spd);
      }
    }
    // Leg cycle follows the ground covered, at the walk's or the gallop's rate.
    const moved = ((dk.travel as number) ?? 0) - travelBefore;
    dk.gaitPhase = ((dk.gaitPhase as number) ?? e.id) + moved * (dk.charging ? KNIGHT_RUN_RAD_PER_PX : KNIGHT_WALK_RAD_PER_PX);
  } else if (def.behavior === "chariot") {
    // Archer chariot: the horses never halt. It sweeps around Moses on a wide
    // curving pass, drifting in and out, and looses arrows without slowing.
    const dch = e.data!;
    if (dch.spin == null) dch.spin = Math.random() < 0.5 ? 1 : -1;
    // Occasionally change which way it wheels around, so passes vary.
    if (state.now >= ((dch.spinUntil as number) ?? 0)) {
      dch.spinUntil = state.now + 3 + Math.random() * 4;
      if (Math.random() < 0.35) dch.spin = -(dch.spin as number);
    }
    const spin = dch.spin as number;
    const ring = 230;
    const radial = d > ring + 60 ? 1 : d < ring - 60 ? -1 : 0;
    let mvx = nx * radial * 0.9 + -ny * spin;
    let mvy = ny * radial * 0.9 + nx * spin;
    const m = Math.hypot(mvx, mvy) || 1;
    mvx /= m; mvy /= m;
    move(mvx * spd, mvy * spd);
    dch.driveX = mvx;
    dch.driveY = mvy;
    // The wheel is a separate anchored layer. Canvas mirroring handles the
    // opposite visual rotation when the chariot turns around.
    // The wheel spins about 1.8x faster than a true roll (on-screen radius 20)
    // so it reads as racing, not drifting.
    dch.wheelAngle = ((dch.wheelAngle as number) ?? 0) + (spd * dt) / 11;

    // Aim and fire while rolling — nothing here ever stops the movement.
    const cd = ((dch.atkCd as number) ?? 0) - dt;
    if (def.attack && d < def.attack.range && cd < 0.35 && cd > 0 && !(dch.windupUntil as number | undefined)) {
      dch.windupUntil = state.now + cd;
      dch.shootAt = state.now;
    }
    if (cd <= 0 && def.attack && d < def.attack.range) {
      helpers.spawnEnemyProjectile(e, { x: nx, y: ny }, def.attack.projectileKind, def.attack.projectileSpeed, def.attack.projectileDmg, def.attack.projectileTtl);
      dch.atkCd = def.attack.cooldown;
      dch.lastAtkAt = state.now;
      dch.windupUntil = 0;
    } else {
      dch.atkCd = cd;
    }
  }

  // facing
  if (e.kind === "jackal") {
    e.facing = dx > 0 ? -1 : 1;
  } else if (e.kind === "spearknight" && e.data?.charging) {
    // The lance must keep pointing along the charge, even after the pass.
    e.facing = ((e.data.chargeVx as number) ?? dx) > 0 ? 1 : -1;
  } else if (e.kind === "chariotarcher") {
    // The rig faces where the horses are pulling, never sideways-snapping.
    const drive = (e.data?.driveX as number) ?? dx;
    if (Math.abs(drive) > 0.15) e.facing = drive > 0 ? 1 : -1;
  } else if (RANKED_ENEMIES.has(e.kind) && (e.data?.slashAt != null || e.data?.thrustAt != null)) {
    // Keep facing the target the combo started on; never flip mid-blow.
  } else if (Math.abs(dx) > 8) {
    // A small dead zone stops foes standing right above or below the target
    // from flipping left/right every frame (it looked like stutter).
    e.facing = dx > 0 ? 1 : -1;
  }
}

export function makeEnemy(state: GameState, kind: string, pos: Vec2): Entity {
  const def = ENEMY_DEFS[kind] ?? ENEMY_DEFS.soldier;
  if (kind === "camel") (state as unknown as { __camelLevel?: number }).__camelLevel = state.level;
  const mins = state.now / 60;
  const tier = RANKED_ENEMIES.has(kind) ? rollEnemyTier(state, kind) : 0;
  const rank = RANK_STATS[Math.max(0, tier - 1)];
  const hp = (def.baseHp + def.hpPerMinute * mins) * rank.hp;
  return {
    id: state.nextId++,
    pos: { x: pos.x, y: pos.y },
    vel: { x: 0, y: 0 },
    radius: def.radius * rank.size,
    hp, maxHp: hp,
    team: "enemy",
    facing: 1,
    animT: Math.random() * 10,
    born: state.now,
    kind,
    data: {
      speed: def.speed * rank.speed,
      contactDmg: def.contactDmg,
      xp: Math.round(def.xp * rank.xp),
      ...(tier ? { tier } : {}),
      category: def.category,
      atkCd: def.attack ? Math.random() * def.attack.cooldown : 0,
      chargeCd: def.chargeCooldown ?? 0,
    },
  };
}

/**
 * How much of a knockback each kind actually takes (1 = all of it).
 * Heavy riders shrug most pushes off; the chariot barely moves.
 */
export const KNOCK_TAKEN: Partial<Record<string, number>> = { chariotarcher: 0.15, spearknight: 0.4 };
export const knockTaken = (kind: string) => KNOCK_TAKEN[kind] ?? 1;
