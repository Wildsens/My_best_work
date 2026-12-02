import { randomUUID } from "node:crypto";
import { currencies } from "./catalog.mjs";
import { estimate, totalPrice, units } from "./frontend/src/money.mjs";
import { MAX_POST_PHOTO_BYTES, telegramPostLink } from "./frontend/src/post.mjs";
import { providerUrl, sameAmount } from "./crypto-pay.mjs";

export const error = (status, message) => Object.assign(new Error(message), { status });
const safeProviderId = value => Number.isSafeInteger(value) && value > 0;
const onlyText = (value, max) => typeof value === "string" && value.trim().length <= max ? value.trim() : null;
const todayKyiv = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Kyiv", dateStyle: "short" }).format(new Date());
const list = value => Array.isArray(value) ? value : value?.items ?? [];
const previousLabels = new Map([
  ["24 год", "24 часа"], ["48 год", "48 часов"], ["72 год", "72 часа"],
  ["Тиждень", "Неделя"], ["Без видалення", "Без удаления"],
  ["Закріплення або нагадування", "Закрепление или напоминание"],
  ["Тестовий продавець", "Тестовый продавец"], ["Тестовий канал", "Тестовый канал"],
]);
const label = value => previousLabels.get(value) ?? value;

function validPost(value, channel) {
  const link = onlyText(value, 350);
  if (!link) return null;
  if (channel?.startsWith("+")) {
    const privatePost = link.match(/^https:\/\/t\.me\/c\/([1-9]\d{4,})\/([1-9]\d*)\/?$/i);
    return privatePost ? "https://t.me/c/" + privatePost[1] + "/" + privatePost[2] : null;
  }
  const match = link.match(/^https:\/\/t\.me\/(?:s\/)?([a-z0-9_]{5,32})\/([1-9]\d*)\/?$/i);
  if (!match || match[1].toLowerCase() !== (channel ?? "WildsenDemo").toLowerCase()) return null;
  return "https://t.me/" + match[1] + "/" + match[2];
}

function safeMaterialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function photoType(photo) {
  if (!Buffer.isBuffer(photo) || photo.length < 16 || photo.length > MAX_POST_PHOTO_BYTES) {
    throw error(400, "Выберите фото размером до 5 МБ.");
  }
  if (photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff &&
      photo.at(-2) === 0xff && photo.at(-1) === 0xd9) return "image/jpeg";
  if (photo.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      photo.toString("ascii", 12, 16) === "IHDR") return "image/png";
  if (photo.toString("ascii", 0, 4) === "RIFF" && photo.toString("ascii", 8, 12) === "WEBP" &&
      photo.readUInt32LE(4) === photo.length - 8) return "image/webp";
  throw error(400, "Поддерживаются фото JPG, PNG и WebP.");
}

export function ordersService({ db, sellers, sellerIdFor, provider, personalWallet, mode, enqueueNotification }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wildsen_orders (
      id TEXT PRIMARY KEY, buyer_id INTEGER NOT NULL, seller_telegram_id INTEGER,
      seller_id TEXT NOT NULL, seller_name TEXT NOT NULL, channel_id TEXT NOT NULL, channel_name TEXT NOT NULL,
      channel_telegram TEXT, tariff_id TEXT NOT NULL, tariff_name TEXT NOT NULL,
      currency TEXT NOT NULL, amount TEXT NOT NULL, status TEXT NOT NULL,
      material TEXT, material_url TEXT, buyer_comment TEXT, placement_date TEXT, post_url TEXT,
      invoice_id INTEGER UNIQUE, invoice_url TEXT, invoice_expires_at TEXT,
      mini_invoice_url TEXT,
      paid_amount TEXT, paid_at TEXT, transfer_id INTEGER UNIQUE, check_id INTEGER UNIQUE, check_url TEXT,
      refund_attempt_at INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS wildsen_orders_buyer ON wildsen_orders(buyer_id, created_at);
    CREATE INDEX IF NOT EXISTS wildsen_orders_seller ON wildsen_orders(seller_telegram_id, created_at);
    CREATE INDEX IF NOT EXISTS wildsen_orders_status ON wildsen_orders(status, refund_attempt_at);
    CREATE TABLE IF NOT EXISTS wildsen_order_addons (
      order_id TEXT PRIMARY KEY REFERENCES wildsen_orders(id), addon_id TEXT NOT NULL, name TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wildsen_order_photos (
      order_id TEXT PRIMARY KEY REFERENCES wildsen_orders(id), type TEXT NOT NULL, content BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wildsen_events (
      sequence INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES wildsen_orders(id),
      kind TEXT NOT NULL, event_key TEXT UNIQUE, details TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  transaction(() => {
    const columns = new Set(db.prepare("PRAGMA table_info(wildsen_orders)").all().map(column => column.name));
    if (!columns.has("buyer_comment")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN buyer_comment TEXT");
    if (!columns.has("mini_invoice_url")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN mini_invoice_url TEXT");
    if (!columns.has("archived_at")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN archived_at TEXT");
    if (!columns.has("wallet_amount")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN wallet_amount TEXT");
    if (!columns.has("wallet_invoice_id")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN wallet_invoice_id TEXT");
    if (!columns.has("wallet_refund_url")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN wallet_refund_url TEXT");
    if (!columns.has("payout_check_received_at")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN payout_check_received_at INTEGER");
    if (!columns.has("payout_check_probe_at")) db.exec("ALTER TABLE wildsen_orders ADD COLUMN payout_check_probe_at INTEGER");
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS wildsen_orders_wallet_invoice ON wildsen_orders(wallet_invoice_id)");
  });
  const get = db.prepare("SELECT * FROM wildsen_orders WHERE id=?");
  const getAddon = db.prepare("SELECT addon_id, name FROM wildsen_order_addons WHERE order_id=?");
  const hasPhoto = db.prepare("SELECT 1 FROM wildsen_order_photos WHERE order_id=?");
  const getPhoto = db.prepare("SELECT type, content FROM wildsen_order_photos WHERE order_id=?");
  const deletePhoto = db.prepare("DELETE FROM wildsen_order_photos WHERE order_id=?");
  const putPhoto = db.prepare(`INSERT INTO wildsen_order_photos VALUES (?, ?, ?)
    ON CONFLICT(order_id) DO UPDATE SET type=excluded.type, content=excluded.content`);
  const event = db.prepare("INSERT INTO wildsen_events(order_id, kind, event_key, details) VALUES(?, ?, ?, ?)");
  function log(id, kind, details = {}, key = null) {
    event.run(id, kind, key, JSON.stringify(details));
  }
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (cause) {
      db.exec("ROLLBACK");
      throw cause;
    }
  }
  function transition(order, status, kind, details = {}, key = null, fields = {}, onChange) {
    return transaction(() => {
      const entries = Object.entries(fields);
      const assignments = entries.map(([field]) => field + "=?").join(", ");
      const changes = db.prepare(`UPDATE wildsen_orders SET status=?${assignments ? ", " + assignments : ""}
        WHERE id=? AND status=?`).run(status, ...entries.map(([, value]) => value), order.id, order.status).changes;
      if (changes === 1) {
        onChange?.();
        log(order.id, kind, details, key);
        enqueueNotification?.(order, kind, fields);
      }
      return changes === 1;
    });
  }
  function project(row, userId, mini = false) {
    const seller = row.seller_telegram_id === userId;
    const photo = Boolean(hasPhoto.get(row.id));
    const result = {
      role: seller ? "seller" : "buyer",
      id: row.id, sellerId: row.seller_id, seller: label(row.seller_name), channel: label(row.channel_name),
      tariff: label(row.tariff_name), currency: row.currency, amount: row.amount, status: row.status,
      paidAmount: row.paid_amount, postUrl: row.post_url, date: row.placement_date,
      materialAttached: Boolean(row.material || row.material_url || photo),
      ...(row.wallet_amount ? { personalWallet: true } : {}),
    };
    const addon = getAddon.get(row.id);
    if (addon) result.addon = label(addon.name);
    if (row.channel_telegram?.startsWith("+") && (mode !== "production" || row.paid_amount)) {
      result.channelInviteUrl = "https://t.me/" + row.channel_telegram;
    }
    if (!seller && row.status === "awaiting_payment") {
      result.invoiceUrl = row.wallet_amount ? row.invoice_url : mini ? row.mini_invoice_url : row.invoice_url ?? row.mini_invoice_url;
      result.invoiceExpiresAt = row.invoice_expires_at;
    }
    if (seller && row.status === "completed" && row.check_url) {
      if (row.payout_check_received_at !== null) result.checkReceived = true;
      else result.hasCheck = true;
    }
    if (!seller && row.status === "refunded" && row.wallet_refund_url) result.hasCheck = true;
    if (mini) return result;
    return {
      invoiceUrl: null, invoiceExpiresAt: null, ...result, ...materialView(row, photo),
    };
  }
  function visibleToSeller(row) {
    return Boolean(row.paid_amount || (row.amount === "0" && row.status !== "draft"));
  }
  function requireOrder(id, userId, role) {
    const row = get.get(id);
    if (!row || row.archived_at || (role === "buyer" ? row.buyer_id : row.seller_telegram_id) !== userId ||
        (role === "seller" && !visibleToSeller(row))) {
      throw error(404, "Заказ не найден.");
    }
    return row;
  }
  function claimCheck(id, userId) {
    const buyer = get.get(id)?.buyer_id === userId;
    const row = requireOrder(id, userId, buyer ? "buyer" : "seller");
    const link = buyer ? row.status === "refunded" && row.wallet_refund_url
      : row.status === "completed" && row.payout_check_received_at === null && row.check_url;
    const url = link && providerUrl(link, mode, "check");
    if (!url) throw error(404, "Чек недоступен.");
    return { url };
  }
  const duePayoutChecks = db.prepare(`SELECT id, wallet_amount, check_id, paid_amount FROM wildsen_orders
    WHERE status='completed' AND archived_at IS NULL AND check_url IS NOT NULL
    AND payout_check_received_at IS NULL AND (payout_check_probe_at IS NULL OR payout_check_probe_at<=?)
    AND ((? AND wallet_amount IS NOT NULL) OR (wallet_amount IS NULL AND check_id IS NOT NULL))
    ORDER BY payout_check_probe_at, rowid LIMIT 4`);
  const claimPayoutCheckProbe = db.prepare(`UPDATE wildsen_orders SET payout_check_probe_at=? WHERE id=?
    AND status='completed' AND archived_at IS NULL AND payout_check_received_at IS NULL
    AND (payout_check_probe_at IS NULL OR payout_check_probe_at<=?)`);
  const markPayoutCheckReceived = db.prepare(`UPDATE wildsen_orders SET payout_check_received_at=? WHERE id=?
    AND status='completed' AND archived_at IS NULL AND payout_check_received_at IS NULL`);
  let pollingPayoutChecks = false;
  async function pollPayoutChecks() {
    if (mode === "local" || pollingPayoutChecks) return;
    pollingPayoutChecks = true;
    try {
      const now = Date.now();
      const cutoff = now - 60000;
      for (const row of duePayoutChecks.all(cutoff, Number(Boolean(personalWallet)))) {
        if (!claimPayoutCheckProbe.run(now, row.id, cutoff).changes) continue;
        try {
          let received;
          if (row.wallet_amount) {
            const check = await personalWallet("payout_status", row.id, row.wallet_amount);
            received = check?.received === true;
          } else {
            const result = await provider("getChecks", { check_ids: String(row.check_id) });
            const checks = Array.isArray(result) ? result : result?.items;
            received = checks?.some(check => check.check_id === row.check_id && check.asset === "USDT"
              && check.status === "activated" && sameAmount(check.amount, row.paid_amount));
          }
          if (received) markPayoutCheckReceived.run(Date.now(), row.id);
        } catch {
          // Keep the check available while the provider cannot confirm activation.
        }
      }
    } finally {
      pollingPayoutChecks = false;
    }
  }
  function materialView(row, photo = Boolean(hasPhoto.get(row.id))) {
    return { material: row.material, materialUrl: row.material_url,
      hasPhoto: photo, date: row.placement_date, comment: row.buyer_comment };
  }
  function requireMaterialOrder(id, userId) {
    const row = get.get(id);
    if (!row || row.archived_at || (row.buyer_id !== userId && (row.seller_telegram_id !== userId || !visibleToSeller(row)))) {
      throw error(404, "Заказ не найден.");
    }
    return row;
  }
  function material(id, userId) {
    return materialView(requireMaterialOrder(id, userId));
  }
  function materialPhoto(id, userId) {
    requireMaterialOrder(id, userId);
    const photo = getPhoto.get(id);
    if (!photo) throw error(404, "Фото не найдено.");
    return photo;
  }
  function validateMaterial(row, data) {
    const source = data.source;
    if (source !== undefined && !["compose", "telegram", "link"].includes(source)) {
      throw error(400, "Выберите способ добавления поста.");
    }
    const text = source === "telegram" ? "" : onlyText(data.material ?? "", 5000);
    if (text === null) throw error(400, "Описание должно быть до 5000 символов.");
    const url = source === "compose" ? "" : onlyText(data.materialUrl ?? "", 2000);
    const materialUrl = source === "telegram" ? telegramPostLink(url) : url ? safeMaterialUrl(url) : null;
    if (source === "telegram" && !materialUrl) {
      throw error(400, "Добавьте ссылку на конкретный пост Telegram, например https://t.me/channel/123.");
    }
    if (url === null || (url && !materialUrl) || (source === "link" && !materialUrl)) {
      throw error(400, "Добавьте HTTPS-ссылку на рекламный материал.");
    }
    let photo;
    if (source === "telegram" || source === "link" || data.removePhoto === "1") photo = null;
    if (source === "compose" && data.photo) photo = { type: photoType(data.photo), content: data.photo };
    const keepPhoto = photo === undefined && hasPhoto.get(row.id);
    if (!text && !materialUrl && !photo && !keepPhoto) {
      throw error(400, "Добавьте описание, фото или ссылку на пост.");
    }
    const date = data.date || null;
    if (date && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayKyiv() ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) {
      throw error(400, "Выберите сегодняшнюю или будущую дату.");
    }
    const comment = onlyText(data.comment ?? row.buyer_comment ?? "", 1000);
    if (comment === null) throw error(400, "Комментарий должен быть до 1000 символов.");
    return { fields: { material: text, material_url: materialUrl, placement_date: date, buyer_comment: comment || null }, photo };
  }
  function updatePhoto(id, photo) {
    if (photo === null) deletePhoto.run(id);
    else if (photo) putPhoto.run(id, photo.type, photo.content);
  }
  function saveMaterial(id, data, userId) {
    return transaction(() => {
      const row = requireOrder(id, userId, "buyer");
      if (row.status !== "draft") throw error(409, "Материал можно менять только в черновике.");
      const { fields, photo } = validateMaterial(row, data);
      db.prepare("UPDATE wildsen_orders SET material=?, material_url=?, placement_date=?, buyer_comment=? WHERE id=?")
        .run(fields.material, fields.material_url, fields.placement_date, fields.buyer_comment, id);
      updatePhoto(id, photo);
      return project(get.get(id), userId, true);
    });
  }
  function selection(data, scope) {
    const seller = sellers.find(item => item.id === data.sellerId);
    const channel = seller?.channels.find(item => item.id === data.channelId);
    const tariff = channel?.tariffs.find(item => item.id === data.tariffId);
    const basePrice = currencies.includes(data.currency) && tariff?.prices?.[data.currency];
    const addon = data.addonId == null ? null : channel?.addons?.find(item => item.id === data.addonId);
    const addonPrice = addon?.prices?.[data.currency];
    if (!basePrice || (scope && scope !== seller.id) || (data.addonId != null && !addonPrice)) {
      throw error(409, "Канал, тариф, дополнение или цена недоступны.");
    }
    const amount = totalPrice(basePrice, addonPrice);
    if (amount === "0" ? data.amount !== "0" : !sameAmount(data.amount, amount)) throw error(409, "Цена изменилась. Обновите витрину и выберите тариф заново.");
    return { seller, channel, tariff, addon, amount };
  }
  function save(data, userId, scope) {
    const { seller, channel, tariff, addon, amount } = selection(data, scope);
    const sellerId = sellerIdFor(seller.id) ?? null;
    if (sellerId === userId) throw error(409, "Выберите тариф другого продавца.");
    if (!sellerId) throw error(409, "Продавец ещё не подключил приём заказов.");
    return transaction(() => {
      const existing = db.prepare(`SELECT * FROM wildsen_orders WHERE buyer_id=? AND seller_id=? AND channel_id=?
        AND tariff_id=? AND currency=? AND amount=? AND status='draft' AND archived_at IS NULL
        AND COALESCE((SELECT addon_id FROM wildsen_order_addons WHERE order_id=wildsen_orders.id), '')=?`)
        .get(userId, seller.id, channel.id, tariff.id, data.currency, amount, addon?.id ?? "");
      if (existing) return existing;
      const id = randomUUID();
      db.prepare(`INSERT INTO wildsen_orders(id,buyer_id,seller_telegram_id,seller_id,seller_name,channel_id,channel_name,
        channel_telegram,tariff_id,tariff_name,currency,amount,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'draft')`)
        .run(id, userId, sellerId, seller.id, seller.name, channel.id, channel.name, channel.telegram ?? channel.invite ?? null,
          tariff.id, tariff.name, data.currency, amount);
      if (addon) db.prepare("INSERT INTO wildsen_order_addons VALUES (?, ?, ?)").run(id, addon.id, addon.name);
      log(id, "tariff_selected", addon ? { addonId: addon.id } : {});
      return get.get(id);
    });
  }
  async function quote(id, userId) {
    const row = requireOrder(id, userId, "buyer");
    if (row.wallet_amount) return { amount: row.wallet_amount, estimated: false, personalWallet: true };
    if (personalWallet && row.status === "draft" && row.amount !== "0") {
      const result = await walletQuote(row);
      return { ...result, estimated: row.currency !== "USDT", personalWallet: true };
    }
    if (row.amount === "0" || row.currency === "USDT") return { amount: row.amount, estimated: false };
    const rates = await provider("getExchangeRates");
    const rate = rates.find(item => item.source === "USDT" && item.target === row.currency && item.is_valid === true);
    const amount = estimate(row.amount, rate?.rate);
    if (!amount || units(amount) <= 0n) throw error(503, "Курс USDT временно недоступен. Попробуйте позже.");
    return { amount, estimated: true };
  }
  async function walletQuote(row) {
    try {
      const { amount } = await personalWallet("quote", row.id, row.amount, row.currency);
      if (units(amount) <= 2000000n) throw new Error("AMOUNT_BELOW_CHECK_MINIMUM");
      return { amount };
    } catch (cause) {
      if (cause.message === "AMOUNT_BELOW_CHECK_MINIMUM") throw error(422, "Сумма ниже минимума для выплаты чеком.");
      throw error(503, "Не удалось получить сумму в USDT. Попробуйте позже.");
    }
  }
  function validateInvoice(row, invoice) {
    const currency = invoice?.currency_type === "fiat" ? invoice.fiat : invoice?.currency_type === "crypto" ? invoice.asset : null;
    return !row.wallet_amount && safeProviderId(invoice?.invoice_id) && (!row.invoice_id || row.invoice_id === invoice.invoice_id) &&
      invoice.payload === row.id && currency === row.currency && sameAmount(invoice.amount, row.amount);
  }
  function invoiceLinks(result) {
    return {
      invoice_url: providerUrl(result?.web_app_invoice_url, mode, "invoice"),
      mini_invoice_url: providerUrl(result?.mini_app_invoice_url, mode, "mini") ??
        providerUrl(result?.bot_invoice_url, mode, "mini"),
    };
  }
  function saveInvoice(row, result, links) {
    return transition(row, "awaiting_payment", "invoice_created", { invoiceId: result.invoice_id }, null, {
      invoice_id: result.invoice_id, invoice_expires_at: result.expiration_date ?? null, ...links,
    });
  }
  function saveWalletInvoice(row, invoice) {
    const url = providerUrl(invoice?.invoice_url, mode, "personal-invoice");
    if (!url || !/^IV[0-9]+$/.test(invoice?.invoice_id ?? "") ||
        !sameAmount(invoice.amount, row.wallet_amount)) throw new Error("UNEXPECTED_WALLET_INVOICE");
    transition(row, "awaiting_payment", "invoice_created", { invoiceId: invoice.invoice_id }, null, {
      wallet_invoice_id: invoice.invoice_id, invoice_url: url,
    });
  }
  async function walletInvoice(row) {
    try {
      saveWalletInvoice(row, await personalWallet("invoice", row.id, row.wallet_amount));
    } catch (cause) {
      log(row.id, "invoice_error", { code: providerError(cause) });
    }
    return get.get(row.id);
  }
  async function refreshWallet(row) {
    if (row.status === "invoice_review") return walletInvoice(row);
    const receipt = await personalWallet("status", row.id, row.wallet_amount);
    if (receipt?.paid === true && receipt.invoice_id === row.wallet_invoice_id &&
        sameAmount(receipt.amount, row.wallet_amount) && Number.isFinite(Date.parse(receipt.paid_at))) {
      transition(row, "paid", "invoice_paid", {
        source: "wilds_pay", invoiceId: receipt.invoice_id, paidAsset: "USDT", paidAmount: row.wallet_amount,
      }, "wilds-pay-invoice:" + receipt.invoice_id, { paid_amount: row.wallet_amount, paid_at: receipt.paid_at });
    }
    return get.get(row.id);
  }
  async function invoice(id, data, userId) {
    const row = requireOrder(id, userId, "buyer");
    if (row.status !== "draft") return row;
    const { seller, channel } = selection({
      sellerId: row.seller_id, channelId: row.channel_id, tariffId: row.tariff_id, currency: row.currency, amount: row.amount,
      addonId: getAddon.get(row.id)?.addon_id,
    });
    const sellerId = sellerIdFor(seller.id);
    if (!sellerId || sellerId === userId) throw error(409, "Продавец ещё не подключил приём заказов.");
    const { fields, photo } = validateMaterial(row, data);
    const free = row.amount === "0";
    const walletAmount = personalWallet && !free ? (await walletQuote(row)).amount : null;
    if (!transition(row, free ? "submitted" : "invoice_review", free ? "free_order_submitted" : "invoice_requested", {}, null, {
      seller_telegram_id: sellerId, channel_telegram: channel.telegram ?? channel.invite ?? null,
      wallet_amount: walletAmount, ...fields,
    }, () => updatePhoto(id, photo)) || free) return get.get(id);
    const pending = get.get(id);
    if (walletAmount) return walletInvoice(pending);
    try {
      const price = row.currency === "USDT"
        ? { currency_type: "crypto", asset: "USDT" }
        : { currency_type: "fiat", fiat: row.currency, accepted_assets: "USDT" };
      const result = await provider("createInvoice", {
        ...price, amount: row.amount, payload: row.id, description: ("WILDSEN · " + row.channel_name + " · " + row.tariff_name).slice(0, 200),
        allow_anonymous: false, allow_comments: false, expires_in: 1800,
      });
      const links = invoiceLinks(result);
      if (!validateInvoice(pending, result) || result.status !== "active" ||
          !(links.invoice_url || links.mini_invoice_url)) throw new Error("UNEXPECTED_INVOICE");
      saveInvoice(pending, result, links);
    } catch (cause) {
      const current = get.get(id);
      if (current.status === "invoice_review") {
        transition(current, cause.rejected ? "draft" : "invoice_review", "invoice_error", { code: providerError(cause) });
        if (cause.rejected) throw error(502, "Crypto Pay отклонил счёт. Попробуйте позже.");
      }
    }
    return get.get(id);
  }
  function recordPaid(pay, source) {
    if (typeof pay?.payload !== "string") return false;
    const row = get.get(pay.payload);
    if (!row || !validateInvoice(row, pay) || pay.status !== "paid") return false;
    const amount = row.currency === "USDT" ? (pay.asset === "USDT" && pay.amount) : (pay.paid_asset === "USDT" && pay.paid_amount);
    if (typeof amount !== "string" || units(amount) <= 0n) return false;
    const key = "invoice_paid:" + pay.invoice_id;
    if (row.paid_amount) return sameAmount(row.paid_amount, amount);
    if (!["awaiting_payment", "invoice_review", "expired"].includes(row.status)) return false;
    return transition(row, "paid", "invoice_paid", {
      source, invoiceId: pay.invoice_id, currency: row.currency, amount: row.amount, paidAsset: "USDT", paidAmount: amount,
    }, key, { invoice_id: pay.invoice_id, paid_amount: amount, paid_at: pay.paid_at ?? new Date().toISOString() });
  }
  async function refresh(id, userId) {
    const row = requireOrder(id, userId, "buyer");
    if (!["invoice_review", "awaiting_payment", "expired"].includes(row.status)) return row;
    if (row.wallet_amount) {
      if (!personalWallet) throw error(503, "Сервис проверки Wilds Pay временно недоступен.");
      return refreshWallet(row);
    }
    const filter = row.invoice_id ? { invoice_ids: String(row.invoice_id) } : { count: 100 };
    const result = list(await provider("getInvoices", filter)).find(invoice => validateInvoice(row, invoice));
    if (!result) return get.get(id);
    if (result.status === "paid") recordPaid(result, "refresh");
    if (result.status === "expired" && row.status !== "expired") {
      transition(row, "expired", "invoice_expired");
    }
    if (result.status === "active") {
      const links = invoiceLinks(result);
      if (row.status === "invoice_review" && (links.invoice_url || links.mini_invoice_url)) saveInvoice(row, result, links);
      if (row.status === "awaiting_payment" && !row.mini_invoice_url && links.mini_invoice_url) {
        db.prepare("UPDATE wildsen_orders SET mini_invoice_url=? WHERE id=? AND invoice_id=?")
          .run(links.mini_invoice_url, row.id, row.invoice_id);
      }
    }
    return get.get(id);
  }
  function providerError(cause) {
    return /^[A-Z0-9_]{1,100}$/.test(cause.message) ? cause.message : "PROVIDER_UNAVAILABLE";
  }
  async function refund(row) {
    const now = Date.now();
    const claim = db.prepare(`UPDATE wildsen_orders SET refund_attempt_at=? WHERE id=? AND status='refund_pending'
      AND (refund_attempt_at IS NULL OR refund_attempt_at<=?)`).run(now, row.id, now - 15000);
    if (!claim.changes) return;
    const spendId = "refund-" + row.id;
    if (row.wallet_amount) {
      try {
        if (!personalWallet) throw new Error("WILDS_PAY_UNAVAILABLE");
        const result = await personalWallet("refund", row.id, row.wallet_amount);
        const url = providerUrl(result?.url, mode, "check");
        if (!url || !sameAmount(result.amount, row.paid_amount)) throw new Error("UNEXPECTED_REFUND_CHECK");
        transition(row, "refunded", "refund_check_created", { amount: row.paid_amount }, spendId, { wallet_refund_url: url });
      } catch (cause) {
        log(row.id, "refund_error", { spendId, code: providerError(cause) });
      }
      return;
    }
    const request = { user_id: row.buyer_id, asset: "USDT", amount: row.paid_amount, spend_id: spendId,
      comment: "WILDSEN · возврат за заказ " + row.id };
    try {
      const previous = list(await provider("getTransfers", { spend_id: spendId }))[0];
      const result = previous ?? await provider("transfer", request);
      if (!safeProviderId(result?.transfer_id) || result.spend_id !== spendId || String(result.user_id) !== String(row.buyer_id) ||
          result.asset !== "USDT" || !sameAmount(result.amount, row.paid_amount) || result.status !== "completed") {
        throw new Error("UNEXPECTED_TRANSFER");
      }
      transition(row, "refunded", "refund_completed", { spendId, transferId: result.transfer_id, amount: row.paid_amount },
        spendId, { transfer_id: result.transfer_id });
    } catch (cause) {
      log(row.id, "refund_error", { spendId, code: providerError(cause) });
    }
  }
  async function retryRefunds() {
    const rows = db.prepare(`SELECT * FROM wildsen_orders WHERE status='refund_pending'
      AND (refund_attempt_at IS NULL OR refund_attempt_at<=?) ORDER BY refund_attempt_at LIMIT 10`).all(Date.now() - 60000);
    await Promise.all(rows.map(refund));
  }
  async function payout(row) {
    if (!transition(row, "payout_review", "payout_requested", {
      sellerTelegramId: row.seller_telegram_id, amount: row.paid_amount,
    })) return;
    try {
      if (row.wallet_amount) {
        if (!personalWallet) throw new Error("WILDS_PAY_UNAVAILABLE");
        const result = await personalWallet("payout", row.id, row.wallet_amount);
        const url = providerUrl(result?.url, mode, "check");
        if (!url || !sameAmount(result.amount, row.paid_amount)) throw new Error("UNEXPECTED_CHECK");
        transition(get.get(row.id), "completed", "payout_check_created", { amount: row.paid_amount },
          "payout-" + row.id, { check_url: url });
        return;
      }
      const check = await provider("createCheck", { asset: "USDT", amount: row.paid_amount, pin_to_user_id: row.seller_telegram_id });
      const url = providerUrl(check?.bot_check_url, mode, "check");
      if (!safeProviderId(check?.check_id) || !url || check.asset !== "USDT" || !sameAmount(check.amount, row.paid_amount)) {
        throw new Error("UNEXPECTED_CHECK");
      }
      transition(get.get(row.id), "completed", "payout_check_created", { checkId: check.check_id, amount: row.paid_amount },
        "payout-" + row.id, { check_id: check.check_id, check_url: url });
    } catch (cause) {
      const pending = get.get(row.id);
      if (pending.status === "payout_review") {
        transition(pending, cause.rejected ? "payout_retry" : "payout_review", "payout_error", { code: providerError(cause) });
      }
    }
  }
  async function act(id, action, data, userId) {
    const buyer = action === "confirm";
    if (!buyer && !["accept", "reject", "publish"].includes(action)) throw error(404, "Действие не найдено.");
    const row = requireOrder(id, userId, buyer ? "buyer" : "seller");
    if (action === "accept" && ["paid", "submitted"].includes(row.status)) transition(row, "accepted", "seller_accepted");
    if (action === "reject" && row.status === "submitted") transition(row, "rejected", "seller_rejected");
    if (action === "reject" && row.status === "paid") transition(row, "refund_pending", "seller_rejected");
    if (action === "reject" && get.get(id).status === "refund_pending") await refund(get.get(id));
    if (action === "publish" && row.status === "accepted") {
      const postUrl = validPost(data.postUrl, row.channel_telegram);
      if (!postUrl) throw error(400, "Добавьте HTTPS-ссылку на публикацию в выбранном канале.");
      transition(row, "published", "seller_published", { postUrl }, null, { post_url: postUrl });
    }
    if (buyer && row.status === "published" && row.amount === "0") {
      transition(row, "completed", "free_order_confirmed");
    } else if (buyer && ["published", "payout_retry"].includes(row.status)) {
      await payout(row);
    }
    return get.get(id);
  }
  const visibleOrders = db.prepare(`SELECT * FROM wildsen_orders
    WHERE (buyer_id=? OR (seller_telegram_id=? AND (paid_amount IS NOT NULL OR (amount='0' AND status<>'draft'))))
    AND archived_at IS NULL AND (?='' OR seller_id=?) ORDER BY rowid DESC`);
  function all(userId, scope, mini) {
    return visibleOrders.all(userId, userId, scope, scope).map(row => project(row, userId, mini));
  }
  return { get, save, project, quote, material, materialPhoto, saveMaterial, invoice, refresh, claimCheck, recordPaid, act, all, retryRefunds, pollPayoutChecks };
}
