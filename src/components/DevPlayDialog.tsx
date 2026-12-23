import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CATEGORY_ITEMS, CHAMPIONS, type ShopCategory } from "@/game/shopCatalog";
import { DEV_CATEGORIES, loadDevLoadout, saveDevLoadout, setDevLoadoutActive, type DevLoadout } from "@/lib/devLoadout";

const LABEL: Record<ShopCategory, string> = { weapon: "Weapon", staff: "Staff", shield: "Helmet", footwear: "Footwear", food: "Food" };
const ROMAN = ["I", "II", "III"];

function LevelButtons({ max, value, onPick, allowOff }: { max: number; value: number; onPick: (lv: number) => void; allowOff?: boolean }) {
  const levels = [...(allowOff ? [0] : []), ...Array.from({ length: max }, (_, i) => i + 1)];
  return (
    <div className="flex gap-1">
      {levels.map((lv) => (
        <button
          key={lv}
          type="button"
          onClick={() => onPick(lv)}
          className="font-display min-w-[2.1rem] border-2 border-[#3a2412] px-1.5 py-1 text-[11px]"
          style={{ background: value === lv ? "#e9c168" : "#f6e2ad", color: "#3a2412", opacity: value === lv ? 1 : 0.75 }}
        >
          {lv === 0 ? "Off" : ROMAN[lv - 1]}
        </button>
      ))}
    </div>
  );
}

/**
 * Preview-only (hasDevAccess) window behind the Shop's Play button: pick any
 * item of every category and its level, and which champions come with which
 * level, then play with them. Nothing is bought or saved to the shop.
 */
export function DevPlayDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [d, setD] = useState<DevLoadout>(() => loadDevLoadout());
  const update = (fn: (x: DevLoadout) => void) => setD((prev) => { const next = structuredClone(prev); fn(next); return next; });
  const play = (dev: boolean) => {
    if (dev) saveDevLoadout(d);
    setDevLoadoutActive(dev);
    void navigate({ to: "/play" });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(30,18,8,0.78)] p-2" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="pixel-panel flex max-h-[96vh] w-full max-w-2xl flex-col bg-[#FEEFBE] p-3 text-[#3a2412] sm:p-4"
        style={{ boxShadow: "0 6px 0 0 rgba(58,36,18,0.75)" }}
      >
        <h2 className="font-display text-center text-base uppercase tracking-[0.14em] text-[#4a2c10]">Test run (dev only)</h2>
        <p className="mb-2 text-center text-[11px] text-[#7a5a3a]">Any item at any level, without buying. Scores of these runs are not sent.</p>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="grid gap-1.5">
            {DEV_CATEGORIES.map((c) => {
              const slot = d.equipped[c];
              const item = CATEGORY_ITEMS[c].find((i) => i.id === slot.itemId) ?? CATEGORY_ITEMS[c][0];
              return (
                <div key={c} className="flex flex-wrap items-center gap-2 border-b border-[#d9b77a] pb-1.5">
                  <span className="font-display w-20 text-[11px] uppercase">{LABEL[c]}</span>
                  <select
                    value={item.id}
                    onChange={(e) => update((x) => {
                      const it = CATEGORY_ITEMS[c].find((i) => i.id === e.target.value)!;
                      x.equipped[c] = { itemId: it.id, evolution: Math.min(x.equipped[c].evolution, it.evolutions.length) };
                    })}
                    className="min-w-0 flex-1 border-2 border-[#3a2412] bg-[#f6e2ad] px-1.5 py-1 text-sm"
                  >
                    {CATEGORY_ITEMS[c].map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </select>
                  <LevelButtons max={item.evolutions.length} value={slot.evolution} onPick={(lv) => update((x) => { x.equipped[c].evolution = lv; })} />
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="font-display text-[11px] uppercase">Champions</span>
            <div className="flex gap-1">
              <button type="button" className="font-display border-2 border-[#3a2412] bg-[#f6e2ad] px-2 py-0.5 text-[10px] uppercase"
                onClick={() => update((x) => { x.champions = Object.fromEntries(CHAMPIONS.map((ch) => [ch.id, ch.evolutions.length])); })}>All max</button>
              <button type="button" className="font-display border-2 border-[#3a2412] bg-[#f6e2ad] px-2 py-0.5 text-[10px] uppercase"
                onClick={() => update((x) => { x.champions = {}; })}>None</button>
            </div>
          </div>
          <div className="mt-1 grid gap-1 sm:grid-cols-2">
            {CHAMPIONS.map((ch) => (
              <div key={ch.id} className="flex items-center justify-between gap-2 border-b border-[#d9b77a] py-1">
                <span className="text-sm">{ch.name}</span>
                <LevelButtons allowOff max={ch.evolutions.length} value={d.champions[ch.id] ?? 0}
                  onPick={(lv) => update((x) => { if (lv > 0) x.champions[ch.id] = lv; else delete x.champions[ch.id]; })} />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onClose} className="cover-button pixel-btn-press font-display uppercase">Cancel</button>
          <button type="button" onClick={() => play(false)} className="cover-button pixel-btn-press font-display uppercase">Play with my items</button>
          <button type="button" onClick={() => play(true)} className="cover-button cover-button-primary pixel-btn-press font-display uppercase">Play with these ▶</button>
        </div>
      </div>
    </div>
  );
}
