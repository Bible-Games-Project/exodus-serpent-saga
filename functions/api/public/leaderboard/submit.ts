import { CORS, json, scoreKey, text, type Env, type PagesFunction, type Score } from "./_shared";

export const onRequestOptions: PagesFunction<Env> = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.LEADERBOARD) return text("Leaderboard not configured", 503);
  let b: { player_name?: unknown; level?: unknown; survival_seconds?: unknown };
  try {
    b = await request.json();
  } catch {
    return text("Invalid JSON", 400);
  }
  const name = typeof b.player_name === "string" ? b.player_name.trim().slice(0, 24) : "";
  const level = Math.floor(Number(b.level));
  const seconds = Math.floor(Number(b.survival_seconds));
  if (!name || !/^[\w\s\-.']{1,24}$/.test(name)) return text("Invalid name", 400);
  if (!Number.isFinite(level) || level < 1 || level > 9999) return text("Invalid level", 400);
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > 86400) return text("Invalid time", 400);

  // One submission per address every 15 s.
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const gate = `ip:${ip}`;
  if (await env.LEADERBOARD.get(gate)) return text("Too many submissions, try again in a moment", 429);
  await env.LEADERBOARD.put(gate, "1", { expirationTtl: 60 });

  const now = Date.now();
  const score: Score = { player_name: name, level, survival_seconds: seconds, created_at: new Date(now).toISOString() };
  await env.LEADERBOARD.put(scoreKey(level, seconds, now), "", { metadata: score });
  return json({ ok: true });
};
