// Puts the art in tools/discord/art/ on the server (icon) and on the bot
// (avatar and profile banner).
//
//   bun tools/discord/art.ts
import fs from "node:fs";
import { api, GUILD } from "./discord";

const uri = (file: string, type: string) => `data:${type};base64,${fs.readFileSync(`${import.meta.dir}/art/${file}`).toString("base64")}`;
await api("PATCH", `/guilds/${GUILD}`, { icon: uri("icon.png", "image/png") });
console.log("server icon");
await api("PATCH", "/users/@me", { avatar: uri("icon.png", "image/png"), banner: uri("banner.jpg", "image/jpeg") });
console.log("bot avatar and banner");
