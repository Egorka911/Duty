import { readFileSync } from "node:fs";
export function clientConfig(path) {
  const { url, key, room, bot } = JSON.parse(readFileSync(path, "utf8"));
  if (
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
    !/^https:\/\/t\.me\/[A-Za-z0-9_]+bot$/i.test(bot) ||
    !/^[\w-]{1,64}$/.test(room) ||
    !/^sb_publishable_[\w-]{20,}$/.test(key)
  )
    throw Error("Invalid public client configuration");
  return { url, key, room, bot };
}
