// Applies the shop loadout to a run. Reads the saved equipment once at run
// start and exposes the multipliers the engine consults every frame.
import { CATEGORY_ITEMS, findItem, type Evolution, type ShopCategory } from "./shopCatalog";
import { loadShop, ownedChampions } from "@/lib/shopSave";
import { activeDevLoadout } from "@/lib/devLoadout";
import type { GameState } from "./types";
import { applyShieldCapacity } from "./helmets";

export type Loadout = {
  weapon: { id: string; evolution: number; dmg: number };
  staff: { id: string; evolution: number; magicPct: number };
  food: { id: string; hpPct: number; regen: number; resurrect: boolean };
  shield: { id: string; evolution: number; capPct: number };
  footwear: { id: string; speedPct: number };
};

/** The equipped slots: the dev pick when this run was started with it (preview only), else the shop save. */
function equippedSlots() {
  return activeDevLoadout()?.equipped ?? loadShop().equipped;
}

function equippedEvo(category: ShopCategory): Evolution | null {
  const slot = equippedSlots()[category];
  // Ids repeat across categories: look in the slot's own category first.
  const item = CATEGORY_ITEMS[category].find((i) => i.id === slot.itemId) ?? findItem(slot.itemId);
  return item?.evolutions.find((e) => e.level === slot.evolution) ?? null;
}

export function getLoadout(): Loadout {
  const w = equippedEvo("weapon");
  const st = equippedEvo("staff");
  const f = equippedEvo("food");
  const sh = equippedEvo("shield");
  const fw = equippedEvo("footwear");
  const s = { equipped: equippedSlots() };
  return {
    weapon: { id: s.equipped.weapon.itemId, evolution: s.equipped.weapon.evolution, dmg: w?.dmg ?? 0.5 },
    staff: { id: s.equipped.staff.itemId, evolution: s.equipped.staff.evolution, magicPct: st?.magicPct ?? 0 },
    food: { id: s.equipped.food.itemId, hpPct: f?.hpPct ?? 1, regen: f?.regen ?? 0, resurrect: f?.resurrect ?? false },
    shield: { id: s.equipped.shield.itemId, evolution: s.equipped.shield.evolution, capPct: sh?.capPct ?? 1 },
    footwear: { id: s.equipped.footwear.itemId, speedPct: fw?.speedPct ?? 0 },
  };
}

/** Apply the loadout to a fresh run state (normal game only, not the Test Map). */
export function applyLoadout(state: GameState): void {
  const lo = getLoadout();
  state.loadout = lo;
  // Food: maximum health (the bar keeps its dimensions; only the number grows).
  state.player.maxHp = Math.round(state.player.maxHp * (1 + lo.food.hpPct / 100));
  state.player.hp = state.player.maxHp;
  // Helmet: shield capacity — maxShield = base × (1 + bonus); the run starts full.
  applyShieldCapacity(state, true);
}

/** Magical (plague) damage multiplier from the equipped staff. */
export function magicMultiplier(state: GameState): number {
  return 1 + (state.loadout?.staff.magicPct ?? 0) / 100;
}

/** Physical weapon damage value from the equipped weapon evolution. */
export function weaponDamage(state: GameState): number {
  return state.loadout?.weapon.dmg ?? 0.5;
}

/** Movement speed bonus from the equipped footwear. */
export function footwearSpeedMul(state: GameState): number {
  return 1 + (state.loadout?.footwear.speedPct ?? 0) / 100;
}

/** Food regeneration in HP per second. */
export function foodRegen(state: GameState): number {
  return state.loadout?.food.regen ?? 0;
}

/** Champions the player owns in the shop and may summon (id + selected evolution). */
export function summonableChampions(): Array<{ id: string; evolution: number }> {
  const dev = activeDevLoadout();
  if (dev) return Object.entries(dev.champions).filter(([, lv]) => lv > 0).map(([id, evolution]) => ({ id, evolution }));
  return ownedChampions();
}
