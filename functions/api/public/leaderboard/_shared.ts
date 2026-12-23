// Leaderboard on Cloudflare Pages Functions (deployed with the site: the
// deploy runs `wrangler pages deploy` from the repo root, which compiles this
// folder). Scores live in the KV namespace "bgp-exodus-leaderboard", bound to
// the Pages project as LEADERBOARD. One key per run, named so that KV's
// alphabetical listing is the ranking (level desc, time desc, oldest first);
// the score itself is in the key's metadata, so listing needs no extra reads.
// Minimal Cloudflare types (the workers type package isn't installed).
type KV = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
  list<M>(opts: { prefix?: string; limit?: number }): Promise<{ keys: Array<{ name: string; metadata?: M }> }>;
};
export type Env = { LEADERBOARD?: KV };
export type PagesFunction<E> = (ctx: { request: Request; env: E }) => Promise<Response> | Response;

export type Score = { player_name: string; level: number; survival_seconds: number; created_at: string };

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...CORS } });

export const text = (msg: string, status: number) => new Response(msg, { status, headers: CORS });

export function scoreKey(level: number, seconds: number, at: number): string {
  const pad = (n: number, w: number) => String(n).padStart(w, "0");
  return `r:${pad(9999 - level, 4)}:${pad(86400 - seconds, 5)}:${pad(at, 14)}:${Math.random().toString(36).slice(2, 8)}`;
}
