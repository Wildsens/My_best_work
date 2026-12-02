export const MAX_POST_PHOTO_BYTES = 5 * 1024 * 1024;
export const POST_PHOTO_TYPES = "image/jpeg,image/png,image/webp";

export function telegramPostLink(value) {
  if (typeof value !== "string" || value.length > 350) return null;
  const match = value.trim().match(
    /^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:s\/)?([a-z][a-z0-9_]{3,31}|c\/[1-9]\d{0,19})\/([1-9]\d{0,19}(?:\/[1-9]\d{0,19})?)\/?(\?[^\s#]*)?(?:#[^\s]*)?$/i,
  );
  if (!match || /^(?:addlist|addstickers|addemoji|addtheme|auth|boost|contact|giftcode|invoice|joinchat|login|nft|proxy|share|socks)$/i.test(match[1])) return null;
  const query = new URLSearchParams(match[3]);
  const options = new URLSearchParams();
  if (query.has("single")) options.set("single", "");
  if (/^[1-9]\d{0,19}$/.test(query.get("thread") ?? "")) options.set("thread", query.get("thread"));
  return "https://t.me/" + match[1].toLowerCase() + "/" + match[2] + (options.size ? "?" + options : "");
}
