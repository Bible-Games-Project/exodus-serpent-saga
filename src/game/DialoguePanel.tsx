import { useEffect, useRef, useState } from "react";
import type { GameState } from "./types";
import type { QueuedLine } from "./pharaohDialogue";
import { playVoiceLine, preloadVoiceLine, stopVoiceLine } from "./audio/audioManager";
import mosesPortrait from "@/assets/dialogue-moses.webp";
import ramsesPortrait from "@/assets/dialogue-ramses.webp";

// Voice files, one per line id (bun scripts/dialogue-voices.ts).
let VOICES: Record<string, string> = {};
try {
  VOICES = Object.fromEntries(
    Object.entries(import.meta.glob("/src/assets/dialogue/*.mp3", { eager: true, query: "?url", import: "default" }) as Record<string, string>)
      .map(([path, url]) => [path.split("/").pop()!.replace(/\.mp3$/, ""), url]),
  );
} catch { /* no bundler */ }

const GAP_SECONDS = 0.45;
const FADE_MS = 260;
/** Subtitle time when the voice can't play (sound off): reading speed. */
const readSeconds = (text: string) => 1.6 + text.length * 0.055;

type Showing = { line: QueuedLine; key: number };

/**
 * The dialogue overlay (pharaohDialogue.ts): the speaker's big portrait in
 * the bottom-left (Moses) or bottom-right (Ramses) corner, no frame, and the
 * subtitle over a soft bottom shade; God (the intro) has no portrait and a
 * centred golden subtitle. It sits above the level-up choice (z-30) but never
 * takes the pointer, so blessings can still be picked. It takes lines from
 * `state.dialogueQueue` one at a time, speaks each one and shows its subtitle,
 * while the game keeps running underneath (it never takes the pointer). A
 * rally shout put at the front of the queue cuts the current line, which is
 * said again afterwards.
 */
/** Black bars top and bottom while the intro plays (the game keeps running between them). */
export function CinematicBars({ state }: { state: GameState }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setOn(!!state.cinematic && !state.gameOver), 150);
    return () => window.clearInterval(id);
  }, [state]);
  const bar = (top: boolean) => (
    <div
      className="absolute inset-x-0 bg-black"
      style={{ [top ? "top" : "bottom"]: 0, height: "9vh", transform: on ? "none" : `translateY(${top ? "-100%" : "100%"})`, transition: "transform 900ms ease-in-out" }}
    />
  );
  return <div className="pointer-events-none absolute inset-0 overflow-hidden">{bar(true)}{bar(false)}</div>;
}

export function DialoguePanel({ state, scale }: { state: GameState; scale: number }) {
  const [showing, setShowing] = useState<Showing | null>(null);
  const [visible, setVisible] = useState(false);
  const cur = useRef<{ line: QueuedLine; endsAt: number } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    let alive = true;
    const start = (line: QueuedLine) => {
      const my = ++seq.current;
      cur.current = { line, endsAt: Infinity };
      state.cinematic = !!line.intro;
      setShowing({ line, key: my });
      setVisible(true);
      // Warm up the next line of the same exchange.
      const next = state.dialogueQueue?.[0];
      if (next && VOICES[next.id]) preloadVoiceLine(VOICES[next.id]);
      const url = VOICES[line.id];
      void (url ? playVoiceLine(url) : Promise.resolve(0)).then((d) => {
        if (!alive || seq.current !== my || !cur.current) return;
        cur.current.endsAt = performance.now() + 1000 * ((d > 0 ? d : readSeconds(line.text)) + GAP_SECONDS);
      });
    };
    const id = window.setInterval(() => {
      const q = state.dialogueQueue;
      if (state.gameOver) {
        if (cur.current) { cur.current = null; state.cinematic = false; stopVoiceLine(); setVisible(false); }
        if (q?.length) q.length = 0;
        return;
      }
      const c = cur.current;
      if (c && q?.length && q[0].rally && !c.line.rally) {
        // Ramses cuts in; the interrupted line is said again after him.
        const shout = q.shift()!;
        q.unshift(c.line);
        start(shout);
        return;
      }
      if (c && performance.now() < c.endsAt) return;
      if (q?.length) start(q.shift()!);
      else if (c) { cur.current = null; state.cinematic = false; setVisible(false); }
    }, 120);
    return () => { alive = false; window.clearInterval(id); state.cinematic = false; stopVoiceLine(); };
  }, [state]);

  if (!showing) return null;
  const { line } = showing;
  const who = line.who;
  const god = who === "god";
  const left = who === "moses";
  // 4x the old 76 px tile (maintainer, 2026-12-23), but never more than about half the screen height.
  const size = `min(${Math.round(304 * scale)}px, 50vh)`;
  // Above the bottom HUD row (level, time, kills).
  const pad = Math.round(28 + 74 * scale);
  const name = who === "moses" ? "Moses" : who === "ramses" ? "Ramses" : "God";
  const nameColor = god ? "#ffe9a8" : left ? "#f3d28c" : "#ff9a78";

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
      style={{ opacity: visible ? 1 : 0, transition: `opacity ${FADE_MS}ms` }}
    >
      {/* No box: a soft shade from the bottom edge so the subtitle reads on any ground. */}
      <div
        className="absolute inset-x-0 bottom-0"
        style={{
          height: `max(${Math.round(230 * scale)}px, 38vh)`,
          background: god
            ? "linear-gradient(to top, rgba(28,18,4,0.78), rgba(28,18,4,0.45) 50%, rgba(28,18,4,0))"
            : "linear-gradient(to top, rgba(18,10,4,0.82), rgba(18,10,4,0.5) 48%, rgba(18,10,4,0))",
        }}
      />
      {!god && (
        <img
          key={who}
          src={left ? mosesPortrait : ramsesPortrait}
          alt={name}
          draggable={false}
          className="pixel-crisp absolute bottom-0"
          style={{
            width: size, height: size,
            [left ? "left" : "right"]: 0,
            filter: "drop-shadow(0 0 10px rgba(0,0,0,0.45))",
            animation: `${left ? "exodus-dialogue-left" : "exodus-dialogue-right"} 260ms ease-out`,
          }}
        />
      )}
      <div
        key={showing.key}
        className="absolute"
        style={{
          bottom: pad,
          left: god ? "8vw" : left ? `calc(${size} * 0.86)` : "4vw",
          right: god ? "8vw" : left ? "4vw" : `calc(${size} * 0.86)`,
          textAlign: god ? "center" : left ? "left" : "right",
          animation: "exodus-dialogue-in 220ms ease-out",
          textShadow: "0 1px 0 rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.7)",
        }}
      >
        <div
          className="font-display text-[10px] uppercase tracking-[0.16em]"
          style={{ color: nameColor, textShadow: god ? "0 0 10px rgba(255,214,120,0.9), 0 1px 0 rgba(0,0,0,0.9)" : undefined }}
        >
          {name}
          <span className="ml-2 normal-case tracking-normal text-[#d9c39a]/80">{line.ref}</span>
        </div>
        <p
          className="inline-block max-w-[46rem] text-[#fff4dc]"
          style={{ fontSize: Math.max(12, Math.round(15 * scale)), lineHeight: 1.32, color: god ? "#fff1c8" : undefined }}
        >
          {line.text}
        </p>
      </div>
      <style>{`
        @keyframes exodus-dialogue-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes exodus-dialogue-left { from { opacity: 0; transform: translateX(-18%); } to { opacity: 1; transform: none; } }
        @keyframes exodus-dialogue-right { from { opacity: 0; transform: translateX(18%); } to { opacity: 1; transform: none; } }
      `}</style>
    </div>
  );
}
