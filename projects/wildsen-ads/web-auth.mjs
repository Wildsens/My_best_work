import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { error } from "./orders.mjs";

const issuer = "https://oauth.telegram.org";
const token = () => randomBytes(32).toString("base64url");
const hash = value => createHash("sha256").update(value).digest("base64url");

export function webAuth({ db, origin, local, clientId, clientSecret, remember, fetcher = fetch }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wildsen_sessions (key TEXT PRIMARY KEY, user_id INTEGER, expires INTEGER);
    CREATE TABLE IF NOT EXISTS wildsen_login (key TEXT PRIMARY KEY, verifier TEXT, expires INTEGER);
  `);
  const redirectUri = origin + "/web/auth/callback";
  const cookies = request => Object.fromEntries((request.headers.cookie ?? "").split(/;\s*/).map(pair => {
    const i = pair.indexOf("=");
    return i < 0 ? ["", ""] : [pair.slice(0, i), pair.slice(i + 1)];
  }));
  const cookie = (name, value, seconds, path = "/") => name + "=" + value + "; Path=" + path + "; Max-Age=" + seconds +
    "; HttpOnly; SameSite=Lax" + (local ? "" : "; Secure");
  const sessionKey = request => cookies(request).wildsen_session;
  function end(request) {
    const key = sessionKey(request);
    if (key) db.prepare("DELETE FROM wildsen_sessions WHERE key=?").run(hash(key));
    return cookie("wildsen_session", "", 0);
  }
  function session(request, id) {
    const key = token();
    end(request);
    db.prepare("DELETE FROM wildsen_sessions WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO wildsen_sessions VALUES (?, ?, ?)").run(hash(key), id, Date.now() + 8 * 3600000);
    return cookie("wildsen_session", key, 8 * 3600);
  }
  function user(request) {
    const key = sessionKey(request);
    if (!key) return null;
    return db.prepare("SELECT user_id FROM wildsen_sessions WHERE key=? AND expires>?").get(hash(key), Date.now())?.user_id ?? null;
  }
  function start(scope) {
    const state = token() + (scope ? "." + scope : "");
    const verifier = token();
    db.prepare("DELETE FROM wildsen_login WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO wildsen_login VALUES (?, ?, ?)").run(hash(state), verifier, Date.now() + 600000);
    const query = new URLSearchParams({
      client_id: clientId, redirect_uri: redirectUri, response_type: "code", scope: "openid profile",
      state, code_challenge: hash(verifier), code_challenge_method: "S256",
    });
    return { url: issuer + "/auth?" + query, cookie: cookie("wildsen_login", state, 600, "/web/auth/callback") };
  }
  async function checkedFetch(url, options) {
    const response = await fetcher(url, { ...options, redirect: "error", signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw error(502, "Вход через Telegram временно недоступен.");
    return response.json();
  }
  async function telegramProfile(jwt) {
    if (typeof jwt !== "string" || jwt.length > 12000) throw error(401, "Неверный ответ Telegram Login.");
    try {
      const parts = jwt.split(".");
      if (parts.length !== 3 || parts.some(part => !/^[\w-]+$/.test(part))) throw new Error();
      const [head, body, signature] = parts;
      const header = JSON.parse(Buffer.from(head, "base64url"));
      if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error();
      const { keys } = await checkedFetch(issuer + "/.well-known/jwks.json");
      const jwk = keys.find(item => item.kid === header.kid && item.kty === "RSA");
      if (!jwk || !verify("RSA-SHA256", Buffer.from(head + "." + body), createPublicKey({ key: jwk, format: "jwk" }),
        Buffer.from(signature, "base64url"))) throw new Error();
      const claims = JSON.parse(Buffer.from(body, "base64url"));
      const now = Math.floor(Date.now() / 1000);
      if (claims.iss !== issuer || claims.aud !== clientId || !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
          !Number.isSafeInteger(claims.iat) || claims.iat > now + 60 || claims.iat < now - 600 ||
          (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now)) ||
          !Number.isSafeInteger(claims.id) || claims.id <= 0) throw new Error();
      return { id: claims.id, displayName: claims.name, username: claims.preferred_username };
    } catch (cause) {
      if (cause.status) throw cause;
      throw error(401, "Не удалось проверить аккаунт Telegram.");
    }
  }
  async function callback(request, params) {
    const state = params.get("state");
    const code = params.get("code");
    if (!state || state !== cookies(request).wildsen_login || !code || code.length > 2048) {
      throw error(401, "Сеанс входа не подтверждён. Откройте /web и войдите заново.");
    }
    const login = db.prepare("DELETE FROM wildsen_login WHERE key=? AND expires>? RETURNING verifier").get(hash(state), Date.now());
    if (!login) throw error(401, "Время входа истекло. Откройте /web и войдите заново.");
    const result = await checkedFetch(issuer + "/token", {
      method: "POST", headers: {
        "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + Buffer.from(clientId + ":" + clientSecret).toString("base64"),
      },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri,
        client_id: clientId, code_verifier: login.verifier }),
    });
    const profile = await telegramProfile(result.id_token);
    remember(profile);
    return { scope: state.split(".")[1] ?? "",
      cookies: [session(request, profile.id), cookie("wildsen_login", "", 0, "/web/auth/callback")] };
  }
  return { user, session, end, start, callback };
}
