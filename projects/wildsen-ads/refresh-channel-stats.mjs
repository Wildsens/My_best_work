import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fetchAvailableViews } from "./channel-stats.mjs";

const config = JSON.parse(readFileSync(new URL("./config.json", import.meta.url), "utf8"));
const path = new URL("./channel-stats.json", import.meta.url);
const previous = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
const handles = [...new Map(config.sellers.flatMap(seller => seller.channels).filter(channel => channel.telegram)
  .map(channel => [channel.telegram.toLowerCase(), channel.telegram]))];
const tgstatToken = process.env.TGSTAT_API_TOKEN?.trim();
const output = {};
let refreshed = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (handles.length) {
    const [key, handle] = handles.shift();
    const record = await fetchAvailableViews(handle, { tgstatToken });
    if (record) refreshed++;
    if (record ?? previous[key]) output[key] = record ?? previous[key];
  }
}));
writeFileSync(path, JSON.stringify(Object.fromEntries(Object.entries(output).sort(([a], [b]) => a.localeCompare(b))), null, 2) + "\n");
console.log("Обновлены просмотры для " + refreshed + " каналов. В снимке данных: " + Object.keys(output).length + ".");
