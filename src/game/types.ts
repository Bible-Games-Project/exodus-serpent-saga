// Shared type definitions for the Exodus Survivors game engine.
export type Vec2 = { x: number; y: number };

export type Entity = {
  id: number;
  pos: Vec2;
  vel: Vec2;
  radius: number; // for collision
  hp: number;
  maxHp: number;
  team: "player" | "ally" | "enemy" | "projectile" | "pickup" | "decor" | "hazard" | "orbit";
  facing: 1 | -1;
  animT: number; // seconds
  born: number; // spawn time
  ttl?: number; // for projectiles
  dmg?: number;
  ownerId?: number;
  kind: string; // e.g. "moses" | "serpent" | "soldier" | "jackal" | "gem" | ...
  data?: Record<string, unknown>;
};

export type PlagueId =
  | "staff"
  | "serpent"
  | "leprosy"
  | "blood"
  | "frogs"
  | "gnats"
  | "flies"
  | "livestock"
  | "boils"
  | "hail"
  | "fire"
  | "locusts"
  | "darkness"
  | "firstborn"
  | "cloudpillar"
  | "firepillar"
  | "redsea";

export type NpcId =
  | "bithiah"
  | "aaron"
  | "miriam"
  | "jethro"
  | "zipporah"
  | "joshua"
  | "hur"
  | "elder"
  | "jochebed"
  | "puah"
  | "shiphrah"
  | "gershom"
  | "eliezer"
  | "amram"
  | "ithamar"
  | "nadab"
  | "abihu"
  | "eleazar";

export type UpgradeChoice = {
  id: string;
  plague?: PlagueId;
  npc?: NpcId;
  title: string;
  description: string;
  scripture?: string;
  isUnlock?: boolean;
  isCompanion?: boolean;
  apply: (state: GameState) => void;
};

export type PlagueLevel = {
  level: number;
  cooldown: number; // seconds between casts
  dmg: number;
  count: number; // projectiles per cast
  speed: number;
  ttl: number;
  extra?: Record<string, number>;
};

export type PlagueDef = {
  id: PlagueId;
  name: string;
  description: string;
  scripture?: string; // biblical reference + brief explanation
  unlockLevel: number; // first player level at which the unlock card can be offered
  /** Last level of the unlock window: the card is guaranteed by then (default unlockLevel + 2). */
  unlockBy?: number;
  base: PlagueLevel;
  scale: (level: number) => PlagueLevel; // infinite evolution
};

export type NpcDef = {
  id: NpcId;
  name: string;
  description: string;
  scripture?: string;
};

/**
 * Test Map session configuration (see game/testMap.ts). Present only when the
 * player launched the separate test map; the normal game leaves it undefined.
 */
export type TestMapConfig = {
  /** Highest selectable attack index (0 = serpent, 1 = leprosy, ... last = final miracle); -1 = staff only. */
  maxAttackIndex: number;
  /** enemy kind -> active in this session */
  enemies: Record<string, boolean>;
  ramses: boolean;
  /** Individually selected abilities; when set, exactly these are unlocked and no others are offered. */
  abilities?: Partial<Record<PlagueId, boolean>>;
  /** 1 = throne/idle, 2 = walking + staff attack, 3 = jump attack, 4 = on horseback (staff magic, charge) */
  ramsesLevel: 1 | 2 | 3 | 4;
  /** champion id -> recruited at the start of this session */
  champions?: Record<string, boolean>;
  /** champion id -> evolution (1-3) used in this session; 1 when missing */
  championLevels?: Record<string, number>;
  equipment?: import("./testEquipment").TestEquipment;
};

export type GameState = {

  now: number; // seconds since run start
  running: boolean;
  paused: boolean;
  levelUpPending: UpgradeChoice[] | null;
  gameOver: boolean;

  camera: Vec2;
  entities: Map<number, Entity>;
  nextId: number;

  player: Entity;
  xp: number;
  level: number;
  xpToNext: number;

  kills: number;
  survivalSeconds: number;

  // active plagues -> current level
  plagues: Map<PlagueId, number>;
  plagueCooldown: Map<PlagueId, number>;

  // unlocked npc ids -> entity id
  npcs: Map<NpcId, number>;
  nextNpcIndex: number; // how many companions unlocked

  // NEW badges — cleared once the player views/interacts with the item.
  newPlagues: Set<PlagueId>;
  newNpcs: Set<NpcId>;

  // input
  input: { x: number; y: number };

  // world bounds — very large "infinite feel"
  worldW: number;
  worldH: number;

  // last known viewport size (set each frame by the renderer)
  viewport?: { w: number; h: number };

  // ids of the flies that permanently orbit the player
  orbitFlyIds?: number[];

  // Plague of Darkness timing — Moses' lone lamp effect.
  darknessUntil?: number;
  darknessStart?: number;
  darknessDur?: number;

  /** Plague of Hail alternates ice and fire; true = the current cast is fire. */
  hailFirePhase?: boolean;
  /** Red Sea casting pose: Moses raises then strikes his staff (normal attacks paused). */
  redSeaCast?: { start: number; slamAt: number; end: number; stats: { dmg: number; speed: number; ttl: number }; dmul: number; spawned?: boolean };

  // Modular obstacle collision system — static decor with collision radius.
  // Populated once at world init; movement code resolves against this list.
  /** `tall`: walls, pillars and statues also stop enemy arrows and spears. */
  obstacles?: Array<{ pos: Vec2; r: number; tall?: boolean }>;
  /** Desert scenery (props.ts): not entities; solid ones also add circles to `obstacles`. */
  props?: import("./props").Prop[];
  /** Ramses' palace hall around his throne (ramsesPalace.ts); not entities either. */
  palace?: import("./ramsesPalace").Palace;

  // Player-progression modular systems.
  passives?: { maxHp?: number; speed?: number; damage?: number; magnet?: number; shield?: number };
  /** Champion milestone reached but no champion recruited yet. */
  championOfferPending?: boolean;
  /** Extra repeats from multi-attack milestones. */
  queuedCasts?: Array<{ id: PlagueId; level: number; at: number }>;
  nextCompanionLevel?: number; // gate for offering a companion pick

  // Bonus-drop timed effects (bonuses.ts).
  magnetBoostUntil?: number;
  invulnUntil?: number;
  speedBoostUntil?: number;
  shieldUntil?: number;
  /** Moses' shield resource: current and maximum, kept separate from HP. */
  shield?: number;
  maxShield?: number;
  /** Part of maxShield granted by the equipped helmet (painted apart on the bar). */
  shieldBonus?: number;

  // Random world-spawn bonus timer (bonuses.ts).
  bonusSpawnCd?: number;

  // White Leprosy: Moses' hand glows white until this time (visual only).
  leprosyGlowUntil?: number;
  leprosyGlowStart?: number;

  // Screen effects (camera shake amplitude, flash 0-1).
  screenShake?: number;
  screenFlash?: number;
  damageImpactKind?: "normal" | "ramses";

  // Ramses world boss (ramses.ts).
  ramsesId?: number;
  /** Ramses waits for the first measured viewport before being placed. */
  ramsesPending?: boolean;
  /** Rallies Ramses has called so far (ramsesRally.ts): each makes foes tougher, harder-hitting and faster. */
  ramsesRallies?: number;
  /** Moses–Ramses dialogue (pharaohDialogue.ts): index of the next exchange to queue. */
  dialogueNext?: number;
  /** Lines waiting to be shown/voiced by the dialogue panel (GameCanvas consumes them). */
  dialogueQueue?: import("./pharaohDialogue").QueuedLine[];
  /** The burning-bush intro (God speaking) has been queued this run. */
  introQueued?: boolean;
  /** Set by the dialogue overlay while the intro plays (cinematic bars). */
  cinematic?: boolean;
  /** Push on Moses (world px/s) from Ramses' horse ramming him; fades out fast. */
  playerShove?: { x: number; y: number };

  // Floating notifications (bonus pickups, plague unlocks, etc.)
  notifications?: Array<{ id: number; text: string; color: string; born: number; ttl: number }>;
  nextNotifId?: number;

  /** Set only for the separate Test Map session. */
  testMap?: TestMapConfig;
  /** Test Map: food health bonus (%) currently applied to maxHp, so changing food doesn't stack. */
  testFoodPct?: number;

  /** Shop loadout applied at run start (see game/loadout.ts). */
  loadout?: import("./loadout").Loadout;
  /** Fruit of the Tree of Life: one resurrection per run. */
  resurrectUsed?: boolean;
  /** Equipment ability timers (see game/equipment.ts). */
  equipFx?: Record<string, number>;
  /** Coloured footprints left by the equipped footwear (footwear.ts). */
  footprints?: Array<{ x: number; y: number; a: number; side: number; at: number; fadeAt?: number }>;
};

