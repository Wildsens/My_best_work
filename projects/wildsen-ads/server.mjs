import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getSellers, publicSeller } from "./catalog.mjs";
import { channelStats } from "./channel-stats.mjs";
import { betaAccess, betaApplications } from "./beta.mjs";
import { createCryptoPayProvider, localProvider, signatureFor, validSignature } from "./crypto-pay.mjs";
import { error, ordersService } from "./orders.mjs";
import { wildsPayWorker } from "./wilds-pay.mjs";
import { orderNotifications } from "./order-notifications.mjs";
import { MAX_POST_PHOTO_BYTES } from "./frontend/src/post.mjs";
import { verifyInitData } from "./telegram-auth.mjs";
import { webAuth } from "./web-auth.mjs";

const file = (name, encoding = "utf8") => readFileSync(new URL(name, import.meta.url), encoding);
const realCatalog = JSON.parse(file("config.json"));
const viewsSnapshot = JSON.parse(file("channel-stats.json"));
const buildIndex = new URL("./dist/index.html", import.meta.url);
const assets = new Map();
for (const seller of realCatalog.sellers) {
  for (const channel of seller.channels) {
    if (!/^[a-z0-9-]+$/.test(channel.avatar ?? "")) continue;
    const path = "/avatars/" + channel.avatar + ".jpg";
    assets.set(path, ["image/jpeg", file("." + path, null)]);
  }
}
const localAccounts = {
  buyer: { id: 800000001, displayName: "Тестовый покупатель" },
  seller: { id: 800000002, displayName: "Тестовый продавец" },
  guest: { id: 800000003, displayName: "Другой пользователь" },
  owner: { id: 800000004, displayName: "Тестовый владелец" },
};
const uuidPath = "[a-f0-9-]{36}";
const materialPath = new RegExp("^/api/(?:mini|web)/orders/(" + uuidPath + ")/(material|material-photo)$");
const paymentPath = new RegExp("^/api/(?:mini|web)/orders/(" + uuidPath + ")/(quote|invoice|refresh|confirm|claim-check)$");
const fulfillmentPath = new RegExp("^/api/(?:mini|web)/orders/(" + uuidPath + ")/(accept|reject|publish)$");

async function bytes(request, limit = 40000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      request.resume();
      throw error(413, "Превышен размер запроса.");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function parse(raw) {
  try {
    const value = JSON.parse(raw.toString("utf8"));
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
  } catch {}
  throw error(400, "Неверный формат данных.");
}
async function materialBody(request) {
  const type = request.headers["content-type"] ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type)) return parse(await bytes(request));
  const raw = await bytes(request, MAX_POST_PHOTO_BYTES + 40000);
  let form;
  try {
    form = await new Response(raw, { headers: { "Content-Type": type } }).formData();
  } catch {
    throw error(400, "Не удалось прочитать данные поста.");
  }
  const data = Object.fromEntries(form);
  const photo = form.get("photo");
  if (photo && typeof photo === "string") throw error(400, "Выберите файл с фото.");
  if (photo?.size > MAX_POST_PHOTO_BYTES) throw error(413, "Выберите фото размером до 5 МБ.");
  data.photo = photo?.size ? Buffer.from(await photo.arrayBuffer()) : undefined;
  return data;
}
function send(response, status, type, body, headers = {}) {
  response.writeHead(status, { "Content-Type": type + (Buffer.isBuffer(body) ? "" : "; charset=utf-8"), ...headers });
  response.end(body);
}
const json = (response, value, headers) => send(response, 200, "application/json", JSON.stringify(value), headers);
function redirect(response, url, cookie) {
  response.writeHead(303, { Location: url, ...(cookie ? { "Set-Cookie": cookie } : {}) });
  response.end();
}

export function createService({
  dbPath = ":memory:", local = true, mode = local ? "local" : "testnet",
  webOrigin = "http://127.0.0.1:8787", miniOrigin = webOrigin, embedOrigin,
  token, botUsername = "WildsenDemoBot", appName = "", clientId, clientSecret,
  cryptoToken = local ? "wildsen-local-webhook-key" : "", webhookPath = "/webhooks/crypto-pay",
  config = realCatalog, sellerIds = {}, ownerId = local ? localAccounts.owner.id : null, provider: providerOverride,
  cryptoFetch, telegramFetch, botFetch, notifyTelegramId, liveStats = false, statsFetcher, tgstatToken, personalWallet,
} = {}) {
  const webHost = new URL(webOrigin).host;
  const miniHost = new URL(miniOrigin).host;
  if (embedOrigin) origin(embedOrigin, local);
  const webEnabled = local || Boolean(clientId && clientSecret);
  if (personalWallet && mode !== "production") throw new Error("Wilds Pay включается только в production.");
  if (!["local", "testnet", "production"].includes(mode) || local !== (mode === "local")) {
    throw new Error("Доступны режимы local, testnet и production.");
  }
  if (!local && (!token || !cryptoToken || Boolean(clientId) !== Boolean(clientSecret) ||
      !miniOrigin.startsWith("https://") || (webEnabled && !webOrigin.startsWith("https://")))) {
    throw new Error("Для Mini App задайте HTTPS-адрес, токен бота и токен Crypto Pay. Для веб-входа заполните оба поля Telegram Login.");
  }
  if (ownerId !== null && (!Number.isSafeInteger(ownerId) || ownerId <= 0)) {
    throw new Error("OWNER_TELEGRAM_ID должен быть положительным числовым Telegram ID.");
  }
  const sellers = getSellers(config, local);
  const simulatedIds = local ? Object.fromEntries(sellers.map(seller => [seller.id, localAccounts.seller.id])) : {};
  const ids = Object.assign(Object.create(null), simulatedIds, sellerIds, local ? { demo: localAccounts.seller.id } : {});
  for (const [sellerId, id] of Object.entries(ids)) {
    if (!sellers.some(seller => seller.id === sellerId) || !Number.isSafeInteger(id) || id <= 0) {
      throw new Error("Проверьте соответствие продавцов и Telegram ID.");
    }
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000");
  db.exec("CREATE TABLE IF NOT EXISTS wildsen_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  db.prepare("INSERT OR IGNORE INTO wildsen_meta VALUES ('mode', ?)").run(mode);
  if (db.prepare("SELECT value FROM wildsen_meta WHERE key='mode'").get().value !== mode) {
    db.close();
    throw new Error("Используйте отдельный файл SQLite для каждого режима.");
  }
  const mock = local ? localProvider(db) : null;
  const provider = providerOverride ?? (local ? mock.call.bind(mock) : createCryptoPayProvider(cryptoToken, mode, cryptoFetch));
  const access = mode === "production" ? betaAccess({ db, sellers, ids, ownerId, botUsername, appName }) : null;
  const sellerIdFor = access?.sellerIdFor ?? (slug => ids[slug]);
  const notifications = mode === "production" ? orderNotifications({ db, token, botUsername, appName, fetcher: botFetch }) : null;
  const orders = ordersService({ db, sellers, sellerIdFor, provider, personalWallet, mode, enqueueNotification: notifications?.enqueue });
  const applications = betaApplications({ db, botToken: token, local,
    notifyId: () => notifyTelegramId ?? access?.primaryOwner() ?? ownerId, fetcher: botFetch });
  const applicationLink = local ? "/mini?startapp=apply" :
    "https://t.me/" + botUsername + (appName ? "/" + appName : "") + "?startapp=apply";
  if (notifyTelegramId !== undefined && (!Number.isSafeInteger(notifyTelegramId) || notifyTelegramId <= 0)) {
    db.close();
    throw new Error("BETA_NOTIFY_TELEGRAM_ID должен быть положительным числом.");
  }
  const stats = channelStats({ db, sellers, snapshot: viewsSnapshot, live: liveStats, fetcher: statsFetcher, tgstatToken });
  db.exec(`CREATE TABLE IF NOT EXISTS wildsen_users (
    telegram_id INTEGER PRIMARY KEY, display_name TEXT, username TEXT
  )`);
  const upsertUser = db.prepare(`INSERT INTO wildsen_users VALUES (?, ?, ?)
    ON CONFLICT(telegram_id) DO UPDATE SET display_name=excluded.display_name, username=excluded.username
    WHERE display_name IS NOT excluded.display_name OR username IS NOT excluded.username`);
  function remember(profile) {
    const name = typeof profile.displayName === "string" ? profile.displayName.trim().slice(0, 200) : "";
    const username = typeof profile.username === "string" && /^[A-Za-z0-9_]{1,32}$/.test(profile.username) ? profile.username : null;
    upsertUser.run(profile.id, name || null, username);
    access?.remember(profile);
  }
  const auth = webAuth({ db, origin: webOrigin, local, clientId, clientSecret, remember, fetcher: telegramFetch });

  function normalizeScope(value) {
    if (!value) return "";
    const seller = sellers.find(item => item.id === value || item.aliases?.includes(value));
    if (!seller) throw error(404, "Витрина не найдена.");
    return seller.id;
  }
  function storefront(scope, userId) {
    const result = scope ? sellers.filter(item => item.id === scope) : sellers;
    if (!result.length) throw error(404, "Витрина не найдена.");
    const owner = access?.isOwner(userId);
    return result.map(seller => {
      const ownsStorefront = Boolean(userId && sellerIdFor(seller.id) === userId);
      const data = publicSeller(seller, botUsername, appName, stats.summary);
      if (access) {
        data.startapp = access.shareLink(seller.id);
        if (!owner && !ownsStorefront) {
          for (const channel of data.channels) {
            if (!channel.telegram) channel.url = null;
          }
        }
      }
      return { ...data, ownsStorefront, mayShare: Boolean(owner || ownsStorefront),
        acceptsOrders: Boolean(sellerIdFor(seller.id)) };
    });
  }
  function orderView(id, scope, mini) {
    const visible = id ? orders.all(id, scope, mini) : [];
    const assignedSeller = id && (scope ? sellerIdFor(scope) === id : sellers.some(seller => sellerIdFor(seller.id) === id));
    return { orders: visible, canSell: Boolean(assignedSeller || visible.some(order => order.role === "seller")) };
  }
  function signedMini(request) {
    const value = request.headers["x-telegram-init-data"];
    const verified = verifyInitData(value, token);
    if (value && !verified) throw error(401, "Откройте Mini App в Telegram заново.");
    if (verified) remember(verified);
    return verified;
  }
  function miniAccess(request, searchParams) {
    const verified = signedMini(request);
    const id = verified?.id ?? (local ? auth.user(request) : null);
    const requested = searchParams.get("seller");
    if (access) {
      const scope = sellers.find(seller => seller.id === requested || seller.aliases?.includes(requested))?.id ?? "";
      const source = verified?.source || (verified ? searchParams.get("store") : "");
      const result = access.browse(id, source, scope, searchParams.get("market") === "all");
      if (result.invalidLink) throw error(404, "Ссылка на витрину недействительна.");
      return { id, verified, ...result };
    }
    const source = searchParams.get("market") === "all" ? "" :
      verified?.source || requested || (local ? searchParams.get("startapp") : "");
    if (source === "apply") return { id, verified, scope: "", application: true };
    return { id, verified, scope: normalizeScope(source), locked: Boolean(verified?.source) };
  }
  function verifyOrigin(request, origin) {
    if (request.headers.origin !== origin) throw error(403, "Запрос с этого адреса отклонён.");
  }
  function needUser(id) {
    if (!id) throw error(401, "Войдите через Telegram.");
    return id;
  }
  async function orderMaterial(request, response, match, id) {
    const [, orderId, type] = match;
    const userId = needUser(id);
    if (request.method === "GET") {
      if (type === "material") return json(response, orders.material(orderId, userId));
      const photo = orders.materialPhoto(orderId, userId);
      return send(response, 200, photo.type, Buffer.from(photo.content), { "Cross-Origin-Resource-Policy": "same-origin" });
    }
    if (request.method === "POST" && type === "material") {
      return json(response, orders.saveMaterial(orderId, await materialBody(request), userId));
    }
    throw error(404, "Страница не найдена.");
  }
  async function orderPayment(request, response, match, id, mini) {
    const [, orderId, action] = match;
    const userId = needUser(id);
    if (request.method === "GET" && action === "quote") return json(response, await orders.quote(orderId, userId));
    if (request.method === "POST" && action === "claim-check") return json(response, orders.claimCheck(orderId, userId));
    if (request.method === "POST" && action !== "quote") {
      const row = action === "invoice" ? await orders.invoice(orderId, await materialBody(request), userId)
        : action === "refresh" ? await orders.refresh(orderId, userId)
          : await orders.act(orderId, action, parse(await bytes(request)), userId);
      return json(response, orders.project(row, userId, mini));
    }
    throw error(404, "Страница не найдена.");
  }
  async function fulfillOrder(request, response, match, id, mini) {
    const [, orderId, action] = match;
    const userId = needUser(id);
    const row = await orders.act(orderId, action, parse(await bytes(request)), userId);
    return json(response, orders.project(row, userId, mini));
  }
  function onWebhook(raw, signature, source) {
    if (!validSignature(cryptoToken, raw, signature)) throw error(401, "Неверная подпись Crypto Pay.");
    const update = parse(raw);
    if (update.update_type === "invoice_paid" && !orders.recordPaid(update.payload, source)) {
      throw error(409, "Платёж не соответствует заказу.");
    }
  }

  let vite;
  let builtTemplate;
  function builtPage() {
    if (!builtTemplate) {
      if (!existsSync(buildIndex)) throw error(503, "Сначала соберите интерфейс командой npm run build.");
      builtTemplate = readFileSync(buildIndex, "utf8");
    }
    return builtTemplate;
  }
  async function route(request, response) {
    const { pathname, searchParams } = new URL(request.url, "http://wildsen.internal");
    const isWebHost = webEnabled && request.headers.host === webHost;
    const isMiniHost = request.headers.host === miniHost;
    const isWebhookHost = webEnabled ? isWebHost : isMiniHost;
    const isGet = request.method === "GET";
    const isPost = request.method === "POST";
    if (!isWebHost && !isMiniHost) throw error(404, "Страница не найдена.");
    const embeddedAsset = pathname.match(/^\/embed\/wildsen-ads\.(js|css)$/)?.[1];
    const embeddable = isMiniHost && (embeddedAsset || pathname.startsWith("/api/mini/") || pathname === "/api/channel-stats");
    const fromEmbed = Boolean(embedOrigin && embeddable && request.headers.origin === embedOrigin);
    const miniRequestOrigin = fromEmbed ? embedOrigin : miniOrigin;
    if (embedOrigin && embeddable) response.setHeader("Vary", "Origin");
    if (fromEmbed) {
      response.setHeader("Access-Control-Allow-Origin", embedOrigin);
      if (request.method === "OPTIONS") {
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Telegram-Init-Data");
        response.writeHead(204).end();
        return;
      }
    }
    if (embeddedAsset) {
      if (!isGet || !fromEmbed) throw error(404, "Файл не найден.");
      const matcher = embeddedAsset === "js" ? /<script[^>]*\bsrc="(\/assets\/[\w.-]+\.js)"/ :
        /<link[^>]*\bhref="(\/assets\/[\w.-]+\.css)"/;
      const assetPath = builtPage().match(matcher)?.[1];
      if (!assetPath) throw error(503, "Сборка Mini App недоступна.");
      const type = embeddedAsset === "js" ? "text/javascript" : "text/css";
      return send(response, 200, type, readFileSync(new URL("./dist" + assetPath, import.meta.url)));
    }
    if (isGet && pathname === "/healthz") return json(response, { ok: true });
    if (isGet && pathname === "/api/channel-stats") {
      const handle = searchParams.get("handle");
      if (!stats.has(handle)) throw error(404, "Канал не найден.");
      return json(response, { views: await stats.get(handle) });
    }
    if (isGet && assets.has(pathname)) return send(response, 200, ...assets.get(pathname));
    if (isGet && !vite && /^\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css)$/.test(pathname)) {
      const asset = new URL("./dist" + pathname, import.meta.url);
      if (!existsSync(asset)) throw error(404, "Файл не найден.");
      const type = pathname.endsWith(".js") ? "text/javascript" : "text/css";
      return send(response, 200, type, readFileSync(asset));
    }
    if (isGet && vite && /^\/(?:src\/|@|node_modules\/)/.test(pathname)) {
      return vite.middlewares(request, response, cause => {
        send(response, cause ? 500 : 404, "text/plain", cause ? "Ошибка Vite." : "Файл не найден.");
      });
    }
    if (isWebhookHost && isPost && pathname === webhookPath) {
      onWebhook(await bytes(request), request.headers["crypto-pay-api-signature"], "webhook");
      return json(response, { ok: true });
    }
    if (isGet && pathname === "/") return redirect(response, isMiniHost && !local ? "/mini" : "/web");
    if (isGet && ((isMiniHost && pathname === "/mini") || (isWebHost && /^\/web(?:\/mock-(?:pay|check)\/\d+)?$/.test(pathname)))) {
      if (pathname.startsWith("/web/mock-") && !local) throw error(404, "Страница не найдена.");
      const script = pathname === "/mini" && !local ? '<script src="https://telegram.org/js/telegram-web-app.js?65"></script>' : "";
      const template = vite ? file("frontend/index.html") : builtPage();
      const page = template.replace("<!-- TELEGRAM_SDK -->", script).replace('data-mode=""', 'data-mode="' +
        (pathname === "/mini" ? "mini" : pathname.startsWith("/web/mock-pay/") ? "mock-pay"
          : pathname.startsWith("/web/mock-check/") ? "mock-check" : "web") + '"');
      const html = vite ? await vite.transformIndexHtml(pathname, page) : page;
      const devInline = vite ? " 'unsafe-inline'" : "";
      const ws = vite ? " " + webOrigin.replace(/^http/, "ws") : "";
      return send(response, 200, "text/html", html, { "Content-Security-Policy":
        "default-src 'none'; img-src 'self' blob:; style-src 'self'" + devInline + "; script-src 'self'" + devInline +
        (script ? " https://telegram.org" : "") + "; connect-src 'self'" + ws +
        "; base-uri 'none'; form-action 'self'; frame-ancestors " + (pathname === "/mini"
          ? "'self' https://web.telegram.org https://*.telegram.org" : "'none'") });
    }
    if (isWebHost && isGet && !local && pathname === "/web/auth/start") {
      const scope = normalizeScope(searchParams.get("seller"));
      const login = auth.start(scope);
      return redirect(response, login.url, login.cookie);
    }
    if (isWebHost && isGet && !local && pathname === "/web/auth/callback") {
      const login = await auth.callback(request, searchParams);
      const destination = login.scope ? "/web?seller=" + encodeURIComponent(login.scope) : "/web";
      return redirect(response, destination, login.cookies);
    }
    if (isMiniHost && pathname.startsWith("/api/mini/")) {
      const { id, verified, scope, locked, application } = miniAccess(request, searchParams);
      const contact = verified?.username ? "@" + verified.username : "";
      if (isGet && pathname === "/api/mini/view") {
        if (application) return json(response, { local, signedIn: Boolean(id),
          access: "application",
          contact });
        return json(response, { local, signedIn: Boolean(id), scope, scopeLocked: locked,
          contact, applicationLink: locked ? null : applicationLink,
          ...(personalWallet ? { personalWallet: true } : {}),
          sellers: storefront(scope, id), ...orderView(id, scope, true) });
      }
      if (isPost && pathname === "/api/mini/beta-application") {
        verifyOrigin(request, miniRequestOrigin);
        const userId = needUser(id);
        if (locked) throw error(403, "Откройте общий каталог, чтобы подать заявку.");
        const submission = applications.submit(userId, parse(await bytes(request)));
        if (!submission) throw error(400, "Заполните контакт, каналы с ценами и желаемую оплату.");
        await applications.deliver(userId);
        return json(response, submission);
      }
      if (application) throw error(403, "Вернитесь к витринам, чтобы оформить заказ.");
      if (isPost && pathname === "/api/mini/selection") {
        verifyOrigin(request, miniRequestOrigin);
        const userId = needUser(id);
        return json(response, orders.project(orders.save(parse(await bytes(request)), userId, scope), userId, true));
      }
      const material = pathname.match(materialPath);
      if (material) {
        if (locked && orders.get.get(material[1])?.seller_id !== scope) throw error(404, "Заказ не найден.");
        if (isPost) verifyOrigin(request, miniRequestOrigin);
        return orderMaterial(request, response, material, id);
      }
      const payment = pathname.match(paymentPath);
      if (payment) {
        if (locked && orders.get.get(payment[1])?.seller_id !== scope) throw error(404, "Заказ не найден.");
        if (isPost) verifyOrigin(request, miniRequestOrigin);
        return orderPayment(request, response, payment, id, true);
      }
      const fulfillment = pathname.match(fulfillmentPath);
      if (isPost && fulfillment) {
        verifyOrigin(request, miniRequestOrigin);
        return fulfillOrder(request, response, fulfillment, id, true);
      }
    }
    if (isWebHost && pathname.startsWith("/api/web/")) {
      if (isPost) verifyOrigin(request, webOrigin);
      const id = auth.user(request);
      const scope = normalizeScope(searchParams.get("seller"));
      const isOwner = access?.isOwner(id) ?? Boolean(id && id === ownerId);
      if (isGet && pathname === "/api/web/view") {
        return json(response, { local, signedIn: Boolean(id), canViewUsers: isOwner, applicationLink,
          scope, sellers: storefront(scope, id), ...orderView(id, scope, false) });
      }
      if (isGet && pathname === "/api/web/users") {
        needUser(id);
        if (!isOwner) throw error(403, "Список доступен только владельцу.");
        return json(response, db.prepare(`SELECT telegram_id AS id, display_name AS displayName, username
          FROM wildsen_users ORDER BY display_name COLLATE NOCASE, telegram_id`).all());
      }
      if (local && isPost && pathname === "/api/web/local-login") {
        const { role } = parse(await bytes(request));
        if (!Object.hasOwn(localAccounts, role)) throw error(400, "Выберите тестовый аккаунт.");
        const profile = localAccounts[role];
        remember(profile);
        return json(response, { ok: true }, { "Set-Cookie": auth.session(request, profile.id) });
      }
      if (isPost && pathname === "/api/web/logout") return json(response, { ok: true }, { "Set-Cookie": auth.end(request) });
      const userId = needUser(id);
      if (isPost && pathname === "/api/web/selection") {
        return json(response, orders.project(orders.save(parse(await bytes(request)), userId, scope), userId));
      }
      const material = pathname.match(materialPath);
      if (material) return orderMaterial(request, response, material, userId);
      const payment = pathname.match(paymentPath);
      if (payment) return orderPayment(request, response, payment, userId, false);
      const fulfillment = pathname.match(fulfillmentPath);
      if (isPost && fulfillment) return fulfillOrder(request, response, fulfillment, userId, false);
      const mockOperation = local && pathname.match(/^\/api\/web\/mock-(pay|check)\/(\d+)$/);
      if (mockOperation) {
        const [, kind, reference] = mockOperation;
        if (kind === "pay") {
          const row = db.prepare("SELECT * FROM wildsen_orders WHERE invoice_id=? AND buyer_id=?").get(Number(reference), userId);
          if (!row) throw error(404, "Счёт не найден.");
          if (isGet) return json(response, { order: orders.project(row, userId), quote: await orders.quote(row.id, userId) });
          if (isPost) {
            const invoice = mock.pay(Number(reference));
            if (!invoice) throw error(409, "Срок оплаты счёта истёк.");
            const raw = Buffer.from(JSON.stringify({ update_type: "invoice_paid", request_date: new Date().toISOString(), payload: invoice }));
            onWebhook(raw, signatureFor(cryptoToken, raw), "local_simulator");
            return json(response, orders.project(orders.get.get(row.id), userId));
          }
        }
        if (kind === "check" && isGet) {
          const row = db.prepare("SELECT * FROM wildsen_orders WHERE check_id=? AND seller_telegram_id=?")
            .get(Number(reference), userId);
          if (!row) throw error(404, "Чек не найден.");
          return json(response, orders.project(row, userId));
        }
      }
    }
    throw error(404, "Страница не найдена.");
  }

  const server = createServer((request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    route(request, response).catch(cause => {
      if (cause.status === undefined) console.error(cause.message);
      send(response, cause.status ?? 500, "application/json", JSON.stringify({
        error: cause.status ? cause.message : "Сервис временно недоступен. Попробуйте позже.",
      }));
    });
  });
  const interval = setInterval(() => orders.retryRefunds().catch(cause => console.error(cause.message)), 15000).unref();
  const payoutCheckInterval = !local && setInterval(() => {
    orders.pollPayoutChecks().catch(cause => console.error(cause.message));
  }, 30000).unref();
  const applicationInterval = setInterval(() => applications.retry().catch(cause => console.error(cause.message)), 60000).unref();
  const notificationInterval = notifications && setInterval(() => {
    notifications.flush().catch(cause => console.error(cause.message));
  }, 3000).unref();
  server.once("close", () => {
    clearInterval(notificationInterval);
    clearInterval(payoutCheckInterval);
    clearInterval(interval);
    clearInterval(applicationInterval);
    // An already-running retry may still be awaiting the provider. The CLI exits
    // after outstanding requests finish, leaving its durable retry claim intact.
  });
  async function enableDevFrontend() {
    if (!local) throw new Error("Vite dev доступен только в локальном режиме.");
    const { createServer: createViteServer } = await import("vite");
    vite = await createViteServer({
      configFile: fileURLToPath(new URL("./vite.config.mjs", import.meta.url)),
      appType: "custom", server: { middlewareMode: true, ws: { server } },
    });
    server.once("close", () => void vite.close());
  }
  return { server, db, enableDevFrontend, flushOrderNotifications: notifications?.flush, pollPayoutChecks: orders.pollPayoutChecks };
}

function origin(value, insecure) {
  const url = new URL(value);
  if (url.origin !== value || (!insecure && url.protocol !== "https:")) throw new Error("Укажите origin без пути и завершающего слеша.");
  return url.origin;
}

async function main() {
  const env = process.env;
  const mode = env.WILDSEN_MODE || "local";
  if (!["local", "testnet", "production"].includes(mode)) throw new Error("Доступны режимы local, testnet и production.");
  const local = mode === "local";
  const dev = process.argv.includes("--dev");
  if (dev && !local) throw new Error("Для запуска вне local выполните npm run build и затем npm start.");
  if (!dev && !existsSync(buildIndex)) throw new Error("Сначала соберите интерфейс командой npm run build.");
  const port = Number(env.PORT || "8787");
  const bind = local ? "127.0.0.1" : env.BIND_HOST || "0.0.0.0";
  const miniOrigin = local ? "http://127.0.0.1:" + port : origin(env.MINI_ORIGIN, false);
  const webOrigin = !local && env.WEB_ORIGIN ? origin(env.WEB_ORIGIN, false) : miniOrigin;
  const clientId = env.TELEGRAM_LOGIN_CLIENT_ID?.trim();
  const clientSecret = env.TELEGRAM_LOGIN_CLIENT_SECRET?.trim();
  const personalWallet = env.WILDS_PAY_ENABLED === "1"
    ? wildsPayWorker(env.WILDS_PAY_PYTHON || "/opt/wildsen-ads/payer-venv/bin/python",
      env.WILDS_PAY_WORKER || "/opt/wildsen-ads/app/wilds-pay-worker.py") : undefined;
  const botUsername = env.TELEGRAM_BOT_USERNAME || (local ? "WildsenDemoBot" : "");
  const appName = env.TELEGRAM_MINI_APP_NAME || "";
  const webhookPath = env.CRYPTO_WEBHOOK_PATH || "/webhooks/crypto-pay";
  if (!/^[a-zA-Z0-9_]{5,32}$/.test(botUsername) || !/^[a-zA-Z0-9_]{0,32}$/.test(appName) ||
      !/^\/webhooks\/[a-zA-Z0-9_-]{1,128}$/.test(webhookPath) || (!local && clientId && !/^\d+$/.test(clientId))) {
    throw new Error("Проверьте имена в Telegram, client ID и путь вебхука.");
  }
  const { server, enableDevFrontend } = createService({
    local, mode, webOrigin, miniOrigin, personalWallet, embedOrigin: env.MINI_EMBED_ORIGIN?.trim(),
    botUsername, appName, webhookPath, liveStats: env.CHANNEL_STATS_LIVE !== "0",
    tgstatToken: env.TGSTAT_API_TOKEN?.trim(),
    token: env.TELEGRAM_BOT_TOKEN?.trim(), clientId, clientSecret,
    cryptoToken: local ? undefined : (mode === "production" ? env.CRYPTO_PAY_TOKEN : env.CRYPTO_PAY_TESTNET_TOKEN)?.trim() ?? "",
    sellerIds: JSON.parse(env.SELLER_TELEGRAM_IDS || "{}"),
    notifyTelegramId: env.BETA_NOTIFY_TELEGRAM_ID ? Number(env.BETA_NOTIFY_TELEGRAM_ID) : undefined,
    ownerId: local ? undefined : env.OWNER_TELEGRAM_ID ? Number(env.OWNER_TELEGRAM_ID) : null, dbPath: env.DB_PATH || "wildsen-" + mode + ".sqlite",
  });
  if (dev) await enableDevFrontend();
  server.listen(port, bind, () => console.log("WILDSEN · " + mode + " · " + miniOrigin + "/mini" +
    (local || clientId ? " · " + webOrigin + "/web" : "")));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(cause => {
    console.error(cause.message);
    process.exitCode = 1;
  });
}
