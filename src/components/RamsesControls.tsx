import type { TestMapConfig } from "@/game/types";

const LEVELS: Array<{ level: 1 | 2 | 3 | 4; label: string }> = [
  { level: 1, label: "1 · Throne" },
  { level: 2, label: "2 · Walk + Staff" },
  { level: 3, label: "3 · Jump Attack" },
  { level: 4, label: "4 · Chariot" },
];

/** Test Map, during the run: turn Ramses on or off and pick his level live. */
export function RamsesControls({ value, onChange }: { value: TestMapConfig; onChange: (patch: Pick<TestMapConfig, "ramses" | "ramsesLevel">) => void }) {
  const on = value.ramses;
  return <div className="test-champion-controls">
    <div className="test-champion-head">
      <strong>Ramses</strong>
      <button type="button" aria-pressed={on} aria-label={`Ramses ${on ? "on" : "off"}`} className={`pixel-btn pixel-btn-press${on ? " is-active" : ""}`}
        onClick={() => onChange({ ramses: !on, ramsesLevel: value.ramsesLevel })}>{on ? "On" : "Off"}</button>
    </div>
    <div className="test-ramses-levels" role="group" aria-label="Ramses level">
      {LEVELS.map((l) => <button key={l.level} type="button" aria-pressed={value.ramsesLevel === l.level} disabled={!on}
        className={`pixel-btn pixel-btn-press${value.ramsesLevel === l.level ? " is-active" : ""}`}
        onClick={() => onChange({ ramses: on, ramsesLevel: l.level })}>{l.label}</button>)}
    </div>
  </div>;
}
