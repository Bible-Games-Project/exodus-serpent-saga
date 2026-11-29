// The daily Discord post, run by .github/workflows/discord-daily.yml at 23:30 UTC
// (just after the day's reel goes out at 23:00 UTC):
// - answers yesterday's Bible question in its thread and posts today's
//   (tools/discord/questions.json, one a day from QUESTIONS_START, then it loops);
// - announces in #announcements the reels of the last two days that are not
//   announced yet (scripts/reels/schedule.json), with the cover and the links of
//   the published posts (Upload-Post history, UPLOAD_POST_BGP_API_KEY).
// Running it twice the same day does nothing new.
//
//   bun tools/discord/daily.ts [--dry]
import fs from "node:fs";
import path from "node:path";
import { api, GUILD, STEAM } from "./discord";

const DRY = process.argv.includes("--dry");
const ROOT = path.join(import.meta.dir, "..", "..");
const QUESTIONS_START = Date.UTC(2026, 10, 28); // day 0; the first question was posted by hand on Nov 29
const QTITLE = "# 📖 Question of the day";
const questions: { q: string; a: string; ref: string }[] = JSON.parse(fs.readFileSync(path.join(import.meta.dir, "questions.json"), "utf8"));

type Msg = { id: string; content: string; author: { id: string }; thread?: { id: string } };
const me: { id: string } = await api("GET", "/users/@me");
const channels: { id: string; name: string }[] = await api("GET", `/guilds/${GUILD}/channels`);
const channel = (name: string) => {
  const c = channels.find((x) => x.name === name);
  if (!c) throw new Error(`no #${name}: run tools/discord/setup.ts`);
  return c.id;
};
const mine = async (ch: string): Promise<Msg[]> => ((await api("GET", `/channels/${ch}/messages?limit=50`)) as Msg[]).filter((m) => m.author.id === me.id);

async function send(ch: string, content: string, file?: string): Promise<Msg | null> {
  if (DRY) { console.log(`--- #${channels.find((c) => c.id === ch)?.name ?? ch}${file ? ` + ${path.basename(file)}` : ""}\n${content}`); return null; }
  if (!file) return api("POST", `/channels/${ch}/messages`, { content, allowed_mentions: { parse: [] } });
  const f = new FormData();
  f.append("payload_json", JSON.stringify({ content, allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: path.basename(file) }] }));
  f.append("files[0]", new Blob([fs.readFileSync(file)], { type: "image/jpeg" }), path.basename(file));
  return api("POST", `/channels/${ch}/messages`, f);
}

// 1. The Bible question.
{
  const ch = channel("bible-question");
  const day = Math.floor((Date.now() - QUESTIONS_START) / 86400e3);
  const today = questions[((day % questions.length) + questions.length) % questions.length];
  const posted = (await mine(ch)).filter((m) => m.content.startsWith(QTITLE));
  const last = posted[0];
  if (last?.content.includes(today.q)) console.log("question already posted today");
  else {
    if (last) {
      const prev = questions.find((x) => last.content.includes(x.q));
      if (prev) {
        const answer = `✅ **Answer:** ${prev.a}\n📖 ${prev.ref}`;
        // The thread started from a message has the message's id.
        try { await send(last.id, answer); } catch { await send(ch, `${answer}\n(Question: ${prev.q})`); }
      }
    }
    const m = await send(ch, `${QTITLE}\n${today.q}\n\nAnswer in the thread below 👇 (the answer comes tomorrow)`);
    if (m) await api("POST", `/channels/${ch}/messages/${m.id}/threads`, { name: `Answers: ${today.q}`.slice(0, 95), auto_archive_duration: 1440 });
    console.log("question", today.q);
  }
}

// 2. The reels that went out in the last two days.
{
  const ch = channel("announcements");
  const sched: { posts: { date: string; id: string }[] } = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "reels", "schedule.json"), "utf8"));
  const due = sched.posts.filter((p) => Date.parse(p.date) <= Date.now() && Date.parse(p.date) > Date.now() - 2 * 86400e3);
  const done = (await mine(ch)).map((m) => m.content).join("\n");
  type H = { platform: string; success: boolean; post_url?: string; upload_timestamp: string; post_title?: string };
  let history: H[] = [];
  const key = process.env.UPLOAD_POST_BGP_API_KEY;
  if (key) {
    const r = await fetch("https://api.upload-post.com/api/uploadposts/history?profile_username=Brand_2_BibleFun&limit=50", { headers: { Authorization: `Apikey ${key}` } });
    history = ((await r.json().catch(() => ({}))) as { history?: H[] }).history ?? [];
  }
  for (const p of due) {
    const ep = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "reels", "episodes", `${p.id}.json`), "utf8"));
    const title = ep.post.title.replace(/\s*#shorts/i, "");
    if (done.includes(title)) continue;
    // The posts of this reel: published between its time and a few hours later (one reel a day).
    const t = Date.parse(p.date);
    const near = history.filter((h) => h.success && h.post_url && Date.parse(h.upload_timestamp) > t - 3600e3 && Date.parse(h.upload_timestamp) < t + 6 * 3600e3);
    const url = (pl: string) => near.find((h) => h.platform === pl)?.post_url;
    const links = [["YouTube", url("youtube")], ["TikTok", url("tiktok")], ["Instagram", url("instagram")], ["Facebook", url("facebook")]].filter(([, u]) => u);
    if (key && !links.length) { console.log("not published yet:", p.id); continue; }
    const cover = path.join(ROOT, "public", "reels", "covers", `${p.id}.jpg`);
    await send(ch, `# 🎬 ${title}
${ep.post.summary}

📖 ${ep.post.source}
${links.length ? `▶️ Watch it: ${links.map(([n, u]) => `[${n}](<${u}>)`).join(" · ")}\n` : ""}🏜️ Wishlist **Exodus Survivors** on Steam: <${STEAM}>`, fs.existsSync(cover) ? cover : undefined);
    console.log("announced", p.id);
  }
}
