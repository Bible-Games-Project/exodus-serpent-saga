// Hit sounds for every Moses weapon except the staff/branch (which keeps Attack 4,
// the "crisp snap hit" the maintainer likes), synthesized from scratch with the
// dsp.ts toolkit: no samples, no paid or AI services (maintainer request
// 2026-12-04 after disliking the Kenney blends). Each sound starts with a short
// crisp snap like Attack 4 and then gets its own body (metal ring, wood, thud,
// debris, water). Two takes per sound (A/B, and C/D for the redone ones in
// RETAKES) are written to public/audio/Library/ClaudeWeapons/ with a pack.json,
// levelled to the loudness of Attack 4 (K-weighted, loudest 200 ms) with a soft
// peak limiter. Rendering is deterministic (seeded), so re-running reproduces the
// same files; pass a file-name prefix to render only those (e.g. axe-hit-c).
//
//   bun scripts/claude-sounds/weapon-synth.ts [file-prefix]
//   bun scripts/build-sound-library.ts
//
// Compare the takes on public/sound-options/weapons.html.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  SR, METAL, STONE, WOOD, ad, add, bp, brown, buf, crackle, drive, env, fade, fadeIn, hp, lp, mix, modal, norm, osc, pink, reverb,
  rr, scaleTau, setSeed, thump, trim, white, type Buf,
} from "./dsp";

const ROOT = join(import.meta.dir, "..", "..");
const FFMPEG = join(import.meta.dir, "..", "reels", "node_modules", "@ffmpeg-installer", "linux-arm64", "ffmpeg");
const REFERENCE = join(ROOT, "public", "audio", "Library", "AttackOptions", "attack-04.mp3");
const OUT = join(ROOT, "public", "audio", "Library", "ClaudeWeapons");

type Take = 0 | 1;
const pick = <T,>(v: Take, a: T, b: T) => (v ? b : a);

// ---------- shared pieces ----------
/** The crisp snap every hit starts with (Attack 4 is mostly this: ~10 ms of 1.5-6 kHz). */
const snap = (fc: number, tau: number, q = 1.1) => ad(bp(white(tau * 8 + 0.01), fc, q), 0.0002, tau);
/** Swept noise band: slices, splats, scrapes. */
const sweep = (d: number, c0: number, c1: number, q: number, attack: number, tau: number) => ad(bp(white(d), [c0, c1], q), attack, tau);
/** Low-passed noise burst with a closing filter: the meaty part of a blow. */
const punch = (d: number, c0: number, c1: number, tau: number) => ad(lp(pink(d), [c0, c1], 0.8), 0.0008, tau);
/** Shimmering metal: the same partials twice, slightly detuned, so they beat. */
const shimmer = (f: number, d: number, tauK: number, detune = 1.004) =>
  mix(d, [[modal(f, d, scaleTau(METAL, tauK)), 0, 1], [modal(f * detune, d, scaleTau(METAL, tauK)), 0, 0.7]]);
/** Scattered pebbles / grit after a ground impact. */
function pebbles(d: number, count: number, lo: number, hi: number, start = 0.03): Buf {
  const out = buf(d);
  for (let i = 0; i < count; i++) {
    const t = start + Math.pow(rr(0, 1), 1.6) * (d - start - 0.06);
    add(out, modal(rr(lo, hi), 0.05, scaleTau(STONE, rr(0.3, 0.7))), t, rr(0.25, 1) * Math.exp(-t * 4));
  }
  return out;
}
/** Water droplet: a quick rising sine chirp. */
const droplet = (f: number, l = 0.03) => ad(osc({ f: [f, f * 2.1], d: l }), 0.0008, l / 3);

/**
 * Mix layers by energy share instead of raw gain: [buffer, start time, share of
 * the total energy]. The shares make the balance explicit (how much snap, how
 * much body), which matters because a low thud carries far more energy per
 * unit of gain than a 5 ms snap.
 */
function layers(d: number, parts: Array<[Buf, number, number]>): Buf {
  return mix(d, parts.map(([b, t, share]) => {
    let e = 0;
    for (const x of b) e += x * x;
    return [b, t, Math.sqrt(share / Math.max(1e-12, e / SR))] as [Buf, number, number];
  }));
}

// ---------- recipes ----------
/** letters: the two take names (A/B unless set); loud: dB relative to Attack 4. */
type Recipe = { file: string; action: string; label: string; letters?: [string, string]; loud?: number; takes: [string, string]; make: (v: Take) => Buf };
const RECIPES: Recipe[] = [
  {
    file: "spear-hit", action: "weapon.spear.hit", label: "Spear hit",
    takes: ["piercing stab", "deeper stab"],
    make: (v) => layers(0.24, [
      [snap(pick(v, 4600, 3900), 0.005, 1.3), 0, 0.3],
      [snap(8500, 0.0015, 0.9), 0, 0.05],
      [sweep(0.06, pick(v, 2400, 2000), 800, 1.8, 0.001, 0.014), 0.002, 0.15],
      [thump(pick(v, 260, 220), pick(v, 120, 100), 0.12, 0.028), 0.004, 0.3],
      [punch(0.08, 1500, 300, 0.015), 0.002, 0.12],
      [modal(pick(v, 2900, 2500), 0.12, scaleTau(METAL, 0.06)), 0.001, 0.08],
    ]),
  },
  {
    file: "sword-hit", action: "weapon.sword.hit", label: "Sword hit",
    takes: ["bright slice + short ring", "rising shing + ring"],
    make: (v) => layers(0.42, [
      [snap(5200, 0.003, 1.2), 0, 0.15],
      [sweep(0.12, pick(v, 3000, 2400), pick(v, 7500, 8500), 2.2, 0.004, 0.03), 0, 0.3],
      [shimmer(pick(v, 1900, 2150), 0.4, 0.2), 0.002, 0.35],
      [thump(220, 110, 0.1, 0.02), 0.003, 0.12],
      [punch(0.06, 2000, 400, 0.012), 0.002, 0.08],
    ]),
  },
  {
    file: "sword-crit", action: "weapon.sword.crit", label: "Sword critical",
    takes: ["heavy slice + long ring", "heavier, lower ring"],
    make: (v) => reverb(env(layers(0.44, [
      [snap(4200, 0.005, 1.0), 0, 0.12],
      [sweep(0.18, 2200, pick(v, 8000, 7000), 2, 0.006, 0.05), 0, 0.25],
      [shimmer(pick(v, 1400, 1180), 0.44, 0.42), 0.002, 0.28],
      [modal(pick(v, 3150, 2700), 0.4, scaleTau(METAL, 0.3)), 0.002, 0.08],
      [thump(pick(v, 170, 150), 70, 0.25, 0.05), 0, 0.17],
      [punch(0.12, 2000, 300, 0.025), 0, 0.1],
    ]), [[0, 1], [0.3, 1], [0.44, 0]]), 0.12, 0.45, 0.5, 0.1),
  },
  {
    file: "dagger-hit", action: "weapon.dagger.hit", label: "Dagger hit",
    takes: ["light metal tick-stab", "thinner tick"],
    make: (v) => layers(0.16, [
      [snap(pick(v, 5200, 5800), 0.0025, 1.4), 0, 0.45],
      [modal(pick(v, 3600, 4200), 0.12, scaleTau(METAL, 0.05)), 0.001, 0.25],
      [sweep(0.04, 3500, 1500, 1.6, 0.0005, 0.008), 0.002, 0.15],
      [thump(pick(v, 330, 380), 170, 0.06, 0.01), 0.002, 0.15],
    ]),
  },
  {
    file: "axe-hit", action: "weapon.axe.hit", label: "Axe hit",
    takes: ["heavy woody chop", "meatier crunch"],
    make: (v) => drive(norm(layers(0.32, [
      [snap(2600, 0.006, 1.0), 0, 0.2],
      [crackle(0.1, (t) => 2500 * Math.exp(-t * 40), pick(v, 1800, 1400), 0.8, 0.0015), 0.003, pick(v, 0.18, 0.24)],
      [modal(pick(v, 260, 220), 0.2, WOOD), 0.001, 0.18],
      [thump(pick(v, 180, 160), 75, 0.2, 0.04), 0.002, 0.25],
      [punch(0.15, 1500, 300, pick(v, 0.035, 0.045)), 0, 0.17],
    ]), 1), 1.6),
  },
  {
    file: "axe-impact", action: "weapon.axe.impact", label: "Axe ground cut",
    takes: ["chop into earth + debris", "chop into rock + grit"],
    make: (v) => drive(norm(layers(0.65, [
      [snap(pick(v, 2800, 3300), 0.006, 1.0), 0, 0.15],
      [thump(pick(v, 140, 125), 55, 0.35, 0.07), 0, 0.25],
      [modal(pick(v, 650, 820), 0.12, STONE), 0.001, pick(v, 0.1, 0.15)],
      [ad(lp(brown(0.4), [1500, 250], 0.7), 0.001, 0.09), 0, 0.18],
      [crackle(0.55, (t) => 500 * Math.exp(-t * 6), pick(v, 2200, 2800), 1, 0.003), 0.01, 0.18],
      [pebbles(0.6, pick(v, 7, 10), 1400, 3400), 0, 0.12],
    ]), 1), 1.4),
  },
  {
    file: "mace-hit", action: "weapon.mace.hit", label: "Mace hit",
    takes: ["deep blunt bonk + metal", "rounder bonk, more iron"],
    make: (v) => drive(norm(layers(0.4, [
      [snap(1900, 0.006, 0.9), 0, 0.12],
      [thump(pick(v, 150, 135), 65, 0.3, 0.06), 0, 0.3],
      [thump(pick(v, 300, 270), pick(v, 200, 180), 0.12, 0.03), 0.001, 0.25],
      [punch(0.12, 1200, 250, 0.03), 0, 0.15],
      [shimmer(pick(v, 620, 540), 0.38, 0.3, 1.006), 0.002, pick(v, 0.18, 0.25)],
    ]), 1), 1.5),
  },
  {
    file: "mace-impact", action: "weapon.mace.impact", label: "Mace ground slam",
    takes: ["low thump + crunchy debris", "deeper slam + more rubble"],
    make: (v) => reverb(drive(norm(layers(0.62, [
      [snap(1400, 0.007, 0.9), 0, 0.1],
      [thump(pick(v, 110, 95), 42, 0.5, 0.11), 0, 0.3],
      [thump(240, 150, 0.1, 0.025), 0, 0.08],
      [ad(lp(brown(0.5), [1100, 160], 0.7), 0.001, 0.12), 0, 0.2],
      [crackle(0.55, (t) => 700 * Math.exp(-t * 7), 2000, 0.9, 0.0035), 0.012, pick(v, 0.22, 0.26)],
      [pebbles(0.6, pick(v, 8, 12), 1100, 2800, 0.05), 0, pick(v, 0.1, 0.14)],
    ]), 1), 1.4), 0.1, 0.4, 0.5, 0.08),
  },
  {
    file: "harpoon-hit", action: "weapon.harpoon.hit", label: "Harpoon hit",
    takes: ["pointed wet thunk", "splashier thunk"],
    make: (v) => layers(0.34, [
      [snap(3600, 0.003, 1.3), 0, 0.2],
      [modal(2400, 0.08, scaleTau(METAL, 0.04)), 0.001, 0.05],
      [thump(pick(v, 230, 200), 100, 0.15, 0.035), 0.002, 0.25],
      [sweep(0.12, 3000, 450, 2.5, 0.001, pick(v, 0.028, 0.04)), 0.003, pick(v, 0.22, 0.28)],
      [ad(osc({ f: [380, 950], d: 0.07 }), 0.002, 0.02), 0.012, 0.13],
      [droplet(pick(v, 750, 680)), 0.05, 0.08],
      [droplet(pick(v, 1050, 920), 0.025), 0.085, 0.05],
      ...(v ? ([[droplet(1250, 0.02), 0.12, 0.04]] as Array<[Buf, number, number]>) : []),
    ]),
  },
  {
    file: "boomerang-hit", action: "weapon.boomerang.hit", label: "Boomerang hit",
    takes: ["hollow wooden thwack", "higher, drier thwack"],
    make: (v) => layers(0.26, [
      [snap(pick(v, 2800, 3300), 0.003, 1.1), 0, 0.22],
      [punch(0.05, 4000, 1200, 0.008), 0, 0.08],
      [modal(pick(v, 700, 820), 0.18, [[1, 1, pick(v, 0.05, 0.035)], [2.7, 0.35, 0.015], [5.1, 0.12, 0.006]]), 0.001, 0.4],
      [modal(pick(v, 330, 380), 0.18, WOOD), 0.001, 0.2],
      [thump(210, 110, 0.08, 0.02), 0, 0.1],
    ]),
  },
  {
    file: "ring-hit", action: "weapon.ring.hit", label: "Ring hit",
    takes: ["bright metal ping", "clangier ping"],
    make: (v) => layers(0.42, [
      [snap(7000, 0.0015, 1.2), 0, 0.1],
      [snap(3500, 0.003, 1.2), 0, 0.12],
      [modal(pick(v, 2500, 2250), 0.4, [[1, 1, 0.12], [1.006, 0.6, 0.12], [2.71, 0.5, 0.06], [5.1, 0.3, 0.03], [8.4, 0.15, 0.015]]), 0.001, pick(v, 0.55, 0.45)],
      [modal(pick(v, 1100, 960), 0.25, scaleTau(METAL, 0.12)), 0.001, pick(v, 0.18, 0.28)],
      [thump(260, 120, 0.06, 0.01), 0, 0.05],
    ]),
  },
];

/**
 * Second round (2026-12-04, maintainer feedback): the A/B takes of axe, dagger,
 * boomerang, mace and ring were rejected; spear, sword and harpoon were approved.
 * These are new characters, not tweaks: fewer toy-like tuned partials, more
 * noise-and-thud like the approved sounds. The axe and mace ground impacts are
 * redone to match their new hits. The boomerang is meant to be discreet: a soft,
 * short tap levelled well below Attack 4.
 */
const RETAKES: Recipe[] = [
  {
    file: "axe-hit", action: "weapon.axe.hit", label: "Axe hit", letters: ["C", "D"],
    takes: ["clean heavy cleave", "thick meaty chop"],
    make: (v) => v === 0
      ? layers(0.26, [
        [snap(2200, 0.007, 1.0), 0, 0.22],
        [sweep(0.03, 4200, 1600, 1.6, 0.0005, 0.005), 0, 0.12],
        [sweep(0.12, 950, 520, 1.4, 0.001, 0.03), 0.003, 0.26],
        [thump(155, 62, 0.22, 0.05), 0.002, 0.3],
        [punch(0.1, 2200, 400, 0.018), 0, 0.1],
      ])
      : layers(0.28, [
        [snap(1800, 0.008, 0.9), 0, 0.18],
        [sweep(0.16, 1300, 260, 3, 0.002, 0.04), 0.002, 0.28],
        [thump(125, 55, 0.25, 0.06), 0, 0.32],
        [punch(0.14, 1600, 250, 0.035), 0, 0.22],
      ]),
  },
  {
    file: "axe-impact", action: "weapon.axe.impact", label: "Axe ground cut", letters: ["C", "D"],
    takes: ["cleave into earth + dirt spray", "deep chop + crumbling soil"],
    make: (v) => v === 0
      ? layers(0.58, [
        [snap(2200, 0.007, 1.0), 0, 0.15],
        [sweep(0.03, 4200, 1600, 1.6, 0.0005, 0.005), 0, 0.08],
        [sweep(0.12, 900, 450, 1.4, 0.001, 0.03), 0.003, 0.17],
        [thump(130, 50, 0.3, 0.07), 0, 0.28],
        [ad(bp(pink(0.5), [3500, 1500], 0.7), 0.012, 0.11), 0.01, 0.22],
        [crackle(0.45, (t) => 180 * Math.exp(-t * 7), 1800, 0.8, 0.002), 0.02, 0.1],
      ])
      : layers(0.6, [
        [snap(1800, 0.008, 0.9), 0, 0.14],
        [sweep(0.16, 1200, 250, 3, 0.002, 0.04), 0.002, 0.18],
        [thump(110, 45, 0.4, 0.09), 0, 0.3],
        [ad(lp(pink(0.5), [1400, 400], 0.7), 0.008, 0.12), 0.005, 0.2],
        [crackle(0.5, (t) => 260 * Math.exp(-t * 5), 900, 0.7, 0.004), 0.02, 0.18],
      ]),
  },
  {
    file: "dagger-hit", action: "weapon.dagger.hit", label: "Dagger hit", letters: ["C", "D"],
    takes: ["quick soft stab", "small slash nick"],
    make: (v) => v === 0
      ? layers(0.14, [
        [snap(3000, 0.003, 1.6), 0, 0.4],
        [ad(hp(white(0.02), 5000), 0.0003, 0.002), 0, 0.08],
        [sweep(0.05, 1800, 700, 1.5, 0.0008, 0.01), 0.002, 0.2],
        [thump(210, 120, 0.08, 0.016), 0.003, 0.32],
      ])
      : layers(0.16, [
        [ad(bp(white(0.05), [1800, 5200], 1.8), 0.018, 0.008), 0, 0.35],
        [snap(3400, 0.003, 1.3), 0.02, 0.35],
        [thump(240, 140, 0.07, 0.012), 0.022, 0.3],
      ]),
  },
  {
    file: "boomerang-hit", action: "weapon.boomerang.hit", label: "Boomerang hit", letters: ["C", "D"], loud: -6,
    takes: ["soft wooden tap", "light airy tap"],
    make: (v) => v === 0
      ? layers(0.11, [
        [ad(lp(white(0.03), 2600, 0.7), 0.0008, 0.004), 0, 0.3],
        [thump(420, 280, 0.08, 0.012), 0, 0.5],
        [ad(bp(white(0.06), 900, 2), 0.001, 0.01), 0, 0.2],
      ])
      : layers(0.13, [
        [ad(bp(pink(0.08), [1400, 700], 0.8), 0.003, 0.014), 0, 0.45],
        [thump(520, 360, 0.07, 0.01), 0.002, 0.35],
        [ad(lp(white(0.02), 3000, 0.7), 0.001, 0.003), 0.002, 0.2],
      ]),
  },
  {
    file: "mace-hit", action: "weapon.mace.hit", label: "Mace hit", letters: ["C", "D"],
    takes: ["crushing crunch blow", "heavy padded whap"],
    make: (v) => v === 0
      ? layers(0.3, [
        [snap(1600, 0.007, 0.9), 0, 0.15],
        [crackle(0.06, (t) => 3000 * Math.exp(-t * 60), 1000, 0.7, 0.002), 0.002, 0.25],
        [thump(135, 52, 0.24, 0.055), 0, 0.35],
        [punch(0.12, 2000, 220, 0.03), 0, 0.25],
      ])
      : layers(0.28, [
        [ad(bp(white(0.04), 1000, 1), 0.0005, 0.008), 0, 0.25],
        [thump(165, 62, 0.22, 0.05), 0, 0.4],
        [punch(0.12, 3000, 300, 0.025), 0, 0.35],
      ]),
  },
  {
    file: "mace-impact", action: "weapon.mace.impact", label: "Mace ground slam", letters: ["C", "D"],
    takes: ["deep slam + crunching rubble", "heavy boom + dust puff"],
    make: (v) => v === 0
      ? reverb(layers(0.55, [
        [snap(1400, 0.008, 0.9), 0, 0.1],
        [crackle(0.08, (t) => 3000 * Math.exp(-t * 50), 1000, 0.7, 0.002), 0.002, 0.15],
        [thump(100, 40, 0.45, 0.1), 0, 0.33],
        [punch(0.2, 1500, 180, 0.05), 0, 0.17],
        [crackle(0.45, (t) => 350 * Math.exp(-t * 6), 1300, 0.8, 0.004), 0.03, 0.25],
      ]), 0.1, 0.4, 0.5, 0.08)
      : reverb(layers(0.58, [
        [ad(bp(white(0.05), 900, 1), 0.0005, 0.01), 0, 0.15],
        [thump(120, 38, 0.5, 0.12), 0, 0.4],
        [punch(0.2, 2500, 250, 0.04), 0, 0.2],
        [ad(bp(pink(0.5), [1800, 700], 0.6), 0.03, 0.12), 0.01, 0.25],
      ]), 0.12, 0.45, 0.5, 0.08),
  },
  {
    file: "ring-hit", action: "weapon.ring.hit", label: "Ring hit", letters: ["C", "D"],
    takes: ["short metal chink", "damped brass tonk"],
    make: (v) => v === 0
      ? layers(0.16, [
        [snap(4000, 0.002, 1.3), 0, 0.3],
        [modal(1650, 0.12, [[1, 1, 0.03], [2.37, 0.7, 0.022], [3.9, 0.4, 0.012]]), 0.001, 0.45],
        [thump(230, 130, 0.06, 0.012), 0, 0.25],
      ])
      : layers(0.2, [
        [snap(2500, 0.004, 1.1), 0, 0.25],
        [modal(880, 0.18, scaleTau(METAL, 0.07)), 0.001, 0.4],
        [thump(260, 150, 0.08, 0.018), 0, 0.2],
        [punch(0.05, 2500, 600, 0.01), 0, 0.15],
      ]),
  },
];

// ---------- loudness (ITU-R BS.1770 K-weighting, loudest 200 ms window) ----------
// 200 ms is about how long the ear sums a short sound, so a 30 ms snap and a
// 300 ms ring with the same reading sound about as loud.
const WINDOW = 0.2;
function biquad(b: Buf, c: [number, number, number, number, number, number]): Buf {
  const [b0, b1, b2, a0, a1, a2] = c;
  const out = new Float32Array(b.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < b.length; i++) {
    const y = (b0 * b[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = b[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}
function kWeight(b: Buf): Buf {
  let w = (2 * Math.PI * 1500) / SR, A = Math.pow(10, 4 / 40), al = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w), s = 2 * Math.sqrt(A) * al;
  const shelf = biquad(b, [A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s), A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s]);
  w = (2 * Math.PI * 38) / SR; al = Math.sin(w) / (2 * 0.5); c = Math.cos(w);
  return biquad(shelf, [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al]);
}
function loudness(b: Buf): number {
  // Padded, so a sound shorter than the window is averaged over the whole window.
  const k = kWeight(b);
  const w = Math.floor(WINDOW * SR);
  let acc = 0, max = 0;
  for (let i = 0; i < k.length + w; i++) {
    const x = i < k.length ? k[i] : 0;
    acc += x * x;
    if (i >= w) { const o = i - w < k.length ? k[i - w] : 0; acc -= o * o; }
    max = Math.max(max, acc / w);
  }
  return -0.691 + 10 * Math.log10(max + 1e-12);
}
const peakOf = (b: Buf) => b.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
/** Soft limiter: untouched below `knee`, tanh-rounded up to `ceil`. */
function limit(b: Buf, knee = 0.6, ceil = 0.93): Buf {
  for (let i = 0; i < b.length; i++) {
    const a = Math.abs(b[i]);
    if (a > knee) b[i] = Math.sign(b[i]) * (knee + (ceil - knee) * Math.tanh((a - knee) / (ceil - knee)));
  }
  return b;
}
/** Gain + soft limit until the loudness matches the target (limiting lowers it a little). */
function level(b: Buf, target: number): Buf {
  let out = b;
  for (let i = 0; i < 6; i++) {
    const g = Math.pow(10, (target - loudness(out)) / 20);
    if (Math.abs(g - 1) < 0.003) break;
    out = limit(out.map((x) => x * g));
  }
  return out;
}

function decode(file: string): Buf {
  const p = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", "-loglevel", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"], { maxBuffer: 64 << 20 });
  if (p.status !== 0) throw new Error(String(p.stderr));
  return new Float32Array(p.stdout.buffer, p.stdout.byteOffset, p.stdout.byteLength / 4);
}

/** Mono 128 kbps MP3 through ffmpeg's libmp3lame (lamejs gave unstable levels on very short sounds). */
function encode(b: Buf, file: string) {
  const p = spawnSync(FFMPEG, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ac", "1", "-ar", String(SR), "-i", "-", "-c:a", "libmp3lame", "-b:a", "128k", file], { input: new Uint8Array(b.buffer, b.byteOffset, b.byteLength) });
  if (p.status !== 0) throw new Error(String(p.stderr));
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const db = (x: number) => (20 * Math.log10(x + 1e-12)).toFixed(1);

const target = loudness(decode(REFERENCE));
console.log(`attack-04 reference: ${target.toFixed(1)} LUFS (K-weighted, loudest ${WINDOW * 1000} ms)`);
mkdirSync(OUT, { recursive: true });
const only = process.argv[2];
const sounds: Array<{ file: string; name: string; group: string; action: string; author: string; url: string }> = [];
// Newest takes first, so the picker and the listening page show them on top.
for (const r of [...RETAKES, ...RECIPES]) {
  const letters = r.letters ?? ["A", "B"];
  for (const v of [0, 1] as const) {
    const letter = letters[v];
    const file = `${r.file}-${letter.toLowerCase()}.mp3`;
    sounds.push({ file, name: `${r.label} ${letter}: ${r.takes[v]}`, group: "Weapons (Claude, procedural)", action: r.action, author: "Claude (procedural)", url: "" });
    if (only && !file.startsWith(only)) continue;
    setSeed(hash(r.letters ? `${r.file}-${letters.join("")}` : r.file) + v * 977);
    const aimAt = target + (r.loud ?? 0);
    // Nothing below ~70 Hz: phone speakers drop it and it only eats headroom.
    const raw = fadeIn(trim(hp(r.make(v), 70, 0.6), 0.0008), 0.0005);
    if (!raw.every(Number.isFinite)) throw new Error(`${file}: not finite`);
    // The MP3 encoder shifts the level a little: measure the decoded file and correct.
    let aim = aimAt, b = raw;
    for (let pass = 0; pass < 3; pass++) {
      b = fade(fadeIn(level(raw.slice(), aim), 0.0005), 0.02);
      encode(b, join(OUT, file));
      const err = loudness(decode(join(OUT, file))) - aimAt;
      if (Math.abs(err) < 0.15) break;
      aim -= err;
    }
    const dec = decode(join(OUT, file));
    console.log(`${file.padEnd(22)} ${(b.length / SR).toFixed(2)}s  ${loudness(dec).toFixed(1)} LUFS  peak ${db(peakOf(dec))} dB`);
  }
}
writeFileSync(
  join(OUT, "pack.json"),
  JSON.stringify({
    source: "Claude (procedural)",
    license: "Original procedural sounds made for this game (scripts/claude-sounds/weapon-synth.ts); no third-party audio",
    sounds,
  }, null, 2) + "\n",
);
console.log(`${sounds.length} sounds`);
