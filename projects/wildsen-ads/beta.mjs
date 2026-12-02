import { randomBytes } from "node:crypto";

const owners = ["fildsen", "ivan_hostiev"];
const handle = value => typeof value === "string" ? value.toLowerCase() : "";

export function betaAccess({ db, sellers, ids, ownerId, botUsername, appName }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wildsen_beta_roles (role TEXT PRIMARY KEY, telegram_id INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS wildsen_beta_links (seller_id TEXT PRIMARY KEY, capability TEXT NOT NULL UNIQUE);
  `);
  const byRole = db.prepare("SELECT telegram_id FROM wildsen_beta_roles WHERE role=?");
  const bindRole = db.prepare("INSERT OR IGNORE INTO wildsen_beta_roles VALUES (?, ?)");
  const byLink = db.prepare("SELECT seller_id FROM wildsen_beta_links WHERE capability=?");
  const link = db.prepare("SELECT capability FROM wildsen_beta_links WHERE seller_id=?");
  const addLink = db.prepare("INSERT OR IGNORE INTO wildsen_beta_links VALUES (?, ?)");
  for (const seller of sellers) addLink.run(seller.id, "store_" + randomBytes(24).toString("base64url"));
  const sellerIdFor = slug => ids[slug] ?? byRole.get("seller:" + slug)?.telegram_id;
  const primaryOwner = () => byRole.get("owner:fildsen")?.telegram_id ?? ownerId;
  for (const seller of sellers) {
    const username = handle(seller.telegram);
    const verifiedOwner = owners.includes(username) && byRole.get("owner:" + username);
    if (verifiedOwner && !ids[seller.id]) bindRole.run("seller:" + seller.id, verifiedOwner.telegram_id);
  }
  function remember(profile) {
    const username = handle(profile.username);
    if (owners.includes(username)) bindRole.run("owner:" + username, profile.id);
    for (const seller of sellers) {
      if (!ids[seller.id] && username === handle(seller.telegram)) bindRole.run("seller:" + seller.id, profile.id);
    }
  }
  function isOwner(id) {
    return Boolean(id && (id === ownerId || owners.some(name => byRole.get("owner:" + name)?.telegram_id === id)));
  }
  function browse(id, source, requested, all) {
    const linked = typeof source === "string" && /^store_[A-Za-z0-9_-]{32}$/.test(source)
      ? byLink.get(source)?.seller_id : null;
    const direct = sellers.find(seller => seller.id === source || seller.aliases?.includes(source))?.id;
    const target = linked || direct;
    if (target) return { scope: target, locked: true };
    if (typeof source === "string" && source.startsWith("store_")) return { invalidLink: true };
    if (all) return { scope: "" };
    if (requested) return { scope: requested };
    if (source === "apply") return { application: true, scope: "" };
    return { scope: target || "" };
  }
  function shareLink(slug) {
    const capability = link.get(slug)?.capability;
    return capability ? "https://t.me/" + botUsername + (appName ? "/" + appName : "") + "?startapp=" + capability : null;
  }
  return { browse, isOwner, remember, shareLink, sellerIdFor, primaryOwner };
}

export function betaApplications({ db, botToken, notifyId, fetcher = fetch, local }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wildsen_beta_applications (
      telegram_id INTEGER PRIMARY KEY, contact TEXT NOT NULL, channels TEXT NOT NULL,
      payment TEXT NOT NULL, comment TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      attempt_at INTEGER, notified_at INTEGER
    );
  `);
  const insert = db.prepare("INSERT OR IGNORE INTO wildsen_beta_applications(telegram_id,contact,channels,payment,comment) VALUES (?,?,?,?,?)");
  const claim = db.prepare(`UPDATE wildsen_beta_applications SET attempt_at=? WHERE telegram_id=? AND notified_at IS NULL
    AND (attempt_at IS NULL OR attempt_at<?) RETURNING *`);
  const queued = db.prepare(`SELECT telegram_id FROM wildsen_beta_applications WHERE notified_at IS NULL
    AND (attempt_at IS NULL OR attempt_at<?) ORDER BY created_at LIMIT 5`);
  const markNotified = db.prepare("UPDATE wildsen_beta_applications SET notified_at=? WHERE telegram_id=?");
  function submit(id, data) {
    const rules = [["contact", 120, true], ["channels", 1800, true], ["payment", 400, true], ["comment", 700, false]];
    const values = rules.map(([name, max, required]) => {
      const value = typeof data[name] === "string" ? data[name].trim() : "";
      return value.length > max || (required && !value) ? null : value;
    });
    if (values.includes(null)) return null;
    return { accepted: Boolean(insert.run(id, ...values).changes) };
  }
  async function deliver(id) {
    const to = notifyId();
    if (local || !to) return;
    const now = Date.now();
    const row = claim.get(now, id, now - 60000);
    if (!row) return;
    const body = [
      "Заявка в закрытую бету WILDSEN Ads", "",
      "ТГ для связи: " + row.contact, "Telegram ID: " + row.telegram_id, "",
      "Каналы и цены:", row.channels, "",
      "Желаемая оплата:", row.payment,
      ...(row.comment ? ["", "Комментарий:", row.comment] : []),
    ].join("\n");
    try {
      const response = await fetcher("https://api.telegram.org/bot" + botToken + "/sendMessage", {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: to, text: body, link_preview_options: { is_disabled: true } }),
      });
      if (response.ok && (await response.json()).ok === true) markNotified.run(Date.now(), id);
    } catch {
      // The next scheduled attempt will pick up the stored application.
    }
  }
  async function retry() {
    if (local || !notifyId()) return;
    await Promise.all(queued.all(Date.now() - 60000).map(row => deliver(row.telegram_id)));
  }
  return { submit, deliver, retry };
}
