import type { GameState } from "./types";

/**
 * Moses and Ramses talk during a run (maintainer, 2026-12-22): short voiced
 * exchanges taken word for word from the Berean Standard Bible (public
 * domain), played in story order while the player keeps fighting. They never
 * pause the game. A small panel at the bottom shows Moses' portrait on the
 * left (facing right), Ramses' on the right (facing left) and the subtitle of
 * whoever speaks. When Ramses rallies his army (ramsesRally.ts) he shouts one
 * of RALLY_LINES, cutting in before any exchange in progress.
 *
 * Voices: ElevenLabs, rendered by `bun scripts/dialogue-voices.ts` into
 * src/assets/dialogue/<id>.mp3 (one file per line, id = `x<exchange>-<line>`
 * or `rally-<n>`).
 */
export type Speaker = "moses" | "ramses" | "god";
export type DialogueLine = { id: string; who: Speaker; text: string };
export type Exchange = { ref: string; lines: DialogueLine[] };

const ex = (n: number, ref: string, lines: Array<[Speaker, string]>): Exchange => ({
  ref,
  lines: lines.map(([who, text], i) => ({ id: `x${n}-${i + 1}`, who, text })),
});

export const EXCHANGES: Exchange[] = [
  ex(1, "Exodus 5:1-2", [
    ["moses", "This is what the LORD, the God of Israel, says: ‘Let My people go, so that they may hold a feast to Me in the wilderness.’"],
    ["ramses", "Who is the LORD that I should obey His voice and let Israel go? I do not know the LORD, and I will not let Israel go."],
  ]),
  ex(2, "Exodus 5:3-4", [
    ["moses", "The God of the Hebrews has met with us. Please let us go on a three-day journey into the wilderness to sacrifice to the LORD our God."],
    ["ramses", "Moses and Aaron, why do you draw the people away from their work? Get back to your labor!"],
  ]),
  ex(3, "Exodus 7:17", [
    ["moses", "This is what the LORD says: By this you will know that I am the LORD. With the staff in my hand I will strike the water of the Nile, and it will turn to blood."],
  ]),
  ex(4, "Exodus 8:1-8", [
    ["moses", "This is what the LORD says: ‘Let My people go, so that they may worship Me. But if you refuse to let them go, I will plague your whole country with frogs.’"],
    ["ramses", "Pray to the LORD to take the frogs away from me and my people. Then I will let your people go, that they may sacrifice to the LORD."],
  ]),
  ex(5, "Exodus 8:25-28", [
    ["ramses", "Go, sacrifice to your God within this land."],
    ["moses", "We must make a three-day journey into the wilderness and sacrifice to the LORD our God as He commands us."],
    ["ramses", "I will let you go and sacrifice to the LORD your God in the wilderness, but you must not go very far. Now pray for me."],
  ]),
  ex(6, "Exodus 9:27-29", [
    ["ramses", "This time I have sinned. The LORD is righteous, and I and my people are wicked. Pray to the LORD, for there has been enough of God’s thunder and hail."],
    ["moses", "When I have left the city, I will spread out my hands to the LORD. The thunder will cease, and there will be no more hail, so that you may know that the earth is the LORD’s."],
  ]),
  ex(7, "Exodus 10:3-11", [
    ["moses", "This is what the LORD, the God of the Hebrews, says: ‘How long will you refuse to humble yourself before Me? Let My people go, so that they may worship Me.’"],
    ["ramses", "May the LORD be with you if I ever let you go with your little ones. Clearly you are bent on evil. No, only the men may go and worship the LORD."],
  ]),
  ex(8, "Exodus 10:24-26", [
    ["ramses", "Go, worship the LORD. Even your little ones may go with you; only your flocks and herds must stay behind."],
    ["moses", "Even our livestock must go with us; not a hoof will be left behind."],
  ]),
  ex(9, "Exodus 10:28-29", [
    ["ramses", "Depart from me! Make sure you never see my face again, for on the day you see my face, you will die."],
    ["moses", "As you say, I will never see your face again."],
  ]),
  ex(10, "Exodus 12:31-32", [
    ["ramses", "Get up, leave my people, both you and the Israelites! Go, worship the LORD as you have requested. Take your flocks and herds as well, and depart! And bless me also."],
  ]),
];

/** What Ramses shouts at each rally (in order, then from the start again). */
export const RALLY_LINES: Array<DialogueLine & { ref: string }> = [
  { ref: "Exodus 1:9-10", text: "Look, the people of Israel have become too numerous and too powerful for us. Come, let us deal shrewdly with them." },
  { ref: "Exodus 5:9", text: "Make the work harder on the men so they will be occupied and pay no attention to these lies." },
  { ref: "Exodus 14:5", text: "What have we done? We have released Israel from serving us." },
  { ref: "Exodus 15:9", text: "I will pursue, I will overtake. I will divide the spoils." },
  { ref: "Exodus 15:9", text: "I will draw my sword; my hand will destroy them." },
].map((l, i) => ({ ...l, id: `rally-${i + 1}`, who: "ramses" as const }));

/**
 * The intro (maintainer, 2026-12-23): God speaks to Moses from the burning
 * bush at the start of every run (Exodus 3, BSB), while the player can
 * already move and fight. The overlay shows cinematic bars while it plays.
 */
export const INTRO_LINES: Array<DialogueLine & { ref: string }> = [
  { who: "god", ref: "Exodus 3:4", text: "Moses, Moses!" },
  { who: "moses", ref: "Exodus 3:4", text: "Here I am." },
  { who: "god", ref: "Exodus 3:5", text: "Do not come any closer. Take off your sandals, for the place where you are standing is holy ground." },
  { who: "god", ref: "Exodus 3:6", text: "I am the God of your father, the God of Abraham, the God of Isaac, and the God of Jacob." },
  { who: "god", ref: "Exodus 3:7", text: "I have indeed seen the affliction of My people in Egypt. I have heard them crying out because of their oppressors, and I am aware of their sufferings." },
  { who: "god", ref: "Exodus 3:10", text: "Therefore, go! I am sending you to Pharaoh to bring My people the Israelites out of Egypt." },
  { who: "moses", ref: "Exodus 3:11", text: "Who am I, that I should go to Pharaoh and bring the Israelites out of Egypt?" },
  { who: "god", ref: "Exodus 3:12", text: "I will surely be with you." },
  { who: "god", ref: "Exodus 3:14", text: "I AM WHO I AM." },
].map((l, i) => ({ ...l, who: l.who as Speaker, id: `intro-${i + 1}` }));
/** The intro starts this long after the run begins (s), once the screen has faded in. */
export const INTRO_AT = 1.2;

/** First exchange after this many seconds survived, then one every DIALOGUE_EVERY. */
export const DIALOGUE_FIRST = 40;
export const DIALOGUE_EVERY = 100;

export type QueuedLine = DialogueLine & { ref: string; rally?: boolean; intro?: boolean };

/** Called every frame from the engine: queues the next exchange when it is due. */
export function tickDialogue(s: GameState): void {
  if (s.testMap) return;
  if (!s.introQueued && s.survivalSeconds >= INTRO_AT) {
    s.introQueued = true;
    (s.dialogueQueue ??= []).push(...INTRO_LINES.map((l) => ({ ...l, intro: true })));
  }
  const next = s.dialogueNext ?? 0;
  if (next >= EXCHANGES.length) return;
  if (s.survivalSeconds < DIALOGUE_FIRST + next * DIALOGUE_EVERY) return;
  s.dialogueNext = next + 1;
  const e = EXCHANGES[next];
  (s.dialogueQueue ??= []).push(...e.lines.map((l) => ({ ...l, ref: e.ref })));
}

/** Ramses' rally shout: goes to the front of the queue (the panel cuts in). */
export function queueRallyLine(s: GameState, rallyNumber: number): void {
  if (s.testMap) return;
  const l = RALLY_LINES[(Math.max(1, rallyNumber) - 1) % RALLY_LINES.length];
  (s.dialogueQueue ??= []).unshift({ ...l, rally: true });
}

/** Text as it is sent to the voice (no typographic quotes, "LORD" read as a word). */
export function spokenText(text: string): string {
  if (text === "I AM WHO I AM.") return "I am who I am.";
  return text.replace(/‘/g, "").replace(/’/g, "'").replace(/LORD/g, "Lord");
}
