// Weapon muzzles: every ranged enemy releases its projectile from the actual
// visual point on its weapon (bow string, spear tip, staff crystal), never from
// the middle of its body. The offsets live in each sprite's own pixel space and
// are converted here, so they stay correct as the enemy moves and turns.
import type { Entity } from "./types";
import { ARCHER_ART, ARCHER_MUZZLE } from "./archerArt";
import { SPEAR_SOLDIER_ART } from "./spearSoldierArt";
import { MAGE_ART, MAGE_STAFF_TIP } from "./mageArt";
import { CHARIOT_ART, CHARIOT_BOW } from "./chariotArt";
import { RAMSES_CAST_RELEASE_ARM, ramsesHorseStaffOffset } from "./ramsesHorseArt";

type Muzzle = {
  /** point inside the sprite */
  mx: number;
  my: number;
  W: number;
  H: number;
  PX: number;
  CX: number;
  /** true when the unflipped art faces left */
  facesLeft?: boolean;
};

const MUZZLES: Record<string, Muzzle> = {
  // Bow grip / string release, just in front of the archer's leading hand.
  archer: { mx: ARCHER_MUZZLE.x, my: ARCHER_MUZZLE.y, ...ARCHER_ART, H: ARCHER_ART.FOOT_Y },
  // Tip of the spear as it leaves his hand.
  spearsoldier: { mx: 1000, my: 290, ...SPEAR_SOLDIER_ART },
  // The crystal at the head of the staff.
  mage: { mx: MAGE_STAFF_TIP.x, my: MAGE_STAFF_TIP.y, ...MAGE_ART },
  // Bow of the archer riding the chariot.
  chariotarcher: { mx: CHARIOT_BOW.x, my: CHARIOT_BOW.y, ...CHARIOT_ART, H: CHARIOT_ART.FOOT_Y },
};

/**
 * World-space release point of `owner`'s weapon. Sprites are drawn with their
 * feet/wheels at `pos.y + 8`, matching the renderers.
 */
export function weaponMuzzle(owner: Entity): { x: number; y: number } {
  // Ramses on horseback: the crook of his staff at the thrust (drawn with the hooves at pos.y + 12).
  if (owner.kind === "ramses" && owner.data?.mounted) {
    const o = ramsesHorseStaffOffset(owner.facing === -1 ? -1 : 1, RAMSES_CAST_RELEASE_ARM);
    return { x: owner.pos.x + o.x, y: owner.pos.y + 12 + o.y };
  }
  const m = MUZZLES[owner.kind];
  if (!m) return { x: owner.pos.x, y: owner.pos.y - 24 };
  const flip = m.facesLeft
    ? (owner.facing === -1 ? 1 : -1)
    : (owner.facing === -1 ? -1 : 1);
  return {
    x: owner.pos.x + (m.mx - m.CX) * m.PX * flip,
    y: owner.pos.y + 8 - (m.H - m.my) * m.PX,
  };
}
