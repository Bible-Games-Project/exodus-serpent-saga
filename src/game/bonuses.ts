import { wardAbsorb } from "./championAbilities";
import { rallyDamage } from "./ramsesRally";
// Bonus system — modular, data-driven pickups that appear randomly in the world
// (no longer dropped by enemies). Add a new bonus by adding an entry to BONUSES.
import type { Entity, GameState } from "./types";
import { snd } from "./audio/gameSound";
import { helmetModifyDamage } from "./helmets";

export type BonusKind = "heart" | "magnet" | "star" | "lightning" | "shield";

export type BonusDef = {
  id: BonusKind;
  name: string;
  emoji: string;      // fallback pictogram
  color: string;      // pill accent + particle color
  duration: number;   // seconds; 0 = instant effect
  weight: number;     // relative spawn weight
  apply: (state: GameState) => void;
};

export function pushNotification(s: GameState, text: string, color: string) {
  const list = (s.notifications ??= []);
  s.nextNotifId = (s.nextNotifId ?? 0) + 1;
  list.push({ id: s.nextNotifId, text, color, born: s.now, ttl: 2.2 });
  // Keep notifications trimmed to avoid unbounded growth.
  if (list.length > 8) list.splice(0, list.length - 8);
}

export const BONUSES: Record<BonusKind, BonusDef> = {
  heart: {
    id: "heart",
    name: "Health",
    emoji: "❤",
    color: "#ff5060",
    duration: 0,
    weight: 3,
    apply: (s) => {
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + 40);
      boostFx(s, "heal");
      pushNotification(s, "+ Health", "#ff5060");
    },
  },
  magnet: {
    id: "magnet",
    name: "Magnet",
    emoji: "🧲",
    color: "#c04040",
    duration: 15,
    weight: 2,
    apply: (s) => {
      s.magnetBoostUntil = Math.max(s.magnetBoostUntil ?? 0, s.now + 15);
      pushNotification(s, "+ Magnet", "#c04040");
    },
  },
  star: {
    id: "star",
    name: "Invincible",
    emoji: "⭐",
    color: "#ffd54a",
    duration: 10,
    weight: 1,
    apply: (s) => {
      s.invulnUntil = Math.max(s.invulnUntil ?? 0, s.now + 10);
      pushNotification(s, "+ Invincible", "#ffd54a");
    },
  },
  lightning: {
    id: "lightning",
    name: "Speed",
    emoji: "⚡",
    color: "#7fd0ff",
    duration: 12,
    weight: 2,
    apply: (s) => {
      s.speedBoostUntil = Math.max(s.speedBoostUntil ?? 0, s.now + 12);
      pushNotification(s, "+ Speed", "#7fd0ff");
    },
  },
  shield: {
    id: "shield",
    name: "Shield",
    emoji: "🛡",
    color: "#8ec8ff",
    duration: 0,
    weight: 2,
    apply: (s) => {
      restoreShield(s, SHIELD_CONFIG.pickupRestore);
      boostFx(s, "shieldUp");
      pushNotification(s, "+ Shield", "#8ec8ff");
    },
  },
};

export const BONUS_ORDER: BonusKind[] = ["heart", "magnet", "star", "lightning", "shield"];

// Pick a random bonus kind weighted by their weights.
export function rollBonusKind(): BonusKind {
  const total = BONUS_ORDER.reduce((a, k) => a + BONUSES[k].weight, 0);
  let r = Math.random() * total;
  for (const k of BONUS_ORDER) {
    r -= BONUSES[k].weight;
    if (r <= 0) return k;
  }
  return "heart";
}

// Central shield configuration. Current shield and max shield are separate
// values on GameState; nothing here regenerates passively.
export const SHIELD_CONFIG = {
  initialMax: 50,
  levelUpRestore: 10,
  blessingMaxIncrease: 25,
  pickupRestore: 25,
} as const;

/** How long a pickup / upgrade makes the matching part of Moses glow. */
export const BOOST_FX_SECONDS = 1;
export type BoostFx = "heal" | "shieldUp" | "shoe" | "magnet" | "weapon";

/** Lights up the part of Moses an upgrade touches for a second: the health bar
 *  (heal), the shield bar (shieldUp), the shoes, a magnet pulse, or the weapon. */
export function boostFx(s: GameState, ...kinds: BoostFx[]) {
  const until = s.now + BOOST_FX_SECONDS;
  const pd = (s.player.data ??= {});
  for (const k of kinds) {
    if (k === "weapon") { const f = (s.equipFx ??= {}); f.empowerGlowUntil = Math.max(f.empowerGlowUntil ?? 0, until); continue; }
    const key = k === "heal" ? "healFxUntil" : k + "FxUntil";
    pd[key] = Math.max((pd[key] as number) ?? 0, until);
  }
}

/** How long Moses' health / shield bar flashes after a hit. */
export const BAR_HIT_FX_SECONDS = 0.45;

export function restoreShield(s: GameState, amount: number) {
  const max = s.maxShield ?? SHIELD_CONFIG.initialMax;
  s.shield = Math.min(max, Math.max(0, (s.shield ?? 0) + amount));
}

/** The single entry point for all damage dealt to Moses: shield absorbs first,
 * only the excess reaches HP. Neither value can go negative from here.
 * Helmets can reduce or fully block the blow (see helmets.ts); `src` is the
 * enemy or enemy projectile dealing it (none for poison). */
export function damagePlayer(s: GameState, amount: number, projectile = false, src?: Entity) {
  if (!(amount > 0)) return;
  if (wardAbsorb(s, s.player, projectile)) return;
  amount = rallyDamage(s, amount, src);
  amount = helmetModifyDamage(s, amount, projectile, src);
  if (!(amount > 0)) { snd(s, "player.helmet.block"); return; }
  (s.equipFx ??= {}).lastDamageAt = s.now;
  const sh = Math.max(0, s.shield ?? 0);
  const absorbed = Math.min(sh, amount);
  s.shield = sh - absorbed;
  const rest = amount - absorbed;
  // Lets the bars above Moses flash: blue when the shield takes it, red for health.
  const pd = (s.player.data ??= {});
  if (absorbed > 0) pd.shieldHitFxUntil = s.now + BAR_HIT_FX_SECONDS;
  if (rest > 0) pd.hurtFxUntil = s.now + BAR_HIT_FX_SECONDS;
  if (rest > 0) s.player.hp = Math.max(0, s.player.hp - rest);
  snd(s, rest > 0 ? "player.hurt" : "player.shield.absorb");
}
