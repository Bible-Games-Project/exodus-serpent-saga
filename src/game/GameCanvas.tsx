import { drawOffscreenIndicators } from "./offscreenIndicators";
import { ChampionArt } from "@/components/ChampionArt";
import { CinematicBars, DialoguePanel } from "./DialoguePanel";
import { preloadGameImages } from "@/lib/preloadImages";
import { BONUS_ART, STAFF_ART, SWORD_ART } from "./uiIcons";
import { BONUS_ICON, ICON_V2, PASSIVE_ICON, PLAGUE_ICON, iconImage } from "./iconArt";
import { PlagueBar } from "./PlagueBar";
export { BONUS_ART } from "./uiIcons";
import { drawChampionFx, drawGershomArrow, isGroundChampionFx } from "./championFx";
import { isAllyFoe } from "./championAbilities";
import { drawLocust, drawDarkness, drawChampionFlames, drawFirstbornBolt, drawFirstbornHit, drawPillarCloud, drawPillarFire, drawFireball as drawFireballFx, drawFireExplosion as drawFireExplosionFx, drawCorpseFlame, drawBurningOverlay, drawRedSeaWall as drawRedSeaWallFx, drawRedSeaBurst as drawRedSeaBurstFx, redSeaStaffAngle } from "./plagueFx";
import frogPlagueAsset from "@/assets/frog-plague.png";
import { useEffect, useRef, useState } from "react";
import { AARON, FLY, FROG, GEM, PALM, PYRAMID, ROCK, SOLDIER, renderSprite, type Sprite } from "./sprites";
import { drawRamsesArt, drawRamsesSeatedArt, RAMSES_VISUAL_VERSION } from "./ramsesArt";
import { drawRamsesHorseArt, RAMSES_CAST_RELEASE_ARM, RAMSES_CAST_WINDUP, RAMSES_CHARGE_REAR } from "./ramsesHorseArt";
import { removeRamses } from "./ramses";
import { drawAngel } from "./angelArt";
import { bar as allyHpBar, barFx, healBarGlow, drawAlly, drawAllyFx, drawAllyWater } from "./allyArt";
import { drawSoldierArt, ensureSoldierArt, SOLDIER_ART } from "./soldierArt";
import { drawArcherArt, ensureArcherArt, ARCHER_ART } from "./archerArt";
import { drawSpearSoldierArt, ensureSpearSoldierArt, drawFlyingSpear, SPEAR_SOLDIER_ART } from "./spearSoldierArt";
import { drawCamelArt, ensureCamelArt, CAMEL_ART } from "./camelArt";
import { drawAxeSoldierArt, ensureAxeArt, AXE_ART } from "./axeSoldierArt";
import { drawShieldSoldierArt, ensureShieldArt, SHIELD_ART } from "./shieldSoldierArt";
import { drawHeavySoldierArt, ensureHeavyArt, HEAVY_ART } from "./heavySoldierArt";
import { drawRamsesTarget, drawRamsesImpact } from "./ramsesTargetFx";
import { drawAgileSoldierArt, ensureAgileArt, AGILE_ART } from "./agileSoldierArt";
import { drawCobraArt, ensureCobraArt, COBRA_ART } from "./cobraArt";

import { drawBatArt, ensureBatArt, BAT_ART } from "./batArt";
import { drawWolfArt, ensureWolfArt, WOLF_ART, WOLF_STRIDE_PX } from "./wolfArt";
import { drawLionArt, ensureLionArt, LION_ART } from "./lionArt";
import { drawSpearKnightArt, ensureSpearKnightArt, SPEAR_KNIGHT_ART } from "./spearKnightArt";
import { drawMageArt, ensureMageArt, MAGE_ART, mageStaffTip, drawMageStaffLight, drawMageLightBall, drawMageAura, MAGE_LIGHT } from "./mageArt";
import { drawChariotArt, ensureChariotArt, CHARIOT_ART, CHARIOT_WHEEL, CHARIOT_PHASE_PER_PX } from "./chariotArt";
import { drawSwordSoldierArt, ensureSwordArt, SWORD_SOLDIER_ART, SWORD_ELBOW_SCREEN, SWORD_LUNGE_PX, swordArtHeight, swordSlashAt } from "./swordSoldierArt";
import { drawTridentSoldierArt, ensureTridentArt, TRIDENT_ART, tridentArtHeight } from "./tridentSoldierArt";


import { drawDogArt, ensureDogArt, DOG_ART } from "./dogArt";
import { drawMosesArt, mosesGrip, mosesStaffTip, mosesSwingAngle, MOSES_ATTACK } from "./mosesGameArt";
import { drawSerpentArt, SERPENT_ART } from "./serpentArt";
export { mosesSwingAngle };
import { drawPixelShadow } from "./shadow";

import { preloadChosenSounds, sfx } from "./audio/audioManager";
import { applyUpgrade, createInitialState, dismissNewNpc, dismissNewPlague, update, summonCompanion, dismissCompanion, setCompanionLevel, RED_SEA_RAISE, RED_SEA_STRIKE } from "./engine";
import { applyTestEquipment } from "./testEquipment";
import { drawCombatEquipment } from "./combatEquipmentArt";
import { drawSuppliedFx, drawWeaponImpact } from './combatWeaponPng';
import { BRANCH_WIND_TRAVEL, BRANCH_WIND_WIDTH, SWORD_CROSS_SCALE } from './weaponAttack';
import { branchWindAngle, MACE_HOP_SECONDS, weaponLaunchProgress } from './weapons';
import { impactLife } from './weaponAttack';
import { latestEquipmentCastProgress, drawEquipmentPower, drawStaffRing, drawStaffSpecial } from "./equipmentFx";
import { drawFootprints, drawFootwearAura, drawFootwearTeleport } from "./footwearFx";
import { footwearColor, footwearGlow } from "./footwear";
import { drawHelmetAura, drawHelmetFx, drawSealedMark, drawShieldBar, isHelmetFx, shade } from "./helmetFx";
import { PLAGUES } from "./plagues";
import { NPCS } from "./npcs";
import { BONUSES, type BonusKind } from "./bonuses";
import { passiveRank } from "./passives";
import { drawShepherdStaff } from "./staff";
import { hasDevAccess } from "@/lib/devAccess";
import { drawRamsesMorph } from "./ramsesMorphFx";
import { drawRallyFx } from "./rallyFx";
import { drawChampionArrival } from "./championArrivalFx";
import { drawProp, visibleProps } from "./props";
import { drawPalaceFloor, drawPalacePart, palaceDrawList } from "./ramsesPalace";
import { drawTerrainPrints, mosesTerrainBack, mosesTerrainBegin, mosesTerrainEnd } from "./terrain";
import type { Entity, GameState, NpcId, PlagueId, UpgradeChoice } from "./types";
import desertTileAsset from "@/assets/tile-desert.webp";

const DESERT_TILE_URL = desertTileAsset;

/** Opacity of the white wash drawn over the ground texture only (0–1). */
const GROUND_WASH_OPACITY = 0.42;

// Renderer-local visual feedback; gameplay damage values remain untouched.
let lastRenderedPlayerHp = 0;
let hasRenderedPlayerHp = false;
let damageImpactUntil = 0;
let damageImpactKind: "normal" | "ramses" = "normal";


const SPRITE_MAP: Record<string, Sprite> = {
  soldier: SOLDIER,
  
  frog: FROG,
  fly: FLY,
  gem: GEM,
  bolt: FLY,
  palm: PALM,
  pyramid: PYRAMID,
  rock: ROCK,
  bithiah: AARON,
  aaron: AARON,
  miriam: AARON,
  jethro: AARON,
  zipporah: AARON,
  joshua: AARON,
  hur: AARON,
  elder: AARON,
};

const SCALE = 3;

// ---------------- Responsive composition ----------------
// The game is authored for a 1280x720 "design" viewport. On any other screen
// we scale the camera so the *visible world area* stays essentially constant:
// a small laptop, a large monitor and a phone all see the same amount of the
// map with Moses at the same relative size. Nothing is stretched — the zoom is
// uniform on both axes, only the aspect ratio of the framing changes.
const DESIGN_W = 1280;
const DESIGN_H = 720;

export function viewZoom(cssW: number, cssH: number): number {
  const area = Math.max(1, cssW * cssH) / (DESIGN_W * DESIGN_H);
  const z = Math.sqrt(area);
  return Math.max(0.8, Math.min(1.7, z));
}

/** Uniform scale for the bottom HUD so it never overflows narrow screens. */
function hudScale(cssW: number, cssH: number): number {
  return Math.max(0.5, Math.min(1, Math.min(cssW / 1000, cssH / 620)));
}

/** Moses–Ramses dialogue panel, sized with the HUD. */
function DialogueLayer({ state }: { state: GameState }) {
  const k = useHudScale();
  return <DialoguePanel state={state} scale={k} />;
}

function useHudScale(): number {
  const [k, setK] = useState(() =>
    typeof window === "undefined" ? 1 : hudScale(window.innerWidth, window.innerHeight),
  );
  useEffect(() => {
    const on = () => setK(hudScale(window.innerWidth, window.innerHeight));
    on();
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return k;
}

function makeSandTile(): HTMLCanvasElement {
  // Ground base: authored desert tile, drawn into a power-of-two canvas so the
  // world size (8192) stays an exact multiple of the tile and wrapping is
  // seamless. Fallback flat sand until the image decodes.
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#eccf9e";
  g.fillRect(0, 0, size, size);

  const img = new Image();
  img.onload = () => {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.clearRect(0, 0, size, size);
    g.drawImage(img, 0, 0, size, size);
  };
  img.src = DESERT_TILE_URL;

  return c;
}



type Props = {
  /** Test Map session config; undefined/null for the normal game. */
  testConfig?: import("./types").TestMapConfig | null;
  onGameOver: (info: { level: number; survivalSeconds: number; kills: number }) => void;
  paused: boolean;
  /** Lets the player pause with Escape / P. Only Test Map passes it: the real game has no pause (maintainer decision, 2026-11-30). */
  onTogglePause?: () => void;
};

export function GameCanvas({ onGameOver, paused, onTogglePause, testConfig }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(null!);
  const appliedEquipmentRef = useRef("");
  // Blessing icons are ready before the first level-up popup (also when the run did not start from the Shop).
  useEffect(() => preloadGameImages(), []);
  const [uiTick, setUiTick] = useState(0);
  const pausedOnce = useRef(false);
  useEffect(() => {
    if (!pausedOnce.current) { pausedOnce.current = true; return; }
    sfx(paused ? "ui.pause" : "ui.resume");
  }, [paused]);

  useEffect(() => {
    stateRef.current = createInitialState(testConfig ?? null);
    // Dev hosts only: lets headless checks read and steer the running game.
    if (hasDevAccess()) (window as unknown as { __exodusState?: GameState }).__exodusState = stateRef.current;
    preloadChosenSounds();

    // A new run starts with a clean renderer baseline, so the first frame is
    // never mistaken for a damage event from a previous session.
    lastRenderedPlayerHp = 0;
    hasRenderedPlayerHp = false;
    damageImpactUntil = 0;
    damageImpactKind = "normal";
    const cnv = canvasRef.current!;
    const ctx = cnv.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;

    const sandTile = makeSandTile();

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      keys.add(e.key.toLowerCase());
      if (onTogglePause && (e.key === "Escape" || e.key.toLowerCase() === "p")) onTogglePause();
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const joystick = { active: false, cx: 0, cy: 0, x: 0, y: 0 };
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      joystick.active = true;
      joystick.cx = t.clientX; joystick.cy = t.clientY;
      joystick.x = t.clientX; joystick.y = t.clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      joystick.x = t.clientX; joystick.y = t.clientY;
    };
    const onTouchEnd = () => { joystick.active = false; };
    cnv.addEventListener("touchstart", onTouchStart, { passive: true });
    cnv.addEventListener("touchmove", onTouchMove, { passive: true });
    cnv.addEventListener("touchend", onTouchEnd);
    cnv.addEventListener("touchcancel", onTouchEnd);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cnv.width = Math.floor(cnv.clientWidth * dpr);
      cnv.height = Math.floor(cnv.clientHeight * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    let raf = 0;
    let uiCounter = 0;
    let lastSig = "";
    let gameOverFired = false;

    const loop = (t: number) => {
      const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
      last = t;
      const s = stateRef.current;
      let ix = 0, iy = 0;
      if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
      if (keys.has("d") || keys.has("arrowright")) ix += 1;
      if (keys.has("w") || keys.has("arrowup")) iy -= 1;
      if (keys.has("s") || keys.has("arrowdown")) iy += 1;
      if (joystick.active) {
        const jx = joystick.x - joystick.cx;
        const jy = joystick.y - joystick.cy;
        const mag = Math.hypot(jx, jy);
        if (mag > 12) {
          const n = Math.min(1, mag / 60);
          ix = (jx / mag) * n; iy = (jy / mag) * n;
        }
      }
      s.input.x = ix; s.input.y = iy;
      s.paused = paused;
      {
        // Logical (zoom-corrected) viewport so spawning/off-screen logic sees
        // the same world extents on every device.
        const z = viewZoom(cnv.clientWidth, cnv.clientHeight);
        s.viewport = { w: cnv.clientWidth / z, h: cnv.clientHeight / z };
      }

      if (!paused && !s.gameOver && !s.levelUpPending) update(s, dt);

      draw(ctx, cnv, s, sandTile);

      if (s.gameOver && !gameOverFired) {
        gameOverFired = true;
        onGameOver({ level: s.level, survivalSeconds: Math.floor(s.survivalSeconds), kills: s.kills });
      }
      uiCounter++;
      // Re-render the HUD only when something it shows changes (with a slow
      // safety refresh so nothing can go stale).
      if (uiCounter % 4 === 0) {
        let pl = 0;
        for (const v of s.plagues.values()) pl += v;
        const tl = (u?: number) => (u && u > s.now ? Math.ceil(u - s.now) : 0);
        const sig = [Math.ceil(s.player.hp), s.player.maxHp, Math.ceil(s.shield ?? 0), s.maxShield ?? 0, s.level, Math.floor(s.xp), s.kills,
          Math.floor(s.survivalSeconds), s.plagues.size, pl, s.npcs.size, s.newPlagues.size, s.newNpcs.size, s.levelUpPending ? 1 : 0,
          s.gameOver ? 1 : 0, s.notifications?.length ?? 0, tl(s.magnetBoostUntil), tl(s.invulnUntil), tl(s.speedBoostUntil), tl(s.shieldUntil),
          s.player.hp / s.player.maxHp < 0.35 ? Math.floor(t / 250) : 0].join(",");
        if (sig !== lastSig || uiCounter % 32 === 0) { lastSig = sig; setUiTick((v) => v + 1); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", resize);
      cnv.removeEventListener("touchstart", onTouchStart);
      cnv.removeEventListener("touchmove", onTouchMove);
      cnv.removeEventListener("touchend", onTouchEnd);
      cnv.removeEventListener("touchcancel", onTouchEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stateRef.current) stateRef.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state?.testMap || !testConfig) return;
    // Equipment is re-applied only when it changed (it restarts ability timers).
    const eq = JSON.stringify(testConfig.equipment ?? null);
    if (eq !== appliedEquipmentRef.current) { appliedEquipmentRef.current = eq; applyTestEquipment(state, testConfig); }
    state.testMap = testConfig;
    // Ramses on/off live; his level is read every frame by tickRamses.
    const hasRamses = state.ramsesId != null || !!state.ramsesPending;
    if (testConfig.ramses && !hasRamses) state.ramsesPending = true;
    if (!testConfig.ramses && hasRamses) removeRamses(state);
    // Champions: recruit, dismiss or change level live.
    for (const [id, on] of Object.entries(testConfig.champions ?? {})) {
      const npc = id as import("./types").NpcId;
      if (!on) { dismissCompanion(state, npc); continue; }
      if (!state.npcs.has(npc)) summonCompanion(state, npc);
      else setCompanionLevel(state, npc, Math.max(1, Math.min(3, Number(testConfig.championLevels?.[id] ?? 1))));
    }
  }, [testConfig]);

  const s = stateRef.current;
  const pending = s?.levelUpPending ?? null;

  return (
    <div className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="pixel-crisp block h-full w-full touch-none select-none"
        style={{ background: "#e9c9a1" }}
      />
      {s && (
        <>
          <CinematicBars state={s} />
          <div className="pointer-events-none absolute inset-0">
            <HUD state={s} tick={uiTick} />
          </div>
          <LoadoutBar
            state={s}
            tick={uiTick}
            onDismissPlague={(id) => { dismissNewPlague(s, id); setUiTick((v) => v + 1); }}
            onDismissNpc={(id) => { dismissNewNpc(s, id); setUiTick((v) => v + 1); }}
          />
          <DialogueLayer state={s} />
          {pending && (
            <LevelUpOverlay
              state={s}
              choices={pending}
              onPick={(c) => { applyUpgrade(s, c); setUiTick((v) => v + 1); }}
            />
          )}
          {paused && onTogglePause && !pending && !s.gameOver && (
            <div className="absolute inset-0 flex items-center justify-center bg-[rgba(30,18,8,0.72)]">
              <div
                className="pixel-panel bg-[#FEEFBE] p-7 text-center"
                style={{ boxShadow: "0 6px 0 0 rgba(58,36,18,0.75)" }}
              >
                <h2 className="font-display mb-5 text-lg uppercase tracking-[0.14em] text-[#4a2c10]">Paused</h2>
                <button
                  data-sfx="none"
                  onClick={onTogglePause}
                  className="pixel-btn pixel-btn-press font-display bg-[#e9c168] px-6 py-2 text-xs uppercase tracking-[0.14em] text-[#3a2412]"
                >
                  Resume
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function StatPixelIcon({
  art,
  size,
}: {
  art: { grid: string[]; palette: Record<string, string> };
  size: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cnv = ref.current;
    if (!cnv) return;
    const gw = art.grid[0].length;
    const gh = art.grid.length;
    const px = Math.max(1, Math.ceil(size / Math.max(gw, gh)));
    cnv.width = gw * px;
    cnv.height = gh * px;
    const ctx = cnv.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cnv.width, cnv.height);
    for (let ry = 0; ry < gh; ry++) {
      const row = art.grid[ry];
      for (let rx = 0; rx < gw; rx++) {
        const c = art.palette[row[rx]];
        if (!c) continue;
        ctx.fillStyle = c;
        ctx.fillRect(rx * px, ry * px, px, px);
      }
    }
    // Integer scale only — never let the browser resample the sprite.
    cnv.style.width = `${cnv.width}px`;
    cnv.style.height = `${cnv.height}px`;
  }, [art, size]);
  return <canvas ref={ref} style={{ width: size, height: size, imageRendering: "pixelated" }} />;

}

// Run-info pixel icons (14x14) — medal, hourglass clock, skull.
export const MEDAL_ART: { grid: string[]; palette: Record<string, string> } = {
  palette: { K: "#2b1d14", r: "#a12b2b", R: "#e05a48", o: "#e6c261", O: "#b48836", W: "#f6efdc" },
  grid: [
    "..KK......KK..",
    "..KRK....KRK..",
    "..KrRK..KRrK..",
    "...KrRKKRrK...",
    "...KrrRRrrK...",
    "....KKKKKK....",
    "...KKoooKK....",
    "..KoOoWoOoK...",
    ".KoOoWWWoOoK..",
    ".KoOoWWWoOoK..",
    ".KoOooWooOoK..",
    "..KoOoooOoK...",
    "...KKoooKK....",
    ".....KKKK.....",
  ],
};

export const CLOCK_ART: { grid: string[]; palette: Record<string, string> } = {
  palette: { K: "#2b1d14", t: "#c9b090", T: "#9a7f5c", W: "#f6efdc", o: "#e6c261" },
  grid: [
    "....KKKKKK....",
    "...KooooooK...",
    "..KKKKKKKKKK..",
    "..KtWTTTTWtK..",
    "...KtWTTWtK...",
    "....KtWWtK....",
    ".....KttK.....",
    ".....KttK.....",
    "....KtWWtK....",
    "...KtWooWtK...",
    "..KtWoooooWK..",
    "..KKKKKKKKKK..",
    "...KooooooK...",
    "....KKKKKK....",
  ],
};

export const SKULL_ART: { grid: string[]; palette: Record<string, string> } = {
  palette: { K: "#2b1d14", W: "#f6efdc", L: "#d8b98a" },
  grid: [
    "...KKKKKKKK...",
    "..KWWWWWWWWK..",
    ".KWWWWWWWWWWK.",
    ".KWKKWWWWKKWK.",
    ".KWKKWWWWKKWK.",
    ".KWWWWWWWWWWK.",
    ".KWWWWKKWWWWK.",
    ".KWWWKWWKWWWK.",
    "..KWWWWWWWWK..",
    "...KWKWWKWK...",
    "...KWKWWKWK...",
    "...KKKKKKKK...",
    "....KLLLLK....",
    ".....KKKK.....",
  ],
};

/** One HUD cell: pixel icon above its value. Glows while a bonus is active. */
function StatCell({
  art,
  icon,
  label,
  value,
  active,
  color,
  remaining,
}: {
  art: { grid: string[]; palette: Record<string, string> };
  /** v2 painted icon; the pixel grid stays as the fallback. */
  icon?: string;
  label: string;
  value: string;
  active?: boolean;
  color?: string;
  remaining?: number;
}) {
  return (
    <div className="flex min-w-[3.25rem] flex-col items-center gap-1" title={label}>
      <span
        className="flex items-center justify-center transition-all duration-300"
        style={{
          filter: active
            ? `drop-shadow(0 0 8px ${color}) drop-shadow(0 0 16px ${color}) brightness(1.15)`
            : "none",
        }}
      >
        {icon ? <img src={icon} alt="" width={38} height={38} draggable={false} style={{ width: 38, height: 38 }} /> : <StatPixelIcon art={art} size={36} />}
      </span>
      <span
        className="font-stat whitespace-nowrap text-center text-base leading-none tabular-nums transition-colors duration-300"
        style={{ color: active ? color : "rgba(255,255,255,0.94)", textShadow: "0 2px 3px rgba(0,0,0,0.9)" }}
      >
        {value}
        {active && remaining !== undefined && (
          <span className="ml-1 text-xs opacity-80">{Math.ceil(remaining)}s</span>
        )}
      </span>
    </div>
  );
}

function HUD({ state, tick: _tick }: { state: GameState; tick: number }) {
  const p = state.player;
  const xpPct = Math.min(1, state.xp / state.xpToNext);
  const hpPct = Math.max(0, p.hp / p.maxHp);

  // Health bar feedback: a short flash on every hit, plus a continuous
  // heartbeat flash whenever health sits at or below 10%.
  const prevHp = useRef(p.hp);
  const hurtUntil = useRef(0);
  if (p.hp < prevHp.current - 0.01) hurtUntil.current = state.now + 0.45;
  prevHp.current = p.hp;
  const hurting = state.now < hurtUntil.current;
  const critical = hpPct > 0 && hpPct <= 0.1;
  // 2.4 Hz pulse — clearly visible, gentle enough to not be distracting.
  const pulse = 0.5 + 0.5 * Math.sin(state.now * Math.PI * 2 * 2.4);
  const hpFlash = critical ? 0.35 + pulse * 0.65 : hurting ? 1 : 0;
  const hpColor = hpFlash > 0 ? (critical ? "#ff5a44" : "#ff8a72") : "#d13a2a";

  const mins = Math.floor(state.survivalSeconds / 60);
  const secs = Math.floor(state.survivalSeconds % 60);

  const notifs = state.notifications ?? [];
  const k = useHudScale();

  return (
    <>
      {/* Subtle bottom gradient for HUD contrast — never hides gameplay. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-52"
        style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.18) 45%, rgba(0,0,0,0.45) 100%)" }}
      />

      {/* Single bottom HUD: run info | player stats. Uniformly scaled so the
          same layout fits phones, small laptops and large monitors. */}
      <div className="absolute inset-x-0 bottom-7 flex items-end justify-center px-3">
        <div className="flex items-end gap-6" style={{ transform: `scale(${k})`, transformOrigin: "bottom center" }}>
          <div className="flex items-end gap-4">
            <StatCell art={MEDAL_ART} icon={ICON_V2.level} label="Level" value={`${state.level}`} />
            <StatCell art={CLOCK_ART} icon={ICON_V2.clock} label="Time survived" value={`${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`} />
            <StatCell art={SKULL_ART} icon={ICON_V2.skull} label="Kills" value={`${state.kills}`} />
          </div>
        </div>
      </div>

      {/* Experience bar — full width, pixel-art, at the very bottom. Health
          is shown only by the overhead bar above Moses. */}
      <div className="absolute inset-x-0 bottom-0">
        <div className="h-3 w-full border-t-[3px] border-[#2b1d14] bg-[rgba(43,29,20,0.65)]">
          <div className="h-full bg-[#e6c261] transition-[width] duration-100" style={{ width: `${xpPct * 100}%` }} />
        </div>
      </div>

      {/* Floating notifications */}
      <div className="pointer-events-none absolute inset-x-0 top-24 flex flex-col items-center gap-1.5">
        {notifs.map((n) => {
          const age = state.now - n.born;
          const life = age / n.ttl;
          const opacity = life < 0.15 ? life / 0.15 : life > 0.75 ? Math.max(0, (1 - life) / 0.25) : 1;
          const translateY = life < 0.15 ? (1 - life / 0.15) * 12 : 0;
          return (
            <div
              key={n.id}
              className="rounded-full px-4 py-1.5 text-sm font-black uppercase tracking-wider text-white shadow-2xl"
              style={{
                background: "rgba(0,0,0,0.72)",
                border: `2px solid ${n.color}`,
                color: n.color,
                opacity,
                transform: `translateY(${translateY}px)`,
                textShadow: "0 1px 2px rgba(0,0,0,0.9)",
              }}
            >
              {n.text}
            </div>
          );
        })}
      </div>
    </>
  );
}


// Companion summon announcement: a brief banner shown for a few seconds when a
// companion joins, then it fades out and disappears completely. It is never a
// permanent HUD element.
const SUMMON_NOTICE_SECONDS = 4.5;
const SUMMON_FADE_SECONDS = 0.8;

function LoadoutBar({ state, tick: _tick, onDismissPlague: _p, onDismissNpc }: {
  state: GameState; tick: number;
  onDismissPlague: (id: PlagueId) => void;
  onDismissNpc: (id: NpcId) => void;
}) {
  const npcs = Array.from(state.npcs.keys());
  // First time we see a companion, remember when it appeared.
  const seen = useRef(new Map<NpcId, number>());
  for (const id of npcs) if (!seen.current.has(id)) seen.current.set(id, state.now);

  const visible = npcs
    .map((id) => ({ id, age: state.now - (seen.current.get(id) ?? state.now) }))
    .filter((n) => n.age < SUMMON_NOTICE_SECONDS + SUMMON_FADE_SECONDS);

  if (visible.length === 0) return null;
  return (
    <div className="absolute inset-x-0 top-14 flex flex-wrap items-center justify-center gap-1.5 px-2">
      {visible.map(({ id, age }) => {
        const fade = age <= SUMMON_NOTICE_SECONDS
          ? 1
          : Math.max(0, 1 - (age - SUMMON_NOTICE_SECONDS) / SUMMON_FADE_SECONDS);
        return (
          <div key={id} style={{ opacity: fade, transform: `translateY(${(1 - fade) * -8}px)` }}>
            <LoadoutPill isNew={state.newNpcs.has(id)} title={NPCS[id].name} subtitle="Companion" tone="ally" onClick={() => onDismissNpc(id)} />
          </div>
        );
      })}
    </div>
  );
}

function LoadoutPill({ isNew, title, subtitle, tone, onClick }: {
  isNew: boolean; title: string; subtitle: string; tone: "plague" | "ally"; onClick: () => void;
}) {
  const toneCls = tone === "plague" ? "border-primary/50 bg-black/40 text-white" : "border-gold/50 bg-black/40 text-white";
  return (
    <button
      onClick={onClick}
      className={`pointer-events-auto relative flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-semibold shadow ${toneCls} ${isNew ? "ring-2 ring-yellow-300 ring-offset-1 ring-offset-black/30" : ""}`}
      title={isNew ? "New! Click to acknowledge" : title}
    >
      <span className="max-w-[110px] truncate">{title}</span>
      <span className="opacity-70">·</span>
      <span className="opacity-90">{subtitle}</span>
      {isNew && (
        <span className="absolute -right-1.5 -top-2 rounded-full bg-yellow-400 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none tracking-wider text-black shadow" style={{ animation: "exodus-new-bounce 0.9s ease-in-out infinite" }}>
          NEW
        </span>
      )}
    </button>
  );
}


// ------------- Pixel-art icon library for the Level-Up cards -------------
// Each icon is a small string-grid on a shared palette. `.` = transparent.
// Icons are rendered on a transparent canvas — no background, no gradient.
const ICON_PAL: Record<string, string> = {
  ".": "transparent",
  // Neutral
  K: "#1a1410",  // deep outline
  k: "#3a2b1e",  // soft outline
  W: "#f6efdc",  // linen white
  // Wood / staff
  w: "#5a3820", d: "#8a5a34", D: "#b48355", t: "#e4b98a",
  // Greens (serpent / frog / livestock / locust)
  v: "#2f4a1a", g: "#4d7a3e", G: "#7fa96b", y: "#c5d99a",
  // Reds (blood / fire / heart)
  r: "#7a1f24", R: "#c93a3a", H: "#ff6a6a", h: "#ffb0b8",
  // Fire yellows / gold
  o: "#c9700a", O: "#e6c261", Y: "#ffe694",
  j: "#ffd400", J: "#fff36a", // bright yellow (speed / lightning)
  // Blues (hail / speed / water shallow)
  b: "#1e3a72", B: "#3060c0", L: "#8ec8ff", V: "#d6ecff",
  // Insects / darkness
  n: "#2a2018", N: "#5a4a3a",
  // Purples (boils / darkness / firstborn)
  p: "#2f223e", P: "#6b5482", Q: "#b8a5c9",
  // Skin
  s: "#c99a6c", S: "#e6c39a",
  // Deep water
  u: "#1a3a5a", U: "#2f6a90", z: "#66b0c8",
  // Bone / robe
  c: "#e0d5b8", C: "#a89876",
  // Rose / cloth accents
  m: "#c94e6a", M: "#7a2a3a",
};

// Higher-resolution 20×20 blessing icons (~2× the previous 12×12 grid).
// Rendered at the same on-screen size, so the extra pixels buy detail and
// smoother silhouettes without changing card layout.
export const ICON_PLAGUE: Partial<Record<PlagueId, string[]>> = {
  staff: [
    "....................",
    ".......ktDDDDk......",
    "......kdDDddDDk.....",
    "......kdDk..kdDk....",
    ".....kdDk....kdDk...",
    ".....kdDk....kdDk...",
    "......kdDk..kdDk....",
    ".......kdDDDDk......",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kdDk........",
    "........kwwk........",
    "........kKKk........",
  ],
  serpent: [
    "....................",
    "...vvvvvv...........",
    "..vGGGGGGv..........",
    "..vGWKGGGvRR........",
    "..vGGGGGGvR.........",
    "..vGyGGvvv..........",
    "...vGGGv............",
    "....vGGGvvvv........",
    ".....vGGGGGGvv......",
    "......vvGGGGGGv.....",
    "........vvGGGGv.....",
    "..........vGGGv.....",
    ".........vGGGv......",
    "........vGGGv.......",
    ".......vGGGv........",
    "......vGGGvvvvvv....",
    ".....vGGGGGGGGGv....",
    ".....vGGyGGGGGGGv...",
    "......vvvvvvvvvvv...",
    "....................",
  ],
  leprosy: [
    "....................",
    "......k.k.k.........",
    ".....kWkWkWk........",
    ".....kWkWkWkk.......",
    ".....kWkWkWkWk......",
    ".....kWkWkWkWk......",
    ".....kWWWWWkWk......",
    "..kk.kWWWWWWWk......",
    ".kWWkkWWWWWWWk......",
    ".kWWWkWWWWWWWk......",
    "..kWWWWWWWWWck......",
    "...kWWWWWWWWck......",
    "....kWWWWWWcck......",
    ".....kWWWWWcck......",
    "......kWWWcck.......",
    "......kcccccck......",
    "......kCCCCCCk......",
    "......kCCCCCCk......",
    ".......kkkkkk.......",
    "....................",
  ],
  blood: [
    ".........R..........",
    "........RRR.........",
    ".......RHHR.........",
    ".......RHhR.........",
    "........RRR.........",
    ".......RRR..........",
    "......RRR...........",
    "....RRRRRRR.........",
    "...RHHHHHHHR........",
    "..RHHhhhhhHHR.......",
    ".RHHhhWWhhhHHR......",
    ".RHhhWWWWhhhHR......",
    "RHHhhhhhhhhhHHR.....",
    "RHhhhhWWhhhhHHR.....",
    ".RHHhhhhhhhhHR......",
    ".RHHHhhhhhhHHR......",
    "..RHHHhhhhhHHR......",
    "...RHHHHHHHHR.......",
    "....RHHHHHHR........",
    ".....RRRRRR.........",
  ],
  frogs: [
    "....gGGGGGGGGGg.....",
    "...gGGGGGGGGGGGg....",
    "..gGWWGGGGGGWWGGg...",
    "..gGKWGGGGGGKWGGg...",
    "..gGGGGGGGGGGGGGg...",
    "..gGGGGGWWGGGGGGg...",
    "...gGGGGWWGGGGGg....",
    "....gGGGGGGGGGg.....",
    "...gGGGGGGGGGGGg....",
    "..gGGGGGGGGGGGGGg...",
    ".vGGGGGGGGGGGGGGGv..",
    ".vGGGGGGGGGGGGGGGv..",
    "..vGGGGGGGGGGGGGv...",
    "...vGGGGGGGGGGGv....",
    "....vGGGGGGGGGv.....",
    "...v..vGGGGGv...v...",
    "..v.....vvv......v..",
    ".v...............v..",
    "K.................K.",
    "K.................K.",
  ],
  gnats: [
    "....NnNnNnNnNn......",
    "...nNnNnNnNnNnN.....",
    "..NnNnNnNnNnNnNn....",
    ".nNnNnNnNnNnNnNnN...",
    "NnNnNnNnNnNnNnNnNn..",
    "nNnNnNnNnNnNnNnNnN..",
    "NnNnNnNnNnNnNnNnNnN.",
    "nNnNnNnNnNnNnNnNnNn.",
    "NnNnNnNnNnNnNnNnNnN.",
    "nNnNnNnNnNnNnNnNnNn.",
    "NnNnNnNnNnNnNnNnNnN.",
    "nNnNnNnNnNnNnNnNnNn.",
    "NnNnNnNnNnNnNnNnNnN.",
    "nNnNnNnNnNnNnNnNnNn.",
    ".NnNnNnNnNnNnNnNnN..",
    "..nNnNnNnNnNnNnN....",
    "...NnNnNnNnNnNn.....",
    "....nNnNnNnNnN......",
    ".....NnNnNnNn.......",
    "......nNnNn.........",
  ],
  flies: [
    "....................",
    "....W.W.............",
    "...WNnnNW...........",
    "....nnnn............",
    ".....K..............",
    ".....K..............",
    "....................",
    "..............W.W...",
    ".............WNnnNW.",
    "..............nnnn..",
    "...............K....",
    "...............K....",
    "....................",
    "....W.W.............",
    "...WNnnNW...........",
    "....nnnn............",
    ".....K..............",
    ".....K..............",
    "....................",
    "....................",
  ],
  livestock: [
    "...gg..........gg...",
    "..gGGg........gGGg..",
    "..gGGg........gGGg..",
    ".gGGGGGGGGGGGGGGGg..",
    "gGGGGGGGGGGGGGGGGGg.",
    "gGGgGGGGGGGGGGGgGGg.",
    "gGg.gGWWGGGWWGg.gGg.",
    "gGg.gGKWGGGKWGg.gGg.",
    "gGg.gGGGGGGGGGg.gGg.",
    "gGg..gGGGGGGGg..gGg.",
    "gGgg..gGGWGGg..ggGg.",
    ".gGgg..gGGGg..ggGg..",
    "..gGGgg.gGg.ggGGg...",
    "...gGGGGGGGGGGGg....",
    "...gGGgggggggGGg....",
    "...gG...gg....Gg....",
    "...gG...gg....Gg....",
    "....gg..KK...gg.....",
    ".....K..KK..K.......",
    ".....KKKKKKKK.......",
  ],
  boils: [
    "....................",
    "....pPPp....pPPp....",
    "...pPQQPp..pPQQPp...",
    "..pPQWWQPp.pPQWWQp..",
    "..pPQWWQPp.pPQWWQp..",
    "...pPQQPp..pPQQPp...",
    "....pPPp....pPPp....",
    "....................",
    "........pPPp........",
    ".......pPQQPp.......",
    "......pPQWWQPp......",
    "......pPQWWQPp......",
    ".......pPQQPp.......",
    "........pPPp........",
    "....................",
    "....pPPp....pPPp....",
    "...pPQQPp..pPQQPp...",
    "..pPQWWQPp.pPQWWQp..",
    "..pPQWWQPp.pPQWWQp..",
    "...pPQQPp..pPQQPp...",
  ],
  hail: [
    "....................",
    "......LLBBL.........",
    ".....LWBBBBL........",
    "....LWWBBBBBL.......",
    ".....LBBBBBL........",
    "......LBBBL.........",
    ".........LLBBL......",
    "........LWBBBBL.....",
    ".......LWWBBBBBL....",
    "........LBBBBBL.....",
    ".........LBBBL......",
    "...LLBBL............",
    "..LWBBBBL...........",
    ".LWWBBBBBL..........",
    "..LBBBBBL...........",
    "...LBBBL............",
    ".........LLBBL......",
    "........LWBBBBL.....",
    ".......LWWBBBBBL....",
    "........LBBBBBL.....",
  ],
  fire: [
    "......ooo...........",
    ".....ooOOo..........",
    ".....oOOOOo.........",
    "....roOOYOor........",
    "....rOOYYOOr........",
    "...rROoYYoORr.......",
    "...rROoOOoORr.......",
    "..rRRoOOoORRRr......",
    "..rRRRoOoRRRRRr.....",
    ".rRRRRRoRRRRRRr.....",
    ".rHRRRRRRRRRHRr.....",
    "rRHHRRRRRRRRHHRr....",
    "rRRHHRRRRRRHHRRr....",
    ".rRRRHRRRRHRRRRr....",
    ".rrrRRRRRRRRRrr.....",
    "..rrrRRRRRRrrr......",
    "...rrrRRRrrr........",
    "....rrrrrr..........",
    ".....rrrr...........",
    "......rr............",
  ],
  locusts: [
    "....................",
    "....................",
    ".....gGGGGGGGGGg....",
    "....gGGGGGGGGGGGg...",
    "...gGGyyyyyyyGGGg...",
    "...gGGyWWWWWyGGGg...",
    "...gGGyKKKKKyGGGg...",
    "....gGGyyyyyGGGg....",
    ".....gGGGGGGGGg.....",
    "..vgGGGGGGGGGGGgv...",
    ".vGGGGGGGGGGGGGGGv..",
    "vGGGGgGGGGGGGgGGGGv.",
    "vGGGgggGGGGGgggGGGv.",
    ".vGgg.gGGGGGg.ggGv..",
    "..vG.gGGGGGGGg.Gv...",
    "...vgGGGGGGGGGgv....",
    "....gGGGGGGGGGg.....",
    ".....vGGGGGGGv......",
    "......vGGGGGv.......",
    ".......vggggv.......",
  ],
  darkness: [
    "....................",
    ".......pPPPp........",
    ".....pPPPPPPPp......",
    "....pPPPPKKKPPp.....",
    "...pPPPKKKKKKKp.....",
    "..pPPPKKKKKKKKp.....",
    "..pPPKKKKKKKKKp.....",
    ".pPPPKKKKKKKKKp.....",
    ".pPPKKKKKKKKKKp.....",
    ".pPPKKKKKKKKKKp.....",
    ".pPPKKKKKKKKKKp.....",
    ".pPPKKKKKKKKKKp.....",
    ".pPPKKKKKKKKKp......",
    "..pPPKKKKKKKKp......",
    "..pPPPKKKKKKKp......",
    "...pPPPKKKKKKp......",
    "....pPPPPKKKKp......",
    ".....pPPPPPPPp......",
    ".......pPPPp........",
    "....................",
  ],
  firstborn: [
    "....................",
    "......cccccc........",
    "....ccWWWWWWcc......",
    "...cWWWWWWWWWWc.....",
    "..cWWWWWWWWWWWWc....",
    "..cWWKKKcccKKWWc....",
    "..cWWKKKcccKKWWc....",
    "..cWWKKKcccKKWWc....",
    "..cWWKKKcccKKWWc....",
    "..cWWWWccccWWWWc....",
    "...cWWccKKccWWc.....",
    "....cWccKKccWc......",
    ".....cccccccc.......",
    "......cCCCCc........",
    ".....cCCCCCCc.......",
    "....cCCCCCCCCc......",
    "....cCCCCCCCCc......",
    "....K.CCCCCC.K......",
    "....K.CCCCCC.K......",
    ".....K......K.......",
  ],
  cloudpillar: [
    "....................",
    ".......kkkkk........",
    ".....kkcWWWckk......",
    "....kcWWWWWWWck.....",
    "...kcWWcWWWcWWck....",
    "...kcWcccWccWWck....",
    "..kcWWWccCcWWWWck...",
    "..kcWcWWWCCWWcWck...",
    "...kcCcWWWWWcCck....",
    "....kkCcWWWccCk.....",
    ".....kCCcWWcCk......",
    "......kCcWcCCk......",
    ".......kCcWCk.......",
    "......kCCccCk.......",
    ".......kCcCk........",
    "........kCck........",
    ".........kCk........",
    "........kCck........",
    ".........kk.........",
    "....................",
  ],
  firepillar: [
    "........OYO.........",
    ".......OoYoO........",
    ".......oYYYo........",
    "......oOYYYOo.......",
    "......oYYYYYo.......",
    ".....OoYYWYYoO......",
    ".....OoYYWYYoO......",
    ".....OoYWWWYoO......",
    ".....OoYYWYYoO......",
    "....OoOYYYYYoOO.....",
    "....OoOYYYYYOoO.....",
    ".....OoOYYYOoO......",
    "......oOOOoOo.......",
    ".......oooo.........",
    "........oo..........",
    "........oo..........",
    ".......CCCC.........",
    "......CCCCCC........",
    "......CCCCCC........",
    ".......CCCC.........",
  ],
  redsea: [
    "uUuUuUuUuUuUuUuUuUuU",
    "UuUuUuUuUuUuUuUuUuUu",
    "uUuUuUuUuUuUuUuUuUuU",
    "bBbBbBbBbBbBbBbBbBbB",
    "BLBLBLBLBLBLBLBLBLBL",
    "LVLVLVLVLVLVLVLVLVLV",
    "VW.VW.VW.VW.VW.VW.VW",
    "W.WV.W.WV.W.WV.WV.WV",
    "u..............aa..U",
    "Uu............aAAa.u",
    "UUu..........aAAAAaU",
    "UuUu........aAAAAAAU",
    "uUuUu......aAAAAAAAA",
    "bBbBbBbBbBbBbBbBbBbB",
    "BLBLBLBLBLBLBLBLBLBL",
    "VLBBBBBBBBBBBBBBBBLV",
    "VLBBBBBBBBBBBBBBBBLV",
    "VVLLLLLLLLLLLLLLLLVV",
    "....................",
    "....................",
  ],
};

export const ICON_PASSIVE: Record<string, string[]> = {
  // Shield of Faith — kite shield with a golden cross boss.
  shield: [
    "....................",
    "...KKKKKKKKKKKKKK...",
    "..KLLLLLLLLLLLLLLK..",
    "..KLVVVVVVVVVVVVLK..",
    "..KLVBBBBBBBBBBVLK..",
    "..KLVBBBBOOBBBBVLK..",
    "..KLVBBBBOOBBBBVLK..",
    "..KLVBBOOOOOOBBVLK..",
    "..KLVBBOOYYOOBBVLK..",
    "..KLVBBBBOOBBBBVLK..",
    "..KLVBBBBOOBBBBVLK..",
    "..KLVBBBBOOBBBBVLK..",
    "...KLVBBBBBBBBVLK...",
    "....KLVBBBBBBVLK....",
    ".....KLVBBBBVLK.....",
    "......KLVBBVLK......",
    ".......KLVVLK.......",
    "........KLLK........",
    ".........KK.........",
    "....................",
  ],
  maxHp: [
    "....................",
    "....RRRR....RRRR....",
    "...RHHHHRRRRHHHHR...",
    "..RHhhhHHHHhhhhhHR..",
    ".RHhhWhhHHHHhhWhhHR.",
    ".RHhWWhhhhhhhhWWhHR.",
    "RHhhhhhhhhhhhhhhhHR.",
    "RHHhhhhhhhhhhhhhhHR.",
    "RHHhhhhhhhhhhhhhhHR.",
    ".RHHhhhhhhhhhhhhHR..",
    ".RHHHhhhhhhhhhhHR...",
    "..RHHhhhhhhhhhHR....",
    "...RHHhhhhhhhHR.....",
    "....RHHhhhhhHR......",
    ".....RHHhhhHR.......",
    "......RHHhHR........",
    ".......RHHR.........",
    "........RR..........",
    "........R...........",
    "....................",
  ],
  // Sandals of Haste — a bright yellow lightning bolt.
  speed: [
    "....................",
    "............KKKK....",
    "...........KjjjK....",
    "..........KjjjjK....",
    ".........KjjjjK.....",
    "........KjjjjK......",
    ".......KjjjjK.......",
    "......KjjjjKKKKK....",
    ".....KjjjjjjjjjK....",
    "....KjjjJjjjjjjK....",
    "....KKKKKKKjjjjK....",
    ".........KjjjjK.....",
    "........KjjjjK......",
    ".......KjjjjK.......",
    "......KjjjjK........",
    ".....KjjjjK.........",
    "....KjjjK...........",
    "....KjjK............",
    "....KK..............",
    "....................",
  ],
  damage: [
    "....................",
    "................ktD.",
    "...............ktWD.",
    "..............ktWDD.",
    ".............ktWDD..",
    "............ktWDD...",
    "...........ktWDD....",
    "..........ktWDD.....",
    ".........ktWDD......",
    "........ktWDD.......",
    ".......ktWDD........",
    "......ktWDD.........",
    ".....ktWDD..........",
    "....ktWDD...........",
    "...ktWDD............",
    "..ktKtD.............",
    ".KKKKK..............",
    "KwwwK...............",
    "KwwK................",
    "KK..................",
  ],
  // Voice That Calls — classic red horseshoe magnet with metallic poles.
  magnet: [
    "....................",
    "......KKKKKK........",
    "....KKRRRRRRKK......",
    "...KRRHHHHHHRRK.....",
    "..KRHHRRRRRRHHRK....",
    "..KRHHRKKKKRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KRHHRK..KRHHRK....",
    "..KKKKKK..KKKKKK....",
    "..KWWWWK..KWWWWK....",
    "..KWWWWK..KWWWWK....",
    "..KCCCCK..KCCCCK....",
    "..KKKKKK..KKKKKK....",
    "....................",
    "....................",
  ],
};

// Companion portraits — 20×20, matching Moses' pixel density. Each has a
// distinct headwear silhouette + robe palette so silhouettes read quickly.
const ICON_NPC: Partial<Record<NpcId, string[]>> = {
  bithiah: [
    "....................",
    "......OYYYYYYO......",
    ".....OYYYYYYYYO.....",
    "....OYYOooooOYYO....",
    "....kSSSssssSSSk....",
    "...kSSKssssKssSSk...",
    "...kSSssssssssSSk...",
    "...kSSssWWssssSSk...",
    "...kSSsssssssSSSk...",
    "....kSSSSSSSSSk.....",
    ".....kSSSSSSSk......",
    ".....MMmmmmMMm......",
    "....MmmmmmmmmmM.....",
    "...Mmmmmmmmmmmmm....",
    "...M.MMmmmmMM..M....",
    "...M....MM.....M....",
    "...K....KK.....K....",
    "...K....KK.....K....",
    "...K....KK.....K....",
    "....................",
  ],
  aaron: [
    "....................",
    "....kkkkkkkkkk......",
    "...kwwwwwwwwwwk.....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsssWWsssSk.....",
    "....kSSssssSSk......",
    ".....kSSSSSSk.......",
    "....RRRRRRRRRR......",
    "...RRoRRRRRRoRR.....",
    "...RRRRRRRRRRRR.....",
    "...RRoOOOOOOoRR.....",
    "...RRRRRRRRRRRR.....",
    "...RRoRRRRRRoRR.....",
    "...RRRRRRRRRRRR.....",
    "....RR......RR......",
    "....K........K......",
    "....K........K......",
    "....K........K......",
    "....................",
  ],
  miriam: [
    "....................",
    "....bbbbbbbbbb......",
    "...bLLLLLLLLLLb.....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsssWWsssSk.....",
    "....kSSssssSSk......",
    ".....kSSSSSSk.......",
    "....mmmmmmmmmm......",
    "...mmMmmmmmmMmm.....",
    "...bLLLLLLLLLLb.....",
    "..bBLLLLLLLLLLBb....",
    "..bBLLLVVVLLLLBb....",
    "..bBLLLVVVLLLLBb....",
    "..bBLLLLLLLLLLBb....",
    "...bBLLLLLLLLBb.....",
    "....BBBBBBBBBB......",
    "....K........K......",
    "....K........K......",
    "....................",
  ],
  jethro: [
    "....................",
    "....cccccccccc......",
    "...cWWWWWWWWWWc.....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsssWWssWWSk....",
    "....kSWWssWWSSk.....",
    ".....kWWSSSWWk......",
    "....KKKKKKKKKK......",
    "...KwwddDdDdwwK.....",
    "...KwddDDDDDDwK.....",
    "....KKKKKKKKKK......",
    "....cCCCCCCCCc......",
    "...cCCCCCCCCCCc.....",
    "...cCCCCCCCCCCc.....",
    "...cCCCCCCCCCCc.....",
    "....CCCCCCCCCC......",
    "....K........K......",
    "....K........K......",
    "....................",
  ],
  zipporah: [
    "....................",
    "....gGGGGGGGGGg.....",
    "...gGGGGGGGGGGGg....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsssWWsssSk.....",
    "....kSSssssSSk......",
    ".....kSSSSSSk.......",
    "....vggggggggv......",
    "...vgGGGGGGGGgv.....",
    "...vGGGyyyyGGGv.....",
    "...vGGyyWWyyGGv.....",
    "...vGGyyWWyyGGv.....",
    "...vGGGyyyyGGGv.....",
    "...vgGGGGGGGGgv.....",
    "....vvggggggvv......",
    "....vvvvvvvvvv......",
    "....K........K......",
    "....K........K......",
    "....................",
  ],
  joshua: [
    "....................",
    "....KKKKKKKKKK......",
    "...KzzzzzzzzzzK.....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsssWWsssSk.....",
    "....kSSssssSSk......",
    ".....kSSSSSSk.......",
    "d....KKKKKKKKKK....d",
    ".d..KzzzzzzzzzzK..d.",
    "..d.KzWWzzzzzzWzK.d.",
    "...dKzzzzzzzzzzzKd..",
    "....KKKKKKKKKKKK....",
    ".....dkKKKKKKkd.....",
    "......dKKKKKKd......",
    ".......dKKKKd.......",
    "........KKKK........",
    "........K..K........",
    "........K..K........",
    "....................",
  ],
  hur: [
    "....................",
    "....kkkkkkkkkk......",
    "...kbbbbbbbbbbk.....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsssWWsssSk.....",
    "....kSSssssSSk......",
    ".....kSSSSSSk.......",
    "....OOOOOOOOOO......",
    "...OoYYYYYYYYoO.....",
    "...OoOOOOOOOOoO.....",
    "...OoYYYYYYYYoO.....",
    "...OoOOOOOOOOoO.....",
    "...OoYYYYYYYYoO.....",
    "...OoOOOOOOOOoO.....",
    "....OOOOOOOOOO......",
    ".....OOOOOOOO.......",
    "....K........K......",
    "....K........K......",
    "....................",
  ],
  elder: [
    "....................",
    "....WWWWWWWWWW......",
    "...WWWWWWWWWWWW.....",
    "...kSSssssssSSk.....",
    "...kSKssssssKSk.....",
    "...kSsWWssWWssSk....",
    "....kSWWSSWWSSk.....",
    ".....kSSSSSSSk......",
    "....WWWWWWWWWW......",
    "...WWCCCCCCCCWW.....",
    "...WCCCCCCCCCCW.....",
    "...WCCCCCCCCCCW.....",
    "...WCCCCCCCCCCW.....",
    "...WCCCCCCCCCCW.....",
    "...WCCCCCCCCCCW.....",
    "....CCCCCCCCCC......",
    ".....CCCCCCCC.......",
    "....K........K......",
    "....K........K......",
    "....................",
  ],
};



function drawPixelIcon(cnv: HTMLCanvasElement, grid: string[], scale: number) {
  const w = grid[0].length;
  const h = grid.length;
  cnv.width = w * scale;
  cnv.height = h * scale;
  const ctx = cnv.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cnv.width, cnv.height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = grid[y][x];
      const c = ICON_PAL[ch];
      if (!c || c === "transparent") continue;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}

export function PixelIcon({ grid, size = 64 }: { grid: string[]; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawPixelIcon(ref.current, grid, Math.floor(size / grid.length));
  }, [grid, size]);
  return <canvas ref={ref} className="pixel-crisp" style={{ imageRendering: "pixelated", width: size, height: size }} />;
}

function iconGridFor(c: UpgradeChoice): string[] {
  if (c.npc) return ICON_NPC[c.npc] ?? ICON_NPC.miriam!;
  if (c.plague && ICON_PLAGUE[c.plague]) return ICON_PLAGUE[c.plague]!;
  const m = /^passive-([a-zA-Z]+)-/.exec(c.id);
  if (m && ICON_PASSIVE[m[1]]) return ICON_PASSIVE[m[1]];
  return ICON_PASSIVE.damage;
}

const FLAG_ART = {
  palette: { K: "#2b1d14", w: "#8a5a34", r: "#a12b2b", R: "#e05a48", o: "#e6c261" },
  grid: [
    ".o..........",
    "KwKKKKKKKK..",
    "KwRRRRRRRRK.",
    "KwRRoRRRRRRK",
    "KwRooRRRRRK.",
    "KwRRoRRRRK..",
    "KwrrrrrrrrK.",
    "KwKKKKKKKKK.",
    "Kw..........",
    "Kw..........",
    "Kw..........",
    "KwK.........",
  ],
};
let frogImg: HTMLImageElement | null = null;
function getFrogImage(): HTMLImageElement {
  if (!frogImg) { frogImg = new Image(); frogImg.src = frogPlagueAsset; }
  return frogImg;
}
// Preload so the supplied frog is ready before the first frog ever spawns.
if (typeof window !== "undefined") getFrogImage();
const frogScaledCache = new Map<number, HTMLCanvasElement>();
function getFrogScaled(img: HTMLImageElement, w: number): HTMLCanvasElement {
  let c = frogScaledCache.get(w);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = w;
  c.height = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
  const x = c.getContext("2d")!;
  x.imageSmoothingEnabled = false;
  x.drawImage(img, 0, 0, c.width, c.height);
  frogScaledCache.set(w, c);
  return c;
}

/** Compact upgrade-level summary shown between the level-up title and cards. */
function LevelUpStats({ state }: { state: GameState }) {
  const items: Array<{ key: string; label: string; value: number; art?: { grid: string[]; palette: Record<string, string> }; grid?: string[]; icon?: string }> = [
    { key: "hp", label: "Health level", value: passiveRank(state, "maxHp"), art: BONUS_ART.heart, icon: ICON_V2.heart },
    { key: "shield", label: "Shield level", value: passiveRank(state, "shield"), art: BONUS_ART.shield, icon: ICON_V2.shield },
    { key: "staff", label: "Staff level", value: state.plagues.get("staff") ?? 1, art: STAFF_ART, icon: ICON_V2.staff },
    { key: "dmg", label: "Plague damage level", value: passiveRank(state, "damage"), art: SWORD_ART, icon: ICON_V2.sword },
    { key: "speed", label: "Movement speed level", value: passiveRank(state, "speed"), art: BONUS_ART.lightning, icon: ICON_V2.lightning },
    { key: "magnet", label: "Pickup radius level", value: passiveRank(state, "magnet"), art: BONUS_ART.magnet, icon: ICON_V2.magnet },
    { key: "champ", label: "Champions recruited", value: state.npcs.size, art: FLAG_ART, icon: ICON_V2.championFace },
  ];
  // The row spans the whole width of the level-up panel (small side margins),
  // icons sized with the screen height so the popup still fits on phones.
  const S = "clamp(22px, 5vh, 44px)";
  return (
    <div className="mb-2 flex w-full items-center justify-between gap-1 border-[3px] border-[#3a2412] bg-[#f6e2ad] px-3 py-1 sm:mb-3 sm:px-5 sm:py-1.5">
      {items.map((it) => (
        <div key={it.key} className="flex items-center gap-1 sm:gap-1.5" title={it.label}>
          {it.icon ? <img src={it.icon} alt="" draggable={false} style={{ width: S, height: S }} /> : it.art ? <span className="flex items-center justify-center" style={{ width: S, height: S }}><StatPixelIcon art={it.art} size={28} /></span> : <PixelIcon grid={it.grid!} size={28} />}
          <span className="font-stat text-[clamp(0.85rem,2.6vh,1.35rem)] leading-none tabular-nums text-[#4a2c10]">{it.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Summon a champion: every owned champion not yet in the run, as face tiles (wraps, scrolls if many). */
function ChampionPickOverlay({ choices, onPick }: { choices: UpgradeChoice[]; onPick: (c: UpgradeChoice) => void }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-[rgba(30,18,8,0.72)] p-2 sm:p-4">
      <div className="pixel-panel flex max-h-full w-auto max-w-[95vw] flex-col bg-[#FEEFBE] p-3 sm:p-5" style={{ boxShadow: "0 6px 0 0 rgba(58,36,18,0.75)" }}>
        <h2 className="font-display text-center text-[clamp(0.95rem,3.2vh,1.5rem)] uppercase leading-tight tracking-[0.12em] text-[#4a2c10]">Level Up!</h2>
        <p className="font-pixel mb-2 text-center text-[clamp(0.65rem,1.8vh,0.85rem)] uppercase tracking-[0.22em] text-[#8a5a2c] sm:mb-4">Summon a champion</p>
        <div className="grid min-h-0 grid-cols-2 gap-2 overflow-y-auto p-1 sm:grid-cols-4 sm:gap-3">
          {choices.map((c) => (
            <button
              key={c.id}
              data-sfx="none"
              data-sfx-hover="none"
              onClick={() => onPick(c)}
              className="pixel-panel-sm flex w-full items-center gap-2 bg-[#f6e2ad] p-2 text-left transition-transform duration-100 hover:-translate-y-0.5 hover:bg-[#f0d795] sm:w-[12.5rem]"
              style={{ boxShadow: "0 4px 0 0 rgba(58,36,18,0.6)" }}
            >
              <ChampionArt id={c.npc} face size={52} alt="" />
              <div className="min-w-0">
                <div className="font-display text-[0.7rem] uppercase leading-tight tracking-[0.08em] text-[#7a3d16]">{c.title.replace(/^Champion:\s*/, "")}</div>
                <div className="font-pixel line-clamp-2 text-[0.64rem] leading-snug text-[#5c3a18]">{c.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function LevelUpOverlay({ state, choices, onPick }: { state: GameState; choices: UpgradeChoice[]; onPick: (c: UpgradeChoice) => void }) {
  // Pixel-art panel language: stepped corners, hard borders, no radii.
  // Three compact, vertically centred cards — one row on desktop, one column
  // on mobile — always fully visible without scrolling.
  // Every card uses one fixed size, sized for the wordiest blessing in the
  // game (icon + title + long description + scripture), so the popup never
  // resizes between level ups.
  const CARD = "w-full sm:w-[13.5rem] h-[8.5rem] sm:h-[17.5rem]";
  // A champion opportunity lists every owned champion as a compact tile.
  const champs = choices.filter((c) => c.isCompanion && c.npc);
  if (champs.length > 1) return <ChampionPickOverlay choices={champs} onPick={onPick} />;
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-[rgba(30,18,8,0.72)] p-2 sm:p-4">
      <div
        className="pixel-panel flex max-h-full w-auto max-w-[95vw] flex-col bg-[#FEEFBE] p-3 sm:p-5"
        style={{ boxShadow: "0 6px 0 0 rgba(58,36,18,0.75)" }}
      >
        <h2 className="font-display text-center text-[clamp(0.95rem,3.2vh,1.5rem)] uppercase leading-tight tracking-[0.12em] text-[#4a2c10]">
          Level Up!
        </h2>
        <p className="font-pixel mb-2 text-center text-[clamp(0.65rem,1.8vh,0.85rem)] uppercase tracking-[0.22em] text-[#8a5a2c] sm:mb-4">
          Choose your blessing
        </p>
        <PlagueBar state={state} choices={choices} />
        <LevelUpStats state={state} />
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-stretch sm:gap-4">
          {choices.map((c) => {
            const grid = iconGridFor(c);
            const passive = /^passive-([a-zA-Z]+)-/.exec(c.id)?.[1];
            const icon = c.npc ? ICON_V2.champions : c.plague ? PLAGUE_ICON[c.plague] : passive ? PASSIVE_ICON[passive] : undefined;
            return (
              <button
                key={c.id}
                data-sfx="none"
                data-sfx-hover="none"
                onClick={() => onPick(c)}
                className={`pixel-panel-sm group relative flex ${CARD} shrink-0 items-center gap-3 bg-[#f6e2ad] p-2 text-left transition-transform duration-100 hover:bg-[#f0d795] sm:flex-col sm:items-center sm:justify-start sm:gap-2 sm:p-3 sm:text-center sm:hover:-translate-y-1`}
                style={{ boxShadow: "0 5px 0 0 rgba(58,36,18,0.6)" }}
              >
                {c.isUnlock && (
                  <span
                    className={`font-display absolute right-1 top-1 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em] ${c.isCompanion ? "bg-[#7fa8b8] text-[#20303a]" : "bg-[#e9c168] text-[#3a2412]"}`}
                    style={{ animation: "exodus-new-bounce 0.9s ease-in-out infinite", border: "3px solid #3a2412" }}
                  >
                    NEW
                  </span>
                )}
                <div className="flex shrink-0 items-center justify-center">
                  <div className="origin-center scale-[0.58] sm:scale-[0.72]">
                    {icon ? <img src={icon} alt="" width={72} height={72} draggable={false} style={{ width: 72, height: 72 }} /> : <PixelIcon grid={grid} size={72} />}
                  </div>
                </div>
                <div className="min-w-0 flex-1 overflow-hidden sm:flex-none">
                  <div className="font-display mb-1 text-[0.7rem] uppercase leading-tight tracking-[0.08em] text-[#7a3d16]">
                    {c.title}
                  </div>
                  <div className="font-pixel line-clamp-3 text-[0.72rem] leading-snug text-[#5c3a18] sm:line-clamp-4">
                    {c.description}
                  </div>
                  {c.scripture && (
                    <div className="font-pixel mt-1.5 hidden line-clamp-3 border-[3px] border-[#3a2412] bg-[#FEEFBE] px-1.5 py-1 text-[0.66rem] leading-snug text-[#7a5228] [@media(min-height:700px)]:block">
                      {c.scripture}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}





// ---------------- drawing ----------------
function draw(ctx: CanvasRenderingContext2D, cnv: HTMLCanvasElement, s: GameState, sandTile: HTMLCanvasElement) {
  const w = cnv.width;
  const cam = s.camera;
  const dpr = w / cnv.clientWidth;
  // Uniform camera zoom keeps the composition identical across resolutions.
  const zoom = viewZoom(cnv.clientWidth, cnv.clientHeight);
  const viewW = cnv.clientWidth / zoom;
  const viewH = cnv.clientHeight / zoom;
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
  ctx.clearRect(0, 0, viewW, viewH);

  // ---- Infinite-world wrap: temporarily shift every entity so its position
  // is expressed in the wrap-copy nearest to the camera. All draw routines
  // are unchanged; positions are restored at the end of this function. ----
  const worldW = s.worldW, worldH = s.worldH;
  const origs: Array<[number, number, number]> = [];
  for (const e of s.entities.values()) {
    origs.push([e.id, e.pos.x, e.pos.y]);
    e.pos.x = e.pos.x - Math.round((e.pos.x - cam.x) / worldW) * worldW;
    e.pos.y = e.pos.y - Math.round((e.pos.y - cam.y) / worldH) * worldH;
  }

  // Screen shake offset applied via translate.
  const shake = s.screenShake ?? 0;
  const shX = shake ? (Math.random() - 0.5) * shake : 0;
  const shY = shake ? (Math.random() - 0.5) * shake : 0;
  ctx.translate(shX, shY);

  // Seamless ground: 1:1 scroll (no parallax) so wrapping the world never
  // causes a visible jump. World dimensions are a multiple of tileSize.
  const tileSize = sandTile.width;
  const mod = (v: number, m: number) => ((v % m) + m) % m;
  const offX = -mod(cam.x, tileSize);
  const offY = -mod(cam.y, tileSize);
  for (let y = offY - tileSize; y < viewH + tileSize; y += tileSize) {
    for (let x = offX - tileSize; x < viewW + tileSize; x += tileSize) {
      ctx.drawImage(sandTile, x, y);
    }
  }

  // Ground colour wash — softens the desert saturation. Sits above the ground
  // tiles and below every gameplay element. Tune GROUND_WASH_OPACITY only.
  if (GROUND_WASH_OPACITY > 0) {
    ctx.fillStyle = `rgba(255,255,255,${GROUND_WASH_OPACITY})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }



  const grd = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.2, viewW / 2, viewH / 2, viewH * 0.9);
  grd.addColorStop(0, "rgba(255,220,170,0)");
  grd.addColorStop(1, "rgba(140,80,40,0.28)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, viewW, viewH);

  const camX = cam.x - viewW / 2;
  const camY = cam.y - viewH / 2;


  // 1) Ground pass — blood pools + Ramses landing telegraph + red-sea burst.
  drawPalaceFloor(ctx, s, cam.x, cam.y, viewW, viewH);
  drawFootprints(ctx, s, camX, camY);
  drawTerrainPrints(ctx, s, camX, camY);
  for (const e of s.entities.values()) {
    if (e.data?.sealed && e.data.sealUntil == null) drawSealedMark(ctx, e, s, camX, camY, "ground");
    if (e.kind === "bloodpool") {
      const canvas = e.data?.canvas as HTMLCanvasElement | undefined;
      if (!canvas) continue;
      const maxTtl = (e.data?.maxTtl as number) ?? 3;
      const alpha = Math.min(1, (e.ttl ?? 0) / maxTtl) * 0.9 + 0.1;
      ctx.globalAlpha = Math.min(1, alpha);
      const cx = Math.round(e.pos.x - camX - canvas.width / 2);
      const cy = Math.round(e.pos.y - camY - canvas.height / 2);
      ctx.drawImage(canvas, cx, cy);
      ctx.globalAlpha = 1;
    }
    if (e.kind === "ramses") drawRamsesTelegraph(ctx, e, camX, camY, s, cam);
    if (e.kind === "pillarcloud") drawPillarCloud(ctx, e, camX, camY, s.now);
    if (e.kind === "pillarfire") drawPillarFire(ctx, e, camX, camY, s.now);
    if (e.kind === "corpseflame") drawCorpseFlame(ctx, e, camX, camY, s.now);
    if (isGroundWeaponFx(e)) drawWeaponEntity(ctx, e, s, camX, camY);
    if (isGroundChampionFx(e)) drawChampionFx(ctx, e, camX, camY, s);
  }

  // 2) Depth-sorted pass
  const drawList: Entity[] = [];
  let swingProgress: number | null = null;
  let attackProgress: number | null = null;
  for (const e of s.entities.values()) {
    if (e.kind === "bloodpool" || e.kind === "pillarcloud" || e.kind === "pillarfire" || e.kind === "corpseflame" || e.kind === "redseatimer" || e.kind === "ramsesmorph" || e.kind === "rallywave" || e.kind === "rallymark" || e.kind === "allyinvoke" || isGroundWeaponFx(e) || isGroundChampionFx(e) || e.kind === 'staffwave' || isHelmetFx(e.kind)) continue;
    if (e.kind === "corpse") {
      // A dead foe: its last pose is drawn fading out (see the draw loop below).
      const snap = e.data?.snap as Entity | undefined;
      if (snap) { snap.data!.dyingU = 1 - (e.ttl ?? 0) / Number(e.data?.maxTtl ?? .45); drawList.push(snap); }
      continue;
    }
    if (e.kind === "staffswing") {
      const dur = (e.data?.dur as number) ?? MOSES_ATTACK.DUR;
      attackProgress = Math.max(0, Math.min(1, 1 - (e.ttl ?? 0) / dur));
      swingProgress = staffFxProgress(e);
    }
    drawList.push(e);
  }
  visibleProps(s, cam.x, cam.y, viewW, viewH, drawList);
  palaceDrawList(s, cam.x, cam.y, viewW, viewH, drawList);
  if (['boomerang', 'ring', 'harpoon', 'dagger'].includes(s.loadout?.weapon.id ?? '')) {
    attackProgress = weaponLaunchProgress(s);
    swingProgress = null;
  }
  // Thrones are furniture: always behind whoever sits on them, even at equal depth.
  // Aaron's birds carry their own depth so they pass in front of / behind him.
  const depthOf = (e: Entity) => (typeof e.data?.depthY === "number" ? e.data.depthY : e.pos.y) - (e.kind === "throne" ? 1 : 0);
  drawList.sort((a, b) => depthOf(a) - depthOf(b));

  const mainCtx = ctx;
  for (const e of drawList) {
    // White Leprosy: afflicted enemies are drawn into an offscreen layer and
    // blanched toward white there, so only their own pixels change colour.
    // Stone Staff statues and Iron Staff metal are tinted the same cheap way (an
    // offscreen copy of the sprite), never with a per-draw canvas filter.
    const stoneUntil = e.team === "enemy" ? Number(e.data?.stoneUntil ?? 0) : 0;
    const stoned = stoneUntil > s.now;
    const metal = e.team === "enemy" && !stoned && !!e.data?.metal;
    // Death: the body is drawn into the tint layer too, so it fades as one piece
    // (sprites set their own globalAlpha for shadows and parts).
    const dyingU = e.data?.dyingU as number | undefined;
    const leper = !stoned && dyingU == null && e.team === "enemy" && e.kind !== "ramses" && e.data?.leprosyUntil != null;
    // A statue never changes, so it is painted once and then only stamped
    // (one image per frame); plain foes crumble away in the last moments.
    const stoneFade = stoned && !e.data?.enemyChampion ? Math.min(1, (stoneUntil - s.now) / .8) : 1;
    if (stoned && drawStatue(mainCtx, e, camX, camY, stoneFade)) continue;
    const ctx = leper ? beginLeprosyLayer(mainCtx) : stoned ? beginStatue(mainCtx, e, camX, camY) : metal || dyingU != null ? beginTintLayer(mainCtx, e, camX, camY) : mainCtx;
    // Death: the body fades out, sinking and squashing a little onto its feet.
    if (dyingU != null) {
      const u = Math.max(0, Math.min(1, dyingU)), fx = e.pos.x - camX, fy = e.pos.y - camY + 8;
      ctx.save(); ctx.translate(fx, fy + 4 * u); ctx.scale(1 + .1 * u, 1 - .3 * u * u); ctx.translate(-fx, -fy);
    }
    // Mace hit reaction: the foe hops up and falls back down (visual only).
    const liftAt = e.team === "enemy" && !stoned ? (e.data?.liftAt as number | undefined) : undefined;
    const liftT = liftAt == null ? -1 : (s.now - liftAt) / MACE_HOP_SECONDS;
    const lifted = liftT >= 0 && liftT < 1;
    if (lifted) { ctx.save(); ctx.translate(0, -Math.sin(Math.PI * liftT) * 22); }
    // Divine Light brawl: a short lunge toward the foe on each blow.
    const brawlU = e.team === "enemy" ? (s.now - Number(e.data?.brawlHitAt ?? -9)) / .25 : 9;
    const lunging = brawlU >= 0 && brawlU < 1;
    if (lunging) { ctx.save(); const k = Math.sin(Math.PI * brawlU) * 6; ctx.translate(Number(e.data!.brawlDirX ?? 0) * k, Number(e.data!.brawlDirY ?? 0) * k); }
    try {
    if (e.kind === "staffswing") { drawStaffSwing(ctx, e, s, camX, camY); continue; }
    if (e.kind === "serpent") { drawSerpentProjectile(ctx, e, camX, camY); continue; }
    if (e.kind === "companionmelee") { drawCompanionMelee(ctx, e, camX, camY); continue; }
    if (e.kind === "bolt" && e.data?.boltKind === "allywater") { drawAllyWater(ctx, e, camX, camY); continue; }
    if (e.kind === "bolt") { drawBolt(ctx, e, camX, camY); continue; }
    if (e.team === "hazard" && drawAllyFx(ctx, e, camX, camY, s)) continue;
    if (e.kind === "gnatswarm") { drawGnatSwarm(ctx, e, camX, camY); continue; }
    // Livestock cloud uses the frog sprite's olive/brown palette.
    if (e.kind === "livestockcloud") { drawParticleCloud(ctx, e, camX, camY, { backing: "rgba(72,60,36,0.9)", particle: "#3c3018", highlight: "#c09c78" }); continue; }
    if (e.kind === "boilscloud") { drawBoilsCloud(ctx, e, camX, camY); continue; }
    if (e.kind === "boilstrail") continue;
    if (e.kind === "boilbubble") { drawBoilBubble(ctx, e, camX, camY); continue; }
    if (e.kind === "boilpop") { drawBoilPop(ctx, e, camX, camY); continue; }
    if (e.kind === "firstborncloud") { drawFirstbornCloud(ctx, e, camX, camY); continue; }
    if (e.kind === "locustswarm") { drawLocustSwarm(ctx, e, camX, camY); continue; }
    if (e.kind === "locust") { drawLocust(ctx, e, camX, camY); continue; }
    if (e.kind === "firstbornbolt") { drawFirstbornBolt(ctx, e, camX, camY); continue; }
    if (e.kind === "firstbornangel") { drawAngel(ctx, e.pos.x - camX, e.pos.y - camY, s.now - e.born, e.ttl ?? 0); continue; }
    if (e.kind === "livestockwave") { drawLivestockWave(ctx, e, camX, camY); continue; }
    if (e.kind === "firstbornhit") { drawFirstbornHit(ctx, e, camX, camY); continue; }
    if (e.kind === "hailstone") { drawHailstone(ctx, e, camX, camY); continue; }
    if (e.kind === "hailimpact") { drawHailImpact(ctx, e, camX, camY); continue; }
    if (e.kind === "fireball") { drawFireballFx(ctx, e, camX, camY); continue; }
    if (e.kind === "fireexplosion") { drawFireExplosionFx(ctx, e, camX, camY, s.now); continue; }
    if (e.kind === "redseawall") { drawRedSeaWallFx(ctx, e, camX, camY, s.now); continue; }
    if (e.kind === "redseaburst") { drawRedSeaBurstFx(ctx, e, camX, camY); continue; }
    if (e.kind === "prop") { drawProp(ctx, e, camX, camY, s.now); continue; }
    if (e.kind === "palace") { drawPalacePart(ctx, e, camX, camY, s.now); continue; }
    if (e.kind === "throne") {
      // The v2 seated sprite already contains the throne; the empty procedural
      // throne only shows once Ramses has left it.
      const rm = s.ramsesId != null ? s.entities.get(s.ramsesId) : undefined;
      if (!(RAMSES_VISUAL_VERSION === "new" && rm?.data?.seated && rm.data.downedUntil == null)) drawThrone(ctx, e, camX, camY);
      continue;
    }
    if (e.kind === "arrow" || e.kind === "spear_e" || e.kind === "magebolt" || e.kind === "magelight" || e.kind === "flamingspear" || e.kind === "ramsesorb") { drawEnemyProjectile(ctx, e, camX, camY); continue; }
    if (e.kind?.startsWith("bonus_")) { drawBonus(ctx, e, camX, camY, s); continue; }
    if (e.kind === "moses") { drawMagnetOrbit(ctx, s, e, e.pos.x - camX, e.pos.y - camY + 8, "back"); drawFootwearAura(ctx, s, e.pos.x - camX, e.pos.y - camY + 8, "back"); drawHelmetAura(ctx, s, e.pos.x - camX, e.pos.y - camY + 8, "back"); drawMoses(ctx, e, s, camX, camY, swingProgress, attackProgress); drawFootwearAura(ctx, s, e.pos.x - camX, e.pos.y - camY + 8, "front"); drawHelmetAura(ctx, s, e.pos.x - camX, e.pos.y - camY + 8, "front"); drawMagnetOrbit(ctx, s, e, e.pos.x - camX, e.pos.y - camY + 8, "front"); drawPoisonBubbles(ctx, e, s, camX, camY); drawMosesHpLabel(ctx, e, s, camX, camY); continue; }
    if (e.kind === "ramses") { drawRamses(ctx, e, camX, camY, s); continue; }
    if (e.kind === "soldier" && drawSoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "archer" && drawArcher(ctx, e, camX, camY)) continue;
    if (e.kind === "spearsoldier" && drawSpearSoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "camel" && drawCamel(ctx, e, camX, camY, s)) continue;
    if (e.kind === "axesoldier" && drawAxeSoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "shieldsoldier" && drawShieldSoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "shieldclang") { drawShieldClang(ctx, e, camX, camY); continue; }
    if (e.kind === "heavysoldier" && drawHeavySoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "bat" && drawBat(ctx, e, camX, camY)) continue;
    if (e.kind === "wolf" && drawWolf(ctx, e, camX, camY)) continue;
    if (e.kind === "agilesoldier" && drawAgileSoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "cobra" && drawCobra(ctx, e, camX, camY)) continue;
    if (e.kind === "lion" && drawLion(ctx, e, camX, camY)) continue;
    if (e.kind === "spearknight" && drawSpearKnight(ctx, e, camX, camY)) continue;
    if (e.kind === "mage" && drawMage(ctx, e, camX, camY, s)) continue;
    if (e.kind === "chariotarcher" && drawChariotArcher(ctx, e, camX, camY)) continue;
    if (e.kind === "swordsoldier" && drawSwordSoldier(ctx, e, camX, camY)) continue;
    if (e.kind === "tridentsoldier" && drawTridentSoldier(ctx, e, camX, camY)) continue;



    if (e.kind === "jackal" && drawDog(ctx, e, camX, camY)) continue;
    if (e.kind === "hitspark") { drawHitSpark(ctx, e, camX, camY); continue; }
    if (e.kind === "bloodhit") { drawBloodHit(ctx, e, camX, camY); continue; }
    if (e.kind === "mageimpact") { drawMageImpact(ctx, e, camX, camY); continue; }
    if (e.kind === "agiledust") { drawAgileDust(ctx, e, camX, camY); continue; }
    if (e.kind === "agileslash") { drawAgileSlash(ctx, e, camX, camY); continue; }
    if (e.kind === "magecast") { drawMageCastBurst(ctx, e, camX, camY); continue; }
    if (e.kind === "leprosybeam") { drawLeprosyBeam(ctx, e, camX, camY); continue; }
    if (e.kind === "heavyslash") { drawHeavySlash(ctx, e, camX, camY); continue; }
    if (e.kind === "swordcut") { drawSwordCut(ctx, e, camX, camY); continue; }
    if (e.kind === "staffblood") { drawStaffBlood(ctx, e, camX, camY); continue; }
    if (e.kind === "deathpuff") { drawDeathPuff(ctx, e, camX, camY); continue; }
    if (drawWeaponEntity(ctx, e, s, camX, camY)) continue;
    if (drawChampionFx(ctx, e, camX, camY, s)) continue;


    // Programmatic enemy renderers
    if (drawProceduralEnemy(ctx, e, camX, camY)) continue;

    // Companions (allies) draw with per-npc procedural style + attack animation
    if (e.team === "ally" && drawAlly(ctx, e, camX, camY, s)) continue;
    if (e.team === "ally" && drawCompanion(ctx, e, camX, camY, s)) continue;

    // Fallback: sprite-based rendering
    drawSpriteEntity(ctx, e, camX, camY, s);
      } finally {
      if (e.team === 'enemy') drawEnemyPoisonBubbles(ctx, e, s, camX, camY);
      if (e.team === 'enemy' && s.now < Number(e.data?.axeFreezeUntil ?? 0)) {
        ctx.save(); ctx.translate(e.pos.x - camX, e.pos.y - camY - e.radius);
        ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--equip-ice').trim();
        ctx.globalAlpha = .75; ctx.lineWidth = 2;
        for (const angle of [0, Math.PI / 3, Math.PI * 2 / 3]) {
          ctx.beginPath(); ctx.moveTo(-Math.cos(angle) * 10, -Math.sin(angle) * 10);
          ctx.lineTo(Math.cos(angle) * 10, Math.sin(angle) * 10); ctx.stroke();
        }
        ctx.restore();
      }
      if (lunging) ctx.restore();
      if (e.team === 'enemy' && !stoned) drawEnemyStatusMarks(ctx, e, s, camX, camY);
      if (lifted) ctx.restore();
      if (dyingU != null) ctx.restore();
      if (leper) endLeprosyLayer(mainCtx, e, camX, camY, s);
      else if (stoned) {
        // Stone Staff: a grey statue.
        endStatue(e);
        drawStatue(mainCtx, e, camX, camY, stoneFade);
      } else if (metal) {
        // Iron Staff: a faint cold steel tint until death, a brief glint when struck.
        const glint = Math.max(0, 1 - (s.now - Number(e.data?.metalAt ?? 0)) / .6);
        endTintLayer(mainCtx, glint > 0 ? '#eef4fa' : '#9fb3c6', glint > 0 ? .12 + .35 * glint : .2, dyingU);
      } else if (dyingU != null) {
        // Mantle of the Cloud: the body pales into dust of the helmet colour.
        const dust = e.data?.dustTint as string | undefined;
        endTintLayer(mainCtx, dust ?? '#000', dust ? .55 + .4 * Math.min(1, dyingU * 2) : 0, dyingU);
      }
    }
  }
  // Forget statues whose foe crumbled or came back to life.
  for (const id of statues.keys()) if (!(Number(s.entities.get(id)?.data?.stoneUntil ?? 0) > s.now)) statues.delete(id);


  // Ramses' transformation / fall effects and champion arrivals cover everyone near.
  for (const e of s.entities.values()) {
    if (e.kind === "ramsesmorph") drawRamsesMorph(ctx, e, camX, camY);
    else if (e.kind === "rallywave" || e.kind === "rallymark") drawRallyFx(ctx, e, s, camX, camY);
    else if (e.kind === "allyinvoke") drawChampionArrival(ctx, e, s, camX, camY);
  }
  // Primordial Waters wave rolls over everyone, one layer above the NPCs.
  for (const e of s.entities.values()) if (e.kind === 'staffwave') drawWeaponEntity(ctx, e, s, camX, camY);
  // Helmet effects (blocked blows, seals, healing) and the seal over sealed foes.
  for (const e of s.entities.values()) {
    if (isHelmetFx(e.kind)) drawHelmetFx(ctx, e, s, camX, camY);
    else if (e.data?.sealed && e.data.sealUntil == null) drawSealedMark(ctx, e, s, camX, camY, "over");
  }
  drawFootwearTeleport(ctx, s, camX, camY);

  // 3) Darkness overlay
  const dEnd = s.darknessUntil ?? 0;
  if (dEnd > s.now) {
    const dur = s.darknessDur ?? 5;
    const start = s.darknessStart ?? (dEnd - dur);
    const elapsed = s.now - start;
    const remaining = dEnd - s.now;
    const fade = 0.6;
    let k = 1;
    if (elapsed < fade) k = elapsed / fade;
    else if (remaining < fade) k = remaining / fade;
    k = Math.max(0, Math.min(1, k));
    drawDarkness(ctx, s, camX, camY, viewW, viewH, k);
    drawChampionFlames(ctx, s, camX, camY, k);
  }
  drawBurningOverlay(ctx, s, camX, camY);

  // 4) Screen flash overlay
  const flash = s.screenFlash ?? 0;
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash * 0.8})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 5) Critical-health danger atmosphere. This is deliberately a small number
  // of fixed canvas fills rather than a per-pixel grid, so low HP cannot lower
  // the game loop's frame rate.
  const hpRatio = Math.max(0, s.player.hp) / Math.max(1, s.player.maxHp);
  const danger = Math.max(0, Math.min(1, (0.15 - hpRatio) / 0.13));
  if (danger > 0.001) {
    const beat = 0.5 + 0.5 * Math.sin(s.now * 4.2);
    const border = Math.round((10 + beat * 8) / 6) * 6;
    ctx.save();
    ctx.globalAlpha = 0.22 + danger * 0.25 + beat * danger * 0.08;
    ctx.fillStyle = "#961a16";
    ctx.fillRect(0, 0, viewW, border);
    ctx.fillRect(0, viewH - border, viewW, border);
    ctx.fillRect(0, 0, border, viewH);
    ctx.fillRect(viewW - border, 0, border, viewH);
    // Fixed stepped cut-ins preserve the chunky, dithered look without a grid.
    ctx.globalAlpha *= 0.72;
    ctx.fillStyle = "#b02820";
    const step = 12;
    for (let i = 1; i < 5; i++) {
      ctx.fillRect(i * step, border + i * 3, step, 6);
      ctx.fillRect(viewW - (i + 1) * step, border + i * 3, step, 6);
      ctx.fillRect(i * step, viewH - border - i * 3 - 6, step, 6);
      ctx.fillRect(viewW - (i + 1) * step, viewH - border - i * 3 - 6, step, 6);
    }
    ctx.restore();
  }

  // 6) Short, edge-focused hit feedback. It observes the already-updated HP
  // and never changes damage, cooldowns, or any other game state.
  if (hasRenderedPlayerHp && s.player.hp < lastRenderedPlayerHp - 0.01) {
    damageImpactKind = s.damageImpactKind === "ramses" ? "ramses" : "normal";
    damageImpactUntil = Math.max(damageImpactUntil, s.now + (damageImpactKind === "ramses" ? 0.28 : 0.22));
  }
  lastRenderedPlayerHp = s.player.hp;
  hasRenderedPlayerHp = true;
  const impactDuration = damageImpactKind === "ramses" ? 0.28 : 0.22;
  const impactLife = Math.max(0, damageImpactUntil - s.now) / impactDuration;
  if (impactLife > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, impactLife * 1.4);
    const isRamsesHit = damageImpactKind === "ramses";
    const edge = (isRamsesHit ? 22 : 10) + Math.round((1 - impactLife) * (isRamsesHit ? 8 : 6));
    const px = 6;
    ctx.fillStyle = isRamsesHit ? "#76151b" : "#a12b2b";
    ctx.fillRect(0, 0, viewW, edge);
    ctx.fillRect(0, viewH - edge, viewW, edge);
    ctx.fillRect(0, 0, edge, viewH);
    ctx.fillRect(viewW - edge, 0, edge, viewH);
    ctx.fillStyle = isRamsesHit ? "#c92d32" : "#e05a48";
    const shard = isRamsesHit ? 18 : 12;
    ctx.fillRect(edge + 4, edge + 2, shard, px);
    ctx.fillRect(edge + 2, edge + 4, px, shard);
    ctx.fillRect(viewW - edge - shard - 4, edge + 2, shard, px);
    ctx.fillRect(viewW - edge - px - 2, edge + 4, px, shard);
    ctx.fillRect(edge + 4, viewH - edge - px - 2, shard, px);
    ctx.fillRect(edge + 2, viewH - edge - shard - 4, px, shard);
    ctx.fillRect(viewW - edge - shard - 4, viewH - edge - px - 2, shard, px);
    ctx.fillRect(viewW - edge - px - 2, viewH - edge - shard - 4, px, shard);
    ctx.restore();
  }

  // 7) Invulnerability — no ring; Moses himself flashes bright (see drawMoses).


  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);

  // Restore original entity positions (see wrap block at top of draw).
  for (const [id, ox, oy] of origs) {
    const e = s.entities.get(id);
    if (e) { e.pos.x = ox; e.pos.y = oy; }
  }
  // Read restored world positions without changing gameplay state.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawOffscreenIndicators(ctx, s, cnv.clientWidth, cnv.clientHeight, zoom);
}


// ---------------- Moses ----------------


/** Below this HP fraction the overhead bar blinks to signal critical health. */
const MOSES_HP_BLINK_BELOW = 0.2;
/** Blink frequency (Hz) — square wave on game time, so it never flickers per frame. */
const MOSES_HP_BLINK_HZ = 2.5;

/** Champion-style green HP bar above Moses, read live from his existing HP. */
function drawMosesHpLabel(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number) {
  const cx = Math.round(e.pos.x - camX);
  const top = Math.round(e.pos.y - camY + 8 - 66 * 1.2);
  const ratio = e.hp / e.maxHp;
  const blinkOff = ratio > 0 && ratio < MOSES_HP_BLINK_BELOW && Math.floor(s.now * MOSES_HP_BLINK_HZ * 2) % 2 === 1;
  if (!blinkOff) allyHpBar(ctx, cx, top - 24, ratio, "#4ec24e", "#1e5a1e");
  // Red while losing health; green while being healed (drawn last, on top).
  barFx(ctx, cx, top - 24, ratio, ((e.data?.hurtFxUntil as number) ?? 0) - s.now, s, "hurt");
  healBarGlow(ctx, cx, top - 24, ratio, e, s);
  // Shield bar sits directly above the HP bar; hidden when empty. The part the
  // helmet adds is painted in the helmet colour. It flashes blue when hit.
  drawShieldBar(ctx, cx, top - 30, s);
  barFx(ctx, cx, top - 30, (s.shield ?? 0) / Math.max(1, s.maxShield ?? 0), ((e.data?.shieldHitFxUntil as number) ?? 0) - s.now, s, "shield");
  // Shield pickup / Shield of Faith / level up: the shield bar shines for a second.
  barFx(ctx, cx, top - 30, (s.shield ?? 0) / Math.max(1, s.maxShield ?? 0), ((e.data?.shieldUpFxUntil as number) ?? 0) - s.now, s, "shieldUp");
}

/** Shoe glow from boosts: steady pulse for the whole Speed bonus, a one-second
 *  flash for Sandals of Haste. */
function boostShoeGlow(s: GameState, e: Entity): number {
  const speedLeft = (s.speedBoostUntil ?? 0) - s.now;
  const speed = speedLeft > 0 ? Math.min(1, speedLeft / 0.5) * (0.65 + 0.3 * Math.sin(s.now * 7)) : 0;
  const flash = Math.min(1, Math.max(0, (((e.data?.shoeFxUntil as number) ?? 0) - s.now) / 0.3));
  return Math.max(speed, flash);
}

/** Magnet bonus / Voice that Calls: three magnets (the bonus icon) circle
 *  Moses with their poles pointing outward and sparkling. The half of the
 *  orbit above him is drawn on the "back" layer (behind Moses), the lower
 *  half on the "front" layer. */
const MAGNET_TIP_ANGLE = (128 * Math.PI) / 180; // pole direction inside the icon
function drawMagnetOrbit(ctx: CanvasRenderingContext2D, s: GameState, e: Entity, x: number, groundY: number, layer: "back" | "front") {
  const bonusLeft = (s.magnetBoostUntil ?? 0) - s.now;
  const flashLeft = ((e.data?.magnetFxUntil as number) ?? 0) - s.now;
  const k = Math.max(bonusLeft > 0 ? Math.min(1, bonusLeft / 0.5) : 0, Math.min(1, Math.max(0, flashLeft / 0.3)));
  if (k <= 0) return;
  const img = iconImage(ICON_V2.magnet);
  if (!img) return;
  const RX = 34, RY = 13, cy = groundY - 22, SIZE = 18;
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const a = s.now * 2.4 + (i * Math.PI * 2) / 3;
    const sin = Math.sin(a);
    if ((sin < 0) !== (layer === "back")) continue;
    const mx = x + Math.cos(a) * RX, my = cy + sin * RY;
    const out = Math.atan2(sin * RY, Math.cos(a) * RX); // outward on the ellipse
    const depth = 0.85 + 0.15 * sin; // a little smaller at the back
    const size = SIZE * depth;
    ctx.globalAlpha = k * (0.8 + 0.2 * sin);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(out - MAGNET_TIP_ANGLE);
    // icon centred on the horseshoe's centre of mass (71,57 of 128)
    ctx.drawImage(img, -size * (71 / 128), -size * (57 / 128), size, size);
    ctx.restore();
    // sparkle at the white poles
    const tx = mx + Math.cos(out) * size * 0.36, ty = my + Math.sin(out) * size * 0.36;
    const tw = 0.6 + 0.4 * Math.sin(s.now * 13 + i * 2.1);
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 7 * tw + 2);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * k})`);
    g.addColorStop(0.45, `rgba(170,215,255,${0.45 * k})`);
    g.addColorStop(1, "rgba(120,180,255,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(tx, ty, 7 * tw + 2, 0, Math.PI * 2); ctx.fill();
    // two tiny sparks flicking outward
    ctx.fillStyle = `rgba(235,245,255,${0.85 * k})`;
    for (let j = 0; j < 2; j++) {
      const p = (s.now * 2.2 + i * 0.37 + j * 0.5) % 1;
      const d = 3 + p * 9, sa = out + (j ? 0.5 : -0.5);
      ctx.globalAlpha = 1 - p;
      ctx.fillRect(Math.round(tx + Math.cos(sa) * d) - 1, Math.round(ty + Math.sin(sa) * d) - 1, 2, 2);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}

function drawMoses(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number, swingProgress: number | null, attackProgress: number | null) {
  const flip: 1 | -1 = e.facing === -1 ? -1 : 1;
  const walking = Math.hypot(e.vel.x, e.vel.y) > 5;
  const x = e.pos.x - camX;
  const groundY = e.pos.y - camY + 8;
  const bob = walking ? (Math.sin(e.animT * 4.2) > 0 ? -1 : 0) : 0;

  // water / quicksand: ripples or the sand dimple replace his shadow, and he is drawn sunk (terrain.ts)
  if (mosesTerrainBack(ctx, s, x, groundY)) drawPixelShadow(ctx, x, Math.round(e.pos.y - camY + 9), 30, {
    px: SCALE, alpha: 0.26, seed: 7, phase: e.animT, sway: walking ? 1 : 0,
  });

  mosesTerrainBegin(ctx, s, x, groundY);
  drawMosesArt(ctx, {
    x, groundY, flip,
    walkPhase: walking ? e.animT * 4.2 : s.now * 4.2,
    moving: walking,
    bob,
    // The staff he already holds is the one that swings.
    // Red Sea casting pose overrides the normal swing (normal attacks are paused).
    staffAngle: redSeaStaffAngle(s, RED_SEA_RAISE, RED_SEA_STRIKE) ?? (swingProgress === null ? 0 : mosesSwingAngle(swingProgress)),
    // Frames 1-5 of the swing, paced to the existing attack cadence.
    attackProgress,
    equipment: s.loadout,
    weaponAimAngle: s.equipFx?.weaponVisualAim ?? s.equipFx?.weaponAimAngle,
    castProgress: latestEquipmentCastProgress(s),
    empowered: !!s.equipFx?.empowered || s.now < (s.equipFx?.empowerGlowUntil ?? -1),
    // Footwear ability running: the shoes glow in their own colour.
    shoeGlow: Math.max(footwearGlow(s), boostShoeGlow(s, e)), shoeGlowColor: footwearColor(s.loadout?.footwear.id),
    // Invincibility (Star bonus): Moses flashes brighter — no ring, no overlay.
    flash: s.now < (s.invulnUntil ?? 0) ? 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(s.now * 14)) : 0,
  });
  drawMosesLeprosyHand(ctx, x, groundY, flip, s);
  drawEquipmentPower(ctx, s, x, groundY, flip);
  mosesTerrainEnd(ctx, s, x, groundY, walking);
}


// Shepherd's-crook renderer lives in ./staff so the main menu can reuse it.



// ---------------- generic sprite entity fallback ----------------
function drawSpriteEntity(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState) {
  const sprite = SPRITE_MAP[e.kind];
  if (!sprite) return;
  const frameIdx = Math.floor(e.animT) % sprite.frames.length;
  const flip = e.facing === -1;
  let hopOffY = 0, scaleY = 1, scaleX = 1, frogFrame = frameIdx;
  if (e.kind === "frog") {
    const dur = (e.data?.hopDur as number) ?? 0.7;
    const phase = ((e.data?.hopT as number) ?? 0) / dur;
    hopOffY = -Math.sin(Math.PI * Math.min(1, Math.max(0, (phase - 0.18) / 0.67))) * 26;
    if (phase < 0.18) { scaleY = 0.7; scaleX = 1.2; frogFrame = 0; }
    else if (phase > 0.85) { scaleY = 0.75; scaleX = 1.15; frogFrame = 2; }
    else { scaleY = 1.1; scaleX = 0.92; frogFrame = 1; }
  }
  let img: HTMLCanvasElement | HTMLImageElement = renderSprite(sprite, e.kind === "frog" ? frogFrame : frameIdx, SCALE, flip);
  if (e.kind === "frog") {
    // Supplied frog PNG replaces the grid sprite; sized to the old sprite's width.
    const fi = getFrogImage();
    // Never fall back to the old grid frog: skip drawing until the PNG is ready.
    if (!(fi.complete && fi.naturalWidth)) return;
    img = getFrogScaled(fi, img.width);
  }
  const drawW = img.width * scaleX;
  const drawH = img.height * scaleY;
  const sx = Math.round(e.pos.x - camX - drawW / 2);
  const sy = Math.round(e.pos.y - camY - drawH + 8 + hopOffY);
  const downed = e.team === "ally" && e.data?.downedUntil != null;
  const shadowScale = e.kind === "frog" ? Math.max(0.5, 1 - Math.abs(hopOffY) / 40) : 1;
  // Shadow: for downed companions, put it under the resting body (at sprite center).
  const shadowY = downed ? Math.round(sy + drawH / 2 + 6) : Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, sx + drawW / 2, shadowY + 1, img.width * 0.7 * shadowScale, {
    px: SCALE, alpha: 0.22, seed: e.id, phase: e.animT, sway: downed ? 0 : 0.8, lift: shadowScale,
  });

  if (downed) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(sx + drawW / 2, sy + drawH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
    ctx.fillStyle = "#f0e0a0";
    ctx.font = "700 10px Nunito, sans-serif";
    ctx.textAlign = "center";
    const remain = Math.max(0, Math.ceil((e.data!.downedUntil as number) - s.now));
    ctx.fillText(`${remain}s`, sx + drawW / 2, sy - 2);
  } else if (e.kind === "frog") {
    // Fade out over the last moments of the frog's existing lifetime.
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (e.ttl ?? 0) / FROG_FADE_SECONDS));
    ctx.drawImage(img, sx, sy, drawW, drawH);
    ctx.restore();
  } else {
    ctx.drawImage(img, sx, sy, drawW, drawH);
  }
  if (e.team === "ally") {
    const bw = 26;
    const bx = sx + drawW / 2 - bw / 2;
    const by = sy - 5;
    ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = "#1e5a1e"; ctx.fillRect(bx, by, bw, 3);
    ctx.fillStyle = "#4ec24e"; ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  if (e.team === "enemy" && (e.hp < e.maxHp || isAllyFoe(e))) {
    const bw = 22;
    const bx = sx + drawW / 2 - bw / 2;
    const by = sy - 5;
    ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(bx, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
}

// ---------------- Egyptian soldier (layered supplied sprite) ----------------
function drawSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureSoldierArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const moving = true; // chase behaviour keeps him advancing
  drawPixelShadow(ctx, x, groundY + 1, SOLDIER_ART.W * SOLDIER_ART.PX * 0.7, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  drawSoldierArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 5.2,
    moving,
    // progress is advanced by the engine so it follows game time exactly
    punch: (e.data?.punchProgress as number | undefined) ?? null,
  });


  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 26;
    const by = groundY - SOLDIER_ART.H * SOLDIER_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- Egyptian axe soldier (layered supplied sprite) ----------------
function drawAxeSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureAxeArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY + 1, AXE_ART.W * AXE_ART.PX * 0.5, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  const swing = (e.data?.axeProgress as number | undefined) ?? null;
  drawAxeSoldierArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 5.2,
    moving: swing == null,
    swing,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 26;
    const by = groundY - AXE_ART.H * AXE_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// -------------- Egyptian shield soldier (layered supplied sprite) --------------
function drawShieldSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureShieldArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY + 1, SHIELD_ART.W * SHIELD_ART.PX * 0.5, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  const block = (e.data?.blockProgress as number | undefined) ?? null;
  drawShieldSoldierArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 5.0,
    moving: true,
    block,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 28;
    const by = groundY - SHIELD_ART.H * SHIELD_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

/** Blocked staff blow: compact pixel sparks + a one-frame flash, no glow. */
function drawShieldClang(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.24;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const seed = (e.data?.seed as number) ?? 0;
  const rnd = (i: number) => {
    const v = Math.sin((seed + i * 37.13) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // impact flash: a small stepped pixel star right at the contact point
  if (t < 0.35) {
    ctx.fillStyle = "#fffdf0";
    const r = 3 + Math.round(t * 10);
    ctx.fillRect(cx - r, cy - 1, r * 2, 3);
    ctx.fillRect(cx - 1, cy - r, 3, r * 2);
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }
  // sparks: bright pixels flung outward, fading through gold
  for (let i = 0; i < 9; i++) {
    const a = rnd(i) * Math.PI * 2;
    const sp = 26 + rnd(i + 50) * 46;
    const dx = Math.cos(a) * sp * t;
    const dy = Math.sin(a) * sp * t + t * t * 26;
    const px = Math.round(cx + dx);
    const py = Math.round(cy + dy);
    ctx.fillStyle = t < 0.3 ? "#ffffff" : t < 0.6 ? "#ffe27a" : "#c89238";
    const sz = t < 0.5 ? 2 : 1;
    ctx.fillRect(px, py, sz, sz);
  }
  ctx.restore();
}


// -------------- Egyptian heavy soldier (layered supplied sprite) --------------
function drawHeavySoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureHeavyArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY - 2, HEAVY_ART.W * HEAVY_ART.PX * 0.5, {
    px: 3, alpha: 0.28, seed: e.id, phase: e.animT, sway: 0.6,
  });
  const swing = (e.data?.heavyProgress as number | undefined) ?? null;
  drawHeavySoldierArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 2.6,
    moving: swing == null,
    swing,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 30;
    const by = groundY - HEAVY_ART.H * HEAVY_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

function drawSerpentProjectile(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const x = e.pos.x - camX;
  const y = e.pos.y - camY;
  const angle = (e.data?.angle as number | undefined) ?? Math.atan2(e.vel.y, e.vel.x);
  const facing: 1 | -1 = e.vel.x < 0 ? -1 : 1;
  const uprightAngle = facing === -1
    ? angle + (angle > 0 ? -Math.PI : Math.PI)
    : angle;
  const phase = e.animT * 0.85 + e.id * 0.37;

  // A stepped S-shaped shadow echoes the living snake's silhouette. It is made
  // only from square pixel cells, with a tiny travelling wave to follow motion.
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y + SERPENT_ART.DRAW_H * 0.38));
  ctx.rotate(uprightAngle);
  ctx.scale(facing, 1);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#3c2612";
  const shadowCells = 13;
  const cell = 4;
  for (let i = 0; i < shadowCells; i++) {
    const sx = (i - (shadowCells - 1) / 2) * cell;
    const sy = Math.round(Math.sin(phase + i * 0.72) * 1.35) * 2;
    ctx.fillRect(sx - 2, sy - 1, cell + (i % 4 === 0 ? 2 : 0), 3);
  }
  ctx.restore();
  // Snakes never pause or lunge on impact; the blood burst is the only feedback.
  drawSerpentArt(ctx, x, y, angle, facing, phase);
}

// -------------------- Bat (layered supplied sprite, flying) --------------------
function drawBat(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureBatArt()) return false;
  const x = Math.round(e.pos.x - camX);
  // it flies: the sprite floats above its ground position, shadow stays below
  const hover = 22 + Math.sin(e.animT * 1.6 + e.id) * 3;
  const y = Math.round(e.pos.y - camY - hover);
  drawPixelShadow(ctx, x, Math.round(e.pos.y - camY + 4), BAT_ART.W * BAT_ART.PX * 0.3, {
    px: 2, alpha: 0.16, seed: e.id, phase: e.animT, sway: 1.2,
  });
  drawBatArt(ctx, {
    x, y,
    flip: e.facing === -1 ? -1 : 1,
    flapPhase: e.animT * 3.4,
  });
  return true;
}

// -------------------- Desert wolf (layered supplied sprite) --------------------
function drawWolf(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureWolfArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY + 1, WOLF_ART.W * WOLF_ART.PX * 0.42, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.9,
  });
  const leap = (e.data?.leapProgress as number | undefined) ?? null;
  const awake = e.data?.awake != null;
  drawWolfArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    // Running: one gallop stride per WOLF_STRIDE_PX of ground covered.
    walkPhase: awake ? (((e.data?.travel as number | undefined) ?? 0) / WOLF_STRIDE_PX) * Math.PI * 2 : e.animT,
    // Stands (no frozen mid-stride legs) once it stops beside its target.
    running: awake && leap == null && !!e.data?.running,
    leap,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 24;
    const by = groundY - WOLF_ART.H * WOLF_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- Agile soldier (layered supplied sprite) ----------------
function drawAgileSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureAgileArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const hop = (e.data?.hopProgress as number | undefined) ?? null;
  drawPixelShadow(ctx, x, groundY + 1, AGILE_ART.W * AGILE_ART.PX * (hop != null ? 0.34 : 0.44), {
    px: 3, alpha: hop != null ? 0.18 : 0.26, seed: e.id, phase: e.animT, sway: 0.8,
  });
  drawAgileSoldierArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    hop,
    stab: (e.data?.stabProgress as number | undefined) ?? null,
    dashing: e.data?.dashing ? true : false,
    phase: e.animT,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 24;
    const by = groundY - AGILE_ART.H * AGILE_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- Cobra (layered supplied sprite) ----------------
function drawCobra(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureCobraArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY + 1, COBRA_ART.W * COBRA_ART.PX * 0.5, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.5,
  });
  drawCobraArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    phase: e.animT,
    moving: e.data?.strikeAt == null,
    strike: (e.data?.strikeProgress as number | undefined) ?? null,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 22;
    const by = groundY - COBRA_ART.H * COBRA_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

/** Chunky pixel venom bubbles rising around Moses while the cobra's poison lasts. */
function drawPoisonBubbles(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number) {
  const until = (e.data?.poisonUntil as number | undefined) ?? 0;
  if (s.now >= until) return;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const PX = 3;
  const cols = ["#6ee07a", "#3faa54", "#a8f39a"];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 7; i++) {
    const t = (s.now * (0.7 + (i % 3) * 0.12) + i * 0.37) % 1;
    const bx = x + Math.round((((i * 7) % 5) - 2) * 5 + Math.sin(s.now * 2 + i) * 3);
    const by = groundY - 6 - Math.round(t * 42);
    const sz = (i % 3 === 0 ? 2 : 1) * PX;
    ctx.globalAlpha = 0.85 * (1 - t * 0.7);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(bx, by, sz, sz);
    if (i % 3 === 0) {
      ctx.fillStyle = "#eafff0";
      ctx.fillRect(bx, by, PX, PX);
    }
  }
  ctx.restore();
}

/** Small bubbles follow the poisoned NPC's actual sprite head, never its feet. */
function drawEnemyPoisonBubbles(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number) {
  if (Number(e.data?.poisonUntil ?? 0) <= s.now) return;
  const heights: Record<string, number> = {
    soldier: SOLDIER_ART.H * SOLDIER_ART.PX, archer: (ARCHER_ART.FOOT_Y - ARCHER_ART.TOP) * ARCHER_ART.PX,
    spearsoldier: SPEAR_SOLDIER_ART.H * SPEAR_SOLDIER_ART.PX,
    axesoldier: AXE_ART.H * AXE_ART.PX, shieldsoldier: SHIELD_ART.H * SHIELD_ART.PX,
    heavysoldier: HEAVY_ART.H * HEAVY_ART.PX, agilesoldier: AGILE_ART.H * AGILE_ART.PX,
    mage: MAGE_ART.H * MAGE_ART.PX, cobra: COBRA_ART.H * COBRA_ART.PX,
    wolf: WOLF_ART.H * WOLF_ART.PX, lion: LION_ART.H * LION_ART.PX,
    swordsoldier: swordArtHeight(Number(e.data?.tier ?? 1)), tridentsoldier: tridentArtHeight(Number(e.data?.tier ?? 1)),
  };
  const x = e.pos.x - camX, y = e.pos.y - camY - (heights[e.kind] ?? e.radius * 3) + 12;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 5; i++) {
    const t = (s.now * .8 + i * .23) % 1;
    const bx = Math.round(x + Math.sin(i * 2.4 + s.now) * (8 + i)), by = Math.round(y - t * 13);
    const size = i % 2 ? 3 : 4;
    ctx.globalAlpha = .8 * (1 - t * .5); ctx.fillStyle = '#58b56c';
    ctx.fillRect(bx + 1, by, size - 2, size); ctx.fillRect(bx, by + 1, size, size - 2);
    ctx.fillStyle = '#c1efb2'; ctx.fillRect(bx + 1, by + 1, 1, 1);
  }
  ctx.restore();
}


// ---------------- Egyptian archer (layered supplied sprite) ----------------
// ---------------- spear soldier (layered supplied sprite) ----------------
function drawSpearSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureSpearSoldierArt()) return false;
  const x = Math.round(e.pos.x - camX);
  // The supplied spear extends below the rear foot; lift the art slightly while
  // keeping its shadow on the actual ground line so neither reads as buried.
  const groundY = Math.round(e.pos.y - camY + 5);
  const shadowY = Math.round(e.pos.y - camY + 6);
  drawPixelShadow(ctx, x, shadowY, SPEAR_SOLDIER_ART.W * SPEAR_SOLDIER_ART.PX * 0.3, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  const throwP = (e.data?.shootProgress as number | undefined) ?? null;
  drawSpearSoldierArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 5.2,
    moving: throwP == null,
    throwP,
    holdingSpear: e.data?.spearInFlight == null,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 26;
    const by = groundY - SPEAR_SOLDIER_ART.H * SPEAR_SOLDIER_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- neutral camel (layered supplied sprite) ----------------
function drawCamel(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState): boolean {
  if (!ensureCamelArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 10);
  drawPixelShadow(ctx, x, groundY + 1, CAMEL_ART.W * CAMEL_ART.PX * 0.5, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.6,
  });
  const moving = !!e.data?.wanderWalk;
  drawCamelArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 4.4,
    moving,
    now: s.now,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 30;
    const by = groundY - CAMEL_ART.H * CAMEL_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- desert lion (layered supplied sprite) ----------------
function drawLion(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureLionArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const maul = (e.data?.maulProgress as number | undefined) ?? null;
  drawPixelShadow(ctx, x, groundY + 1, LION_ART.W * LION_ART.PX * 0.45, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  const moving = maul == null;
  drawLionArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 5.2,
    moving,
    maul,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 30;
    const by = groundY - LION_ART.H * LION_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- mounted spear knight (layered supplied sprite) ----------------
function drawSpearKnight(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureSpearKnightArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const charging = !!e.data?.charging;
  drawPixelShadow(ctx, x, groundY + 1, SPEAR_KNIGHT_ART.W * SPEAR_KNIGHT_ART.PX * 0.45, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  drawSpearKnightArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    // Driven by the ground covered (enemies.ts), so the hooves never slide.
    walkPhase: (e.data?.gaitPhase as number | undefined) ?? 0,
    moving: true,
    charging,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 32;
    const by = groundY - (SPEAR_KNIGHT_ART.FOOT_Y - 20) * SPEAR_KNIGHT_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- Egyptian sorcerer (layered supplied sprite) ----------------
function drawMage(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState): boolean {
  if (!ensureMageArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const castP = (e.data?.shootProgress as number | undefined) ?? null;
  drawPixelShadow(ctx, x, groundY + 1, MAGE_ART.W * MAGE_ART.PX * 0.42, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.7,
  });
  // The supplied sprite faces right, matching the standard enemy orientation.
  const flip: 1 | -1 = e.facing === -1 ? -1 : 1;
  const pose = { x, groundY, flip };
  const charge = castP != null ? Math.max(0, 1 - Math.abs(castP - 0.55) * 2) : 0;
  drawMageAura(ctx, x, groundY, s.now, e.id, charge);
  drawMageArt(ctx, {
    ...pose,
    // animT advances at six units/second. This Mage-only factor gives one
    // deliberate step cycle roughly every 1.3 seconds, matching his slow pace.
    walkPhase: e.animT * 0.8,
    // Walk cycle only while he is actually travelling; casting plants his feet.
    moving: castP == null && !!e.data?.mageMoving,
    castP,
    now: s.now,
  });
  const tip = mageStaffTip(pose);
  drawMageStaffLight(ctx, tip.x, tip.y, s.now, charge);
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 26;
    const by = groundY - MAGE_ART.H * MAGE_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ------------- Archer chariot (supplied sprite, always on the move) -------------
/** Recent wheel contact points (world px, ms) per chariot, for a short rut in the sand. */
const chariotTrails = new Map<number, { x: number; y: number; t: number }[]>();
const TRAIL_MS = 650;

/** A short, fading wheel track behind the archer chariot. Render-only. */
function drawChariotTrail(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const now = performance.now();
  const flip = e.facing === -1 ? -1 : 1;
  const wx = e.pos.x + (CHARIOT_WHEEL.X - CHARIOT_ART.CX) * CHARIOT_ART.PX * flip;
  const wy = e.pos.y + 8;
  let pts = chariotTrails.get(e.id);
  if (!pts) {
    pts = [];
    chariotTrails.set(e.id, pts);
    if (chariotTrails.size > 24) {
      for (const [id, p] of chariotTrails) if (!p.length || now - p[p.length - 1].t > 2000) chariotTrails.delete(id);
    }
  }
  const last = pts[pts.length - 1];
  if (!last || Math.hypot(wx - last.x, wy - last.y) > 3) pts.push({ x: wx, y: wy, t: now });
  else last.t = now;
  // A jump (teleport, respawn) starts a fresh track.
  if (last && Math.hypot(wx - last.x, wy - last.y) > 60) pts.splice(0, pts.length - 1);
  while (pts.length && now - pts[0].t > TRAIL_MS) pts.shift();
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < pts.length; i++) {
    const k = 1 - (now - pts[i].t) / TRAIL_MS;
    if (k <= 0) continue;
    const ax = pts[i - 1].x - camX, ay = pts[i - 1].y - camY, bx = pts[i].x - camX, by = pts[i].y - camY;
    // Dusty halo, then the darker rut itself.
    ctx.strokeStyle = `rgba(150,120,80,${(0.18 * k).toFixed(3)})`;
    ctx.lineWidth = 3 + 3 * k;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = `rgba(80,60,38,${(0.32 * k).toFixed(3)})`;
    ctx.lineWidth = 1 + 1.5 * k;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  ctx.restore();
}

function drawChariotArcher(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureChariotArt()) return false;
  drawChariotTrail(ctx, e, camX, camY);
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY + 1, CHARIOT_ART.W * CHARIOT_ART.PX * 0.45, {
    px: 3, alpha: 0.26, seed: e.id, phase: e.animT, sway: 0.5,
  });
  drawChariotArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    phase: ((e.data?.travel as number | undefined) ?? 0) * CHARIOT_PHASE_PER_PX + e.id,
    wheelAngle: (e.data?.wheelAngle as number | undefined) ?? 0,
    shoot: (e.data?.shootProgress as number | undefined) ?? null,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 44;
    const by = groundY - (CHARIOT_ART.FOOT_Y - 10) * CHARIOT_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ------------- Sword and trident soldiers (layered supplied sprites, ranks I-III) -------------
/** Colours of a sword cut by rank: steel, cold blue, gold. */
const CUT_COLORS = [
  ["255,255,255", "214,224,236"],
  ["236,246,255", "120,180,255"],
  ["255,250,225", "250,196,80"],
] as const;

/**
 * Smooth crescent of a sword cut: a tapered arc (thick in the middle, sharp at
 * both ends) with a soft halo, painted with anti-aliasing so it matches the
 * game's painted sprites instead of blocky pixels. `k` 0..1 sweeps it open.
 */
function drawCutCrescent(ctx: CanvasRenderingContext2D, r: number, width: number, k: number, alpha: number, tier: number) {
  const a0 = -1.35, a1 = a0 + 2.5 * Math.min(1, k);
  const [core, glow] = CUT_COLORS[Math.max(0, Math.min(2, tier - 1))];
  const shape = (w: number) => {
    ctx.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    for (let i = n; i >= 0; i--) {
      const u = i / n, a = a0 + (a1 - a0) * u;
      const rr = r - w * Math.sin(Math.PI * u) ** 0.8;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = `rgba(${glow},${(alpha * 0.35).toFixed(3)})`;
  shape(width * 2.2);
  ctx.fillStyle = `rgba(${glow},${(alpha * 0.75).toFixed(3)})`;
  shape(width * 1.3);
  ctx.fillStyle = `rgba(${core},${alpha.toFixed(3)})`;
  shape(width * 0.6);
}

/** Sweep of the blade during each sword slash. */
function drawSlashTrail(ctx: CanvasRenderingContext2D, x: number, y: number, flip: 1 | -1, p: number, up: boolean, tier: number) {
  if (p < 0.32 || p > 0.72) return;
  const k = (p - 0.32) / 0.23;
  const fade = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.17;
  ctx.save();
  ctx.translate(x, y);
  if (flip === -1) ctx.scale(-1, 1);
  if (up) ctx.scale(1, -1);
  drawCutCrescent(ctx, 27, 5, k, 0.7 * fade, tier);
  ctx.restore();
}

/** The cut a sword soldier leaves on Moses when a slash connects. */
function drawSwordCut(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.32;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const dx = (e.data?.dirX as number) ?? 1, dy = (e.data?.dirY as number) ?? 0;
  ctx.save();
  ctx.translate(e.pos.x - camX, e.pos.y - camY);
  ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
  if ((e.data?.flip as number) === -1) ctx.scale(-1, 1);
  ctx.translate(-16, 0);
  drawCutCrescent(ctx, 18 + t * 4, 4.5, Math.min(1, t * 4), Math.min(1, life * 1.6), Number(e.data?.tier ?? 1));
  ctx.restore();
}

function drawHpBarAt(ctx: CanvasRenderingContext2D, e: Entity, x: number, by: number, bw: number) {
  if (!(e.hp < e.maxHp || isAllyFoe(e))) return;
  ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
  ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
  ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
}

function drawSwordSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureSwordArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const tier = Number(e.data?.tier ?? 1);
  const flip: 1 | -1 = e.facing === -1 ? -1 : 1;
  const swing = (e.data?.slashProgress as number | undefined) ?? null;
  drawPixelShadow(ctx, x, groundY - 2, 26, { px: 3, alpha: 0.28, seed: e.id, phase: e.animT, sway: 0.6 });
  drawSwordSoldierArt(ctx, { x, groundY, flip, walkPhase: e.animT * 5.2, moving: swing == null && e.data?.stepping !== 0, swing, tier });
  if (swing != null) {
    const { i, p } = swordSlashAt(swing, tier);
    const k = tier >= 3 ? 1.12 : 1;
    const lunge = tier >= 3 && i === 2 ? Math.sin(Math.PI * p) * SWORD_LUNGE_PX * k : 0;
    // Centred a little ahead of the elbow, where the blade sweeps.
    drawSlashTrail(ctx, x + flip * ((SWORD_ELBOW_SCREEN.x + 15) * k + lunge), groundY - SWORD_ELBOW_SCREEN.y * k, flip, p, i % 2 === 1, tier);
  }
  drawHpBarAt(ctx, e, x, groundY - swordArtHeight(tier) + 4, tier >= 3 ? 30 : 26);
  return true;
}

function drawTridentSoldier(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureTridentArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  const tier = Number(e.data?.tier ?? 1);
  const flip: 1 | -1 = e.facing === -1 ? -1 : 1;
  const thrust = (e.data?.thrustProgress as number | undefined) ?? null;
  drawPixelShadow(ctx, x, groundY - 2, TRIDENT_ART.W * TRIDENT_ART.PX * 0.4, { px: 3, alpha: 0.28, seed: e.id, phase: e.animT, sway: 0.6 });
  drawTridentSoldierArt(ctx, { x, groundY, flip, walkPhase: e.animT * 4.4, moving: thrust == null && e.data?.stepping !== 0, thrust, tier });
  drawHpBarAt(ctx, e, x, groundY - tridentArtHeight(tier) + 4, tier >= 3 ? 30 : 26);
  return true;
}

function drawArcher(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {


  if (!ensureArcherArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 8);
  drawPixelShadow(ctx, x, groundY + 1, 22, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.8,
  });
  const shoot = (e.data?.shootProgress as number | undefined) ?? null;
  drawArcherArt(ctx, {
    x, groundY,
    flip: e.facing === -1 ? -1 : 1,
    walkPhase: e.animT * 5.2,
    moving: shoot == null,
    shoot,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 26;
    const by = groundY - (ARCHER_ART.FOOT_Y - ARCHER_ART.TOP) * ARCHER_ART.PX - 6;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// ---------------- desert dog (layered supplied sprite) ----------------
function drawDog(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  if (!ensureDogArt()) return false;
  const x = Math.round(e.pos.x - camX);
  const groundY = Math.round(e.pos.y - camY + 7);
  // The supplied sprite faces right; animal facing is stored inverted.
  const flip: 1 | -1 = e.facing === -1 ? 1 : -1;
  drawPixelShadow(ctx, x, groundY + 1, DOG_ART.W * DOG_ART.PX * 0.66, {
    px: 3, alpha: 0.24, seed: e.id, phase: e.animT, sway: 0.7,
  });
  drawDogArt(ctx, {
    x, groundY, flip,
    walkPhase: e.animT * 7,
    moving: true,
    pounce: (e.data?.pounceProgress as number | undefined) ?? null,
  });
  if (e.hp < e.maxHp || isAllyFoe(e)) {
    const bw = 24;
    const by = groundY - DOG_ART.H * DOG_ART.PX - 5;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 3);
    ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 3);
  }
  return true;
}

// A few small pixel-art blood drops flicked off Moses at the moment of impact.
// Staff impact blood — five small pixel-art variations, picked at random per
// hit so no two staff connections look alike.
function drawStaffBlood(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.4;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const variant = ((e.data?.variant as number) ?? 0) % 5;
  const seed = ((e.data?.seed as number) ?? e.id) % 101;
  const dir = ((e.data?.dirX as number) ?? 1) >= 0 ? 1 : -1;
  const dark = "#8f0d15";
  const mid = "#c9161d";
  const bright = "#ee3a34";
  const rnd = (i: number) => (((seed + 1) * (i * 37 + 11)) % 100) / 100;

  ctx.save();
  ctx.globalAlpha = Math.min(1, life * 1.7);
  const drop = (px: number, py: number, size: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(px), Math.round(py), size, size);
  };

  if (variant === 0) {
    // a few pixels scattering straight up
    for (let i = 0; i < 5; i++) {
      const r = rnd(i);
      drop(cx + (r - 0.5) * 14, cy - (14 + r * 16) * t + 60 * t * t, i % 2 ? 2 : 3, i % 2 ? mid : bright);
    }
  } else if (variant === 1) {
    // droplets flicking diagonally along the swing direction
    for (let i = 0; i < 5; i++) {
      const r = rnd(i);
      drop(cx + dir * (6 + r * 26) * t, cy - (10 + r * 14) * t + 70 * t * t, 2, i % 2 ? mid : dark);
    }
  } else if (variant === 2) {
    // short radial burst
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rnd(i);
      const d = (8 + rnd(i + 3) * 12) * (0.4 + t);
      drop(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 2, i % 3 ? mid : bright);
    }
  } else if (variant === 3) {
    // two fat droplets trailed by small pixels
    drop(cx + dir * 5 + dir * 16 * t, cy - 12 * t + 55 * t * t, 4, dark);
    drop(cx - dir * 3 + dir * 9 * t, cy - 16 * t + 60 * t * t, 3, mid);
    for (let i = 0; i < 3; i++) {
      const r = rnd(i);
      drop(cx + dir * (r * 18) * t, cy - (6 + r * 8) * t + 50 * t * t, 2, bright);
    }
  } else {
    // sideways spray hugging the ground
    for (let i = 0; i < 6; i++) {
      const r = rnd(i);
      drop(cx + dir * (10 + r * 30) * t, cy - 4 * t + (r * 10) * t + 24 * t * t, i % 2 ? 2 : 3, i % 2 ? dark : mid);
    }
  }
  // brief contact fleck at the hit point itself
  ctx.globalAlpha = Math.min(1, life * 1.2);
  drop(cx - 1, cy - 1, 3, bright);
  ctx.restore();
}

function drawBloodHit(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.45;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const seed = ((e.data?.seed as number) ?? e.id) % 97;
  ctx.save();
  ctx.globalAlpha = Math.min(1, life * 1.8);
  for (let i = 0; i < 6; i++) {
    const r = ((seed * (i + 3) * 7) % 100) / 100;
    const dir = r < 0.5 ? -1 : 1;
    const vx = dir * (14 + r * 30);
    const vy = -26 - r * 24;
    const px = Math.round(cx + vx * t);
    const py = Math.round(cy + vy * t + 150 * t * t);
    const s = i % 3 === 0 ? 3 : 2;
    ctx.fillStyle = i % 2 === 0 ? "#b3121b" : "#e8262b";
    ctx.fillRect(px, py, s, s);
  }
  // tight splash at the contact point
  ctx.fillStyle = "#c9161d";
  ctx.globalAlpha = Math.min(1, life * 1.2);
  ctx.fillRect(cx - 3, cy - 1, 6, 2);
  ctx.fillRect(cx - 1, cy - 3, 2, 6);
  ctx.restore();
}

/** Compact red-staff magic smoke at the exact projectile contact point. */
function drawMageImpact(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.34;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const seed = (e.data?.seed as number) ?? e.id;
  const colors = ["#591124", "#bd2730", "#d79a3b", "#fff0b8"];
  const rnd = (i: number) => {
    const v = Math.sin((seed + i * 31.7) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.min(0.9, life * 1.7);
  for (let i = 0; i < 14; i++) {
    const a = rnd(i) * Math.PI * 2;
    const distance = (10 + rnd(i + 20) * 36) * t;
    const rise = (8 + rnd(i + 40) * 24) * t;
    const size = i % 4 === 0 ? 8 : 6;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(
      Math.round(cx + Math.cos(a) * distance - size / 2),
      Math.round(cy + Math.sin(a) * distance * 0.55 - rise - size / 2),
      size, size,
    );
  }
  if (t < 0.3) {
    ctx.fillStyle = "#fff0b8";
    ctx.fillRect(cx - 8, cy - 4, 16, 8);
    ctx.fillRect(cx - 4, cy - 8, 8, 16);
  }
  ctx.restore();
}

/** Small monochrome desert dust puff used at Agile Soldier takeoff and landing. */
function drawAgileDust(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.28;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY + 7);
  const seed = (e.data?.seed as number) ?? e.id;
  const rnd = (i: number) => {
    const v = Math.sin((seed + i * 17.9) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.min(0.32, life * 0.55);
  ctx.fillStyle = "#756255";
  for (let i = 0; i < 7; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = cx + side * (8 + rnd(i) * 48) * t;
    const y = cy - (4 + rnd(i + 10) * 18) * t;
    const size = i % 3 === 0 ? 6 : 4;
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
  ctx.restore();
}

/** Fast diagonal pixel cut at Moses during the Agile Soldier's special pass. */
// ---------------- White Leprosy visuals ----------------
let leprosyBuf: HTMLCanvasElement | null = null;
let leprosyBufCtx: CanvasRenderingContext2D | null = null;

/** Returns an offscreen context matching the main canvas size and transform. */
function beginLeprosyLayer(main: CanvasRenderingContext2D): CanvasRenderingContext2D {
  const cw = main.canvas.width, ch = main.canvas.height;
  if (!leprosyBuf) {
    leprosyBuf = document.createElement("canvas");
    leprosyBufCtx = leprosyBuf.getContext("2d");
  }
  if (leprosyBuf.width !== cw || leprosyBuf.height !== ch) { leprosyBuf.width = cw; leprosyBuf.height = ch; }
  const b = leprosyBufCtx!;
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalAlpha = 1;
  b.globalCompositeOperation = "source-over";
  b.clearRect(0, 0, cw, ch);
  b.setTransform(main.getTransform());
  b.imageSmoothingEnabled = false;
  return b;
}

let tintBuf: HTMLCanvasElement | null = null;
let tintBufCtx: CanvasRenderingContext2D | null = null;
const tintRect = { x: 0, y: 0, w: 0, h: 0 };

/** Box (device pixels) that holds one enemy's whole drawing, hop included. */
function enemyDeviceRect(main: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const box = ENEMY_ART_BOX[e.kind]?.();
  const half = (box ? box.W * box.PX : e.radius * 3) * .6 + 30;
  const tall = (box ? box.H * box.PX : e.radius * 4) + 50;
  const m = main.getTransform();
  const sx = e.pos.x - camX, sy = e.pos.y - camY;
  return {
    x0: Math.floor(m.a * (sx - half) + m.e), x1: Math.ceil(m.a * (sx + half) + m.e),
    y0: Math.floor(m.d * (sy - tall) + m.f), y1: Math.ceil(m.d * (sy + 30) + m.f),
    ox: m.a * sx + m.e, oy: m.d * sy + m.f, m,
  };
}

/** Starts drawing one enemy into an offscreen copy, limited to a box around it
 *  so the later tint only touches that small area. Everything stays on the GPU:
 *  never read this buffer back into another canvas (that stalls every frame). */
function beginTintLayer(main: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): CanvasRenderingContext2D {
  const cw = main.canvas.width, ch = main.canvas.height;
  if (!tintBuf) { tintBuf = document.createElement("canvas"); tintBufCtx = tintBuf.getContext("2d"); }
  if (tintBuf.width !== cw || tintBuf.height !== ch) { tintBuf.width = cw; tintBuf.height = ch; }
  const rr = enemyDeviceRect(main, e, camX, camY), m = rr.m;
  const x0 = Math.max(0, rr.x0), x1 = Math.min(cw, rr.x1), y0 = Math.max(0, rr.y0), y1 = Math.min(ch, rr.y1);
  tintRect.x = x0; tintRect.y = y0; tintRect.w = Math.max(1, x1 - x0); tintRect.h = Math.max(1, y1 - y0);
  const b = tintBufCtx!;
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalAlpha = 1;
  b.globalCompositeOperation = "source-over";
  b.clearRect(tintRect.x, tintRect.y, tintRect.w, tintRect.h);
  b.save();
  b.beginPath(); b.rect(tintRect.x, tintRect.y, tintRect.w, tintRect.h); b.clip();
  b.setTransform(m);
  b.imageSmoothingEnabled = false;
  return b;
}

/** Tints the buffered enemy (only its own pixels) and puts it on screen. */
function endTintLayer(main: CanvasRenderingContext2D, color: string, alpha: number, dyingU?: number) {
  const b = tintBufCtx!;
  b.restore();
  const r = tintRect;
  if (alpha > 0) {
    b.save();
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = "source-atop";
    b.globalAlpha = alpha;
    b.fillStyle = color;
    b.fillRect(r.x, r.y, r.w, r.h);
    b.restore();
  }
  main.save();
  main.setTransform(1, 0, 0, 1, 0, 0);
  if (dyingU != null) main.globalAlpha *= (1 - Math.max(0, Math.min(1, dyingU))) ** 1.4;
  main.drawImage(tintBuf!, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
  main.restore();
}

/** Stone Staff statues: each petrified foe is painted once, grey, into its own
 *  small canvas (its pose is frozen), then only stamped every frame. */
type Statue = { c: HTMLCanvasElement; g: CanvasRenderingContext2D; at: number; dx: number; dy: number; scale: number; done: boolean };
const statues = new Map<number, Statue>();
let paintingStatue: Statue | null = null;

function beginStatue(main: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): CanvasRenderingContext2D {
  const r = enemyDeviceRect(main, e, camX, camY), m = r.m;
  const c = document.createElement("canvas");
  c.width = Math.max(1, r.x1 - r.x0); c.height = Math.max(1, r.y1 - r.y0);
  const g = c.getContext("2d")!;
  g.setTransform(m.a, 0, 0, m.d, m.e - r.x0, m.f - r.y0);
  g.imageSmoothingEnabled = false;
  paintingStatue = { c, g, at: Number(e.data?.stoneAt ?? 0), dx: r.x0 - r.ox, dy: r.y0 - r.oy, scale: m.a, done: false };
  statues.set(e.id, paintingStatue);
  return g;
}

function endStatue(e: Entity) {
  const st = paintingStatue;
  paintingStatue = null;
  if (!st || statues.get(e.id) !== st) return;
  const g = st.g;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = .74; g.fillStyle = "#8a847a"; g.fillRect(0, 0, st.c.width, st.c.height);
  st.done = true;
}

function drawStatue(main: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, alpha: number): boolean {
  const st = statues.get(e.id);
  const m = main.getTransform();
  if (!st || !st.done || st.at !== Number(e.data?.stoneAt ?? 0) || Math.abs(st.scale - m.a) > 1e-6) return false;
  main.save();
  main.setTransform(1, 0, 0, 1, 0, 0);
  main.globalAlpha *= alpha;
  main.drawImage(st.c, Math.round(m.a * (e.pos.x - camX) + m.e + st.dx), Math.round(m.d * (e.pos.y - camY) + m.f + st.dy));
  main.restore();
  return true;
}

/** Blanches the buffered enemy toward white, composites it, adds pale motes. */
function endLeprosyLayer(main: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState) {
  const b = leprosyBufCtx!;
  const start = (e.data?.leprosyStart as number) ?? s.now;
  // Ramps in quickly so the blanching reads as the moment of the hit.
  const k = Math.min(1, (s.now - start) / 0.35);
  b.save();
  b.setTransform(1, 0, 0, 1, 0, 0);
  b.globalCompositeOperation = "source-atop";
  b.globalAlpha = 0.62 * k;
  b.fillStyle = "#f4f1ea";
  b.fillRect(0, 0, leprosyBuf!.width, leprosyBuf!.height);
  b.restore();
  main.save();
  main.setTransform(1, 0, 0, 1, 0, 0);
  main.drawImage(leprosyBuf!, 0, 0);
  main.restore();
  // Subtle pale pixel motes drifting up from the afflicted body.
  const x = e.pos.x - camX;
  const y = e.pos.y - camY;
  main.save();
  for (let i = 0; i < 6; i++) {
    const cycle = (s.now * 0.8 + i / 6) % 1;
    const ox = Math.sin(e.id * 7.3 + i * 2.1) * (e.radius + 4);
    const px = Math.round((x + ox + Math.sin(cycle * 6 + i) * 3) / 2) * 2;
    const py = Math.round((y - 10 - cycle * 34) / 2) * 2;
    main.globalAlpha = (1 - cycle) * 0.8 * k;
    main.fillStyle = i % 2 ? "#ffffff" : "#d9d4c8";
    main.fillRect(px, py, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
  }
  main.restore();
}

/** Short pale streak linking Moses' hand to the stricken enemy. */
function drawLeprosyBeam(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.45;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const sx = e.pos.x - camX, sy = e.pos.y - camY - 26;
  const tx = (e.data!.tx as number) - camX, ty = (e.data!.ty as number) - camY - 20;
  const dist = Math.hypot(tx - sx, ty - sy) || 1;
  const steps = Math.max(4, Math.floor(dist / 6));
  const P = 3;
  ctx.save();
  // A travelling head followed by a fading trail of pale pixels.
  const head = Math.min(1, t * 2.6);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    if (f > head) break;
    const fade = Math.max(0, 1 - (head - f) * 2.2) * life;
    if (fade <= 0) continue;
    const wob = Math.sin(f * 18 + (e.data!.seed as number)) * 3;
    const nx = -(ty - sy) / dist, ny = (tx - sx) / dist;
    const x = sx + (tx - sx) * f + nx * wob;
    const y = sy + (ty - sy) * f + ny * wob;
    ctx.globalAlpha = fade;
    ctx.fillStyle = i % 3 === 0 ? "#d9d4c8" : "#ffffff";
    ctx.fillRect(Math.round(x / P) * P, Math.round(y / P) * P, P, P);
  }
  // Pale burst on arrival.
  if (head >= 1) {
    const k = Math.min(1, (t - 1 / 2.6) / (1 - 1 / 2.6));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (e.data!.seed as number);
      const r = 6 + k * 18;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.fillStyle = i % 2 ? "#ffffff" : "#e6e1d6";
      ctx.fillRect(Math.round((tx + Math.cos(a) * r) / P) * P, Math.round((ty + Math.sin(a) * r * 0.7) / P) * P, P, P);
    }
  }
  ctx.restore();
}

/** Moses' hand glowing white while White Leprosy activates. */
function drawMosesLeprosyHand(ctx: CanvasRenderingContext2D, x: number, groundY: number, flip: 1 | -1, s: GameState) {
  const until = s.leprosyGlowUntil ?? 0;
  if (s.now >= until) return;
  const start = s.leprosyGlowStart ?? s.now;
  const k = Math.max(0, Math.min(1, (s.now - start) / Math.max(0.01, until - start)));
  const g = mosesGrip(x, groundY, flip);
  const hx = Math.round(g.x), hy = Math.round(g.y);
  const fade = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
  const P = 2;
  ctx.save();
  // Soft pixel halo (stepped squares, no smooth gradient).
  ctx.globalAlpha = 0.35 * fade;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(hx - 5 * P, hy - 3 * P, 10 * P, 6 * P);
  ctx.fillRect(hx - 3 * P, hy - 5 * P, 6 * P, 10 * P);
  // Bright white hand.
  ctx.globalAlpha = 0.95 * fade;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(hx - 2 * P, hy - 2 * P, 4 * P, 4 * P);
  ctx.fillStyle = "#eae6dc";
  ctx.fillRect(hx - 2 * P, hy + P, 4 * P, P);
  // Rising sparkles around the hand.
  for (let i = 0; i < 7; i++) {
    const cyc = (k * 1.6 + i / 7) % 1;
    const a = i * 2.39;
    const px = hx + Math.cos(a) * (6 + cyc * 8);
    const py = hy + Math.sin(a) * 5 - cyc * 14;
    ctx.globalAlpha = (1 - cyc) * fade;
    ctx.fillStyle = i % 2 ? "#ffffff" : "#f2efe6";
    ctx.fillRect(Math.round(px / P) * P, Math.round(py / P) * P, P, P);
  }
  ctx.restore();
}

/**
 * Sorcerer staff launch burst: irregular pixel shards and energy fragments
 * explode from the staff jewel, strongest along the shot so the burst visually
 * connects to the magic ball. Staff-jewel palette only.
 */
function drawMageCastBurst(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.36;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const dx = (e.data?.dirX as number) ?? 1;
  const dy = (e.data?.dirY as number) ?? 0;
  const base = Math.atan2(dy, dx);
  const seed = (e.data?.seed as number) ?? e.id;
  const rnd = (n: number) => { const v = Math.sin((seed + n) * 91.7) * 43758.5453; return v - Math.floor(v); };
  const P = 3;
  const snap = (v: number) => Math.round(v / P) * P;
  const colors = [MAGE_LIGHT.core, MAGE_LIGHT.mid, MAGE_LIGHT.outer, MAGE_LIGHT.ember, MAGE_LIGHT.deep];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Bright irregular core flash at the jewel, collapsing quickly.
  const core = Math.max(0, 1 - t * 2.2);
  if (core > 0) {
    ctx.globalAlpha = core;
    const r = 4 + Math.round((1 - core) * 4);
    ctx.fillStyle = MAGE_LIGHT.outer;
    ctx.fillRect(snap(cx - r * P / 2) - P, snap(cy - P), r * P + 2 * P, 3 * P);
    ctx.fillRect(snap(cx - P), snap(cy - r * P / 2) - P, 3 * P, r * P + 2 * P);
    ctx.fillStyle = MAGE_LIGHT.mid;
    ctx.fillRect(snap(cx - 2 * P), snap(cy - 2 * P), 4 * P, 4 * P);
    ctx.fillStyle = MAGE_LIGHT.core;
    ctx.fillRect(snap(cx - P), snap(cy - P), 2 * P, 2 * P);
  }
  // Radiating energy fragments: half thrown along the shot, half all around.
  for (let i = 0; i < 26; i++) {
    const forward = i < 13;
    const a = forward ? base + (rnd(i) - 0.5) * 1.1 : rnd(i + 30) * Math.PI * 2;
    const reach = (forward ? 46 : 30) * (0.5 + rnd(i + 60) * 0.7);
    const ease = 1 - (1 - t) * (1 - t);
    const x = cx + Math.cos(a) * reach * ease;
    const y = cy + Math.sin(a) * reach * ease - (forward ? 0 : t * 6);
    ctx.globalAlpha = Math.min(1, life * 1.6) * (0.65 + rnd(i + 90) * 0.35);
    ctx.fillStyle = colors[(i + Math.floor(t * 4)) % colors.length];
    const s = i % 5 === 0 ? 2 * P : P;
    ctx.fillRect(snap(x), snap(y), s, s);
    // Short pixel trail behind each forward fragment.
    if (forward && i % 2 === 0) {
      ctx.globalAlpha *= 0.6;
      ctx.fillStyle = MAGE_LIGHT.outer;
      ctx.fillRect(snap(x - Math.cos(a) * 6), snap(y - Math.sin(a) * 6), P, P);
      ctx.fillStyle = MAGE_LIGHT.deep;
      ctx.fillRect(snap(x - Math.cos(a) * 12), snap(y - Math.sin(a) * 12), P, P);
    }
  }
  // Energy streak along the launch line, leading into the ball.
  ctx.globalAlpha = Math.max(0, 1 - t * 1.6);
  for (let k = 0; k < 7; k++) {
    const dist = 6 + k * 6 + t * 18;
    ctx.fillStyle = k % 2 ? MAGE_LIGHT.mid : MAGE_LIGHT.core;
    ctx.fillRect(snap(cx + dx * dist), snap(cy + dy * dist), P, P);
  }
  ctx.restore();
}

function drawAgileSlash(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.24;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const dx = (e.data?.dirX as number) ?? 1;
  const dy = (e.data?.dirY as number) ?? 0;
  const angle = Math.atan2(dy, dx) - 0.75;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.min(1, life * 1.8);
  const length = 30 + t * 14;
  ctx.fillStyle = "#fff0c8";
  ctx.fillRect(-length / 2, -2, length, 4);
  ctx.fillStyle = "#c7a56a";
  ctx.fillRect(-length / 2 + 5, 3, length - 10, 2);
  ctx.fillRect(-length / 2 - 5, -1, 4, 2);
  ctx.fillRect(length / 2 + 2, -1, 4, 2);
  ctx.restore();
}

/** Large, clean pixel axe cut shown only on a Heavy Soldier's confirmed hit. */
function drawHeavySlash(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.3;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const dx = (e.data?.dirX as number) ?? 1;
  const dy = (e.data?.dirY as number) ?? 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(dy, dx) - 0.82);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.min(0.95, life * 1.8);
  const length = 58 + t * 20;
  ctx.fillStyle = "#591124";
  ctx.fillRect(-length / 2, -5, length, 10);
  ctx.fillRect(-length / 2 - 8, -2, 6, 4);
  ctx.fillRect(length / 2 + 2, -2, 8, 4);
  ctx.fillStyle = "#a12b2b";
  ctx.fillRect(-length / 2 + 5, -3, length - 10, 5);
  ctx.fillStyle = "#e05a48";
  ctx.fillRect(-length / 2 + 13, -2, length - 26, 2);
  ctx.restore();
}

/** Six compact, deterministic dust/smoke variations drawn without DOM work. */
function drawDeathPuff(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.48;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life, ease = 1 - (1 - t) ** 2;
  const cx = e.pos.x - camX;
  const gy = e.pos.y - camY + 8;
  const seed = (e.data?.seed as number) ?? e.id;
  const scale = (e.data?.scale as number) ?? 1;
  const kind = e.data?.kind as string | undefined;
  const box = kind ? ENEMY_ART_BOX[kind]?.() : undefined;
  // A foe's puff covers its body; a bare puff (projectiles) stays small.
  const bodyH = kind ? Math.min(90, box ? box.H * box.PX : 50) : 14 * scale;
  const bodyW = kind ? Math.min(70, box ? box.W * box.PX * .55 : 30) : 14 * scale;
  const tint = e.data?.tint as string | undefined;
  const stone = !!e.data?.stone || !!tint;
  const cols = tint ? [shade(tint, .3), shade(tint, -.2), shade(tint, -.45)] : stone ? ["#c4bfb5", "#9a948a", "#746e65"] : ["#eadfca", "#c9b89b", "#9d8c76"];
  const rnd = (i: number) => { const v = Math.sin((seed + i * 43.17) * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const n = kind ? 16 : 7;
  ctx.save();
  // Soft dust clouds billowing out of the body and rising.
  for (let i = 0; i < n; i++) {
    const r1 = rnd(i), r2 = rnd(i + 31), r3 = rnd(i + 67), r4 = rnd(i + 89);
    const x = cx + (r1 - .5) * bodyW + (r1 - .5) * bodyW * .7 * ease;
    const y = gy - 4 - r2 * bodyH * .85 - (8 + 22 * r3) * ease;
    const rr = (kind ? 6 + 7 * r4 : (2.5 + 3 * r4) * scale) * (.55 + .85 * ease);
    ctx.globalAlpha = .55 * Math.min(1, t / .08) * (1 - t) ** 1.3;
    ctx.fillStyle = cols[i % 3];
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha *= .6; ctx.fillStyle = "#fffaf0";
    ctx.beginPath(); ctx.arc(x - rr * .3, y - rr * .3, rr * .4, 0, Math.PI * 2); ctx.fill();
  }
  // A statue breaks into falling grey chips.
  if (stone) {
    ctx.globalAlpha = Math.min(1, (1 - t) * 1.6);
    for (let i = 0; i < 12; i++) {
      const r1 = rnd(i + 120), r2 = rnd(i + 150), r3 = rnd(i + 170);
      const x = cx + (r1 - .5) * bodyW * (1 + 1.2 * t);
      const y0 = gy - r2 * bodyH * .9, y = Math.min(gy + 2, y0 + 140 * t * t + (r3 - .7) * 30 * t);
      const sz = 2 + Math.round(r3 * 3);
      ctx.fillStyle = cols[(i + 1) % 3];
      ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
    }
  }
  ctx.restore();
}

// Short, punchy pixel-art contact burst — purely visual feedback.

function drawHitSpark(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.22;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  if (life <= 0) return;
  const t = 1 - life;
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const seed = (e.data?.seed as number) ?? e.id;
  // punch impacts use a deliberately small, tight burst
  const k = e.data?.small ? 0.55 : 1;
  const u = (n: number) => Math.round(n * k) || (n > 0 ? 1 : 0);
  ctx.save();
  ctx.globalAlpha = Math.min(1, life * 1.6);
  // core flash: chunky stepped cross
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(cx - u(9), cy - u(3), u(18), u(6));
  ctx.fillRect(cx - u(3), cy - u(9), u(6), u(18));
  ctx.fillStyle = "#ff8a2b";
  ctx.fillRect(cx - u(12), cy - u(3), u(3), u(6));
  ctx.fillRect(cx + u(9), cy - u(3), u(3), u(6));
  ctx.fillRect(cx - u(3), cy - u(12), u(6), u(3));
  ctx.fillRect(cx - u(3), cy + u(9), u(6), u(3));
  // radiating pixel shards
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + ((seed % 7) * 0.21);
    const r = (10 + t * 22) * k;
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r * 0.8);
    ctx.fillStyle = i % 2 === 0 ? "#e04a2b" : "#ffb347";
    ctx.fillRect(px - u(2), py - u(2), u(4), u(4));
  }
  ctx.restore();
}



// ---------------- procedural enemy renderers ----------------
// All humanoid enemies are drawn at "Moses pixel density" (3 screen-pixels
// per art-pixel), on a shared 16-wide grid whose origin is at the character's
// feet-center. This keeps size, palette and shading consistent with Moses.
const PX = 3;

function drawProceduralEnemy(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number): boolean {
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const flip = e.facing === -1 ? -1 : 1;
  const t = e.animT;
  const now = performance.now() / 1000;

  // 2-step walk cycle; pauses when standing still isn't tracked here, so we
  // just always bob a hair.
  const walk = Math.sin(t * 1.2) > 0 ? 1 : 0;

  // Draws a rect on the shared "art-pixel" grid. dx/dy are in art-pixels,
  // measured from the character's feet-center. Flip mirrors horizontally.
  const p = (dx: number, dy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    const rx = flip === 1 ? x + dx * PX : x - (dx + w) * PX;
    ctx.fillRect(rx, y + dy * PX, w * PX, h * PX);
  };

  const shadow = (r: number) => {
    drawPixelShadow(ctx, x, y + 7, r * 2, { px: PX, alpha: 0.26, seed: e.id, phase: t, sway: 0.8 });
  };

  const hpBar = () => {
    if (e.hp < e.maxHp || isAllyFoe(e)) {
      const bw = 26;
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(x - bw / 2 - 1, y - 20 * PX - 1, bw + 2, 5);
      ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, y - 20 * PX, bw, 3);
      ctx.fillStyle = isAllyFoe(e) ? "#4ec24e" : "#e05a48"; ctx.fillRect(x - bw / 2, y - 20 * PX, bw * Math.max(0, e.hp / e.maxHp), 3);
    }
  };


  // ---------- Mounted knight (Egyptian officer on horse) ----------
  if (e.kind === "knight") {
    shadow(20);
    const windup = now < ((e.data?.windupUntil as number) ?? 0);
    // horse body
    p(-9, -9, 18, 5, "#d8b98a");
    p(-9, -6, 18, 2, "#a17048");
    p(-9, -9, 18, 1, "#f4e2c1");
    // horse legs — 2-step canter
    if (walk) {
      p(-8, -4, 2, 4, "#c99a6c"); p(-3, -4, 2, 4, "#c99a6c");
      p(3, -4, 2, 4, "#c99a6c"); p(7, -4, 2, 4, "#c99a6c");
    } else {
      p(-7, -4, 2, 4, "#c99a6c"); p(-2, -4, 2, 4, "#c99a6c");
      p(2, -4, 2, 4, "#c99a6c"); p(6, -4, 2, 4, "#c99a6c");
    }
    p(-8, 0, 2, 1, "#2b1d14"); p(-3, 0, 2, 1, "#2b1d14");
    p(3, 0, 2, 1, "#2b1d14"); p(7, 0, 2, 1, "#2b1d14");
    // horse head + neck
    p(7, -13, 4, 3, "#d8b98a");
    p(9, -16, 4, 4, "#d8b98a");
    p(9, -16, 4, 1, "#f4e2c1");
    // mane
    p(5, -12, 2, 3, "#7a4a2b");
    p(3, -11, 2, 2, "#7a4a2b");
    p(11, -17, 1, 2, "#7a4a2b");
    // eye
    p(11, -15, 1, 1, "#2b1d14");
    // reins
    ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + flip * 11 * PX, y - 14 * PX);
    ctx.lineTo(x - flip * 2 * PX, y - 17 * PX); ctx.stroke();
    // rider torso — royal red cloak
    p(-3, -16, 6, 5, "#a12b2b");
    p(-3, -16, 6, 1, "#e05a48");
    p(-3, -12, 6, 1, "#5a1a1a");
    // gold shoulder strap
    p(-3, -15, 6, 1, "#e6c261");
    // rider head
    p(-2, -20, 4, 3, "#c99a6c");
    p(-1, -19, 1, 1, "#2b1d14"); p(1, -19, 1, 1, "#2b1d14");
    // bronze helm with gold trim
    p(-3, -23, 6, 3, "#b98550");
    p(-3, -23, 6, 1, "#e6c261");
    p(-1, -25, 2, 2, "#3060c0"); // blue crest
    // spear — raises on windup, thrusts on windup expiry
    ctx.save();
    ctx.translate(x - flip * 1 * PX, y - 15 * PX);
    ctx.scale(flip, 1);
    const spearAng = windup ? -Math.PI * 0.55 : -Math.PI * 0.3;
    ctx.rotate(spearAng);
    ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(28, 0); ctx.stroke();
    ctx.strokeStyle = "#8a5a34"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(28, 0); ctx.stroke();
    ctx.strokeStyle = "#b48355"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(28, 0); ctx.stroke();
    // spearhead
    ctx.fillStyle = "#dbe9f7";
    ctx.beginPath(); ctx.moveTo(28, -3); ctx.lineTo(35, 0); ctx.lineTo(28, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f6efdc";
    ctx.beginPath(); ctx.moveTo(28, -1); ctx.lineTo(32, 0); ctx.lineTo(28, 1); ctx.closePath(); ctx.fill();
    ctx.restore();
    hpBar(); return true;
  }

  // ---------- Egyptian war chariot ----------
  if (e.kind === "chariot") {
    shadow(24);
    const d3 = e.data ?? {};
    const charging = performance.now() / 1000 < ((d3.chargingUntil as number) ?? 0);
    const winding = performance.now() / 1000 < ((d3.chargeWindupUntil as number) ?? 0);
    // twin horses running forward of cab
    for (let horse = 0; horse < 2; horse++) {
      const oy = -horse * 2;
      p(2, -9 + oy, 12, 4, "#7a4a2b");
      p(2, -6 + oy, 12, 1, "#4a2a14");
      // legs alternate on charge
      const step = (charging ? (Math.floor(t * 12) % 2) : walk) === 1;
      const off = step ? 1 : 0;
      p(3 + off, -3 + oy, 2, 4, "#5a3010"); p(7 + off, -3 + oy, 2, 4, "#5a3010");
      p(11 - off, -3 + oy, 2, 4, "#5a3010"); p(13 - off, -3 + oy, 1, 4, "#5a3010");
      // head
      p(13, -13 + oy, 4, 3, "#7a4a2b");
      p(15, -16 + oy, 3, 5, "#7a4a2b");
      p(15, -16 + oy, 3, 1, "#e6c261"); // gold plume
      p(17, -15 + oy, 1, 1, "#2b1d14");
    }
    // reins
    ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + flip * 15 * PX, y - 12 * PX);
    ctx.lineTo(x - flip * 5 * PX, y - 14 * PX);
    ctx.stroke();
    // Chariot cab — gold with blue Egyptian panel
    p(-8, -12, 6, 8, "#c9a05a");
    p(-8, -12, 6, 1, "#e6c261");
    p(-8, -9, 6, 1, "#3060c0");
    p(-8, -7, 6, 1, "#a12b2b");
    p(-8, -5, 6, 1, "#2b1d14");
    // cab side gold rim
    p(-2, -12, 1, 8, "#e6c261");
    // spoked wheel
    ctx.save();
    ctx.translate(x - flip * 5 * PX, y);
    ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#8a5a34"; ctx.lineWidth = 2;
    const wheelRot = charging ? t * 12 : t * 2;
    ctx.rotate(wheelRot);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.stroke();
    }
    ctx.fillStyle = "#e6c261"; ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
    // Driver in cab
    p(-7, -19, 4, 4, "#c99a6c"); // face
    p(-6, -18, 1, 1, "#2b1d14"); p(-4, -18, 1, 1, "#2b1d14");
    p(-7, -22, 4, 3, "#e6c261"); // nemes
    p(-7, -21, 4, 1, "#3060c0");
    p(-8, -15, 6, 4, "#3060c0"); // torso robe
    p(-8, -15, 6, 1, "#e6c261");
    // whip on windup
    if (winding) {
      ctx.strokeStyle = "#4a2a14"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - flip * 6 * PX, y - 18 * PX);
      ctx.quadraticCurveTo(x - flip * 14 * PX, y - 24 * PX, x - flip * 22 * PX, y - 14 * PX);
      ctx.stroke();
    }
    // charge dust trail
    if (charging) {
      ctx.fillStyle = "rgba(200,170,120,0.6)";
      for (let i = 0; i < 6; i++) {
        const dx = -flip * (12 + i * 5) * PX;
        ctx.beginPath(); ctx.arc(x + dx, y + 4 + Math.sin(t * 8 + i) * 3, 4 + i * 0.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    hpBar(); return true;
  }

  // ---------- Sorcerer / priest-mage ----------
  if (e.kind === "mage") {
    shadow(13);
    const windup = now < ((e.data?.windupUntil as number) ?? 0);
    const justFired = now - ((e.data?.lastAtkAt as number) ?? -99) < 0.2;
    // hem of robe (swishes with walk)
    const hem = walk ? 1 : 0;
    p(-6 + hem, -4, 12, 4, "#4d3a5c");
    p(-6 + hem, -4, 12, 1, "#8a6d9e");
    p(-6 + hem, -1, 12, 1, "#2b1d14");
    // robe body
    p(-5, -13, 10, 9, "#4d3a5c");
    p(-5, -13, 10, 1, "#8a6d9e");
    p(-5, -9, 10, 1, "#8a6d9e");
    // gold trim vertical
    p(-1, -13, 2, 9, "#e6c261");
    p(0, -13, 1, 9, "#c9700a");
    // sleeves
    p(-6, -12, 1, 5, "#4d3a5c"); p(5, -12, 1, 5, "#4d3a5c");
    // hood shadow face
    p(-4, -19, 8, 5, "#2b1d14");
    p(-4, -19, 8, 1, "#8a6d9e");
    p(-3, -17, 2, 1, "#ff4020"); p(1, -17, 2, 1, "#ff4020"); // glowing eyes
    // pointy hood
    p(-4, -21, 8, 2, "#4d3a5c");
    p(-3, -22, 6, 1, "#4d3a5c");
    p(-1, -23, 2, 1, "#4d3a5c");
    // ankh amulet
    p(-1, -8, 2, 1, "#e6c261");
    p(0, -7, 1, 2, "#e6c261");
    p(-1, -6, 2, 1, "#e6c261");
    // staff with orb — rises on windup, glows brighter, orb enlarges on release
    ctx.save();
    const staffX = x + flip * 6 * PX;
    const staffTopY = y - (windup ? 24 : 20) * PX;
    const staffBotY = y + 4;
    ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(staffX, staffTopY); ctx.lineTo(staffX, staffBotY); ctx.stroke();
    ctx.strokeStyle = "#8a5a34"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(staffX, staffTopY); ctx.lineTo(staffX, staffBotY); ctx.stroke();
    // orb
    const orbR = justFired ? 9 : windup ? 8 : 5 + Math.sin(t * 3) * 0.6;
    const orbGlow = ctx.createRadialGradient(staffX, staffTopY - 4, 1, staffX, staffTopY - 4, orbR + 4);
    orbGlow.addColorStop(0, "#ffffff");
    orbGlow.addColorStop(0.4, "#e0a0ff");
    orbGlow.addColorStop(1, "rgba(120,40,180,0)");
    ctx.fillStyle = orbGlow;
    ctx.beginPath(); ctx.arc(staffX, staffTopY - 4, orbR + 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c060ff";
    ctx.beginPath(); ctx.arc(staffX, staffTopY - 4, orbR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(staffX - 1, staffTopY - 6, orbR * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    hpBar(); return true;
  }

  // ---------- Animals (kept, minor polish) ----------
  const bob = Math.sin(t) * 1;
  if (e.kind === "crow") {
    shadow(6); ctx.save();
    const flap = Math.sin(e.animT * 6) > 0;
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(x - 5, y - 6 + bob, 10, 6);
    ctx.fillRect(x + flip * 5, y - 5 + bob, flip * 3, 3);
    ctx.fillStyle = "#e8c040"; ctx.fillRect(x + flip * 8, y - 4 + bob, flip * 2, 1);
    ctx.fillStyle = "#151515";
    if (flap) { ctx.fillRect(x - 10, y - 10 + bob, 8, 3); ctx.fillRect(x + 2, y - 10 + bob, 8, 3); }
    else { ctx.fillRect(x - 10, y - 2 + bob, 8, 3); ctx.fillRect(x + 2, y - 2 + bob, 8, 3); }
    ctx.restore(); hpBar(); return true;
  }
  if (e.kind === "bat") {
    shadow(5); ctx.save();
    const flap = Math.sin(e.animT * 10) > 0;
    ctx.fillStyle = "#3a1a4a";
    ctx.fillRect(x - 3, y - 4 + bob, 6, 5);
    ctx.fillStyle = "#ff4040"; ctx.fillRect(x - 2, y - 3 + bob, 1, 1); ctx.fillRect(x + 1, y - 3 + bob, 1, 1);
    ctx.fillStyle = "#5a2a70";
    if (flap) { ctx.fillRect(x - 10, y - 8 + bob, 7, 4); ctx.fillRect(x + 3, y - 8 + bob, 7, 4); }
    else { ctx.fillRect(x - 10, y + bob, 7, 4); ctx.fillRect(x + 3, y + bob, 7, 4); }
    ctx.restore(); hpBar(); return true;
  }
  if (e.kind === "wolf") {
    shadow(14);
    // body
    p(-7, -6, 14, 5, "#8a7a68");
    p(-7, -3, 14, 2, "#5a4a38");
    p(-7, -6, 14, 1, "#c9b090");
    // fur tufts along spine
    p(-5, -7, 1, 1, "#c9b090"); p(-2, -7, 1, 1, "#c9b090"); p(2, -7, 1, 1, "#c9b090"); p(5, -7, 1, 1, "#c9b090");
    // legs — alternate
    if (walk) {
      p(-6, -1, 2, 3, "#5a4a38"); p(-2, -1, 2, 3, "#5a4a38");
      p(2, -1, 2, 3, "#5a4a38"); p(5, -1, 2, 3, "#5a4a38");
    } else {
      p(-6, 0, 2, 2, "#5a4a38"); p(-2, 0, 2, 2, "#5a4a38");
      p(2, 0, 2, 2, "#5a4a38"); p(5, 0, 2, 2, "#5a4a38");
    }
    p(-6, 2, 2, 1, "#2b1d14"); p(-2, 2, 2, 1, "#2b1d14"); p(2, 2, 2, 1, "#2b1d14"); p(5, 2, 2, 1, "#2b1d14");
    // head
    p(6, -8, 4, 5, "#8a7a68");
    p(9, -6, 2, 3, "#c9b090"); // snout
    p(10, -5, 1, 1, "#2b1d14"); // nose
    p(6, -10, 2, 2, "#5a4a38"); p(9, -10, 1, 2, "#5a4a38"); // ears
    p(7, -6, 1, 1, "#e6c261"); // amber eye
    // tail
    p(-9, -6, 2, 2, "#8a7a68");
    p(-10, -7, 1, 2, "#c9b090");
    hpBar(); return true;
  }
  if (e.kind === "lion") {
    shadow(17);
    // body
    p(-7, -7, 14, 6, "#e6c261");
    p(-7, -3, 14, 2, "#c9a05a");
    p(-7, -1, 14, 1, "#8a5a20");
    p(-7, -7, 14, 1, "#f6efdc");
    // legs
    p(-6, -1, 2, 3, "#c9a05a"); p(-2, -1, 2, 3, "#c9a05a");
    p(2, -1, 2, 3, "#c9a05a"); p(5, -1, 2, 3, "#c9a05a");
    p(-6, 2, 2, 1, "#2b1d14"); p(-2, 2, 2, 1, "#2b1d14"); p(2, 2, 2, 1, "#2b1d14"); p(5, 2, 2, 1, "#2b1d14");
    // mane — layered rings
    const mX = x + flip * 7 * PX;
    const mY = y - 6 * PX;
    ctx.fillStyle = "#5a3010";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillRect(Math.round(mX + Math.cos(a) * 12) - 2, Math.round(mY + Math.sin(a) * 12) - 2, 5, 5);
    }
    ctx.fillStyle = "#8a5a20";
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      ctx.fillRect(Math.round(mX + Math.cos(a) * 8) - 2, Math.round(mY + Math.sin(a) * 8) - 2, 4, 4);
    }
    // face
    p(7, -8, 4, 4, "#e6c261");
    p(9, -6, 2, 2, "#c9a05a"); // muzzle
    p(10, -5, 1, 1, "#2b1d14"); // nose
    p(7, -7, 1, 1, "#f6efdc"); p(8, -7, 1, 1, "#2b1d14"); // eye
    // tail with tuft
    p(-9, -6, 3, 1, "#c9a05a");
    p(-11, -5, 2, 2, "#8a5a20");
    p(-12, -4, 2, 2, "#5a3010");
    hpBar(); return true;
  }
  return false;
}



// ---------------- Ramses ----------------
function drawRamsesTelegraph(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState, cam: { x: number; y: number }) {
  const d = e.data!;
  const phase = d.leapPhase as string;
  if (phase !== "telegraph" && phase !== "airborne") return;
  const tp = d.leapTarget as { x: number; y: number };
  const R = (d.landRadius as number) ?? 90;
  // The target is not an entity, so bring it to the wrap copy nearest the camera here.
  const cx = tp.x - Math.round((tp.x - cam.x) / s.worldW) * s.worldW - camX;
  const cy = tp.y - Math.round((tp.y - cam.y) / s.worldH) * s.worldH - camY;
  const t = e.born + performance.now() / 1000;
  // Supplied Ramses target artwork replaces the old generated circle.
  const lock = phase === "airborne" ? 1 - Math.max(0, Math.min(1, (d.leapT as number) / ((d.leapDur as number) ?? 0.75))) : 0;
  drawRamsesTarget(ctx, cx, cy, R, t, lock);
}

// Ramses' tomb while he waits to revive: a small stepped pixel pyramid with a
// gray countdown bar that drains over the revive time.
function drawRamsesPyramid(ctx: CanvasRenderingContext2D, x: number, y: number, e: Entity, s: GameState) {
  const d = e.data!;
  const P = 3;
  const rows = 9;
  const baseY = y + 10;
  drawPixelShadow(ctx, x, baseY + 2, 64, { px: P, alpha: 0.26, seed: e.id, phase: 0, sway: 0 });
  for (let r = 0; r < rows; r++) {
    const half = rows - r; // half-width in pixel cells
    const ry = baseY - (r + 1) * P;
    for (let c = -half; c < half; c++) {
      const lit = c < 0;
      const step = r % 3 === 2;
      ctx.fillStyle = step ? (lit ? "#c9a25e" : "#8a6a38") : (lit ? "#e2c27e" : "#a8854a");
      ctx.fillRect(x + c * P, ry, P, P);
    }
  }
  // Capstone and dark doorway.
  ctx.fillStyle = "#f2d48a"; ctx.fillRect(x - P, baseY - (rows + 1) * P, 2 * P, P);
  ctx.fillStyle = "#3a2a16"; ctx.fillRect(x - P, baseY - 3 * P, 2 * P, 3 * P);
  const total = Math.max(0.001, (d.downedUntil as number) - ((d.downedAt as number) ?? s.now));
  const frac = Math.max(0, Math.min(1, ((d.downedUntil as number) - s.now) / total));
  const bw = 40, bx = Math.round(x - bw / 2), by = baseY - (rows + 1) * P - 8;
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
  ctx.fillStyle = "#4a4a4a"; ctx.fillRect(bx, by, bw, 3);
  ctx.fillStyle = "#b8b8b8"; ctx.fillRect(bx, by, Math.round(bw * frac), 3);
}

/**
 * Ramses on his horse: walk / gallop legs from the distance ridden, the rear
 * before a charge, the staff drawn back while a spell gathers at its crook and
 * thrust forward when the orbs leave, and a horse leap for his jump attack.
 */
function drawRamsesHorse(ctx: CanvasRenderingContext2D, e: Entity, x: number, groundY: number, flip: 1 | -1, s: GameState): boolean {
  const d = e.data!;
  const leap = d.leapPhase as string;
  const charge = (d.chargePhase as string) ?? "idle";
  let rear = 0, arm = Math.sin(s.now * 1.3) * 0.03, glow = 0;
  let moving = !!d.moving, gallop = !!d.gallop, stride = (d.stride as number) ?? 0;
  if (charge === "rear") {
    const t = 1 - Math.max(0, (d.chargeT as number) / RAMSES_CHARGE_REAR);
    rear = t < 0.75 ? Math.sin((Math.min(1, t / 0.5) * Math.PI) / 2) : 1 - ((t - 0.75) / 0.25) * 0.8;
  }
  if (leap === "telegraph") {
    const t = 1 - Math.max(0, Math.min(1, (d.leapT as number) / 0.9));
    rear = 0.55 * Math.sin((Math.min(1, t / 0.6) * Math.PI) / 2);
    arm = -0.25 * t;
  } else if (leap === "airborne") {
    // Legs stretched out in the flight of the gallop.
    moving = true; gallop = true; stride = Math.PI * 2 * 0.88; arm = -0.25;
  } else if (leap === "land") {
    moving = false;
  }
  const castT = (d.castT as number) ?? 0;
  const since = s.now - ((d.castAt as number) ?? -9);
  if (castT > 0) {
    const k = 1 - castT / RAMSES_CAST_WINDUP;
    arm = -0.35 * Math.sin((k * Math.PI) / 2);
    glow = k;
  } else if (since < 0.5) {
    const t = since / 0.5;
    arm = t < 0.2 ? -0.35 + (RAMSES_CAST_RELEASE_ARM + 0.35) * (t / 0.2) : RAMSES_CAST_RELEASE_ARM * (1 - (t - 0.2) / 0.8);
    glow = Math.max(0, 1 - t * 1.6);
  }
  return drawRamsesHorseArt(ctx, { x, groundY, flip, stride, moving: moving && rear < 0.02, gallop, rear, arm, glow, time: s.now });
}

function drawRamses(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState) {
  const d = e.data!;
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const phase = d.leapPhase as string;
  const seated = !!d.seated;
  const flip = e.facing === -1 ? -1 : 1;
  if (d.downedUntil != null) { drawRamsesPyramid(ctx, x, y, e, s); return; }
  const idleBob = Math.sin(s.now * 1.2) * 1.5;
  

  // Pixel-art ground shadow — big; Ramses is roughly 2x a normal human. It stays
  // on the ground while he leaps, tightening as he rises and spreading on landing.
  const mounted = !!d.mounted && !seated;
  const airT = phase === "airborne" ? 1 - Math.max(0, Math.min(1, (d.leapT as number) / ((d.leapDur as number) ?? 0.75))) : 0;
  const ramLift = phase === "airborne" ? 1 - Math.sin(airT * Math.PI) * 0.45 : phase === "land" ? 1.12 : 1;
  drawPixelShadow(ctx, x, y + 11, mounted ? 150 : 70, {
    px: 3, alpha: 0.34, seed: 99, phase: e.animT, sway: seated ? 0 : 0.9, lift: ramLift,
  });


  let bob = 0;
  if (phase === "airborne") {
    bob = -Math.sin(airT * Math.PI) * 130;
  } else if (phase === "telegraph") {
    const tt = 1 - Math.max(0, Math.min(1, (d.leapT as number) / 0.9));
    bob = tt < 0.75 ? 4 * Math.min(1, tt / 0.3) : 4 - (tt - 0.75) / 0.25 * 12;
  } else if (seated) {
    bob = idleBob * 0.35;
  } else {
    bob = idleBob;
  }

  // Draws on the same 3-screen-pixel grid used for humanoids, at 2× Moses scale.
  const RPX = 3;

  // -------- Ramses on horseback (level 50+) --------
  const horseDrawn = mounted && drawRamsesHorse(ctx, e, x, y + 12 + bob, flip === -1 ? -1 : 1, s);

  // Ramses uses the supplied pixel-art sprite, split into body + staff layers so
  // the staff he already holds is the one that swings during a melee strike.
  const atk = (d.atkPhase as string) ?? "idle";
  // Vertical raise-and-slam: the fist stays put while the staff slides straight up
  // through it, holds, then drives straight down into the sand.
  let staffLift = 0;
  if (atk === "windup") {
    const t = 1 - Math.max(0, Math.min(1, (d.atkT as number) / 0.55));
    staffLift = 44 * Math.min(1, t / 0.7);
  } else if (atk === "smash") {
    const t = 1 - Math.max(0, Math.min(1, (d.atkT as number) / 0.12));
    staffLift = 44 * (1 - t * t);
  }
  // Leap: crouch and raise the staff (telegraph), hold it overhead in the air,
  // slam it down on landing, then recover — all on the existing leap timers.
  if (phase === "telegraph") {
    const t = 1 - Math.max(0, Math.min(1, (d.leapT as number) / 0.9));
    staffLift = 40 * Math.min(1, t / 0.6);
  } else if (phase === "airborne") {
    staffLift = 44;
  } else if (phase === "land") {
    const t = 1 - Math.max(0, Math.min(1, (d.leapT as number) / 0.4));
    staffLift = t < 0.3 ? 44 * (1 - (t / 0.3) ** 2) : 0;
  }
  const staffAngle = 0;

  // ---- pixel-art ground impact: irregular cracks + dust, no smooth rings ----
  const crackT = (d.crackT as number) ?? 0;
  if (crackT > 0) {
    const CT = 0.55;
    const life = Math.max(0, Math.min(1, crackT / CT));
    const grow = 1 - life;
    const R = (d.smashR as number) ?? 110;
    const seed = (d.crackSeed as number) ?? 1;
    const rnd = (i: number) => {
      const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const gy = y + 8;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.65 * life;
    const BR = 3;
    for (let b = 0; b < 12; b++) {
      const a0 = (b / 12) * Math.PI * 2 + rnd(b) * 0.35;
      let cxp = 0, cyp = 0, a = a0;
      const len = R * (0.6 + rnd(b + 40) * 0.4) * Math.min(1, grow * 1.6);
      let travelled = 0;
      let k = 0;
      while (travelled < len) {
        a += (rnd(b * 31 + k) - 0.5) * 0.7;
        const stepLen = BR * (1 + Math.floor(rnd(b * 17 + k) * 2));
        cxp += Math.cos(a) * stepLen;
        cyp += Math.sin(a) * stepLen * 0.5;
        travelled += stepLen;
        const w = travelled < len * 0.4 ? BR * 2 : BR;
        ctx.fillStyle = k % 3 === 0 ? "#6b4a26" : "#8a6338";
        ctx.fillRect(Math.round(cxp + x - w / 2), Math.round(cyp + gy - BR / 2), w, BR);
        // occasional chip beside the crack
        if (rnd(b * 7 + k + 3) > 0.78) {
          ctx.fillStyle = "#a8814c";
          ctx.fillRect(Math.round(cxp + x + BR), Math.round(cyp + gy - BR), BR, BR);
        }
        k++;
        if (k > 60) break;
      }
    }
    // dust / debris kicked up around the impact
    for (let i = 0; i < 26; i++) {
      const a = rnd(i + 200) * Math.PI * 2;
      const rr = R * (0.15 + rnd(i + 300) * 0.75) * Math.min(1, grow * 1.9);
      const rise = grow * 22 * (0.4 + rnd(i + 400) * 0.6);
      ctx.globalAlpha = life * 0.75;
      ctx.fillStyle = i % 3 === 0 ? "#e6d3ab" : i % 3 === 1 ? "#cbb083" : "#b19467";
      const sz = 3 + (i % 2) * 3;
      ctx.fillRect(
        Math.round(x + Math.cos(a) * rr),
        Math.round(gy + Math.sin(a) * rr * 0.45 - rise),
        sz, sz,
      );
    }
    ctx.restore();
  }

  const seatedDrawn = seated && drawRamsesSeatedArt(ctx, x, y + 14 + bob, flip === -1 ? -1 : 1, s.now);
  if (!seatedDrawn && !horseDrawn) drawRamsesArt(ctx, {
    x,
    groundY: y + 10,
    flip: flip === -1 ? -1 : 1,
    walkPhase: e.animT * 4.2,
    moving: !seated && atk === "idle" && phase === "idle",
    attacking: atk !== "idle" || phase !== "idle",
    time: s.now,
    bob,
    staffAngle,
    staffLift,
  });


  // Land impact: the supplied target artwork flares out with matching shards.
  if (phase === "land") {
    const t = 1 - Math.max(0, Math.min(1, (d.leapT as number) / 0.4));
    drawRamsesImpact(ctx, x, y + 6, d.landRadius as number, t, e.id * 17);
  }

  // HP bar visible when active
  if (d.active) {
    const bw = 80;
    // On horseback the bar sits above the staff's crook.
    const by = horseDrawn ? y + bob - 272 : y - 162;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = isAllyFoe(e) ? "#1e5a1e" : "#5a1a1a"; ctx.fillRect(x - bw / 2, by, bw, 4);
    ctx.fillStyle = "#e04030"; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 4);
  }

}

// ---------------- Throne ----------------
function drawThrone(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const TPX = 3;
  const p = (dx: number, dy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx * TPX, y + dy * TPX, w * TPX, h * TPX);
  };
  // Same palette and shading language as Ramses: ivory, warm beige, soft gold
  // and a warm brown outline. Every shape is stamped on the 3px pixel grid.
  const OUT = "#6b5537";
  const IVL = "#fffaf0";
  const IVO = "#f6ecd6";
  const BEI = "#e4d3ad";
  const BES = "#c9b286";
  const STN = "#dcc9a2";
  const STS = "#bda681";
  const GLD = "#e8cf95";
  const GDS = "#c1a468";
  const TEA = "#93b3ad";
  const TER = "#c78e73";

  ctx.save();
  // Soft ground shadow
  ctx.fillStyle = "rgba(107, 85, 55, 0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 12 * TPX, 44, 8, 0, 0, Math.PI * 2); ctx.fill();

  // -------- Stepped limestone plinth --------
  p(-14, 8, 28, 5, OUT);
  p(-14, 8, 28, 4, STN);
  p(-14, 8, 28, 1, IVL);
  p(-13, 10, 26, 2, STS);
  // hieroglyph frieze
  for (let i = 0; i < 6; i++) {
    p(-11 + i * 4, 10, 1, 1, BES);
    p(-9 + i * 4, 10, 1, 1, GDS);
  }

  // -------- Tall backrest --------
  // Kept a shade darker (stone/beige) than Ramses himself so his ivory linen
  // silhouette reads clearly against the throne behind him.
  p(-10, -22, 20, 25, OUT);
  p(-9, -21, 18, 23, STN);
  p(-9, -21, 18, 2, BEI);
  p(-9, 0, 18, 2, STS);
  // gilded frame
  p(-9, -21, 18, 1, GLD);
  p(-9, -19, 18, 1, GDS);
  // fluted side pilasters
  for (let i = 0; i < 2; i++) {
    p(-9 + i * 2, -18, 1, 18, BES);
    p(-8 + i * 2, -18, 1, 18, GDS);
    p(6 + i * 2, -18, 1, 18, GDS);
    p(7 + i * 2, -18, 1, 18, BES);
  }

  // -------- Winged sun-disk emblem (pixel-stamped) --------
  const ey = -14;
  p(-2, ey - 2, 4, 4, GDS);
  p(-2, ey - 2, 4, 3, GLD);
  p(-1, ey - 1, 2, 1, IVL);
  // wings sweeping out from the disk
  for (let i = 0; i < 4; i++) {
    p(-6 - i, ey - 1 + Math.floor(i / 2), 1, 2, i % 2 ? GLD : BEI);
    p(5 + i, ey - 1 + Math.floor(i / 2), 1, 2, i % 2 ? GLD : BEI);
  }
  p(-6, ey + 1, 4, 1, GDS);
  p(2, ey + 1, 4, 1, GDS);
  // tail feathers
  p(-1, ey + 2, 2, 2, TEA);
  p(-1, ey + 3, 2, 1, TER);

  // -------- Seat --------
  p(-12, 2, 24, 7, OUT);
  p(-11, 2, 22, 6, STN);
  p(-11, 2, 22, 1, BEI);
  p(-11, 6, 22, 2, STS);
  // inlaid panel band
  p(-10, 4, 20, 1, TEA);
  p(-10, 5, 20, 1, TER);

  // -------- Armrests with cobra heads --------
  for (const ax of [-14, 12]) {
    p(ax, -3, 2, 12, OUT);
    p(ax, -3, 2, 11, STN);
    p(ax, -3, 2, 1, BEI);
    p(ax, 3, 2, 1, GLD);
  }
  const cobra = (gx: number) => {
    p(gx, -7, 4, 4, OUT);
    p(gx, -7, 4, 3, GLD);
    p(gx, -7, 4, 1, IVL);
    p(gx + 1, -6, 1, 1, OUT); p(gx + 2, -6, 1, 1, OUT); // eyes
    p(gx + 1, -4, 2, 1, TER); // tongue
  };
  cobra(-14); cobra(12);

  // -------- Lion-paw feet --------
  for (const fx of [-14, 11]) {
    p(fx, 11, 3, 2, OUT);
    p(fx, 11, 3, 1, STN);
    p(fx, 12, 1, 1, BES); p(fx + 1, 12, 1, 1, STS); p(fx + 2, 12, 1, 1, BES);
  }
  ctx.restore();
}



// ---------------- staff swing wind effect ----------------
// 0..1 through the impact window (frame 3 onward), or null during the wind-up.
function staffFxProgress(e: Entity): number | null {
  const dur = (e.data?.dur as number) ?? MOSES_ATTACK.DUR;
  const windup = (e.data?.windup as number) ?? MOSES_ATTACK.WINDUP;
  const fx = (e.data?.maxTtl as number) ?? 0.18;
  const elapsed = dur - (e.ttl ?? 0);
  if (elapsed < windup) return null;
  return Math.max(0, Math.min(1, (elapsed - windup) / fx));
}

// The staff itself is drawn as part of Moses (see drawMoses) — this entity only
// paints the white wind slash that trails the crook of his own staff.
function drawStaffSwing(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number) {
  const facing: 1 | -1 = ((e.data?.facing as number) ?? 1) === -1 ? -1 : 1;
  const progress = staffFxProgress(e);
  // Wind-up frames (1-2): the staff has not landed yet, so no FX at all.
  // Thrown-only weapons have no melee wind slash.
  if (progress === null || e.data?.noFx) return;
  const life = 1 - progress;
  const px = s.player.pos.x - camX;
  const groundY = s.player.pos.y - camY + 8;

  // The branch uses its own aimed wind arc (branchwind) at every level.
  if (s.loadout?.weapon.id === 'branch') return;

  ctx.save();
  const trailStart = Math.max(0, progress - 0.75);
  const segs = 26;
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const p = trailStart + t * (progress - trailStart);
    const tip = mosesStaffTip(px, groundY, facing, mosesSwingAngle(p));
    const fade = life * (0.25 + 0.75 * t);
    ctx.globalAlpha = fade * 0.55;
    ctx.fillStyle = "#ffffff";
    const outerSz = t > 0.8 ? 7 : t > 0.5 ? 6 : 5;
    ctx.fillRect(Math.round(tip.x - outerSz / 2), Math.round(tip.y - outerSz / 2), outerSz, outerSz);
    ctx.globalAlpha = fade;
    const coreSz = t > 0.8 ? 4 : 3;
    ctx.fillRect(Math.round(tip.x - coreSz / 2), Math.round(tip.y - coreSz / 2), coreSz, coreSz);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Bright impact glow at the crook of the staff mid-swing.
  const tip = mosesStaffTip(px, groundY, facing, mosesSwingAngle(progress));
  ctx.save();
  ctx.globalAlpha = life;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}



function drawCompanionMelee(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.18;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  const x = e.pos.x - camX;
  const y = e.pos.y - camY;
  ctx.save();
  ctx.globalAlpha = life;
  ctx.fillStyle = (e.data?.color as string) ?? "#ffffff";
  ctx.fillRect(x - 8, y - 2, 16, 4);
  ctx.fillRect(x - 2, y - 8, 4, 16);
  ctx.restore();
}

function drawBolt(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const boltKind = (e.data?.boltKind as string | undefined) ?? "default";
  const color = (e.data?.boltColor as string | undefined) ?? "#f0e8b4";
  const x = e.pos.x - camX;
  const y = e.pos.y - camY;
  const angle = (e.data?.angle as number | undefined) ?? Math.atan2(e.vel.y, e.vel.x);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (boltKind === "spear") {
    ctx.fillStyle = "#5a3820"; ctx.fillRect(-10, -1, 18, 2);
    ctx.fillStyle = color; ctx.fillRect(6, -2, 6, 4);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(10, -1, 2, 2);
  } else if (boltKind === "waterbowl") {
    ctx.fillStyle = "#3f7bbf"; ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = color; ctx.fillRect(-3, -3, 6, 6);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-1, -1, 2, 2);
  } else if (boltKind === "flint") {
    ctx.fillStyle = "#4a4a4a"; ctx.fillRect(-4, -1, 8, 2);
    ctx.fillStyle = color; ctx.fillRect(-3, -1, 6, 2);
  } else {
    ctx.fillStyle = color; ctx.fillRect(-4, -1, 8, 2); ctx.fillRect(-1, -4, 2, 8);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-1, -1, 2, 2);
  }
  ctx.restore();
}

function drawEnemyProjectile(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const x = e.pos.x - camX;
  const y = e.pos.y - camY;
  const angle = (e.data?.angle as number | undefined) ?? Math.atan2(e.vel.y, e.vel.x);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  if (e.kind === "arrow" && drawGershomArrow(ctx)) {
    // The archers and the chariot shoot Gershom's arrow art.
  } else if (e.kind === "arrow") {
    // fallback until the art loads: plain wooden Egyptian arrow — shaft, bronze head, pale fletching
    ctx.fillStyle = "#6b421f"; ctx.fillRect(-11, -1, 16, 3);
    ctx.fillStyle = "#8a5a2b"; ctx.fillRect(-11, -1, 16, 1);
    ctx.fillStyle = "#b9832f"; ctx.fillRect(5, -2, 5, 5);
    ctx.fillStyle = "#e8d08a"; ctx.fillRect(9, -1, 3, 3);
    ctx.fillStyle = "#f2ead4"; ctx.fillRect(-13, -3, 4, 2); ctx.fillRect(-13, 2, 4, 2);
    ctx.fillStyle = "#cfc3a5"; ctx.fillRect(-11, -2, 3, 1); ctx.fillRect(-11, 2, 3, 1);
  } else if (e.kind === "spear_e") {
    // Restore the world transform: the supplied spear art rotates itself.
    ctx.restore();
    if (drawFlyingSpear(ctx, x, y, angle)) return;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = "#3a2010"; ctx.fillRect(-10, -1, 16, 2);
    ctx.fillStyle = "#a0a0a0"; ctx.fillRect(6, -3, 6, 5);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(10, -1, 2, 2);
  } else if (e.kind === "magelight") {
    // Sorcerer's ball of light — a smooth glowing orb with a short tail.
    ctx.restore();
    drawMageLightBall(ctx, x, y, e.animT, angle);
    return;
  } else if (e.kind === "magebolt") {
    const t = e.animT;
    ctx.fillStyle = "#c060ff"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-1, -1, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(200,100,255,${0.6 + Math.sin(t * 20) * 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
  } else if (e.kind === "ramsesorb") {
    // Ramses' fire orb from his staff: a pixel ball of sun-fire with a
    // flickering ember tail and a pulsing halo.
    const t = e.animT;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 18);
    halo.addColorStop(0, "rgba(255,200,90,0.75)");
    halo.addColorStop(1, "rgba(220,40,20,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(t * 18) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const sz = 6 - i;
      ctx.fillStyle = i < 2 ? "#ffd166" : i < 4 ? "#ff7a1a" : "#b3201a";
      ctx.fillRect(-10 - i * 4, -sz / 2 + Math.round(Math.sin(t * 22 + i * 1.7) * 2), sz, sz);
    }
    ctx.fillStyle = "#7a1410"; ctx.fillRect(-7, -5, 14, 10); ctx.fillRect(-5, -7, 10, 14);
    ctx.fillStyle = "#e0401c"; ctx.fillRect(-6, -4, 12, 8); ctx.fillRect(-4, -6, 8, 12);
    ctx.fillStyle = "#ffb03a"; ctx.fillRect(-4, -3, 8, 6); ctx.fillRect(-3, -4, 6, 8);
    ctx.fillStyle = "#fff3c4"; ctx.fillRect(-1, -2, 4, 4);
  } else if (e.kind === "flamingspear") {
    // Ramses' flaming war spear (pixel-art)
    const t = e.animT;
    // Trailing flame
    for (let i = 0; i < 5; i++) {
      const k = i / 5;
      ctx.fillStyle = i < 2 ? "#fff2b0" : i < 3 ? "#ff8020" : "#c02010";
      ctx.fillRect(-14 - i * 3, -2 + Math.sin(t * 20 + i) * 1, 4, 4 - i);
    }
    // Shaft
    ctx.fillStyle = "#3a2010"; ctx.fillRect(-12, -1, 20, 2);
    ctx.fillStyle = "#7a4a20"; ctx.fillRect(-12, -1, 20, 1);
    // Bronze spearhead
    ctx.fillStyle = "#c9700a"; ctx.fillRect(6, -3, 7, 6);
    ctx.fillStyle = "#e6c261"; ctx.fillRect(6, -3, 7, 2);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(12, -1, 2, 2);
    // Fire tongue at the tip
    ctx.fillStyle = "#ffb040"; ctx.fillRect(13, -2, 3, 4);
    ctx.fillStyle = "#fff2b0"; ctx.fillRect(14, -1, 2, 2);
  }
  ctx.restore();
}

// Plague of Boils trail bubble — reds sampled from Moses' robe.
function drawBoilBubble(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 6;
  const age = maxTtl - (e.ttl ?? 0);
  const fade = Math.max(0, Math.min(1, age / 0.15, (e.ttl ?? 0) / 0.5));
  const bs = Math.round(8 + Math.sin(e.animT + age * 3) * 1.5);
  const x = Math.round(e.pos.x - camX - bs / 2), y = Math.round(e.pos.y - camY - bs / 2);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = "#3a0c06"; ctx.fillRect(x - 1, y, bs + 2, bs); ctx.fillRect(x, y - 1, bs, bs + 2);
  ctx.fillStyle = "#901818"; ctx.fillRect(x, y, bs, bs);
  ctx.fillStyle = "#b42424"; ctx.fillRect(x + 1, y + 1, bs - 2, bs - 3);
  ctx.fillStyle = "#e06048"; ctx.fillRect(x + 2, y + 2, 2, 1); ctx.fillRect(x + 2, y + 3, 1, 1);
  ctx.restore();
}

// Small pixel burst when a boil bubble pops on an enemy.
function drawBoilPop(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.3;
  const k = 1 - Math.max(0, (e.ttl ?? 0) / maxTtl);
  const cx = Math.round(e.pos.x - camX), cy = Math.round(e.pos.y - camY);
  const r = 4 + k * 14;
  ctx.save();
  ctx.globalAlpha = 1 - k;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? "#b42424" : "#e06048";
    ctx.fillRect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 3, 3);
  }
  if (k < 0.4) { ctx.fillStyle = "#ffd0a0"; ctx.fillRect(cx - 3, cy - 3, 6, 6); }
  ctx.restore();
}

// Pixel-art bubble field for the plague of boils. No auxiliary FX.
function drawBoilsCloud(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const particles = e.data?.particles as Array<{ ox: number; oy: number; phase: number; amp: number; size: number }> | undefined;
  if (!particles) return;
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const t = e.animT;
  const maxTtl = (e.data?.maxTtl as number) ?? 6;
  const remaining = (e.ttl ?? 0) / maxTtl;
  let fade = 1;
  if (remaining > 0.85) fade = (1 - remaining) / 0.15;
  else if (remaining < 0.3) fade = remaining / 0.3;
  fade = Math.max(0, Math.min(1, fade));
  ctx.save();
  for (const p of particles) {
    const jx = Math.cos(t * 1.6 + p.phase) * p.amp * 0.4;
    const jy = Math.sin(t * 1.9 + p.phase * 1.3) * p.amp * 0.4;
    // Individual bubble grows & pops rhythmically
    const grow = 0.7 + 0.3 * Math.sin(t * 2.4 + p.phase * 2);
    const bs = Math.max(3, Math.round((p.size + 3) * grow));
    const x = Math.round(cx + p.ox + jx);
    const y = Math.round(cy + p.oy + jy);
    ctx.globalAlpha = fade * 0.95;
    // Base (angry red/purple boil)
    ctx.fillStyle = "#5a1030"; ctx.fillRect(x - bs / 2, y - bs / 2, bs, bs);
    ctx.fillStyle = "#8a2050"; ctx.fillRect(x - bs / 2 + 1, y - bs / 2 + 1, bs - 2, bs - 2);
    ctx.fillStyle = "#c0407a"; ctx.fillRect(x - bs / 2 + 2, y - bs / 2 + 2, Math.max(1, bs - 4), Math.max(1, bs - 4));
    // Highlight (top-left) — makes it read as a rounded bubble
    ctx.fillStyle = "#ffc0d8";
    ctx.fillRect(x - bs / 2 + 1, y - bs / 2 + 1, Math.max(1, Math.floor(bs / 3)), 1);
    ctx.fillRect(x - bs / 2 + 1, y - bs / 2 + 2, 1, Math.max(1, Math.floor(bs / 3) - 1));
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}


// ---------------- Red Sea ----------------
function drawRedSeaWall(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const d = e.data!;
  const height = (d.height as number) * 2;
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const sign = (d.sign as number) ?? (e.vel.x > 0 ? 1 : -1);
  // Everything behind the advancing wave is ocean — extend a huge rectangle
  // back to the far edge of the screen. sign=+1 means moving right, so the
  // ocean fills to the LEFT of the wall.
  const oceanFar = 4000; // enough to cover any viewport
  const oceanX = sign > 0 ? x - oceanFar : x;
  const oceanW = oceanFar;
  ctx.save();
  // Layered water bands (low-poly ocean)
  const bands = [
    { c: "#0e2a5c", a: 1.0 },
    { c: "#164694", a: 1.0 },
    { c: "#1e6ac0", a: 1.0 },
    { c: "#3f97dc", a: 1.0 },
  ];
  const bandH = height / bands.length;
  for (let i = 0; i < bands.length; i++) {
    ctx.globalAlpha = bands[i].a;
    ctx.fillStyle = bands[i].c;
    ctx.fillRect(oceanX, y - height / 2 + i * bandH, oceanW, bandH + 1);
  }
  // Animated pixel-art waves scattered through the ocean field
  const t = e.animT;
  ctx.fillStyle = "rgba(180,220,255,0.55)";
  for (let ry = -Math.floor(height / 2); ry < Math.floor(height / 2); ry += 14) {
    for (let rx = 0; rx < oceanW; rx += 28) {
      const wob = Math.sin((rx + t * 40) * 0.05 + ry * 0.1) * 3;
      const wx = oceanX + rx + wob;
      const wy = y + ry;
      ctx.fillRect(Math.round(wx), Math.round(wy), 6, 2);
      ctx.fillRect(Math.round(wx + 8), Math.round(wy + 4), 4, 2);
    }
  }
  // Whitecaps
  ctx.fillStyle = "#ffffff";
  for (let ry = -Math.floor(height / 2); ry < Math.floor(height / 2); ry += 22) {
    for (let rx = 0; rx < oceanW; rx += 46) {
      const wob = Math.sin((rx + t * 60) * 0.04 + ry * 0.08) * 4;
      ctx.fillRect(Math.round(oceanX + rx + wob), Math.round(y + ry), 3, 2);
    }
  }

  // Cresting wave-front (bright foam + spray)
  const crestW = 24;
  ctx.fillStyle = "#4fb0ff";
  ctx.fillRect(x - (sign > 0 ? crestW : 0), y - height / 2, crestW, height);
  ctx.fillStyle = "#a8d8ff";
  ctx.fillRect(x - (sign > 0 ? crestW - 4 : 4), y - height / 2, 4, height);
  ctx.fillStyle = "#ffffff";
  // Foam scallops along the crest
  const crests = Math.floor(height / 10);
  for (let i = 0; i < crests; i++) {
    const yy = y - height / 2 + i * 10 + Math.sin(t * 4 + i) * 2;
    ctx.fillRect(x - (sign > 0 ? 4 : 0), Math.round(yy), 4, 5);
  }
  // Spray droplets flying forward
  ctx.fillStyle = "rgba(220,240,255,0.85)";
  for (let i = 0; i < 26; i++) {
    const yy = y - height / 2 + Math.random() * height;
    const xx = x + sign * (4 + Math.random() * 60);
    ctx.fillRect(Math.round(xx), Math.round(yy), 2, 2);
  }
  ctx.restore();
}

function drawRedSeaBurst(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.55;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  const t = 1 - life;
  const cx = e.pos.x - camX, cy = e.pos.y - camY;
  const R = ((e.data?.radius as number) ?? 220) * (0.3 + t * 1.2);
  ctx.save();
  ctx.globalAlpha = life * 0.9;
  const grd = ctx.createRadialGradient(cx, cy, 4, cx, cy, R);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.4, "rgba(160,220,255,0.7)");
  grd.addColorStop(1, "rgba(40,90,180,0)");
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = life;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.85, 0, Math.PI * 2); ctx.stroke();
  // Foam splashes
  const splashes = 30;
  for (let i = 0; i < splashes; i++) {
    const a = (i / splashes) * Math.PI * 2 + t * 3;
    const rr = R * (0.75 + Math.random() * 0.25);
    const px = Math.round(cx + Math.cos(a) * rr);
    const py = Math.round(cy + Math.sin(a) * rr);
    ctx.fillStyle = i % 2 ? "#ffffff" : "#b0d8ff";
    ctx.fillRect(px - 1, py - 1, 3, 3);
  }
  // Dust cloud rim
  ctx.globalAlpha = life * 0.5;
  ctx.fillStyle = "#e8c88a";
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = R * (0.9 + Math.random() * 0.2);
    ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr * 0.4), 3, 3);
  }
  ctx.restore();
}

// ---------------- Bonus pickups ----------------
// Shared pixel-art registry — the ground pickup AND the HUD active-buff icon
// render from the exact same grid so the visual language stays consistent.
// Grids are ~14 wide, drawn at half the previous pixel size so each icon
// carries ~2× the detail while keeping the same on-screen footprint.

function drawBonusArt(
  ctx: CanvasRenderingContext2D,
  kind: BonusKind,
  cx: number,
  cy: number,
  px: number,
) {
  const art = BONUS_ART[kind];
  const gw = art.grid[0].length;
  const gh = art.grid.length;
  const ox = cx - Math.floor((gw * px) / 2);
  const oy = cy - Math.floor((gh * px) / 2);
  for (let ry = 0; ry < gh; ry++) {
    const row = art.grid[ry];
    for (let rx = 0; rx < gw; rx++) {
      const c = art.palette[row[rx]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(ox + rx * px, oy + ry * px, px, px);
    }
  }
}

function drawBonus(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState) {
  const kind = (e.data?.bonusKind as BonusKind) ?? "heart";
  void BONUSES[kind]; // ensures import is used
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY) + Math.round(Math.sin(s.now * 2.5 + e.id) * 4);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 22, 14, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  // v2 painted icon (same footprint as the old 14x14 grid at 3 px); the pixel
  // grid is the fallback until the image has loaded.
  const img = iconImage(BONUS_ICON[kind]);
  if (img) { ctx.imageSmoothingEnabled = true; ctx.drawImage(img, x - 22, y - 22, 44, 44); }
  else drawBonusArt(ctx, kind, x, y, 3);
  ctx.restore();
}


// ---------------- shared hazard renderers ----------------
const FROG_FADE_SECONDS = 0.35;

// Plague on Livestock: full-width band of particles, no backing cloud/shadow.
function drawLivestockWave(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const particles = e.data?.particles as Array<{ ox: number; oy: number; phase: number; amp: number; size: number }> | undefined;
  if (!particles) return;
  const maxTtl = (e.data?.maxTtl as number) ?? 5;
  const age = maxTtl - (e.ttl ?? 0);
  const fade = Math.max(0, Math.min(1, age / 0.3, (e.ttl ?? 0) / 0.3));
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const t = e.animT;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const jx = Math.cos(t * 3 + p.phase) * p.amp;
    const jy = Math.sin(t * 3.7 + p.phase * 1.3) * p.amp;
    ctx.globalAlpha = fade * (0.7 + 0.3 * Math.sin(t * 4 + p.phase));
    ctx.fillStyle = (i * 7 + Math.floor(t * 6)) % 11 < 2 ? "#c09c78" : "#3c3018";
    ctx.fillRect(Math.round(cx + p.ox + jx), Math.round(cy + p.oy + jy), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawParticleCloud(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, tint: { backing: string; particle: string; highlight?: string }) {
  const particles = e.data?.particles as Array<{ ox: number; oy: number; phase: number; amp: number; size: number }> | undefined;
  if (!particles) return;
  const maxTtl = (e.data?.maxTtl as number) ?? 5;
  const remaining = (e.ttl ?? 0) / maxTtl;
  let fade = 1;
  if (remaining > 0.85) fade = (1 - remaining) / 0.15;
  else if (remaining < 0.3) fade = remaining / 0.3;
  fade = Math.max(0, Math.min(1, fade));
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const t = e.animT;
  const r = (e.data?.radius as number) ?? 80;
  ctx.save();
  ctx.globalAlpha = 0.28 * fade;
  const grd = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  grd.addColorStop(0, tint.backing);
  grd.addColorStop(1, tint.backing.replace(/,[^,]+\)$/, ",0)"));
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (const p of particles) {
    const jx = Math.cos(t * 3 + p.phase) * p.amp;
    const jy = Math.sin(t * 3.7 + p.phase * 1.3) * p.amp;
    const a = fade * (0.7 + 0.3 * Math.sin(t * 4 + p.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = tint.highlight && Math.random() < 0.18 ? tint.highlight : tint.particle;
    ctx.fillRect(Math.round(cx + p.ox + jx), Math.round(cy + p.oy + jy), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawLocustSwarm(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const particles = e.data?.particles as Array<{ ox: number; oy: number; phase: number; amp: number; wing: number; hopPhase: number }> | undefined;
  if (!particles) return;
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const t = e.animT;
  const bw = (e.data?.bandW as number) ?? 800;
  const bh = (e.data?.bandH as number) ?? 140;
  ctx.save();
  // Darkened band behind the swarm — the sky itself dims where they pass.
  const grd = ctx.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
  grd.addColorStop(0, "rgba(30,20,10,0)");
  grd.addColorStop(0.5, "rgba(30,20,10,0.35)");
  grd.addColorStop(1, "rgba(30,20,10,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
  ctx.restore();
  for (const p of particles) {
    const jx = Math.cos(t * 5 + p.phase) * p.amp;
    // Slight up-down hop while streaming down the screen.
    const hop = Math.sin(t * 9 + p.hopPhase) * 3;
    const x = Math.round(cx + p.ox + jx);
    const y = Math.round(cy + p.oy + hop);
    // Brown locust body — 4-wide pixel art with head accent
    ctx.fillStyle = "#3a2410"; ctx.fillRect(x, y + 1, 4, 2);
    ctx.fillStyle = "#7a5220"; ctx.fillRect(x, y, 4, 1);
    ctx.fillStyle = "#a87830"; ctx.fillRect(x + 3, y, 1, 1); // head
    // Wings (flap)
    const flap = Math.sin(t * 26 + p.wing) > 0;
    ctx.fillStyle = "rgba(210,180,110,0.9)";
    if (flap) {
      ctx.fillRect(x - 2, y - 2, 2, 2); ctx.fillRect(x + 4, y - 2, 2, 2);
    } else {
      ctx.fillRect(x - 2, y, 2, 1); ctx.fillRect(x + 4, y, 2, 1);
    }
    // Legs
    ctx.fillStyle = "#2a1808";
    ctx.fillRect(x + 1, y + 3, 1, 1); ctx.fillRect(x + 3, y + 3, 1, 1);
  }
}

function drawHailstone(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  ctx.strokeStyle = "rgba(200,225,255,0.5)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - e.vel.x * 0.08, y - e.vel.y * 0.08); ctx.lineTo(x, y); ctx.stroke();
  ctx.fillStyle = "#4a6a90"; ctx.fillRect(x - 5, y - 4, 10, 9);
  ctx.fillStyle = "#8fb0d4"; ctx.fillRect(x - 4, y - 4, 8, 8);
  ctx.fillStyle = "#dbe9f7"; ctx.fillRect(x - 3, y - 3, 6, 6);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 2, y - 3, 3, 3);
  ctx.fillStyle = "#a8c8e4"; ctx.fillRect(x + 1, y + 1, 2, 2);
}

function drawHailImpact(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.45;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  const cx = Math.round(e.pos.x - camX);
  const cy = Math.round(e.pos.y - camY);
  const R = (e.data?.radius as number) ?? 60;
  const t = 1 - life;
  ctx.save();
  ctx.globalAlpha = life;
  // Pixel-art icy shards radiating outward — no radial gradient.
  const shards = 10;
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + t * 0.6;
    const len = R * (0.35 + t * 0.55);
    const steps = Math.max(3, Math.floor(len / 6));
    for (let s = 0; s < steps; s++) {
      const rr = (s / steps) * len;
      const px = Math.round(cx + Math.cos(a) * rr);
      const py = Math.round(cy + Math.sin(a) * rr);
      const size = s < 2 ? 4 : s < 4 ? 3 : 2;
      const shade = s < 2 ? "#ffffff" : s < 5 ? "#dbe9f7" : s < 8 ? "#8fb0d4" : "#4a6a90";
      ctx.fillStyle = shade;
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
    }
  }
  // Central shatter cluster — chunky ice pixels
  const cluster: Array<[number, number, string]> = [
    [-2, -2, "#dbe9f7"], [1, -3, "#ffffff"], [3, 0, "#8fb0d4"],
    [-3, 1, "#8fb0d4"], [0, 2, "#dbe9f7"], [-4, -1, "#4a6a90"], [2, 3, "#4a6a90"],
  ];
  for (const [dx, dy, col] of cluster) {
    ctx.fillStyle = col;
    ctx.fillRect(cx + dx * 2, cy + dy * 2, 3, 3);
  }
  ctx.restore();
}

function drawFireball(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const t = e.animT || 0;
  ctx.save();
  const trailLen = 10;
  for (let i = trailLen; i >= 1; i--) {
    const tx = x - e.vel.x * 0.02 * i;
    const ty = y - e.vel.y * 0.02 * i;
    const k = i / trailLen;
    ctx.globalAlpha = (1 - k) * 0.85;
    const sz = Math.max(2, Math.round(12 - k * 10));
    ctx.fillStyle = i < 3 ? "#fff4b0" : i < 6 ? "#ffb040" : i < 9 ? "#ff5010" : "#8a1a00";
    ctx.fillRect(Math.round(tx - sz / 2), Math.round(ty - sz / 2), sz, sz);
  }
  ctx.globalAlpha = 1;
  const flick = Math.sin(t * 30) * 1.5;
  ctx.fillStyle = "#7a1400"; ctx.fillRect(x - 10, y - 10, 20, 20);
  ctx.fillStyle = "#ff3010"; ctx.fillRect(x - 9, y - 9, 18, 18);
  ctx.fillStyle = "#ff7020"; ctx.fillRect(x - 7 + flick, y - 7, 14, 14);
  ctx.fillStyle = "#ffb050"; ctx.fillRect(x - 5, y - 5, 10, 10);
  ctx.fillStyle = "#ffe090"; ctx.fillRect(x - 3, y - 3 + flick, 6, 6);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 2, y - 2, 4, 4);
  ctx.fillStyle = "#ffd070";
  for (let i = 0; i < 6; i++) {
    const a = t * 6 + i;
    const rr = 12 + (i % 3) * 3;
    ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr), 2, 2);
  }
  ctx.restore();
}

function drawFireExplosion(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const maxTtl = (e.data?.maxTtl as number) ?? 0.4;
  const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / maxTtl));
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const R = ((e.data?.radius as number) ?? 90) * 1.35;
  const rNow = R * (1 - life * 0.85) + 12;
  ctx.save();
  ctx.globalAlpha = life * 0.6;
  const smoke = ctx.createRadialGradient(cx, cy, rNow * 0.4, cx, cy, rNow * 1.25);
  smoke.addColorStop(0, "rgba(80,20,0,0.6)");
  smoke.addColorStop(1, "rgba(60,20,10,0)");
  ctx.fillStyle = smoke;
  ctx.beginPath(); ctx.arc(cx, cy, rNow * 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = life;
  const grd = ctx.createRadialGradient(cx, cy, rNow * 0.15, cx, cy, rNow);
  grd.addColorStop(0, "#ffffff");
  grd.addColorStop(0.25, "#fff2b0");
  grd.addColorStop(0.55, "#ff8020");
  grd.addColorStop(0.85, "#c02010");
  grd.addColorStop(1, "rgba(80,20,0,0)");
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, rNow, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = life * 0.8;
  ctx.strokeStyle = "#ffd070"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, rNow * 0.85, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = life;
  const embers = 22;
  for (let i = 0; i < embers; i++) {
    const a = (i / embers) * Math.PI * 2 + (1 - life) * 2;
    const rr = rNow * (0.75 + ((i * 13) % 7) / 20);
    const px = Math.round(cx + Math.cos(a) * rr);
    const py = Math.round(cy + Math.sin(a) * rr);
    ctx.fillStyle = i % 3 === 0 ? "#fff4b0" : i % 3 === 1 ? "#ff8020" : "#ffcc40";
    ctx.fillRect(px - 1, py - 1, 3, 3);
    ctx.fillStyle = "#3a0800"; ctx.fillRect(px, py, 1, 1);
  }
  ctx.restore();
}

function drawFirstbornCloud(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const particles = e.data?.particles as Array<{ ox: number; oy: number; phase: number; amp: number; size: number }> | undefined;
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const t = e.animT;
  const r = (e.data?.radius as number) ?? 95;
  const maxTtl = (e.data?.maxTtl as number) ?? 6;
  const remaining = (e.ttl ?? 0) / maxTtl;
  let fade = 1;
  if (remaining > 0.85) fade = (1 - remaining) / 0.15;
  else if (remaining < 0.3) fade = remaining / 0.3;
  fade = Math.max(0, Math.min(1, fade));
  ctx.save();
  ctx.globalAlpha = 0.35 * fade;
  const halo = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.35);
  halo.addColorStop(0, "rgba(255,250,220,0.95)");
  halo.addColorStop(0.5, "rgba(255,240,180,0.4)");
  halo.addColorStop(1, "rgba(255,240,180,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.85 * fade;
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.6, "rgba(255,250,210,0.7)");
  core.addColorStop(1, "rgba(255,250,210,0)");
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (particles) {
    for (const p of particles) {
      const jx = Math.cos(t * 2 + p.phase) * p.amp;
      const jy = Math.sin(t * 2.5 + p.phase * 1.3) * p.amp;
      const shimmer = 0.55 + 0.45 * Math.sin(t * 5 + p.phase * 2);
      ctx.globalAlpha = fade * shimmer;
      ctx.fillStyle = shimmer > 0.85 ? "#ffffff" : "#fff4c0";
      const x = Math.round(cx + p.ox + jx);
      const y = Math.round(cy + p.oy + jy);
      ctx.fillRect(x, y, p.size, p.size);
      if (shimmer > 0.9) {
        ctx.fillStyle = "#ffd070";
        ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + p.size, y, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawGnatSwarm(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number) {
  const particles = e.data?.particles as Array<{ ox: number; oy: number; phase: number; amp: number }> | undefined;
  if (!particles) return;
  const cx = e.pos.x - camX;
  const cy = e.pos.y - camY;
  const t = e.animT;
  const r = (e.data?.radius as number) ?? 55;
  const maxTtl = (e.data?.maxTtl as number) ?? 5;
  const remaining = (e.ttl ?? 0) / maxTtl;
  let fade = 1;
  if (remaining > 0.85) fade = (1 - remaining) / 0.15;
  else if (remaining < 0.3) fade = remaining / 0.3;
  fade = Math.max(0, Math.min(1, fade));
  ctx.save();
  ctx.globalAlpha = 0.18 * fade;
  const grd = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
  grd.addColorStop(0, "rgba(40,30,20,0.75)");
  grd.addColorStop(1, "rgba(40,30,20,0)");
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (const p of particles) {
    const jx = Math.cos(t * 3 + p.phase) * p.amp;
    const jy = Math.sin(t * 3.7 + p.phase * 1.3) * p.amp;
    const x = Math.round(cx + p.ox + jx);
    const y = Math.round(cy + p.oy + jy);
    const flap = Math.sin(t * 26 + p.phase * 3) > 0;
    ctx.globalAlpha = fade * 0.9;
    ctx.fillStyle = "rgba(70,55,40,0.75)";
    if (flap) { ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1); }
    else { ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); }
    ctx.fillStyle = "#0a0805"; ctx.fillRect(x - 1, y, 2, 2);
    ctx.fillStyle = "#4a341f"; ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;
}

// ---------------- Companions (per-NPC procedural renderer) ----------------
// Every companion is drawn on the same 3-pixel grid used for Moses so silhouettes
// share pixel density, palette weight and shading language. Each companion has
// its own body + headgear + weapon so no two can be confused at a glance.
//
// Animation states, all driven from `e.data`:
//   - walking: alternates leg positions each animation half-step
//   - attack:  windup pose (arm cocked) -> swing pose (weapon extended)
//   - downed:  flat body + red X marker, sinks to the ground
//   - standup: brief kneeling rise before returning to normal
//   - summon:  1s golden light with sparkles; companion is invulnerable
type NpcIdT = import("./types").NpcId;

const CPX = 3; // one companion pixel = 3 screen pixels (same as Moses)

// Per-companion palette + drawer selectors.
type CompanionArt = {
  robe: string; robeShade: string; trim: string;
  skin: string; skinShade: string;
  hair: string; hairShade: string;
  head: string; headAcc: string;
  drawHead: (px: PxDraw, walk: number) => void;
  drawWeapon: (ctx: CanvasRenderingContext2D, x: number, y: number, bob: number, flip: number, pose: AttackPose) => void;
  // If true, this companion has a broader torso silhouette (warriors).
  broad?: boolean;
};

type PxDraw = (dx: number, dy: number, w: number, h: number, color: string) => void;

type AttackPose = {
  /** -1..0 during windup (arm cocked back), 0..1 during swing (arm forward). */
  swing: number;
  /** true while windup is playing. */
  windup: boolean;
  /** true while swing is playing. */
  active: boolean;
};

const COMPANION_ART: Partial<Record<NpcIdT, CompanionArt>> = {
  bithiah: {
    robe: "#e6c261", robeShade: "#a17048", trim: "#3060c0",
    skin: "#e6c39a", skinShade: "#c99a6c",
    hair: "#2b1d14", hairShade: "#4a2c18",
    head: "#3060c0", headAcc: "#e6c261",
    drawHead: (px) => {
      // Egyptian princess nemes — blue+gold striped
      for (let i = 0; i < 8; i++) px(-4 + i, -27, 1, 5, i % 2 === 0 ? "#3060c0" : "#e6c261");
      px(-5, -22, 10, 1, "#e6c261"); px(-5, -22, 10, 1, "#c9700a");
      // Side flaps
      px(-6, -22, 1, 5, "#3060c0"); px(5, -22, 1, 5, "#3060c0");
      px(-6, -20, 1, 1, "#e6c261"); px(5, -20, 1, 1, "#e6c261");
      // Face — kohl eyes
      px(-3, -22, 6, 6, "#e6c39a");
      px(-3, -20, 6, 1, "#c99a6c");
      px(-3, -21, 2, 1, "#2b1d14"); px(1, -21, 2, 1, "#2b1d14");
      // Uraeus
      px(-1, -29, 2, 2, "#e6c261"); px(-1, -28, 2, 1, "#a12b2b");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Papyrus/reed sceptre — tall gold rod ending in a lotus flower.
      const cocked = pose.windup ? -0.6 : (pose.active ? -0.3 + pose.swing * 1.4 : -0.25);
      ctx.save();
      ctx.translate(x + flip * 8 * CPX, y + (-14 * CPX) + bob);
      ctx.rotate(cocked * flip);
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(0, -1, 42, 3);
      ctx.fillStyle = "#e6c261"; ctx.fillRect(0, 0, 42, 1);
      // Lotus tip
      ctx.fillStyle = "#e6c261"; ctx.fillRect(38, -6, 8, 3);
      ctx.fillStyle = "#c9700a"; ctx.fillRect(38, -3, 8, 2);
      ctx.fillStyle = "#3060c0"; ctx.fillRect(40, -8, 4, 3);
      ctx.restore();
    },
  },
  aaron: {
    robe: "#d06544", robeShade: "#8f3a26", trim: "#e6c261",
    skin: "#e6c39a", skinShade: "#c99a6c",
    hair: "#f6efdc", hairShade: "#c9a05a",
    head: "#f6efdc", headAcc: "#3060c0",
    drawHead: (px) => {
      // White high-priest turban with gold band + blue plaque (Exodus 28)
      px(-5, -27, 10, 2, "#f6efdc");
      px(-6, -25, 12, 3, "#f6efdc");
      px(-6, -25, 12, 1, "#d8b98a");
      // Gold band + blue tzitz
      px(-6, -23, 12, 1, "#e6c261");
      px(-2, -22, 4, 1, "#3060c0");
      // Face + full grey beard
      px(-3, -22, 6, 5, "#e6c39a");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      px(-4, -17, 8, 4, "#f6efdc");
      px(-4, -17, 8, 1, "#d8b98a");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Sacred rod that budded (Numbers 17) — dark wood with gold band + almond bud
      const ang = pose.windup ? -2.0 : (pose.active ? -1.8 + pose.swing * 2.4 : -1.2);
      ctx.save();
      ctx.translate(x + flip * 5 * CPX, y + (-18 * CPX) + bob);
      ctx.rotate(ang * flip);
      ctx.fillStyle = "#2b1d14"; ctx.fillRect(-3, -2, 44, 4);
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(-3, -1, 44, 2);
      ctx.fillStyle = "#e6c261"; ctx.fillRect(18, -2, 3, 4); // gold band
      ctx.fillStyle = "#f4e2c1"; ctx.fillRect(40, -4, 5, 4); // almond bud
      ctx.fillStyle = "#e6c261"; ctx.fillRect(40, -6, 5, 2);
      ctx.restore();
    },
  },
  miriam: {
    robe: "#d97e8c", robeShade: "#8a4753", trim: "#e6c261",
    skin: "#e6c39a", skinShade: "#c99a6c",
    hair: "#4a2c18", hairShade: "#2b1d14",
    head: "#c94a6a", headAcc: "#e6c261",
    drawHead: (px) => {
      // Rose veil covering hair, gold trim
      px(-5, -27, 10, 3, "#c94a6a");
      px(-5, -27, 10, 1, "#e6c261");
      px(-6, -24, 12, 4, "#d97e8c");
      px(-6, -24, 12, 1, "#c94a6a");
      // Face
      px(-3, -22, 6, 5, "#e6c39a");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      // Braid falling on shoulder
      px(4, -19, 2, 5, "#4a2c18");
      px(4, -19, 2, 1, "#2b1d14");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Bronze bowl of water held forward, sloshes then splashes on swing.
      const bx = x + flip * 9 * CPX;
      const by = y + (-14 * CPX) + bob;
      const tilt = pose.active ? pose.swing * 0.6 * flip : 0;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(-9, 0, 18, 3);
      ctx.fillStyle = "#c9700a"; ctx.fillRect(-9, 2, 18, 2);
      ctx.fillStyle = "#3060c0"; ctx.fillRect(-8, -3, 16, 4);
      ctx.fillStyle = "#7fc7ff"; ctx.fillRect(-8, -3, 16, 1);
      ctx.restore();
      // Splash arc during swing
      if (pose.active && pose.swing > 0.1) {
        ctx.save();
        ctx.globalAlpha = 1 - pose.swing * 0.5;
        for (let i = 0; i < 6; i++) {
          const t = i / 5;
          const rx = bx + flip * (6 + t * 40);
          const ry = by - 2 - Math.sin(t * Math.PI) * (14 + pose.swing * 8);
          ctx.fillStyle = i % 2 ? "#7fc7ff" : "#dbe9f7";
          ctx.fillRect(Math.round(rx - 2), Math.round(ry - 2), 4, 4);
        }
        ctx.restore();
      }
    },
  },
  jethro: {
    robe: "#8a6d9e", robeShade: "#4d3a5c", trim: "#c9a05a",
    skin: "#d8b98a", skinShade: "#a17048",
    hair: "#e6dcc0", hairShade: "#a17048",
    head: "#4d3a5c", headAcc: "#c9a05a",
    drawHead: (px) => {
      // Wrapped Midianite hood — earthy purple with sand trim.
      px(-5, -27, 10, 2, "#4d3a5c");
      px(-6, -26, 12, 4, "#4d3a5c");
      px(-6, -22, 12, 1, "#c9a05a");
      // Old face
      px(-3, -22, 6, 5, "#d8b98a");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      // Long white beard
      px(-4, -17, 8, 6, "#f6efdc");
      px(-4, -17, 8, 1, "#d8b98a");
      px(-3, -12, 6, 2, "#f6efdc");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Tall pilgrim walking staff with wrapped grip; rises on swing.
      const ang = pose.windup ? 0.4 : (pose.active ? 0.15 - pose.swing * 0.9 : 0.1);
      ctx.save();
      ctx.translate(x + flip * 8 * CPX, y + (-14 * CPX) + bob);
      ctx.rotate(ang * flip);
      ctx.strokeStyle = "#2b1d14"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 30); ctx.stroke();
      ctx.strokeStyle = "#8a5a34"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 30); ctx.stroke();
      ctx.strokeStyle = "#b48355"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 30); ctx.stroke();
      // Leather wrap grip
      ctx.fillStyle = "#4d3a5c"; ctx.fillRect(-3, 4, 6, 8);
      ctx.fillStyle = "#c9a05a"; ctx.fillRect(-3, 5, 6, 1); ctx.fillRect(-3, 9, 6, 1);
      // Rounded top knob
      ctx.fillStyle = "#5a3820"; ctx.beginPath(); ctx.arc(0, -18, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },
  },
  zipporah: {
    robe: "#4d7a3e", robeShade: "#2d5a3d", trim: "#c9a05a",
    skin: "#c99a6c", skinShade: "#8a5a34",
    hair: "#2b1d14", hairShade: "#4a2c18",
    head: "#a12b2b", headAcc: "#e6c261",
    drawHead: (px) => {
      // Red desert scarf with gold coins on brow.
      px(-5, -27, 10, 3, "#a12b2b");
      px(-6, -25, 12, 3, "#a12b2b");
      px(-5, -24, 10, 1, "#e6c261");
      // Coin fringe
      px(-4, -23, 1, 1, "#e6c261"); px(-1, -23, 1, 1, "#e6c261"); px(2, -23, 1, 1, "#e6c261");
      // Face
      px(-3, -22, 6, 5, "#c99a6c");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      // Loose hair on shoulder
      px(-6, -19, 2, 6, "#2b1d14"); px(4, -19, 2, 6, "#2b1d14");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Curved bronze dagger — quick slash.
      const ang = pose.windup ? -1.5 : (pose.active ? -1.2 + pose.swing * 2.6 : -0.6);
      ctx.save();
      ctx.translate(x + flip * 6 * CPX, y + (-12 * CPX) + bob);
      ctx.rotate(ang * flip);
      // handle
      ctx.fillStyle = "#4d3a5c"; ctx.fillRect(-2, -2, 8, 4);
      ctx.fillStyle = "#e6c261"; ctx.fillRect(-2, -2, 8, 1);
      // curved blade
      ctx.fillStyle = "#dbe9f7";
      ctx.beginPath();
      ctx.moveTo(6, -3); ctx.quadraticCurveTo(20, -8, 26, -2);
      ctx.lineTo(26, 2); ctx.quadraticCurveTo(20, -3, 6, 3);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a0a0a0";
      ctx.beginPath();
      ctx.moveTo(6, -3); ctx.quadraticCurveTo(20, -8, 26, -2);
      ctx.lineTo(26, 0); ctx.quadraticCurveTo(20, -5, 6, -1);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    },
  },
  joshua: {
    robe: "#3060c0", robeShade: "#0f1b3d", trim: "#e6c261",
    skin: "#c99a6c", skinShade: "#8a5a34",
    hair: "#2b1d14", hairShade: "#4a2c18",
    head: "#b98550", headAcc: "#e6c261",
    broad: true,
    drawHead: (px) => {
      // Bronze conical warrior helmet with cheek guards.
      px(-4, -28, 8, 2, "#b98550");
      px(-5, -26, 10, 4, "#b98550");
      px(-5, -26, 10, 1, "#e6c261");
      px(-5, -23, 10, 1, "#7a5230");
      // Cheek guards
      px(-6, -22, 1, 4, "#b98550"); px(5, -22, 1, 4, "#b98550");
      px(-6, -22, 1, 1, "#7a5230"); px(5, -22, 1, 1, "#7a5230");
      // Face
      px(-3, -22, 6, 5, "#c99a6c");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      // Short warrior beard
      px(-3, -17, 6, 2, "#2b1d14");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Iron-tipped spear — pulled back on windup, thrust forward on swing.
      const push = pose.windup ? -6 : (pose.active ? -4 + pose.swing * 22 : 0);
      ctx.save();
      ctx.translate(x + flip * (6 * CPX + push), y + (-14 * CPX) + bob);
      ctx.scale(flip, 1);
      ctx.fillStyle = "#2b1d14"; ctx.fillRect(-6, -2, 44, 4);
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(-6, -1, 44, 2);
      ctx.fillStyle = "#e6c261"; ctx.fillRect(24, -2, 3, 4); // grip band
      // Leaf-shaped blade
      ctx.fillStyle = "#dbe9f7";
      ctx.beginPath();
      ctx.moveTo(38, -2); ctx.lineTo(50, -5); ctx.lineTo(56, 0);
      ctx.lineTo(50, 5); ctx.lineTo(38, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a0a0a0";
      ctx.beginPath();
      ctx.moveTo(38, -2); ctx.lineTo(50, -5); ctx.lineTo(56, 0);
      ctx.lineTo(50, 0); ctx.lineTo(38, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    },
  },
  hur: {
    robe: "#a12b2b", robeShade: "#5a1a1a", trim: "#e6c261",
    skin: "#c99a6c", skinShade: "#8a5a34",
    hair: "#e6dcc0", hairShade: "#a17048",
    head: "#a12b2b", headAcc: "#e6c261",
    broad: true,
    drawHead: (px) => {
      // Red warrior headband, salt-and-pepper hair, full beard.
      px(-5, -27, 10, 3, "#a17048"); // hair
      px(-5, -27, 10, 1, "#7a5230");
      px(-5, -24, 10, 1, "#a12b2b"); // headband
      px(-5, -24, 10, 1, "#e6c261");
      // Face
      px(-3, -22, 6, 5, "#c99a6c");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      // Grey beard
      px(-4, -17, 8, 5, "#d8b98a");
      px(-4, -17, 8, 1, "#a17048");
      px(-3, -14, 6, 2, "#f6efdc");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Bronze sword — vertical cock, wide diagonal slash.
      const ang = pose.windup ? -1.9 : (pose.active ? -1.6 + pose.swing * 2.5 : -1.0);
      ctx.save();
      ctx.translate(x + flip * 6 * CPX, y + (-16 * CPX) + bob);
      ctx.rotate(ang * flip);
      // hilt
      ctx.fillStyle = "#4d3a5c"; ctx.fillRect(-2, 0, 4, 6);
      ctx.fillStyle = "#e6c261"; ctx.fillRect(-4, 6, 8, 3); // crossguard
      ctx.fillStyle = "#c9700a"; ctx.fillRect(-4, 8, 8, 1);
      // pommel
      ctx.fillStyle = "#e6c261"; ctx.fillRect(-2, -2, 4, 2);
      // blade
      ctx.fillStyle = "#dbe9f7"; ctx.fillRect(-2, 9, 4, 28);
      ctx.fillStyle = "#a0a0a0"; ctx.fillRect(-2, 9, 2, 28);
      ctx.fillStyle = "#f6efdc"; ctx.fillRect(1, 9, 1, 28);
      // Swing arc
      if (pose.active && pose.swing > 0.1) {
        ctx.globalAlpha = (1 - pose.swing) * 0.6;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 20, 22, -Math.PI / 3, Math.PI / 3); ctx.stroke();
      }
      ctx.restore();
    },
  },
  elder: {
    robe: "#4d3a5c", robeShade: "#2b1d14", trim: "#c9a05a",
    skin: "#d8b98a", skinShade: "#a17048",
    hair: "#f6efdc", hairShade: "#c9a05a",
    head: "#7a5230", headAcc: "#c9a05a",
    drawHead: (px) => {
      // Dark shepherd's hood, deep-set face, long white beard.
      px(-6, -27, 12, 3, "#4d3a5c");
      px(-6, -25, 12, 4, "#4d3a5c");
      px(-6, -25, 12, 1, "#2b1d14");
      px(-6, -21, 12, 1, "#c9a05a");
      // Face (in hood shadow)
      px(-3, -22, 6, 4, "#d8b98a");
      px(-3, -22, 6, 1, "#a17048");
      px(-3, -20, 2, 1, "#2b1d14"); px(1, -20, 2, 1, "#2b1d14");
      // Long beard
      px(-4, -18, 8, 6, "#f6efdc");
      px(-4, -18, 8, 1, "#d8b98a");
      px(-3, -12, 6, 3, "#f6efdc");
    },
    drawWeapon: (ctx, x, y, bob, flip, pose) => {
      // Shepherd's crook (older, weathered) — planted normally, small overhead lift on swing.
      const ang = pose.windup ? -0.6 : (pose.active ? -0.35 + pose.swing * 0.7 : -0.2);
      ctx.save();
      ctx.translate(x + flip * 7 * CPX, y + (-14 * CPX) + bob);
      const facing = flip === -1 ? -1 : 1;
      ctx.rotate(ang * facing);
      // Reuse shared shepherd staff renderer at length 54.
      drawShepherdStaff(ctx, 0, 0, 0, facing, 54);
      ctx.restore();
    },
  },
};

function drawCompanion(ctx: CanvasRenderingContext2D, e: Entity, camX: number, camY: number, s: GameState): boolean {
  const art = COMPANION_ART[e.kind as NpcIdT];
  if (!art) return false;
  const x = Math.round(e.pos.x - camX);
  const y = Math.round(e.pos.y - camY);
  const flip = e.facing === -1 ? -1 : 1;
  const d = e.data ?? {};

  const summonUntil = d.summonUntil as number | undefined;
  const inSummon = !!summonUntil && s.now < summonUntil;
  const downed = d.downedUntil != null;
  const standupUntil = d.standupUntil as number | undefined;
  const standing = !!standupUntil && s.now < standupUntil && !downed;

  const walking = Math.hypot(e.vel.x, e.vel.y) > 5;
  const walkFrame = walking ? (Math.floor(e.animT * 1.2) & 1) : 0;
  const bob = walking ? (walkFrame === 0 ? 0 : -1) * CPX : 0;

  // Attack pose extraction
  const attackT = (d.attackT as number | undefined) ?? 0;
  const attackTMax = (d.attackTMax as number | undefined) ?? 0.4;
  const windupDur = (d.attackWindup as number | undefined) ?? 0.18;
  const swingDur = (d.attackSwing as number | undefined) ?? 0.22;
  let pose: AttackPose = { swing: 0, windup: false, active: false };
  if (attackT > 0) {
    if (attackT > attackTMax - windupDur) {
      // Windup phase
      pose = { swing: 0, windup: true, active: false };
    } else {
      // Swing phase (progress 0..1)
      const p = 1 - attackT / swingDur;
      pose = { swing: Math.max(0, Math.min(1, p)), windup: false, active: true };
    }
  }

  // Pixel-art ground shadow (stays under the body, even when downed)
  drawPixelShadow(ctx, x, y + 11, 30, {
    px: CPX, alpha: 0.26, seed: e.id, phase: e.animT, sway: downed ? 0 : 0.8,
  });


  // ---------- Downed pose ----------
  if (downed) {
    const px: PxDraw = (dx, dy, w, h, color) => {
      ctx.fillStyle = color;
      const rx = flip === 1 ? x + dx * CPX : x - (dx + w) * CPX;
      // Rotated: draw body horizontally low on the ground.
      ctx.fillRect(rx, y + (dy + 4) * CPX, w * CPX, h * CPX);
    };
    ctx.save();
    ctx.globalAlpha = 0.75;
    // Simple prone silhouette using palette
    for (let i = 0; i < 14; i++) px(-7 + i, 0, 1, 3, i < 3 || i > 10 ? art.skin : art.robe);
    for (let i = 0; i < 14; i++) px(-7 + i, 3, 1, 1, art.robeShade);
    ctx.restore();
    // Red X marker
    ctx.strokeStyle = "#e04030"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 6, y - 4); ctx.lineTo(x + 6, y + 4);
    ctx.moveTo(x + 6, y - 4); ctx.lineTo(x - 6, y + 4); ctx.stroke();
    ctx.fillStyle = "#f0e0a0"; ctx.font = "700 10px Nunito, sans-serif"; ctx.textAlign = "center";
    const remain = Math.max(0, Math.ceil((d.downedUntil as number) - s.now));
    ctx.fillText(`${remain}s`, x, y - 12);
    return true;
  }

  // ---------- Standup: rising / kneeling ----------
  const crouch = standing ? Math.round((1 - (standupUntil! - s.now) / 0.6) * -8) + 8 : 0;
  const bodyBob = bob + crouch * CPX;

  const px: PxDraw = (dx, dy, w, h, color) => {
    ctx.fillStyle = color;
    const rx = flip === 1 ? x + dx * CPX : x - (dx + w) * CPX;
    ctx.fillRect(rx, y + dy * CPX + bodyBob, w * CPX, h * CPX);
  };

  // ---------- Legs (walk cycle) ----------
  if (!standing) {
    if (walkFrame === 0) {
      px(-4, 0, 3, 6, art.robeShade); px(1, 0, 3, 6, art.robeShade);
    } else {
      px(-5, 0, 3, 6, art.robeShade); px(2, 0, 3, 6, art.robeShade);
    }
    // Feet / sandals
    px(-4 - (walkFrame === 0 ? 0 : 1), 6, 3, 1, "#2b1d14");
    px(1 + (walkFrame === 0 ? 0 : 1), 6, 3, 1, "#2b1d14");
  } else {
    // Kneeling
    px(-5, 2, 4, 4, art.robeShade); px(1, 2, 4, 4, art.robeShade);
    px(-5, 6, 10, 1, "#2b1d14");
  }

  // ---------- Robe / torso ----------
  const bw = art.broad ? 15 : 14;
  const bx = art.broad ? -7 : -7;
  px(bx, -14, bw, 15, art.robe);
  // Vertical crease shading
  px(bx + 1, -12, 1, 12, art.robeShade);
  px(bx + bw - 2, -12, 1, 12, art.robeShade);
  // Waist sash / trim band
  px(bx, -5, bw, 1, art.trim);
  px(bx, -4, bw, 1, art.robeShade);
  // Hem
  px(bx, 0, bw, 1, art.robeShade);
  // Chest highlight
  px(bx + 3, -13, bw - 6, 1, "#ffffff");
  ctx.globalAlpha = 0.15; px(bx + 3, -13, bw - 6, 1, "#ffffff"); ctx.globalAlpha = 1;

  // ---------- Arms ----------
  const armY = pose.windup ? -12 : (pose.active ? -13 + pose.swing * -1 : -12);
  // Rear arm always hangs
  px(bx - 1, armY, 2, 8, art.robe);
  px(bx - 1, armY + 6, 2, 2, art.skinShade);
  // Front arm — cocks back on windup, extends forward on swing
  const frontArmDx = pose.windup ? bx + bw - 3 : (pose.active ? bx + bw : bx + bw - 1);
  px(frontArmDx, armY, 2, 6, art.robe);
  px(frontArmDx, armY + 5, 2, 2, art.skin); // hand

  // ---------- Head ----------
  art.drawHead(px, walkFrame);

  // ---------- Weapon ----------
  if (!standing) {
    art.drawWeapon(ctx, x, y, bodyBob, flip, pose);
  }

  // ---------- Summon glow ----------
  if (inSummon) {
    const t = 1 - (summonUntil! - s.now) / 1.0; // 0..1
    ctx.save();
    // Vertical light pillar (fades in then out)
    const alpha = Math.sin(Math.min(1, t * 1.4) * Math.PI) * 0.85;
    ctx.globalAlpha = alpha * 0.45;
    const grad = ctx.createLinearGradient(x, y - 90, x, y + 12);
    grad.addColorStop(0, "rgba(255,240,150,0)");
    grad.addColorStop(0.5, "rgba(255,225,120,0.9)");
    grad.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - 22, y - 90, 44, 100);
    // Pulsing ring at feet
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#ffe680"; ctx.lineWidth = 3;
    const rr = 10 + Math.sin(t * Math.PI * 3) * 4 + t * 14;
    ctx.beginPath(); ctx.ellipse(x, y + 10, rr, rr * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#fff4b0"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y + 10, rr * 0.7, rr * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
    // Rising sparkles
    for (let i = 0; i < 10; i++) {
      const seed = i * 0.6180339;
      const px2 = (seed + t * 0.35) % 1;
      const sx0 = x + Math.round((seed * 30 - 15));
      const sy0 = y + 8 - Math.round(px2 * 70);
      const sz = ((i + Math.floor(t * 6)) & 1) ? 3 : 2;
      ctx.globalAlpha = alpha * (1 - px2);
      ctx.fillStyle = i % 3 === 0 ? "#fff4b0" : "#ffcf60";
      ctx.fillRect(sx0 - sz / 2, sy0 - sz / 2, sz, sz);
    }
    // Bright flash at spawn moment
    if (t < 0.15) {
      ctx.globalAlpha = 1 - t / 0.15;
      ctx.fillStyle = "#fffbe0";
      ctx.beginPath(); ctx.arc(x, y - 12, 30 * (t / 0.15 + 0.4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- HP bar ----------
  const barW = 28;
  const barX = x - barW / 2;
  const barY = y - 34 * CPX / 3 - 6; // just above head
  ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
  ctx.fillStyle = "#1e5a1e"; ctx.fillRect(barX, barY, barW, 3);
  ctx.fillStyle = "#4ec24e"; ctx.fillRect(barX, barY, barW * Math.max(0, e.hp / e.maxHp), 3);

  return true;
}



// ---------- shop weapon visuals (temporary pixel shapes until final PNGs) ----------
/** Weapon / staff effects lying on the ground: drawn before everyone, under Moses. */
function isGroundWeaponFx(e: Entity): boolean {
  return e.kind === 'whirlpool' || e.kind === 'maceimpact' || e.kind === 'staffring' || (e.kind === 'firering' && !!e.data?.grow);
}

/** Sprite boxes of the enemy arts, to find heads (blind eyes) and bodies (bleeding). */
const ENEMY_ART_BOX: Record<string, () => { W: number; H: number; PX: number }> = {
  soldier: () => SOLDIER_ART, axesoldier: () => AXE_ART, shieldsoldier: () => SHIELD_ART, heavysoldier: () => HEAVY_ART,
  agilesoldier: () => AGILE_ART, spearsoldier: () => SPEAR_SOLDIER_ART, spearknight: () => SPEAR_KNIGHT_ART,
  mage: () => MAGE_ART, archer: () => ARCHER_ART, chariotarcher: () => CHARIOT_ART,
  swordsoldier: () => SWORD_SOLDIER_ART, tridentsoldier: () => TRIDENT_ART,
  wolf: () => WOLF_ART, jackal: () => DOG_ART, lion: () => LION_ART, cobra: () => COBRA_ART, camel: () => CAMEL_ART,
};
/** Four-legged foes carry their head in front, not on top. */
const BEAST_HEAD = new Set(['wolf', 'jackal', 'lion', 'camel']);

/** Where each foe's eye sits, measured on its sprite: [screen px ahead of its
 *  centre (in the facing direction), screen px above its position]. */
const ENEMY_EYE: Record<string, readonly [number, number]> = {
  soldier: [4.5, 53.5], axesoldier: [5.6, 57.5], archer: [4.7, 62], shieldsoldier: [7.4, 52.5],
  heavysoldier: [3.6, 86], agilesoldier: [7.8, 40.5], spearsoldier: [5.5, 70.6], spearknight: [33, 82],
  mage: [3.6, 63], chariotarcher: [-39, 106], swordsoldier: [3.2, 61.4], tridentsoldier: [6.2, 64.5], wolf: [20, 14], jackal: [15.3, 22.5], lion: [34.5, 44.5],
  camel: [25.6, 31.5], cobra: [2, 30.5],
};

function enemyBodyBox(e: Entity): { h: number; headX: number; headY: number } {
  const box = ENEMY_ART_BOX[e.kind]?.();
  const h = box ? box.H * box.PX : e.radius * 3;
  const w = box ? box.W * box.PX : e.radius * 2;
  const eye = ENEMY_EYE[e.kind];
  if (eye) return { h, headX: e.pos.x + e.facing * eye[0], headY: e.pos.y - eye[1] };
  const top = e.pos.y + 8 - h;
  if (BEAST_HEAD.has(e.kind)) return { h, headX: e.pos.x + e.facing * w * .36, headY: top + h * .28 };
  return { h, headX: e.pos.x + e.facing * 2, headY: top + h * .25 };
}

/** Divine Light blindness (light pouring from the eyes) and Diamond Staff bleeding. */
function drawEnemyStatusMarks(ctx: CanvasRenderingContext2D, e: Entity, s: GameState, camX: number, camY: number) {
  const blind = Number(e.data?.blindUntil ?? 0) > s.now;
  const bleeding = Number(e.data?.bleedDps ?? 0) > 0 && e.kind !== 'ramses' && !e.data?.enemyChampion;
  if (!blind && !bleeding) return;
  const b = enemyBodyBox(e);
  ctx.save();
  if (bleeding) {
    // Blood drips from the cut and falls to the ground, over and over.
    for (let i = 0; i < 3; i++) {
      const u = (s.now * 1.3 + i / 3 + e.id * .37) % 1;
      const x = Math.round(e.pos.x - camX + (i - 1) * 5 + Math.sin(e.id + i * 2.1) * 2);
      const y0 = e.pos.y - b.h * (.45 - .08 * i), y1 = e.pos.y + 6;
      const y = Math.round(y0 + (y1 - y0) * u * u - camY);
      ctx.globalAlpha = 1 - u * .5;
      ctx.fillStyle = '#9c1018';
      ctx.fillRect(x - 1, y - 2, 2, 3 + Math.round(u * 2));
    }
  }
  if (blind) {
    const left = Number(e.data!.blindUntil) - s.now;
    const a = Math.min(1, left / .4) * (.8 + .2 * Math.sin(s.now * 16 + e.id));
    const hx = b.headX - camX, hy = b.headY - camY;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 8);
    g.addColorStop(0, 'rgba(255,244,190,0.9)'); g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.globalAlpha = a; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
    // Seen from the side: the near eye, and the far one just behind it.
    ctx.fillStyle = '#fffbe6';
    ctx.beginPath(); ctx.arc(hx, hy, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - e.facing * 3, hy, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawWeaponEntity(
  ctx: CanvasRenderingContext2D,
  e: Entity,
  s: GameState,
  camX: number,
  camY: number,
): boolean {
  const k = e.kind;
  if (!["wpnproj", "wpboom", "wpring", "axeline", "maceimpact", "shockwave", "whirlpool", "toxiccloud", "firering", "slowwave", "lightningstrike", "staffflame", "windtrail", "slowprint", "shieldpuff", "spearthrust", "daggerstab", 'swordwind', 'branchwind', 'ringzap', 'harpoonthrow', 'daggerthrow', 'waterorbit', 'godhand', 'staffburst', 'staffring', 'stafftornado', 'staffwave', 'stafflight', 'staffshard'].includes(k)) return false;
  const x = e.pos.x - camX, y = e.pos.y - camY;
  const d = e.data ?? {};
  if (k === "wpnproj" || k === "wpboom" || k === "wpring") {
    const id = k === "wpboom" ? "boomerang" : k === "wpring" ? "ring" : String(d.art ?? "spear");
    // Daggers fly at the height of the hand that threw them.
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(x, y - (id === 'dagger' ? Number(d.lift ?? 28) : 0));
    ctx.rotate(k === "wpboom" ? s.now * 12 : Math.atan2(Number(d.vy ?? 0), Number(d.vx ?? 1)) + Math.PI / 2);
    const scale = id === 'harpoon' ? .95 : k === "wpnproj" ? .8 : .9;
    const evo = Number(d.evo ?? s.loadout?.weapon.evolution ?? 1);
    // A Staff of Moses blessing keeps glowing on the thrown weapon while it flies.
    drawCombatEquipment(ctx, "weapon", id, evo, scale);
    if (d.empowered) {
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .75 + .25 * Math.sin(s.now * 12.6);
      drawCombatEquipment(ctx, "weapon", id, evo, scale);
    }
    ctx.restore();
    if (k === 'wpring') {
      // Gold electric crackle around the spinning ring.
      ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--equip-light').trim();
      const seed = Math.floor(s.now * 18) + e.id;
      for (let b = 0; b < 3; b++) {
        const a0 = seed * 1.7 + b * 2.1;
        ctx.globalAlpha = .75; ctx.lineWidth = 1.5; ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = a0 + i * .35, r = 12 + ((seed + i * 5 + b) % 3) * 3;
          if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    return true;
  }
  ctx.save();
  if (k === "wpnproj") {
    const ang = Math.atan2((d.vy as number) ?? 0, (d.vx as number) ?? 1);
    ctx.translate(x, y);
    ctx.rotate(ang);
    if (d.art === "harpoon") {
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(-14, -1.5, 24, 3);
      ctx.fillStyle = "#b8862f"; ctx.fillRect(10, -2.5, 6, 5);
    } else {
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(-14, -1, 24, 2);
      ctx.fillStyle = "#cfd6dd"; ctx.fillRect(10, -2, 6, 4);
    }
    if (d.trail) {
      ctx.globalAlpha = 0.4; ctx.fillStyle = "#ffe9a8";
      ctx.fillRect(-40, -1, 24, 2); ctx.globalAlpha = 1;
    }
  } else if (k === "wpboom") {
    ctx.translate(x, y);
    ctx.rotate(s.now * 12);
    ctx.strokeStyle = "#c76a4a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0.3, Math.PI - 0.3); ctx.stroke();
    if (d.flash) { ctx.globalAlpha = 0.5; ctx.fillStyle = "#fff3c4"; ctx.fillRect(-2, -2, 4, 4); ctx.globalAlpha = 1; }
  } else if (k === "wpring") {
    ctx.translate(x, y);
    ctx.strokeStyle = d.electric ? "#ffe9a8" : "#e6c261"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
    if (d.electric) {
      ctx.globalAlpha = 0.6; ctx.strokeStyle = "#fffbe0";
      ctx.beginPath(); ctx.arc(0, 0, 9 + Math.sin(s.now * 20) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (k === "axeline") {
    const len = Number(d.len ?? 150), wid = Number(d.wid ?? 22);
    const life = impactLife(s.now, Number(d.impactAt ?? e.born), .45);
    drawWeaponImpact(ctx, 'axe', x, y, len, wid * 1.7, Number(d.angle ?? 0), life);
  } else if (k === "maceimpact") {
    const r = Number(d.r ?? 48);
    const life = impactLife(s.now, Number(d.impactAt ?? e.born), .4);
    if (life > 0) {
      // Supplied ground burst (drawn in the ground pass) plus a fast, wide dust puff.
      const t = 1 - life;
      const dust = getComputedStyle(document.documentElement).getPropertyValue('--equip-sand').trim() ;
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = dust;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + Number(d.rotation ?? 0);
        const dist = r * (.35 + t * 1.15);
        ctx.globalAlpha = .45 * life;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * dist, Math.sin(a) * dist * .55, r * (.22 + t * .3), r * (.14 + t * .2), 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      // The supplied burst is centred on the impact point and mirrored alternately.
      ctx.save(); ctx.translate(x, y); ctx.scale(Number(d.flipX ?? 1), 1);
      // Drawn partly see-through at every level.
      drawSuppliedFx(ctx, 'maceimpact', r * 2.4 * (.85 + .15 * Math.min(1, t * 4)), .5, .5, Math.min(1, life * 2) * .72);
      ctx.restore();
    }
  } else if (k === "shockwave") {
    const life = 1 - Math.max(0, Math.min(1, (e.ttl ?? 0) / 0.35));
    ctx.globalAlpha = 0.5 * (1 - life);
    ctx.strokeStyle = "#f4e2c1"; ctx.lineWidth = 3;
    // Front-only shockwaves (Branch III) draw the half ring Moses faces.
    const a0 = d.front ? (s.player.facing === 1 ? -Math.PI / 2 : Math.PI / 2) : 0;
    ctx.beginPath(); ctx.arc(x, y, 20 + life * ((d.r as number) ?? 90), a0, a0 + (d.front ? Math.PI : Math.PI * 2)); ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (k === "whirlpool") {
    const r = Number(d.r ?? 60);
    const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / 1.6));
    // Rotate around a fixed centre before ground-perspective compression.
    ctx.save(); ctx.translate(x, y); ctx.scale(1, .65);
    drawWeaponImpact(ctx, 'whirlpool', 0, 0, r * 2, r * 2, Math.floor(s.now * 12) * Math.PI / 12, Math.min(1, life * 3) * .8);
    ctx.restore();
  } else if (k === 'swordwind') {
    if (s.now < Number(d.impactAt)) { ctx.restore(); return true; }
    ctx.translate(x, y - 32); ctx.rotate(Number(d.angle));
    // Starts small at the blade tip and grows along its route; larger per level.
    const grow = .35 + .9 * Math.min(1, Number(d.travelled ?? 0) / Math.max(1, Number(d.distance ?? 1) * .5));
    const sc = grow * (SWORD_CROSS_SCALE[Number(d.evo ?? 1) - 1] ?? 1);
    ctx.scale(sc, sc);
    const css = getComputedStyle(document.documentElement);
    const fire = Number(d.evo) >= 3;
    // Levels I-II: monochrome Moses red; III: fire to match its blade.
    const main = css.getPropertyValue(fire ? '--equip-fire' : '--equip-red').trim();
    const core = css.getPropertyValue(fire ? '--equip-light' : '--equip-red').trim();
    ctx.lineCap = 'round';
    for (const angle of [-Math.PI / 4, Math.PI / 4]) {
      ctx.save(); ctx.rotate(angle);
      ctx.globalAlpha = .35; ctx.strokeStyle = main; ctx.lineWidth = fire ? 12 : 10;
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(0, -9, 24, 0); ctx.stroke();
      ctx.globalAlpha = .85; ctx.lineWidth = fire ? 5 : 4; ctx.stroke();
      ctx.globalAlpha = fire ? .9 : .5; ctx.strokeStyle = core; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    }
  } else if (k === 'branchwind') {
    // Supplied wind crescent, same art at every level, larger with evolution,
    // flying toward the attacked foe with its convex side leading.
    const t = (s.now - Number(d.impactAt)) / BRANCH_WIND_TRAVEL.duration;
    if (t < 0 || t > 1) { ctx.restore(); return true; }
    const grip = mosesGrip(s.player.pos.x - camX, s.player.pos.y - camY + 8, s.player.facing);
    const ang = branchWindAngle(s, d);
    const along = BRANCH_WIND_TRAVEL.start + t * BRANCH_WIND_TRAVEL.distance;
    ctx.translate(grip.x + Math.cos(ang) * along, grip.y + Math.sin(ang) * along * .8);
    ctx.rotate(ang + Math.PI);
    const fade = Math.sin(Math.PI * Math.min(1, t * 1.2));
    drawSuppliedFx(ctx, 'branchwind', (BRANCH_WIND_WIDTH[Number(d.evo ?? 1) - 1] ?? 70) * (.8 + .2 * t), .5, .5, fade * .65);
  } else if (k === 'ringzap') {
    const life = Math.max(0, Math.min(1, (e.ttl ?? 0) / .45));
    const css = getComputedStyle(document.documentElement);
    const pts = (d.points as { x: number; y: number }[]) ?? [];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const pt of pts) {
      const px = pt.x - camX, py = pt.y - camY - 20;
      for (const [col, w, al] of [['--equip-light', 5, .35], ['--equip-light', 2, .95]] as const) {
        ctx.globalAlpha = life * al; ctx.strokeStyle = css.getPropertyValue(col).trim(); ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(px + 3, py - 70);
        for (let i = 1; i <= 5; i++) ctx.lineTo(px + (Math.sin(e.id * 7 + i * 3.1 + Math.floor(s.now * 20)) * 8), py - 70 + i * 14);
        ctx.stroke();
      }
      ctx.globalAlpha = life * .6; ctx.fillStyle = css.getPropertyValue('--equip-light').trim();
      ctx.beginPath(); ctx.ellipse(px, py + 20, 16 * (1.3 - life * .3), 6, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (k === 'harpoonthrow' || k === 'daggerthrow') {
    // Pending release; the weapon is still drawn in Moses' hand.
  } else if (k === "spearthrust") {
    // Long horizontal piercing streak from Moses' hand.
    const life = impactLife(s.now, Number(d.impactAt ?? e.born), Number(d.duration ?? .22));
    if (!life) { ctx.restore(); return true; }
    const t = 1 - life;
    const len = Number(d.len ?? 100);
    const grip = mosesGrip(s.player.pos.x - camX, s.player.pos.y - camY + 8, s.player.facing);
    ctx.translate(grip.x, grip.y); ctx.rotate(Number(d.angle ?? 0));
    const reach = len * Math.min(1, t * 3);
    ctx.globalAlpha = life * .7; ctx.fillStyle = "#f5f4dc";
    for (const row of [-4, 0, 4]) {
      ctx.fillRect(Math.round(reach * .2), row, Math.max(1, Math.round(reach * .65)), 1);
      ctx.fillRect(Math.round(reach * .75), row, Math.max(1, Math.round(reach * .18)), 2);
    }
    ctx.globalAlpha = 1;
  } else if (k === "daggerstab") {
    // Phantom daggers stabbing ahead of Moses (visual multi-attack).
    const delay = Number(d.delay ?? 0);
    const t = (0.3 - (e.ttl ?? 0) - delay) / 0.2;
    if (t >= 0 && t <= 1) {
      const f = Number(d.facing ?? 1) || 1;
      const hx = s.player.pos.x - camX + f * 18, hy = s.player.pos.y - camY - 32 + Number(d.row ?? 0) * 11;
      const push = Math.sin(Math.PI * t) * Number(d.reach ?? 34);
      ctx.translate(hx + f * push, hy); ctx.scale(f, 1);
      ctx.globalAlpha = Math.sin(Math.PI * t) * 0.85;
      ctx.rotate(Math.PI / 2);
      drawCombatEquipment(ctx, "weapon", "dagger", s.loadout?.weapon.evolution ?? 1, 0.8);
      ctx.globalAlpha = 1;
    }
  } else if (['staffburst', 'waterorbit', 'godhand', 'staffring', 'stafftornado', 'staffwave', 'stafflight', 'staffshard'].includes(k)) {
    drawStaffSpecial(ctx, e, s, x, y);
  } else if (k === "firering" && d.grow) {
    // Burning Staff: only the supplied ring of fire, turning as it spreads (nothing until it loads).
    drawStaffRing(ctx, 'fire', x, y,
      Number(d.r ?? 120) * (.3 + .7 * Math.min(1, (s.now - e.born) / Math.max(.01, Number(d.ttl0 ?? 1)))),
      (s.now - e.born) * 2.4, Math.min(1, (e.ttl ?? 0) / .3));
  } else if (k === "firering" || k === "slowwave") {
    const r = (d.r as number) ?? 120;
    const life = 1 - Math.max(0, Math.min(1, (e.ttl ?? 0) / Number(d.ttl0 ?? 0.8)));
    ctx.globalAlpha = 0.6 * (1 - life * 0.7);
    ctx.strokeStyle = k === "firering" ? "#e07a3a" : "#4a8fbf";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(x, y, r * (0.3 + life * 0.7), 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (k === "lightningstrike") {
    ctx.globalAlpha = Math.max(0, Math.min(1, (e.ttl ?? 0) / 0.3));
    ctx.strokeStyle = "#fffbe0"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 4, y - 60);
    ctx.lineTo(x - 4, y - 30); ctx.lineTo(x + 5, y - 18); ctx.lineTo(x - 3, y);
    ctx.stroke();
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (k === "staffflame") {
    ctx.fillStyle = "#e07a3a";
    ctx.beginPath(); ctx.arc(x, y, 5 + Math.sin(s.now * 18) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd47a";
    ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (k === "windtrail") {
    ctx.globalAlpha = Math.max(0, Math.min(0.5, (e.ttl ?? 0) / 1.2 * 0.5));
    ctx.fillStyle = "#9fd4e8";
    ctx.fillRect(x - 6, y - 2, 12, 4);
    ctx.globalAlpha = 1;
  } else if (k === "slowprint") {
    ctx.globalAlpha = Math.max(0, Math.min(0.55, (e.ttl ?? 0) / 1.6 * 0.55));
    ctx.fillStyle = "#6fc3c9";
    ctx.fillRect(x - 4, y - 3, 8, 6);
    ctx.globalAlpha = 1;
  } else if (k === "shieldpuff") {
    ctx.globalAlpha = Math.max(0, Math.min(0.7, (e.ttl ?? 0) / 0.3 * 0.7));
    ctx.strokeStyle = "#cfe8ff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 10 + (0.3 - (e.ttl ?? 0)) * 40, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (k === "toxiccloud") {
    // Keep the existing damage zone, but poison is communicated on affected NPCs.
  }
  ctx.restore();
  return true;
}
