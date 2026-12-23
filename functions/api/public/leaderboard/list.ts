import { CORS, json, text, type Env, type PagesFunction, type Score } from "./_shared";

export const onRequestOptions: PagesFunction<Env> = async () => new Response(null, { status: 204, headers: CORS });

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.LEADERBOARD) return text("Leaderboard not configured", 503);
  const limit = Math.max(1, Math.min(200, Number(new URL(request.url).searchParams.get("limit")) || 100));
  const res = await env.LEADERBOARD.list<Score>({ prefix: "r:", limit });
  const rows = res.keys.filter((k) => k.metadata).map((k) => ({ id: k.name, ...k.metadata! }));
  return json(rows);
};
