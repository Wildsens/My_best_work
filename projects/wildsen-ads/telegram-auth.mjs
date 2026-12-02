import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyInitData(initData, token, now = Math.floor(Date.now() / 1000)) {
  if (!token || typeof initData !== "string" || initData.length > 10000) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!/^[a-f0-9]{64}$/.test(hash ?? "") || new Set(params.keys()).size !== [...params].length) return null;
  params.delete("hash");
  params.sort();
  const checkString = [...params].map(([key, value]) => key + "=" + value).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const computed = createHmac("sha256", secret).update(checkString).digest();
  if (!timingSafeEqual(computed, Buffer.from(hash, "hex"))) return null;
  const authDate = Number(params.get("auth_date"));
  if (!Number.isSafeInteger(authDate) || authDate < now - 3600 || authDate > now + 60) return null;
  try {
    const user = JSON.parse(params.get("user"));
    if (user && Number.isSafeInteger(user.id) && user.id > 0) {
      const displayName = [user.first_name, user.last_name].filter(part => typeof part === "string").join(" ").trim();
      return { id: user.id, displayName, username: user.username, source: params.get("start_param") || "" };
    }
  } catch {}
  return null;
}
