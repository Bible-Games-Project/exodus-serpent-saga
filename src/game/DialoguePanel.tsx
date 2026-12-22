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
 * The Moses–Ramses dialogue panel (pharaohDialogue.ts). It takes lines from
 * `state.dialogueQueue` one at a time, speaks each one and shows its subtitle,
 * while the game keeps running underneath (it never takes the pointer). A
 * rally shout put at the front of the queue cuts the current line, which is
 * said again afterwards.
 */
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
        if (cur.current) { cur.current = null; stopVoiceLine(); setVisible(false); }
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
      else if (c) { cur.current = null; setVisible(false); }
    }, 120);
    return () => { alive = false; window.clearInterval(id); stopVoiceLine(); };
  }, [state]);

  if (!showing) return null;
  const { line } = showing;
  const moses = line.who === "moses";
  const solo = !!line.rally; // Ramses alone, rallying his army.
  const size = Math.round(76 * scale);
  const portrait = (who: "moses" | "ramses") => {
    const active = line.who === who;
    return (
      <div
        className="shrink-0 overflow-hidden border-[3px] border-[#2b1d14]"
        style={{
          width: size, height: size,
          background: who === "moses" ? "linear-gradient(#d9b77a, #a8763f)" : "linear-gradient(#e0a25a, #8a3a22)",
          boxShadow: active ? "0 0 0 2px #e9c168, 0 4px 0 0 rgba(43,29,20,0.7)" : "0 4px 0 0 rgba(43,29,20,0.7)",
          filter: active ? "none" : "grayscale(0.6) brightness(0.65)",
          transform: active ? "translateY(-3px)" : "none",
          transition: "filter 200ms, transform 200ms",
        }}
      >
        <img src={who === "moses" ? mosesPortrait : ramsesPortrait} alt={who === "moses" ? "Moses" : "Ramses"} className="h-full w-full object-cover" draggable={false} />
      </div>
    );
  };

  return (
    <div
      className="pointer-events-none absolute inset-x-0 flex justify-center px-2"
      style={{ bottom: Math.round(28 + 74 * scale), opacity: visible ? 1 : 0, transition: `opacity ${FADE_MS}ms` }}
    >
      <div className="flex items-end gap-2" style={{ width: `min(94vw, ${Math.round(720 * scale)}px)` }}>
        {!solo && portrait("moses")}
        <div
          key={showing.key}
          className="min-w-0 flex-1 border-[3px] border-[#2b1d14] bg-[rgba(254,239,190,0.94)] px-3 py-1.5"
          style={{
            boxShadow: "0 4px 0 0 rgba(43,29,20,0.7)",
            borderColor: solo ? "#8a2414" : "#2b1d14",
            textAlign: moses ? "left" : "right",
            animation: "exodus-dialogue-in 220ms ease-out",
          }}
        >
          <div className="font-display flex items-baseline gap-2 text-[10px] uppercase tracking-[0.14em]" style={{ justifyContent: moses ? "flex-start" : "flex-end", color: moses ? "#4a2c10" : "#8a2414" }}>
            <span>{moses ? "Moses" : "Ramses"}</span>
            <span className="text-[#7a5a3a] normal-case tracking-normal">{line.ref}</span>
          </div>
          <p className="text-[#3a2412]" style={{ fontSize: Math.max(11, Math.round(13 * scale)), lineHeight: 1.3 }}>{line.text}</p>
        </div>
        {portrait("ramses")}
      </div>
      <style>{`@keyframes exodus-dialogue-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`}</style>
    </div>
  );
}
