import { supabase } from "@/integrations/supabase/client";

export type LeaderboardRow = {
  id: string;
  player_name: string;
  level: number;
  survival_seconds: number;
  created_at: string;
};

// Scores are saved by the Cloudflare Pages Functions in /functions (the site
// is static, so the old TanStack server route never runs there and answered
// 405). Pages serves them on its own origin; the app builds (Capacitor) reach
// the deployed site instead.
const SITE = "https://bgp-exodus-serpent-saga.pages.dev";
function apiBase(): string {
  if (typeof window === "undefined") return SITE;
  const { protocol, hostname } = window.location;
  const web = (protocol === "http:" || protocol === "https:") && hostname !== "localhost" && hostname !== "127.0.0.1";
  return web ? "" : SITE;
}

const rank = (a: LeaderboardRow, b: LeaderboardRow) =>
  b.level - a.level || b.survival_seconds - a.survival_seconds || a.created_at.localeCompare(b.created_at);

/** Older scores (kept in Supabase, read-only now). */
async function legacyRows(limit: number): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase
    .from("leaderboard")
    .select("id, player_name, level, survival_seconds, created_at")
    .order("level", { ascending: false })
    .order("survival_seconds", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as LeaderboardRow[];
}

async function siteRows(limit: number): Promise<LeaderboardRow[]> {
  const res = await fetch(`${apiBase()}/api/public/leaderboard/list?limit=${limit}`);
  if (!res.ok) throw new Error(`Scores failed: ${res.status}`);
  return (await res.json()) as LeaderboardRow[];
}

export async function fetchLeaderboard(limit = 100): Promise<LeaderboardRow[]> {
  const [site, legacy] = await Promise.allSettled([siteRows(limit), legacyRows(limit)]);
  if (site.status === "rejected" && legacy.status === "rejected") throw site.reason;
  const rows = [...(site.status === "fulfilled" ? site.value : []), ...(legacy.status === "fulfilled" ? legacy.value : [])];
  return rows.sort(rank).slice(0, limit);
}

export async function submitScore(input: {
  player_name: string;
  level: number;
  survival_seconds: number;
}): Promise<void> {
  const res = await fetch(`${apiBase()}/api/public/leaderboard/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (res.status === 429) throw new Error("Please wait a few seconds and try again");
  if (!res.ok) throw new Error(`Submit failed: ${res.status}`);
}
