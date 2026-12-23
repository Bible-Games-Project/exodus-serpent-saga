// Developer-only run loadout (maintainer, 2026-12-23): on the preview hosts
// (hasDevAccess) the Shop's Play button lets you pick any item of every
// category and its level, plus the champions and their level, without buying
// anything. The pick is remembered in localStorage; it only applies to the run
// started with "Play with these" (a sessionStorage flag), never to the shop
// save, and such runs don't submit scores.
import { CATEGORY_ITEMS, CHAMPIONS, type ShopCategory } from "@/game/shopCatalog";
import { loadShop } from "./shopSave";
import { hasDevAccess } from "./devAccess";

export type DevLoadout = {
  equipped: Record<ShopCategory, { itemId: string; evolution: number }>;
  /** champion id → level 1..3; missing or 0 = not available in the run */
  champions: Record<string, number>;
};

const KEY = "exodus.devLoadout.v1";
const ACTIVE = "exodus.devLoadout.active";
export const DEV_CATEGORIES: ShopCategory[] = ["weapon", "staff", "shield", "footwear", "food"];

/** The last dev pick, or the shop's own equipment and champions the first time. */
export function loadDevLoadout(): DevLoadout {
  const shop = loadShop();
  const base: DevLoadout = {
    equipped: Object.fromEntries(DEV_CATEGORIES.map((c) => [c, { ...shop.equipped[c] }])) as DevLoadout["equipped"],
    champions: Object.fromEntries(
      CHAMPIONS.filter((c) => (shop.championsOwned[c.id] ?? 0) > 0).map((c) => [c.id, shop.championsSelected[c.id] ?? shop.championsOwned[c.id]]),
    ),
  };
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<DevLoadout> | null;
    if (!raw) return base;
    for (const c of DEV_CATEGORIES) {
      const e = raw.equipped?.[c];
      const item = e && CATEGORY_ITEMS[c].find((i) => i.id === e.itemId);
      if (item) base.equipped[c] = { itemId: item.id, evolution: clampLevel(e.evolution, item.evolutions.length) };
    }
    if (raw.champions) {
      base.champions = {};
      for (const ch of CHAMPIONS) {
        const lv = raw.champions[ch.id] ?? 0;
        if (lv > 0) base.champions[ch.id] = clampLevel(lv, ch.evolutions.length);
      }
    }
  } catch { /* bad JSON: start from the shop */ }
  return base;
}

const clampLevel = (lv: unknown, max: number) => Math.max(1, Math.min(max, Math.floor(Number(lv) || 1)));

export function saveDevLoadout(d: DevLoadout): void {
  localStorage.setItem(KEY, JSON.stringify(d));
}

/** Turn the dev pick on (true) or off for the next run. */
export function setDevLoadoutActive(on: boolean): void {
  if (on) sessionStorage.setItem(ACTIVE, "1");
  else sessionStorage.removeItem(ACTIVE);
}

/** The dev pick when the current run was started with it, otherwise null. */
export function activeDevLoadout(): DevLoadout | null {
  if (typeof sessionStorage === "undefined" || !hasDevAccess()) return null;
  if (sessionStorage.getItem(ACTIVE) !== "1") return null;
  return loadDevLoadout();
}
