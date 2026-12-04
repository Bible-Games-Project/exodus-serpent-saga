// Complete shop catalogue for Exodus Survivors.
// All names, prices and stat values come from the shop design specification.
// Pure data — no gameplay logic lives here.

export type ShopCategory = "weapon" | "staff" | "food" | "shield" | "footwear";

export type Evolution = {
  /** 1..3 */
  level: number;
  name: string;
  price: number;
  /** short stat line, e.g. "Damage 0.65" or "+10% magical damage" */
  stat: string;
  /** special ability description, empty when none */
  ability: string;
  /** numeric stats used by gameplay integration */
  dmg?: number;
  magicPct?: number;
  hpPct?: number;
  regen?: number;
  resurrect?: boolean;
  capPct?: number;
  speedPct?: number;
};

export type EquipItem = {
  id: string;
  category: ShopCategory;
  /** family name, e.g. "Dagger" */
  name: string;
  description: string;
  /** true when the item has three separately purchasable evolutions */
  hasEvolutions: boolean;
  evolutions: Evolution[];
};

function ev(
  level: number, name: string, price: number, stat: string, ability = "",
  nums: Partial<Pick<Evolution, "dmg" | "magicPct" | "hpPct" | "regen" | "resurrect" | "capPct" | "speedPct">> = {},
): Evolution {
  return { level, name, price, stat, ability, ...nums };
}

function item(
  id: string,
  category: ShopCategory,
  name: string,
  description: string,
  evolutions: Evolution[],
): EquipItem {
  return { id, category, name, description, hasEvolutions: evolutions.length > 1, evolutions };
}

// ---------------------------------------------------------------- weapons
export const WEAPONS: EquipItem[] = [
  item("branch", "weapon", "Tree of Life Branch", "A living branch, Moses' first weapon.", [
    ev(1, "Branch of the Tree of Life", 0, "Damage 0.5", "Short frontal swing that sends a small gust, pushing back the enemies it crosses.", { dmg: 0.5 }),
    ev(2, "Branch of the Tree of Knowledge", 150_000, "Damage 0.65", "Faster swing with a wider gust that pushes enemies farther back.", { dmg: 0.65 }),
    ev(3, "Branch of the Eternal Tree", 1_000_000, "Damage 0.8", "Fastest swing with the widest, strongest gust, plus a small shockwave.", { dmg: 0.8 }),
  ]),
  item("dagger", "weapon", "Dagger", "A thrown blade; every level throws faster and poisons more often and harder.", [
    ev(1, "Fang of Eden", 100, "Damage 0.65", "Throws a dagger from the hand at the nearest enemy; 40% chance to poison for 5 seconds.", { dmg: 0.65 }),
    ev(2, "Fang of the Serpent", 220_000, "Damage 0.8", "Throws more often and farther; 65% chance of stronger poison that spreads when a poisoned enemy dies.", { dmg: 0.8 }),
    ev(3, "Fang of the Ancient Serpent", 1_500_000, "Damage 0.95", "Throws fastest and farthest; 90% chance of strong poison and a toxic cloud when poisoned enemies die.", { dmg: 0.95 }),
  ]),
  item("spear", "weapon", "Spear", "A long horizontal melee thrust that pierces every foe in line.", [
    ev(1, "Spear of Nod", 1_000, "Damage 0.75", "Horizontal piercing thrust that pushes enemies.", { dmg: 0.75 }),
    ev(2, "Spear of the Patriarchs", 320_000, "Damage 0.9", "Horizontal piercing thrust with greater knockback.", { dmg: 0.9 }),
    ev(3, "Spear of the Promise", 1_800_000, "Damage 1.05", "Powerful horizontal piercing thrust with strong knockback.", { dmg: 1.05 }),
  ]),
  item("sword", "weapon", "Sword", "A blade that grows sharper with every strike.", [
    ev(1, "Serpent Sword", 3_000, "Damage 0.9", "Frontal slash; every 10 attacks deal a critical hit.", { dmg: 0.9 }),
    ev(2, "Sword of the Cherubim", 450_000, "Damage 1.05", "Blade 50% longer: wider reach and knockback; critical hit every 8 attacks.", { dmg: 1.05 }),
    ev(3, "Eden's Flaming Sword", 2_500_000, "Damage 1.2", "Blade twice as long: widest reach and knockback; critical every 8 attacks and burns enemies.", { dmg: 1.2 }),
  ]),
  item("harpoon", "weapon", "Harpoon", "An ancient wooden shaft with a bronze fishing point.", [
    ev(1, "Harpoon of the Abyss", 9_000, "Damage 0.9", "Harpoon thrown straight at the nearest enemy, with moderate knockback.", { dmg: 0.9 }),
    ev(2, "Harpoon of Primordial Waters", 650_000, "Damage 1.05", "Straight-flying harpoon that pierces up to 3 enemies; sometimes (20%) opens a small whirlpool.", { dmg: 1.05 }),
    ev(3, "Harpoon of the Depths", 3_500_000, "Damage 1.2", "Straight-flying harpoon that pierces up to 3 enemies; sometimes (30%) opens a larger whirlpool.", { dmg: 1.2 }),
  ]),
  item("axe", "weapon", "Axe", "Cuts a long ground-level line toward the nearest enemy.", [
    ev(1, "Axe of Cain", 15_000, "Damage 1.1", "Long, narrow cutting line toward the nearest enemy that damages every enemy it crosses.", { dmg: 1.1 }),
    ev(2, "Axe of Tubal-Cain", 900_000, "Damage 1.25", "Longer, wider cutting line that also slows enemies for 2 seconds.", { dmg: 1.25 }),
    ev(3, "Axe of the Flood", 4_500_000, "Damage 1.4", "Very long, wide cut that freezes enemies for half a second and leaves damaging cracks.", { dmg: 1.4 }),
  ]),
  item("boomerang", "weapon", "Boomerang", "Thrown only; returns to Moses. Shield soldiers block it.", [
    ev(1, "Rainbow Boomerang", 25_000, "Damage 0.9 per hit", "One returning boomerang thrown at the nearest enemy.", { dmg: 0.9 }),
    ev(2, "Boomerang of the Promise", 1_300_000, "Damage 0.8 per hit", "Two thrown boomerangs with different trajectories.", { dmg: 0.8 }),
    ev(3, "Boomerang of the Eternal Covenant", 5_500_000, "Damage 0.75 per hit", "Three thrown boomerangs with damaging flashes.", { dmg: 0.75 }),
  ]),
  item("mace", "weapon", "Mace", "Ground impact toward the nearest enemy that makes foes jump.", [
    ev(1, "Mace of the Giants", 50_000, "Damage 1.3", "Small impact circle that makes foes jump.", { dmg: 1.3 }),
    ev(2, "Mace of the Flood", 1_900_000, "Damage 1.45", "Larger impact circle that makes foes jump.", { dmg: 1.45 }),
    ev(3, "Mace of Judgment", 7_000_000, "Damage 1.6", "Wide impact circle that makes foes jump and hits twice.", { dmg: 1.6 }),
  ]),
  item("ring", "weapon", "Ring", "Thrown at the nearest enemy, chains to the next nearest and returns. Shield soldiers block it.", [
    ev(1, "Ring of the Cherubim", 100_000, "Damage 1.0", "Thrown ring that rebounds 4 times between nearby enemies; 35% chance to strike every enemy it hit with gold lightning.", { dmg: 1.0 }),
    ev(2, "Ring of the Firmament", 2_800_000, "Damage 1.1", "Rebounds 8 times between nearby enemies; 50% chance of gold lightning.", { dmg: 1.1 }),
    ev(3, "Celestial Ring", 9_000_000, "Damage 1.2", "Rebounds 12 times, returns at lightning speed and deals double damage on its return; 65% chance of gold lightning.", { dmg: 1.2 }),
  ]),
];

// ---------------------------------------------------------------- staffs
export const STAFFS: EquipItem[] = [
  item("moses", "staff", "Staff of Moses", "The staff that turned into a serpent before Pharaoh.", [
    ev(1, "Staff of Moses I", 0, "+0% magical damage", "Blesses the next weapon attack: every enemy it hits loses half of its maximum health (not Ramses or enemy champions). Every 20 seconds.", { magicPct: 0 }),
    ev(2, "Staff of Moses II", 100_000, "+10% magical damage", "Blesses the next weapon attack: every enemy it hits loses 75% of its remaining health (not Ramses or enemy champions). Every 15 seconds.", { magicPct: 10 }),
    ev(3, "Staff of Moses III", 1_000_000, "+20% magical damage", "Blesses the next weapon attack: every enemy it hits is destroyed (not Ramses or enemy champions). Every 10 seconds.", { magicPct: 20 }),
  ]),
  item("iron", "staff", "Iron Staff", "Iron that drains the strength of the enemies of Israel.", [
    ev(1, "Iron Staff I", 500, "+10% magical damage", "Nearby enemies permanently lose 25% of their maximum health and keep a metal tint until they die. Every 20 seconds.", { magicPct: 10 }),
    ev(2, "Iron Staff II", 150_000, "+25% magical damage", "Enemies in a wider area permanently lose 50% of their maximum health. Every 15 seconds.", { magicPct: 25 }),
    ev(3, "Iron Staff III", 1_500_000, "+40% magical damage", "Enemies in a large area permanently lose 75% of their maximum health. Every 10 seconds.", { magicPct: 40 }),
  ]),
  item("crystal", "staff", "Crystal Staff", "Its cold light stops the enemies of Israel.", [
    ev(1, "Crystal Staff I", 5_000, "+20% magical damage", "Freezes nearby enemies for 2 seconds. Every 20 seconds.", { magicPct: 20 }),
    ev(2, "Crystal Staff II", 250_000, "+35% magical damage", "Freezes enemies in a wider area for 2 seconds. Every 15 seconds.", { magicPct: 35 }),
    ev(3, "Crystal Staff III", 2_500_000, "+50% magical damage", "Freezes enemies in a large area for 2 seconds. Every 10 seconds.", { magicPct: 50 }),
  ]),
  item("diamond", "staff", "Diamond Staff", "Shards of hard, bright crystal that cut deep.", [
    ev(1, "Diamond Staff I", 50_000, "+35% magical damage", "Throws 10 crystal shards in every direction; every enemy they cut bleeds until it dies (Ramses and enemy champions only take the cut). Every 20 seconds.", { magicPct: 35 }),
    ev(2, "Diamond Staff II", 500_000, "+50% magical damage", "The shards fly farther and enemies bleed out faster. Every 15 seconds.", { magicPct: 50 }),
    ev(3, "Diamond Staff III", 5_000_000, "+70% magical damage", "The shards fly farthest and enemies bleed out fastest. Every 10 seconds.", { magicPct: 70 }),
  ]),
  item("bronze", "staff", "Burning Staff", "A staff that remembers the furnace.", [
    ev(1, "Burning Staff I", 250_000, "+50% magical damage", "An expanding ring of fire (1 s) burns each enemy it touches for 4 seconds. Every 20 seconds.", { magicPct: 50 }),
    ev(2, "Burning Staff II", 1_000_000, "+70% magical damage", "A wider ring of fire burns enemies for 4 seconds. Every 15 seconds.", { magicPct: 70 }),
    ev(3, "Burning Staff III", 10_000_000, "+90% magical damage", "A huge ring of fire burns enemies for 4 seconds. Every 10 seconds.", { magicPct: 90 }),
  ]),
  item("fire", "staff", "Wind Staff", "The east wind that obeys Moses.", [
    ev(1, "Wind Staff I", 1_000_000, "+70% magical damage", "A gust pushes nearby enemies away while a tornado spins around Moses. Every 20 seconds.", { magicPct: 70 }),
    ev(2, "Wind Staff II", 2_500_000, "+90% magical damage", "A stronger, wider gust and a bigger tornado. Every 15 seconds.", { magicPct: 90 }),
    ev(3, "Wind Staff III", 20_000_000, "+110% magical damage", "A mighty gust throws enemies far away. Every 10 seconds.", { magicPct: 110 }),
  ]),
  item("bush", "staff", "Stone Staff", "Hearts of stone, made visible.", [
    ev(1, "Stone Staff I", 5_000_000, "+90% magical damage", "Turns a third of the nearby enemies to stone, nearest first; they crumble after 3 seconds. Enemy champions survive, weakened. Never Ramses. Every 20 seconds.", { magicPct: 90 }),
    ev(2, "Stone Staff II", 10_000_000, "+115% magical damage", "Turns two thirds of the nearby enemies to stone. Every 15 seconds.", { magicPct: 115 }),
    ev(3, "Stone Staff III", 35_000_000, "+140% magical damage", "Turns every nearby enemy to stone. Every 10 seconds.", { magicPct: 140 }),
  ]),
  item("waters", "staff", "Staff of Primordial Waters", "The waters that were before the firmament.", [
    ev(1, "Staff of Primordial Waters I", 20_000_000, "+120% magical damage", "A great wave rolls toward the nearest enemy, hurting and slowing every enemy it hits and carrying them away with it. Every 20 seconds.", { magicPct: 120 }),
    ev(2, "Staff of Primordial Waters II", 35_000_000, "+145% magical damage", "A bigger, stronger wave that travels farther. Every 15 seconds.", { magicPct: 145 }),
    ev(3, "Staff of Primordial Waters III", 60_000_000, "+170% magical damage", "A huge, powerful wave. Every 10 seconds.", { magicPct: 170 }),
  ]),
  item("light", "staff", "Staff of Divine Light", "A light no eye can bear.", [
    ev(1, "Staff of Divine Light I", 75_000_000, "+160% magical damage", "A great beam of light falls on the nearest enemy: every enemy in its cone is blinded and fights the others for 8 seconds (not Ramses). Every 20 seconds.", { magicPct: 160 }),
    ev(2, "Staff of Divine Light II", 100_000_000, "+180% magical damage", "A larger beam blinds more enemies. Every 15 seconds.", { magicPct: 180 }),
    ev(3, "Staff of Divine Light III", 150_000_000, "+200% magical damage", "A huge beam blinds whole crowds. Every 10 seconds.", { magicPct: 200 }),
  ]),
  item("power", "staff", "Staff of God's Power", "The might of the LORD, measured out in mercy.", [
    ev(1, "Staff of God's Power I", 200_000_000, "+200% magical damage", "The fist of God falls from the sky onto the nearest enemy, cracks the ground and throws enemies into the air. Every 20 seconds.", { magicPct: 200 }),
    ev(2, "Staff of God's Power II", 300_000_000, "+250% magical damage", "A larger, stronger blow of the fist of God. Every 15 seconds.", { magicPct: 250 }),
    ev(3, "Staff of God's Power III", 500_000_000, "+300% magical damage", "A massive blow; it wounds Ramses but never kills him in one hit. Every 10 seconds.", { magicPct: 300 }),
  ]),
];

// ---------------------------------------------------------------- food
export const FOODS: EquipItem[] = [
  item("sandwich", "food", "Miriam's Sandwich", "Made with sisterly love.", [ev(1, "Miriam's Sandwich", 0, "+1% maximum health", "", { hpPct: 1 })]),
  item("lentils", "food", "Esau's Lentil Stew", "Worth more than a birthright.", [ev(1, "Esau's Lentil Stew", 5_000, "+5% maximum health", "", { hpPct: 5 })]),
  item("bread", "food", "Abraham's Bread", "Bread of hospitality under the oaks of Mamre.", [ev(1, "Abraham's Bread", 50_000, "+10% maximum health", "", { hpPct: 10 })]),
  item("jacob", "food", "Jacob's Meal", "A meal for a long journey.", [ev(1, "Jacob's Meal", 250_000, "+20% maximum health", "", { hpPct: 20 })]),
  item("blessing", "food", "Bread of Blessing", "Bread that restores as it feeds.", [ev(1, "Bread of Blessing", 1_000_000, "+35% maximum health", "Regenerates 0.5 HP per second.", { hpPct: 35, regen: 0.5 })]),
  item("banquet", "food", "Banquet of the Promise", "A table set in the wilderness.", [ev(1, "Banquet of the Promise", 5_000_000, "+50% maximum health", "Regenerates 0.5 HP per second.", { hpPct: 50, regen: 0.5 })]),
  item("manna", "food", "Manna of the Desert", "Bread from heaven, gathered each morning.", [ev(1, "Manna of the Desert", 15_000_000, "+75% maximum health", "Regenerates 1 HP per second.", { hpPct: 75, regen: 1 })]),
  item("patriarchs", "food", "Meal of the Patriarchs", "The table of Abraham, Isaac and Jacob.", [ev(1, "Meal of the Patriarchs", 35_000_000, "+100% maximum health", "Regenerates 1 HP per second.", { hpPct: 100, regen: 1 })]),
  item("elixir", "food", "Elixir of Life", "A draught of long years.", [ev(1, "Elixir of Life", 65_000_000, "+150% maximum health", "Regenerates 2 HP per second.", { hpPct: 150, regen: 2 })]),
  item("fruit", "food", "Fruit of the Tree of Life", "The fruit guarded by the cherubim.", [ev(1, "Fruit of the Tree of Life", 120_000_000, "+200% maximum health", "Regenerates 2 HP per second and allows one resurrection per run with half health and no shield.", { hpPct: 200, regen: 2, resurrect: true })]),
];

// ---------------------------------------------------------------- shields
export const SHIELDS: EquipItem[] = [
  item("abel", "shield", "Shield of Abel", "The accepted offering, a blue guard.", [
    ev(1, "Shield of Abel I", 0, "+10% shield capacity", "", { capPct: 10 }),
    ev(2, "Shield of Abel II", 500_000, "+20% shield capacity", "", { capPct: 20 }),
    ev(3, "Shield of Abel III", 5_000_000, "+30% shield capacity", "", { capPct: 30 }),
  ]),
  item("noah", "shield", "Protection of Noah", "Covering like the ark's pitch.", [
    ev(1, "Protection of Noah I", 100_000, "+10% shield capacity", "Every 15 seconds, fully blocks the next enemy attack.", { capPct: 10 }),
    ev(2, "Protection of Noah II", 1_000_000, "+20% shield capacity", "Every 15 seconds, fully blocks the next enemy attack.", { capPct: 20 }),
    ev(3, "Protection of Noah III", 10_000_000, "+30% shield capacity", "Every 15 seconds, fully blocks the next enemy attack.", { capPct: 30 }),
  ]),
  item("abraham", "shield", "Shield of Abraham", "Fear not: I am thy shield.", [
    ev(1, "Shield of Abraham I", 250_000, "+15% shield capacity", "Every 15 seconds, the next 3 enemy attacks deal half damage.", { capPct: 15 }),
    ev(2, "Shield of Abraham II", 2_000_000, "+25% shield capacity", "Every 15 seconds, the next 3 enemy attacks deal half damage.", { capPct: 25 }),
    ev(3, "Shield of Abraham III", 20_000_000, "+35% shield capacity", "Every 15 seconds, the next 3 enemy attacks deal half damage.", { capPct: 35 }),
  ]),
  item("jacobm", "shield", "Mantle of Jacob", "A covering on the stony road.", [
    ev(1, "Mantle of Jacob I", 400_000, "+15% shield capacity", "Every 20 seconds, a magic shield fully blocks the next 3 enemy attacks.", { capPct: 15 }),
    ev(2, "Mantle of Jacob II", 3_000_000, "+25% shield capacity", "Every 20 seconds, a magic shield fully blocks the next 3 enemy attacks.", { capPct: 25 }),
    ev(3, "Mantle of Jacob III", 30_000_000, "+35% shield capacity", "Every 20 seconds, a magic shield fully blocks the next 3 enemy attacks.", { capPct: 35 }),
  ]),
  item("joseph", "shield", "Shield of Joseph", "The coat of many colours, turned to armor.", [
    ev(1, "Shield of Joseph I", 600_000, "+25% shield capacity", "After 15 seconds without being hit, restores 5% health.", { capPct: 25 }),
    ev(2, "Shield of Joseph II", 5_000_000, "+35% shield capacity", "After 15 seconds without being hit, restores 5% health.", { capPct: 35 }),
    ev(3, "Shield of Joseph III", 40_000_000, "+45% shield capacity", "After 15 seconds without being hit, restores 5% health.", { capPct: 45 }),
  ]),
  item("bushp", "shield", "Burning Bush Protection", "Fire that guards instead of consuming.", [
    ev(1, "Burning Bush Protection I", 1_000_000, "+50% shield capacity", "After 15 seconds without being hit, restores 15% health.", { capPct: 50 }),
    ev(2, "Burning Bush Protection II", 8_000_000, "+75% shield capacity", "After 15 seconds without being hit, restores 15% health.", { capPct: 75 }),
    ev(3, "Burning Bush Protection III", 60_000_000, "+100% shield capacity", "After 15 seconds without being hit, restores 15% health.", { capPct: 100 }),
  ]),
  item("promise", "shield", "Shield of the Promise", "The covenant stands between you and harm.", [
    ev(1, "Shield of the Promise I", 2_000_000, "+50% shield capacity", "Every 20 seconds, the next attack makes you invincible for 1 second.", { capPct: 50 }),
    ev(2, "Shield of the Promise II", 12_000_000, "+75% shield capacity", "Every 20 seconds, the next attack makes you invincible for 1 second.", { capPct: 75 }),
    ev(3, "Shield of the Promise III", 80_000_000, "+100% shield capacity", "Every 20 seconds, the next attack makes you invincible for 1 second.", { capPct: 100 }),
  ]),
  item("cloud", "shield", "Mantle of the Cloud", "The cloud that stood between the camps.", [
    ev(1, "Mantle of the Cloud I", 5_000_000, "+75% shield capacity", "Every 20 seconds, for 1 second, enemies that strike you turn to dust and deal no damage.", { capPct: 75 }),
    ev(2, "Mantle of the Cloud II", 20_000_000, "+100% shield capacity", "Every 20 seconds, for 1 second, enemies that strike you turn to dust and deal no damage.", { capPct: 100 }),
    ev(3, "Mantle of the Cloud III", 100_000_000, "+125% shield capacity", "Every 20 seconds, for 1 second, enemies that strike you turn to dust and deal no damage.", { capPct: 125 }),
  ]),
  item("covenant", "shield", "Light of the Covenant", "Light that drives back the darkness.", [
    ev(1, "Light of the Covenant I", 10_000_000, "+100% shield capacity", "Every 20 seconds, the next enemy that strikes you is sealed and fights as your ally.", { capPct: 100 }),
    ev(2, "Light of the Covenant II", 30_000_000, "+150% shield capacity", "Every 20 seconds, the next enemy that strikes you is sealed and fights as your ally.", { capPct: 150 }),
    ev(3, "Light of the Covenant III", 150_000_000, "+200% shield capacity", "Every 20 seconds, the next enemy that strikes you is sealed and fights as your ally.", { capPct: 200 }),
  ]),
  item("israel", "shield", "Shield of the God of Israel", "The LORD shall preserve thy going out and thy coming in.", [
    ev(1, "Shield of the God of Israel I", 100_000, "+150% shield capacity", "Every 20 seconds, 3 angels surround you for 1 second and take every blow.", { capPct: 150 }),
    ev(2, "Shield of the God of Israel II", 50_000_000, "+200% shield capacity", "Every 20 seconds, 3 angels surround you for 1 second and take every blow.", { capPct: 200 }),
    ev(3, "Shield of the God of Israel III", 250_000_000, "+250% shield capacity", "Every 20 seconds, 3 angels surround you for 1 second and take every blow.", { capPct: 250 }),
  ]),
];

// ---------------------------------------------------------------- footwear
export const FOOTWEAR: EquipItem[] = [
  item("barefoot", "footwear", "Barefoot, Sacred Ground", "Put off thy shoes, for the ground is holy.", [ev(1, "Barefoot, Sacred Ground", 0, "+5% speed", "No ability.", { speedPct: 5 })]),
  item("patriarchs", "footwear", "Sandals of the Patriarchs", "Worn on the road to Moriah.", [ev(1, "Sandals of the Patriarchs", 350, "+10% speed", "Every 20 seconds, a 1-second burst of +10% speed. Leaves footprints.", { speedPct: 10 })]),
  item("pilgrim", "footwear", "Pilgrim's Sandals", "For the long walk of faith.", [ev(1, "Pilgrim's Sandals", 7_000, "+15% speed", "Every 15 seconds, a 1-second burst of +15% speed. Leaves footprints.", { speedPct: 15 })]),
  item("joshua", "footwear", "Boots of Joshua", "Every place the sole of your foot treads.", [ev(1, "Boots of Joshua", 35_000, "+20% speed", "Every 10 seconds, a 1-second burst of +20% speed. Leaves footprints.", { speedPct: 20 })]),
  item("wind", "footwear", "Sandals of the Wind", "Swift as the east wind.", [ev(1, "Sandals of the Wind", 110_000, "+25% speed", "After 8 seconds without being hurt, +20% speed until the next hit. Leaves footprints.", { speedPct: 25 })]),
  item("messenger", "footwear", "Messenger's Footwear", "How beautiful upon the mountains.", [ev(1, "Messenger's Footwear", 350_000, "+30% speed", "After 6 seconds without being hurt, +25% speed until the next hit. Leaves footprints.", { speedPct: 30 })]),
  item("jordan", "footwear", "Sandals of the Jordan", "The waters stood still for these steps.", [ev(1, "Sandals of the Jordan", 1_000_000, "+35% speed", "After 5 seconds without being hurt, +30% speed until the next hit. Leaves footprints.", { speedPct: 35 })]),
  item("bushb", "footwear", "Burning Bush Boots", "Fire underfoot, harmlessly.", [ev(1, "Burning Bush Boots", 3_000_000, "+40% speed", "Every 20 seconds, teleports to a visible spot away from enemies, then +10% speed for 1 second. Leaves footprints.", { speedPct: 40 })]),
  item("invisible", "footwear", "Sandals of the Invisible Path", "A way where there was no way.", [ev(1, "Sandals of the Invisible Path", 8_000_000, "+45% speed", "Every 15 seconds, teleports to a visible spot away from enemies, then +20% speed for 1 second. Leaves footprints.", { speedPct: 45 })]),
  item("exodus", "footwear", "Sandals of the Exodus", "Your shoes did not wear out in forty years.", [ev(1, "Sandals of the Exodus", 20_000_000, "+50% speed", "Every 10 seconds, teleports to the visible spot with the fewest enemies, then +30% speed for 1 second. Leaves footprints.", { speedPct: 50 })]),
];

// ---------------------------------------------------------------- champions
export type ChampionEvo = {
  level: number;
  price: number;
  /** percentage of Miriam's attack (0 = no attack damage) */
  attackPct: number;
  /** percentage of Miriam's health */
  healthPct: number;
  ability: string;
};

export type ChampionDef = {
  id: string;
  name: string;
  relationship: string;
  evolutions: [ChampionEvo, ChampionEvo, ChampionEvo];
};

function cev(level: number, price: number, attackPct: number, healthPct: number, ability: string): ChampionEvo {
  return { level, price, attackPct, healthPct, ability };
}

export const CHAMPIONS: ChampionDef[] = [
  {
    id: "miriam", name: "Miriam", relationship: "Moses' sister, the prophetess with the timbrel.",
    evolutions: [
      cev(1, 0, 89, 84, "Sweeps in an arc and hits nearby enemies."),
      cev(2, 600_000, 150, 110, "Stronger sweep, farther dust and more targets; each sweep raises a damaging tornado."),
      cev(3, 1_500_000, 250, 130, "Each sweep raises two damaging tornados over a wider area."),
    ],
  },
  {
    id: "zipporah", name: "Zipporah", relationship: "Moses' wife, daughter of Jethro.",
    evolutions: [
      cev(1, 1_200, 90, 85, "Throws a straight stone at short range that does not pierce."),
      cev(2, 800_000, 140, 100, "Throws two straight stones more often and farther; they pierce enemies."),
      cev(3, 2_000_000, 230, 120, "Throws three straight piercing stones at long range."),
    ],
  },
  {
    id: "puah", name: "Puah", relationship: "The midwife who feared God and spared the children.",
    evolutions: [
      cev(1, 2_500, 0, 140, "Throws a healing vial at the nearest ally (Moses or a champion) and flees enemies."),
      cev(2, 1_000_000, 0, 180, "Throws two bigger vials that heal twice as much."),
      cev(3, 2_600_000, 0, 250, "Her vials burst into a healing ring: standing on it heals 1% of health every tenth of a second."),
    ],
  },
  {
    id: "shiphrah", name: "Shiphrah", relationship: "The midwife who stood before Pharaoh.",
    evolutions: [
      cev(1, 4_000, 120, 90, "Throws vials that burst and damage nearby enemies."),
      cev(2, 1_300_000, 180, 110, "Bigger vials with a wider blast."),
      cev(3, 3_300_000, 280, 130, "Even bigger vials with the widest blast."),
    ],
  },
  {
    id: "gershom", name: "Gershom", relationship: "Moses' firstborn son, a stranger in a strange land.",
    evolutions: [
      cev(1, 9_000, 130, 100, "Archer."),
      cev(2, 1_700_000, 220, 120, "Shoots two arrows, farther and harder."),
      cev(3, 4_200_000, 360, 140, "Shoots three arrows, even farther and harder."),
    ],
  },
  {
    id: "eliezer", name: "Eliezer", relationship: "Moses' second son — my God is my help.",
    evolutions: [
      cev(1, 18_000, 150, 90, "Throws a piercing spear."),
      cev(2, 2_200_000, 220, 110, "His spear crackles with yellow lightning that jumps to seven nearby enemies."),
      cev(3, 5_400_000, 350, 130, "Stronger lightning that jumps farther, to fifteen nearby enemies."),
    ],
  },
  {
    id: "jochebed", name: "Jochebed", relationship: "Moses' mother, who hid him in an ark of bulrushes.",
    evolutions: [
      cev(1, 27_000, 140, 130, "Throws water from a basket and hits several enemies."),
      cev(2, 2_800_000, 210, 160, "Large water jets push enemies."),
      cev(3, 6_900_000, 330, 200, "Summons a circular wave that damages and repels nearby enemies."),
    ],
  },
  {
    id: "amram", name: "Amram", relationship: "Moses' father, of the house of Levi.",
    evolutions: [
      cev(1, 45_000, 160, 140, "Throws the great stone he holds; it cracks the ground and launches enemies away."),
      cev(2, 3_600_000, 240, 180, "The stone grows 50% as it flies, with more damage and a wider impact."),
      cev(3, 8_800_000, 380, 230, "The stone doubles in size as it flies, with even more damage and a larger impact."),
    ],
  },
  {
    id: "jethro", name: "Jethro", relationship: "Midianite priest, Moses' father-in-law and counselor.",
    evolutions: [
      cev(1, 70_000, 100, 180, "Every 12 seconds his staff sends a green mist that instantly turns one enemy; it fights for Moses for 10 seconds. Cannot affect Ramses."),
      cev(2, 4_500_000, 170, 230, "Turns one enemy every 8 seconds."),
      cev(3, 11_000_000, 280, 300, "Turns one enemy every 4 seconds."),
    ],
  },
  {
    id: "ithamar", name: "Ithamar", relationship: "Aaron's youngest son, keeper of the tabernacle.",
    evolutions: [
      cev(1, 100_000, 120, 200, "Does not attack. Every 15 seconds wraps himself and the nearest champion or Moses without one in a magic bubble; it cracks with each hit and bursts after absorbing 2 hits."),
      cev(2, 5_500_000, 190, 260, "Bubbles absorb 3 hits."),
      cev(3, 13_500_000, 310, 340, "Bubbles absorb 4 hits."),
    ],
  },
  {
    id: "nadab", name: "Nadab", relationship: "Aaron's firstborn, who offered fire before the LORD.",
    evolutions: [
      cev(1, 130_000, 200, 110, "Throws the flame from his hand at one enemy, leaving it burning for 2 seconds."),
      cev(2, 6_700_000, 290, 140, "The flame flies straight for 2 seconds, burning every enemy it touches."),
      cev(3, 16_500_000, 450, 170, "The flame bounces from enemy to enemy for 2 seconds, burning each one."),
    ],
  },
  {
    id: "abihu", name: "Abihu", relationship: "Aaron's second son, consecrated to the fire.",
    evolutions: [
      cev(1, 180_000, 220, 120, "Wanders leaving flames behind him for 1.5 seconds; enemies touching them burn for 2 seconds."),
      cev(2, 8_000_000, 320, 150, "His flames last 3 seconds."),
      cev(3, 20_000_000, 500, 190, "His flames last 4.5 seconds."),
    ],
  },
  {
    id: "eleazar", name: "Eleazar", relationship: "Aaron's son, priest after his father.",
    evolutions: [
      cev(1, 250_000, 250, 140, "A ray of light from his staff strikes the nearest enemy; it never misses."),
      cev(2, 10_000_000, 370, 180, "Two stronger rays."),
      cev(3, 25_000_000, 580, 230, "Three even stronger rays."),
    ],
  },
  {
    id: "aaron", name: "Aaron", relationship: "Moses' brother and spokesman, the high priest.",
    evolutions: [
      cev(1, 500_000, 300, 220, "Blows a horn that pushes enemies away."),
      cev(2, 13_000_000, 450, 280, "Three birds circle him and fly down to peck foes that go for him."),
      cev(3, 32_000_000, 700, 350, "Stronger knockback and nine birds that peck foes going for him."),
    ],
  },
];

export const CATEGORY_ITEMS: Record<ShopCategory, EquipItem[]> = {
  weapon: WEAPONS,
  staff: STAFFS,
  food: FOODS,
  shield: SHIELDS,
  footwear: FOOTWEAR,
};

export const CATEGORY_LABELS: Record<ShopCategory, string> = {
  weapon: "Weapons",
  staff: "Staffs",
  food: "Food / Max Health",
  shield: "Shields",
  footwear: "Footwear",
};

export function findItem(id: string): EquipItem | undefined {
  for (const list of Object.values(CATEGORY_ITEMS)) {
    const found = list.find((i) => i.id === id);
    if (found) return found;
  }
  return undefined;
}

export function findChampion(id: string): ChampionDef | undefined {
  return CHAMPIONS.find((c) => c.id === id);
}

export function formatCoins(n: number): string {
  return n.toLocaleString("en-US");
}
