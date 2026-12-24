// Usage: node scripts/clips/record.mjs <scene> (after bun run build); writes 156 frames + audio.json to .tmp-gen/clips/<scene>/. Virtual clock: the page is stepped 1/30 s per screenshot.
import { createRequire } from "module";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import { serveFolder, CHROMIUM_ARGS, chromiumPath } from "/opt/bgp-agent/play.mjs";
const require = createRequire("/opt/bgp-agent/play.mjs");
const { chromium } = require("playwright-core");
const scene = process.argv[2];
const OUT = `/work/.tmp-gen/clips/${scene}`;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

const ALL_CH = ["miriam","zipporah","puah","shiphrah","gershom","eliezer","jochebed","amram","jethro","ithamar","nadab","abihu","eleazar","aaron"];
const SCENES = {
  // God calls Moses from the burning bush
  intro: { loadout: { weapon: ["branch", 3], staff: ["moses", 1] }, ff: 0, keys: [[0, ""], [70, "a"], [84, ""], [100, "d"], [110, ""]] },
  // Moses and his staff against the horde
  battle: { loadout: { weapon: ["branch", 3], staff: ["moses", 3] }, ff: 140, plagues: { serpent: 3 }, keys: "circle" },
  // plagues on Egypt's army
  plagues: { loadout: { weapon: ["sword", 2] }, ff: 90, noDialog: true, plagues: { hail: 3, fire: 3, locusts: 3, frogs: 3, blood: 3, flies: 3, boils: 3 }, keys: "circle" },
  // Moses with his champions
  champions: { loadout: { weapon: ["sword", 3] }, ff: 90, noDialog: true, champs: 6, plagues: { serpent: 2 }, keys: "circle" },
  // parting the Red Sea
  redsea: { loadout: { weapon: ["sword", 3] }, ff: 90, noDialog: true, plagues: { redsea: 3, serpent: 2 }, redsea: true, keys: "circle" },
};
const sc = SCENES[scene];

const served = await serveFolder("/work/.output/public");
const base = served.url.replace("127.0.0.1", "localhost");
const browser = await chromium.launch({ executablePath: chromiumPath(), args: [...CHROMIUM_ARGS, "--no-proxy-server"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.addInitScript((cfg) => {
  if (location.hostname === "localhost") {
    localStorage.setItem("exodus.devLoadout.v1", JSON.stringify(cfg));
    sessionStorage.setItem("exodus.devLoadout.active", "1");
  }
  const rp = performance.now.bind(performance), rr = window.requestAnimationFrame.bind(window);
  let v = false, vt = 0, q = [];
  performance.now = () => (v ? vt : rp());
  const rc = window.cancelAnimationFrame.bind(window); let nid = 1e7;
  window.requestAnimationFrame = (cb) => { if (!v) return rr(cb); const id = ++nid; q.push([id, cb]); return id; };
  window.cancelAnimationFrame = (id) => { if (id > 1e7) q = q.filter((e) => e[0] !== id); else rc(id); };
  window.__virt = () => { v = true; vt = rp(); window.__vt0 = vt; };
  window.__vtime = () => (vt - (window.__vt0 ?? 0)) / 1000;
  window.__step = (ms) => { vt += ms; const cbs = q; q = []; for (const [, cb] of cbs) { try { cb(vt); } catch (e) { console.error(String(e)); } } };
  const abUrl = new WeakMap(), bufUrl = new WeakMap(), srcDest = new WeakMap();
  const oab = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () { const ab = await oab.call(this); abUrl.set(ab, this.url); return ab; };
  const odec = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (ab, ...r) { const u = abUrl.get(ab); return odec.call(this, ab, ...r).then((b) => { if (u) bufUrl.set(b, u); return b; }); };
  const ocon = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...r) { if (this instanceof AudioBufferSourceNode) srcDest.set(this, d); return ocon.call(this, d, ...r); };
  const ctDesc = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "currentTime");
  Object.defineProperty(BaseAudioContext.prototype, "currentTime", { configurable: true, get() { return v ? vt / 1000 : ctDesc.get.call(this); } });
  const ost = AudioBufferSourceNode.prototype.start;
  window.__audio = [];
  window.__rec = false;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...r) {
    const u = this.buffer && bufUrl.get(this.buffer);
    if (u && window.__rec && !this.loop) { const d = srcDest.get(this); window.__audio.push({ u, t: window.__vtime() + Math.max(0, when - vt / 1000), off: offset, rate: this.playbackRate.value, gain: d && d.gain ? d.gain.value : 1 }); }
    if (v) { ost.call(this, 0, offset, ...r); if (!this.loop) { const me = this; setTimeout(() => { try { me.stop(); } catch {} }, 0); } return; }
    return ost.call(this, when, offset, ...r);
  };
}, {
  equipped: Object.fromEntries(["weapon","staff","shield","footwear","food"].map((c) => [c, null]).filter(() => false)),
  champions: Object.fromEntries(ALL_CH.map((c) => [c, 3])),
  ...(() => { const eq = {}; for (const [k, v] of Object.entries(sc.loadout)) eq[k] = { itemId: v[0], evolution: v[1] }; return { equipped: eq }; })(),
});
await page.goto(base + "play", { waitUntil: "load" });
await page.waitForFunction(() => !!window.__exodusState, null, { timeout: 60000 });
if (sc.ff > 0) await page.waitForTimeout(3500);
await page.evaluate((sc) => {
  window.__ffTo = Math.max(0.35, sc.ff);
  window.__virt();
  window.__sc = sc;
  window.__helper = (champs) => {
    const s = window.__exodusState;
    if (window.__setupFor !== s) { window.__setupFor = s; for (const [id, lv] of Object.entries(sc.plagues ?? {})) { s.plagues.set(id, lv); s.plagueCooldown.set(id, 0.5); } }
    if (s.levelUpPending) { const c = s.levelUpPending; const pick = (champs && c.find((x) => x.npc)) || c.find((x) => !x.npc && !x.isUnlock) || c.find((x) => !x.npc) || c[0]; pick.apply(s); s.levelUpPending = null; }
    s.player.hp = s.player.maxHp;
    if (sc.noDialog && s.dialogueQueue) s.dialogueQueue.length = 0;
    s.newPlagues?.clear?.(); s.newNpcs?.clear?.();
    if (champs && !s.levelUpPending && s.npcs.size < champs && s.level % 15 !== 14) { s.level = 14; s.xp = s.xpToNext - 0.01; }
  };
}, sc);
const DIRS = ["d", "s", "a", "w"];
let held = "";
const setKeys = async (k) => {
  if (k === held) return;
  for (const c of held) await page.keyboard.up(c);
  for (const c of k) await page.keyboard.down(c);
  held = k;
};
const keyAt = (sec) => {
  if (sc.keys === "circle") { const i = Math.floor(sec / 1.6) % 8; return ["d", "ds", "s", "as", "a", "aw", "w", "dw"][i]; }
  return "";
};
// fast-forward
for (let it = 0; it < 4000; it++) {
  const now = await page.evaluate((champs) => { for (let i = 0; i < 20; i++) { window.__helper(champs); window.__step(50); if (window.__exodusState.now >= window.__ffTo) break; } return window.__exodusState.now; }, sc.champs ?? 0);
  if (now >= Math.max(0.35, sc.ff)) break;
  await setKeys(keyAt(now));
}
if (sc.redsea) await page.evaluate(() => { const s = window.__exodusState; s.plagueCooldown.set("redsea", 0.9); });
const info = await page.evaluate(() => { const s = window.__exodusState; return { now: s.now, level: s.level, npcs: s.npcs.size, ents: s.entities.size, plagues: [...s.plagues.keys()] }; });
console.log("after ff", JSON.stringify(info));
// capture 5.2 s at 30 fps
const cdp = await ctx.newCDPSession(page);
await page.evaluate(() => { window.__rec = true; window.__recT0 = window.__vtime(); });
const FR = 156; let realStart = Date.now();
for (let f = 0; f < FR; f++) {
  const sec = sc.ff + f / 30;
  if (Array.isArray(sc.keys)) { const e = [...sc.keys].reverse().find(([fr]) => f >= fr); await setKeys(e ? e[1] : ""); } else await setKeys(keyAt(sec));
  await page.evaluate((champs) => { window.__helper(champs); window.__step(1000 / 30); return new Promise((r) => setTimeout(r, 0)); }, sc.champs ?? 0);
  if (f === 6) { const per = (Date.now() - realStart) / 6; await cdp.send("Animation.enable"); await cdp.send("Animation.setPlaybackRate", { playbackRate: Math.min(1, 33.3 / per) }); console.log("real ms/frame", per.toFixed(0)); }
  await page.screenshot({ path: `${OUT}/f${String(f).padStart(4, "0")}.jpg`, type: "jpeg", quality: 93 });
}
const audio = await page.evaluate(() => ({ t0: window.__recT0, events: window.__audio }));
writeFileSync(`${OUT}/audio.json`, JSON.stringify(audio));
const info2 = await page.evaluate(() => { const s = window.__exodusState; return { now: s.now, level: s.level, npcs: s.npcs.size, ents: s.entities.size, red: !!s.redSeaCast }; });
console.log("end", JSON.stringify(info2), "audio events", audio.events.length);
await browser.close(); await served.close();
