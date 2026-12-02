import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { estimate, units } from "./frontend/src/money.mjs";

export const signatureFor = (token, bytes) => createHmac("sha256", createHash("sha256").update(token).digest())
  .update(bytes).digest("hex");

export function validSignature(token, bytes, signature) {
  return Boolean(token && typeof signature === "string" && /^[a-f0-9]{64}$/i.test(signature) &&
    timingSafeEqual(Buffer.from(signatureFor(token, bytes), "hex"), Buffer.from(signature, "hex")));
}

const cryptoPayHosts = { testnet: "testnet-pay.crypt.bot", production: "pay.crypt.bot" };
const cryptoBots = { testnet: "cryptotestnetbot", production: "cryptobot" };

export function createCryptoPayProvider(token, mode, fetcher = fetch) {
  const host = cryptoPayHosts[mode];
  if (!host || !token) throw new Error("Настройте токен Crypto Pay.");
  return async (method, data = {}) => {
    const response = await fetcher("https://" + host + "/api/" + method, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
      headers: { "Crypto-Pay-API-Token": token, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await response.json();
    if (response.ok && json.ok === true) return json.result;
    const name = typeof json.error?.name === "string" && /^[A-Z0-9_]{1,100}$/.test(json.error.name)
      ? json.error.name : "CRYPTO_PAY_ERROR";
    throw Object.assign(new Error(name), {
      rejected: response.status < 500 && response.status !== 429 && json.ok === false,
    });
  };
}

const mockRates = { RUB: "100", UAH: "42" };
export function localProvider(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS mock_crypto (
    id INTEGER PRIMARY KEY, type TEXT NOT NULL, reference TEXT UNIQUE, body TEXT NOT NULL
  )`);
  const insert = db.prepare("INSERT INTO mock_crypto(type, reference, body) VALUES (?, ?, ?) RETURNING id");
  const update = db.prepare("UPDATE mock_crypto SET body=? WHERE id=?");
  const byType = db.prepare("SELECT id, body FROM mock_crypto WHERE id=? AND type=?");
  const read = (id, type) => {
    const row = byType.get(id, type);
    return row ? JSON.parse(row.body) : null;
  };
  const put = (type, reference, data, decorate) => {
    const { id } = insert.get(type, reference, "{}");
    const object = decorate(id, data);
    update.run(JSON.stringify(object), id);
    return object;
  };
  return {
    async call(method, data = {}) {
      switch (method) {
        case "getExchangeRates":
          return Object.entries(mockRates).map(([target, rate]) => ({ source: "USDT", target, rate, is_valid: true }));
        case "createInvoice":
          return put("invoice", data.payload, data, (id, fields) => ({
            ...fields, invoice_id: id, status: "active", web_app_invoice_url: "/web/mock-pay/" + id,
            mini_app_invoice_url: "/web/mock-pay/" + id,
            expiration_date: new Date(Date.now() + data.expires_in * 1000).toISOString(),
          }));
        case "getInvoices": {
          const invoice = read(Number(data.invoice_ids), "invoice");
          if (invoice?.status === "active" && Date.parse(invoice.expiration_date) <= Date.now()) invoice.status = "expired";
          return { items: invoice ? [invoice] : [] };
        }
        case "getTransfers": {
          const row = db.prepare("SELECT body FROM mock_crypto WHERE reference=? AND type='transfer'").get(data.spend_id);
          return { items: row ? [JSON.parse(row.body)] : [] };
        }
        case "transfer": {
          const existing = await this.call("getTransfers", data);
          return existing.items[0] ?? put("transfer", data.spend_id, data, (id, fields) => ({
            ...fields, transfer_id: id, status: "completed",
          }));
        }
        case "createCheck":
          return put("check", null, data, (id, fields) => ({
            ...fields, check_id: id, bot_check_url: "/web/mock-check/" + id, status: "active",
          }));
        default:
          throw new Error("Unsupported mock method: " + method);
      }
    },
    pay(id) {
      const invoice = read(id, "invoice");
      if (!invoice || (invoice.status === "active" && Date.parse(invoice.expiration_date) <= Date.now())) return null;
      if (invoice.status === "paid") return invoice;
      invoice.status = "paid";
      if (invoice.currency_type === "fiat") {
        invoice.paid_asset = "USDT";
        invoice.paid_amount = estimate(invoice.amount, mockRates[invoice.fiat]);
      }
      update.run(JSON.stringify(invoice), id);
      return invoice;
    },
  };
}

export function providerUrl(value, mode, kind) {
  if (typeof value !== "string") return null;
  if (mode === "local") {
    const path = kind === "check" ? /^\/web\/mock-check\/\d+$/ : /^\/web\/mock-pay\/\d+$/;
    return path.test(value) ? value : null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const [bot, app, ...extra] = url.pathname.toLowerCase().split("/").filter(Boolean);
    const telegramBot = url.hostname === "t.me" && bot === cryptoBots[mode] && extra.length === 0;
    if (kind === "personal-invoice") {
      const personalBot = mode === "production" && url.hostname === "t.me" && ["send", "cryptobot"].includes(bot);
      return personalBot && !app && !url.hash && [...url.searchParams].length === 1 &&
        /^IV[A-Za-z0-9_-]{1,100}$/.test(url.searchParams.get("start") ?? "") ? url.href : null;
    }
    if (kind === "check") {
      const allowedBot = telegramBot || (mode === "production" && url.hostname === "t.me" && bot === "send" && !extra.length);
      const token = url.searchParams.get("start");
      return allowedBot && !app && !url.hash && [...url.searchParams].length === 1 &&
        /^[A-Za-z0-9_-]{1,100}$/.test(token ?? "") ? url.href : null;
    }
    if (kind === "mini") return telegramBot && (url.searchParams.has("startapp") || url.searchParams.has("start")) ? url.href : null;
    return url.hostname === cryptoPayHosts[mode] || (mode === "production" && url.hostname === "pay.send.tg") ? url.href : null;
  } catch {
    return null;
  }
}

export function sameAmount(first, second) {
  return units(first) > 0n && units(first) === units(second);
}
