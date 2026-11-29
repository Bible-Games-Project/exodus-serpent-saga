// Shared bits for the Discord tools: the server, the Steam page and a small
// REST client that waits when Discord rate-limits. The bot token comes from
// DISCORD_BOT_TOKEN and is never written anywhere.
export const GUILD = "1576523586905309264"; // Bible Games Project
export const STEAM = "https://store.steampowered.com/app/4102420/Exodus_Survivors/";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
if (!TOKEN) throw new Error("DISCORD_BOT_TOKEN is not set");

export async function api(method: string, path: string, body?: unknown): Promise<any> {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://discord.com/api/v10${path}`, {
      method,
      headers: { Authorization: `Bot ${TOKEN}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429 && i < 5) {
      const b = await r.json().catch(() => ({}));
      await new Promise((ok) => setTimeout(ok, ((b as { retry_after?: number }).retry_after ?? 2) * 1000 + 250));
      continue;
    }
    if (r.status === 204) return null;
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(out).slice(0, 400)}`);
    return out;
  }
}
