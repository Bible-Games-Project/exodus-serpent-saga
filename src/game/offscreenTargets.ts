import type { Entity, GameState } from "./types";
/** Identity is the registered boss ID AND Ramses kind, never an ally name. */
export function offscreenTargets(state: GameState): Entity[] {
  const boss = state.ramsesId === undefined ? undefined : state.entities.get(state.ramsesId);
  return boss?.kind === "ramses" ? [boss] : [];
}
/** Summoned champions (registered in `state.npcs`, on the ally team), in summon order. */
export function offscreenChampions(state: GameState): Entity[] {
  const out: Entity[] = [];
  for (const [npcId, id] of state.npcs) {
    const e = state.entities.get(id);
    if (e && e.team === "ally" && e.kind === npcId) out.push(e);
  }
  return out;
}
