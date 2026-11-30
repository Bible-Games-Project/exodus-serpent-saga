import { describe, expect, test } from "bun:test";
import { pickVariant, soundVariants, SOUND_VARIANTS } from "./soundChoices";

describe("sound variants", () => {
  const base = "audio/Library/AttackOptions/attack-04.mp3";

  test("the chosen staff hit has the original plus four variations", () => {
    expect(soundVariants(base)).toHaveLength(5);
    expect(soundVariants(base)[0]).toBe(base);
  });

  test("never plays the same variation twice in a row and uses all of them", () => {
    let last = "";
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const p = pickVariant(base);
      expect(p).not.toBe(last);
      last = p;
      seen.add(p);
    }
    expect(seen.size).toBe(5);
  });

  test("a sound without variations always plays itself", () => {
    expect(SOUND_VARIANTS["x.mp3"]).toBeUndefined();
    expect(pickVariant("x.mp3")).toBe("x.mp3");
  });
});
