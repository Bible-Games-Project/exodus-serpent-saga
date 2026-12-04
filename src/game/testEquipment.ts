import { CATEGORY_ITEMS } from "./shopCatalog";
import type { GameState, TestMapConfig } from "./types";
import type { Loadout } from "./loadout";
import { applyShieldCapacity } from "./helmets";
export type TestEquipment = { weapon: string; weaponLevel: number; staff: string; staffLevel: number; helmet?: string; helmetLevel?: number; footwear?: string; food?: string };
export const DEFAULT_TEST_EQUIPMENT: TestEquipment = { weapon: "branch", weaponLevel: 1, staff: "moses", staffLevel: 1, helmet: "abel", helmetLevel: 1, footwear: "barefoot", food: "sandwich" };
/** Test-only "unequipped" slot id. */
export const NONE = "none";
export function testLoadout(input: TestEquipment = DEFAULT_TEST_EQUIPMENT): Loadout {
  const weapon = CATEGORY_ITEMS.weapon.find(i => i.id === input.weapon) ?? CATEGORY_ITEMS.weapon[0];
  const staff = CATEGORY_ITEMS.staff.find(i => i.id === input.staff) ?? CATEGORY_ITEMS.staff[0];
  const wl = Math.max(1, Math.min(3, Math.floor(input.weaponLevel)));
  const sl = Math.max(1, Math.min(3, Math.floor(input.staffLevel)));
  const hl = Math.max(1, Math.min(3, Math.floor(input.helmetLevel ?? 1)));
  const helmet = CATEGORY_ITEMS.shield.find(i => i.id === input.helmet) ?? CATEGORY_ITEMS.shield[0];
  const footwear = CATEGORY_ITEMS.footwear.find(i => i.id === input.footwear) ?? CATEGORY_ITEMS.footwear[0];
  const food = CATEGORY_ITEMS.food.find(i => i.id === (input.food ?? "sandwich")) ?? CATEGORY_ITEMS.food[0];
  const fe = food.evolutions[0];
  const lo: Loadout = {
    weapon: { id: weapon.id, evolution: wl, dmg: weapon.evolutions[wl - 1].dmg ?? .5 },
    staff: { id: staff.id, evolution: sl, magicPct: staff.evolutions[sl - 1].magicPct ?? 0 },
    food: { id: food.id, hpPct: fe.hpPct ?? 0, regen: fe.regen ?? 0, resurrect: fe.resurrect ?? false },
    shield: { id: helmet.id, evolution: hl, capPct: (helmet.evolutions[hl - 1] ?? helmet.evolutions[0]).capPct ?? 0 },
    footwear: { id: footwear.id, speedPct: footwear.evolutions[0].speedPct ?? 0 },
  };
  if (input.weapon === NONE) lo.weapon = { id: NONE, evolution: 1, dmg: .5 };
  if (input.staff === NONE) lo.staff = { id: NONE, evolution: 1, magicPct: 0 };
  if (input.helmet === NONE) lo.shield = { id: NONE, evolution: 1, capPct: 0 };
  if (input.footwear === NONE) lo.footwear = { id: "barefoot", speedPct: 0 };
  if (input.food === NONE) lo.food = { id: NONE, hpPct: 0, regen: 0, resurrect: false };
  return lo;
}
export function applyTestEquipment(state: GameState, config: TestMapConfig): void {
  if (!state.testMap) return;
  state.loadout = testLoadout(config.equipment);
  // Food: maximum health like the normal game. Undo the bonus applied before so
  // switching food mid-run doesn't stack; health keeps its fraction of the bar.
  const pct = state.loadout.food.hpPct;
  const prev = state.testFoodPct ?? 0;
  if (pct !== prev) {
    const p = state.player;
    const frac = p.maxHp > 0 ? p.hp / p.maxHp : 1;
    p.maxHp = Math.round((p.maxHp / (1 + prev / 100)) * (1 + pct / 100));
    p.hp = Math.min(p.maxHp, Math.max(1, Math.round(p.maxHp * frac)));
    state.testFoodPct = pct;
  }
  // New staff specials are eligible immediately; no shop saves are touched.
  state.equipFx = {};
  // Helmet capacity applies (and refills) so the bar shows the helmet part at once.
  applyShieldCapacity(state, true);
}