// Glossy painted icons (v2) for bonuses and the run HUD. The older pixel-art
// grids (BONUS_ART, MEDAL/CLOCK/SKULL_ART) are kept in the code as a fallback.
import lightning from "@/assets/icon-v2-lightning.webp";
import heart from "@/assets/icon-v2-heart.webp";
import star from "@/assets/icon-v2-star.webp";
import magnet from "@/assets/icon-v2-magnet.webp";
import shield from "@/assets/icon-v2-shield.webp";
import level from "@/assets/icon-v2-level.webp";
import clock from "@/assets/icon-v2-clock.webp";
import skull from "@/assets/icon-v2-skull.webp";
import staff from "@/assets/icon-v2-staff.webp";
import champions from "@/assets/icon-v2-champions.webp";
import championFace from "@/assets/icon-v2-champion-face.webp";
import serpent from "@/assets/icon-v2-serpent.webp";
import sword from "@/assets/icon-v2-sword.webp";
// Attack icons for the level-up cards, generated to match the serpent, staff,
// star, heart, sword and lightning icons (soft, muted, no outline).
import leprosyIcon from "@/assets/icon-v2-leprosy.webp";
import bloodIcon from "@/assets/icon-v2-blood.webp";
import frogsIcon from "@/assets/icon-v2-frogs.webp";
import gnatsIcon from "@/assets/icon-v2-gnats.webp";
import fliesIcon from "@/assets/icon-v2-flies.webp";
import livestockIcon from "@/assets/icon-v2-livestock.webp";
import boilsIcon from "@/assets/icon-v2-boils.webp";
import hailIcon from "@/assets/icon-v2-hail.webp";
import locustsIcon from "@/assets/icon-v2-locusts.webp";
import darknessIcon from "@/assets/icon-v2-darkness.webp";
import firstbornIcon from "@/assets/icon-v2-firstborn.webp";
import redseaIcon from "@/assets/icon-v2-redsea.webp";
import cloudpillarIcon from "@/assets/icon-v2-cloudpillar.webp";
import firepillarIcon from "@/assets/icon-v2-firepillar.webp";
import type { BonusKind } from "./bonuses";

export const ICON_V2 = { lightning, heart, star, magnet, shield, level, clock, skull, staff, champions, championFace, serpent, sword } as const;
export type IconV2 = keyof typeof ICON_V2;

/** Bonus pickup → its v2 icon (all five bonuses have one). */
export const BONUS_ICON: Record<BonusKind, string> = { heart, magnet, star, lightning, shield };

/** Level-up blessing (passive id) → v2 icon, when it has one. */
export const PASSIVE_ICON: Record<string, string> = { maxHp: heart, shield, speed: lightning, magnet, damage: sword };

/** Plague (level-up card) → v2 icon, when it has one. */
export const PLAGUE_ICON: Partial<Record<string, string>> = {
  staff,
  serpent,
  leprosy: leprosyIcon,
  blood: bloodIcon,
  frogs: frogsIcon,
  gnats: gnatsIcon,
  flies: fliesIcon,
  livestock: livestockIcon,
  boils: boilsIcon,
  hail: hailIcon,
  locusts: locustsIcon,
  darkness: darknessIcon,
  firstborn: firstbornIcon,
  redsea: redseaIcon,
  cloudpillar: cloudpillarIcon,
  firepillar: firepillarIcon,
};

const cache = new Map<string, HTMLImageElement>();
/** Loaded image for canvas drawing (null until it has loaded). */
export function iconImage(url: string): HTMLImageElement | null {
  let img = cache.get(url);
  if (!img) { img = new Image(); img.src = url; cache.set(url, img); }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
