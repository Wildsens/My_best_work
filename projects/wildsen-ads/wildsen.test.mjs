import assert from "node:assert/strict";
import { createHash, createHmac, generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { once } from "node:events";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createService } from "./server.mjs";
import { parseChannelViews } from "./channel-stats.mjs";
import { localProvider, signatureFor } from "./crypto-pay.mjs";

const demo = { sellerId: "demo", channelId: "demo-channel", tariffId: "24h" };
const RUB = { ...demo, currency: "RUB", amount: "500" };
const UAH = { ...demo, currency: "UAH", amount: "420" };
const USDT = { ...demo, currency: "USDT", amount: "10" };
const secret = "test-crypto-token";
const webOrigin = "http://127.0.0.1:8787";
const cfg = () => JSON.parse(readFileSync(new URL("./config.json", import.meta.url), "utf8"));

function miniData(token, user, source, skew = 0, username) {
  const params = new URLSearchParams({ user: JSON.stringify({ id: user, first_name: "Telegram Mini профіль", username }),
    auth_date: String(Math.floor(Date.now() / 1000) + skew), start_param: source });
  params.sort();
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  params.set("hash", createHmac("sha256", secret).update([...params].map(([key, value]) => key + "=" + value).join("\n")).digest("hex"));
  return params.toString();
}
async function launch(t, options) {
  const service = createService({ cryptoToken: secret, ...options });
  service.server.listen(0, "127.0.0.1");
  await once(service.server, "listening");
  const port = service.server.address().port;
  const close = async () => {
    await new Promise((resolve, reject) => service.server.close(cause => cause ? reject(cause) : resolve()));
    service.db.close();
  };
  t.after(async () => { if (service.server.listening) await close(); });
  function call(path, { data, raw, cookie, origin = options?.webOrigin ?? webOrigin, host = new URL(origin).host,
    headers, status = 200, method } = {}) {
    const payload = raw ?? (data === undefined ? undefined : JSON.stringify(data));
    return new Promise((resolve, reject) => {
      const req = request({ hostname: "127.0.0.1", port, path, method: method ?? (payload === undefined ? "GET" : "POST"),
        headers: { Host: host, Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...headers },
      }, response => {
        const chunks = [];
        response.on("data", chunk => chunks.push(chunk));
        response.on("end", () => {
          try {
            const body = Buffer.concat(chunks).toString();
            assert.equal(response.statusCode, status, body);
            resolve({ body: response.headers["content-type"]?.includes("application/json") ? JSON.parse(body) : body,
              headers: response.headers });
          } catch (cause) {
            reject(cause);
          }
        });
      });
      req.on("error", reject);
      req.end(payload);
    });
  }
  const json = async (...args) => (await call(...args)).body;
  const login = async role => (await call("/api/web/local-login", { data: { role } })).headers["set-cookie"][0].split(";")[0];
  const select = (cookie, price = RUB) => json("/api/web/selection", { cookie, data: price });
  const op = (id, action, cookie, data = {}, status = 200) =>
    json("/api/web/orders/" + id + "/" + action, { data: action === "quote" ? undefined : data, cookie, status });
  const counts = type => service.db.prepare("SELECT COUNT(*) AS total FROM mock_crypto WHERE type=?").get(type).total;
  const findInvoice = id => service.db.prepare("SELECT * FROM wildsen_orders WHERE id=?").get(id);
  const eventCount = (id, kind) => service.db.prepare("SELECT COUNT(*) AS total FROM wildsen_events WHERE order_id=? AND kind=?").get(id, kind).total;
  const mockPay = (path, cookie, status = 200) => json("/api" + path, { cookie, data: {}, status });
  return { close, db: service.db, call, json, login, select, op, counts, findInvoice, eventCount, mockPay,
    flushOrderNotifications: service.flushOrderNotifications, pollPayoutChecks: service.pollPayoutChecks };
}

test("у каждого продавца отдельная витрина в Mini App и веб-версии", async t => {
  const app = await launch(t);
  for (const [slug, name] of [["rima","Rima Shevskii"], ["lixeeny","Максим"], ["lead-direction","Lead Direction"]]) {
    const { sellers } = await app.json("/api/mini/view?startapp=" + slug);
    assert.deepEqual(sellers.map(seller => seller.name), [name]);
    assert.match(sellers[0].startapp, new RegExp("startapp=" + slug + "$"));
    const web = await app.json("/api/web/view?seller=" + slug);
    assert.deepEqual(web.sellers.map(seller => seller.name), [name]);
  }
  assert.equal((await app.json("/api/mini/view?startapp=larley-dota")).scope, "lixeeny");
  await app.json("/api/mini/view?startapp=unknown", { status: 404 });
  await app.json("/api/web/view?seller=unknown", { status: 404 });
  const { sellers } = await app.json("/api/mini/view");
  const [rima, max, agency] = sellers;
  assert.deepEqual(rima.channels.map(channel => channel.telegram), ["DaiBash", "lesdoto", "TeamSpiritl"]);
  assert.deepEqual(rima.channels.map(channel => channel.tariffs.map(tariff => tariff.prices.RUB)),
    [["4000","4500","5000","6000","7000"], ["2500","3000","3500","4500","5500"], ["1000","1300","1800","2300","3000"]]);
  assert.equal(max.channels[0].telegram, "larley_dota");
  assert.deepEqual(max.channels[0].tariffs.map(tariff => tariff.prices.RUB), ["500","800","1300","2000"]);
  assert.equal(max.channels[0].addons[0].prices.RUB, "150");
  assert.equal(agency.categories.length, 6);
  assert.equal(agency.channels.length, 95);
  assert.equal(agency.channels.find(channel => channel.telegram === "DaiBash").tariffs[0].prices.RUB, "5000");
  assert.equal(agency.channels.find(channel => channel.telegram === "DaiBash").bulk, "10% / 15% / 20%");
  const range = agency.channels.find(channel => channel.telegram === "dvachannel").tariffs[0];
  assert.deepEqual(range.prices, {});
  assert.deepEqual(range.from, { RUB: "84000" });
  const buyer = await app.login("buyer");
  await app.json("/api/mini/selection?startapp=rima", { cookie: buyer, data: RUB, status: 409 });
  const saved = await app.json("/api/mini/selection?startapp=demo", { cookie: buyer, data: RUB });
  assert.equal(saved.status, "draft");
  assert.equal((await app.json("/api/web/view", { cookie: buyer })).orders[0].id, saved.id);
  await app.json("/api/web/orders/" + saved.id + "/invoice", { cookie: buyer, data: {}, origin: "http://invalid", host: new URL(webOrigin).host, status: 403 });
  await app.json("/api/mini/orders/" + saved.id + "/invoice", { cookie: buyer, data: {}, status: 400 });
});

test("фото из Mini App сохраняется для оплаты и доступно продавцу после оплаты", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const guest = await app.login("guest");
  const order = await app.json("/api/mini/selection", { cookie: buyer, data: RUB });
  const path = "/api/mini/orders/" + order.id + "/material";
  const image = readFileSync(new URL("./avatars/lesdoto.jpg", import.meta.url));
  const form = new FormData();
  form.set("source", "compose");
  form.set("material", "Описание с фото");
  form.set("comment", "Опубликовать после согласования");
  form.set("photo", new Blob([image], { type: "image/jpeg" }), "test.jpg");
  const body = new Response(form);
  const raw = Buffer.from(await body.arrayBuffer());
  const headers = { "Content-Type": body.headers.get("content-type") };
  await app.json(path, { raw, headers, status: 401 });
  const saved = await app.json(path, { cookie: buyer, raw, headers });
  assert.equal(saved.materialAttached, true);
  await app.json(path, { cookie: guest, status: 404 });
  await app.call(path + "-photo", { cookie: seller, status: 404 });
  const webPath = "/api/web/orders/" + order.id + "/material";
  assert.deepEqual(await app.json(webPath, { cookie: buyer }), {
    material: "Описание с фото", hasPhoto: true, materialUrl: null, date: null, comment: "Опубликовать после согласования",
  });
  const invoice = await app.json("/api/mini/orders/" + order.id + "/invoice", {
    cookie: buyer, data: { source: "compose", material: "Описание с фото" },
  });
  assert.equal(invoice.status, "awaiting_payment");
  await app.json(path, { cookie: buyer, data: { source: "compose", material: "Изменение" }, status: 409 });
  await app.mockPay(invoice.invoiceUrl, buyer);
  assert.equal((await app.json(path, { cookie: seller })).comment, "Опубликовать после согласования");
  assert.equal((await app.call(webPath + "-photo", { cookie: seller })).headers["content-type"], "image/jpeg");
  const persisted = app.db.prepare("SELECT content FROM wildsen_order_photos WHERE order_id=?").get(order.id);
  assert.deepEqual(Buffer.from(persisted.content), image);
});

test("пост по ссылке можно изменить в Mini App, остальные адреса отклоняются", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const order = await app.select(buyer);
  const path = "/api/mini/orders/" + order.id + "/material";
  for (const url of ["https://t.me/larley_dota", "https://t.me/+privateInvite", "https://t.me.evil.example/channel/123"]) {
    await app.json(path, { cookie: buyer, data: { source: "telegram", materialUrl: url }, status: 400 });
  }
  for (const [url, canonical] of [["t.me/s/Larley_Dota/42", "https://t.me/larley_dota/42"],
    ["https://t.me/c/123456789/42", "https://t.me/c/123456789/42"]]) {
    const saved = await app.json(path, { cookie: buyer, data: { source: "telegram", materialUrl: url } });
    assert.equal(saved.materialAttached, true);
    assert.equal((await app.json(path, { cookie: buyer })).materialUrl, canonical);
  }
});

test("Счёт в RUB, подпись вебхука и один полный возврат USDT после отказа", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const guest = await app.login("guest");
  const { id } = await app.select(buyer);
  assert.deepEqual(await app.op(id, "quote", buyer), { amount: "5", estimated: true });
  await app.op(id, "invoice", buyer, {}, 400);
  const outcomes = await Promise.all(Array.from({ length: 4 }, () => app.op(id, "invoice", buyer, { material: "Текст реклами" })));
  const order = outcomes.find(item => item.invoiceUrl);
  assert.equal(app.counts("invoice"), 1);
  assert.equal(order.status, "awaiting_payment");
  await app.op(id, "accept", seller, {}, 404);
  await app.mockPay(order.invoiceUrl, guest, 404);
  const mini = (await app.json("/api/mini/view?startapp=demo", { cookie: buyer })).orders[0];
  assert.equal(mini.invoiceUrl, order.invoiceUrl);
  assert.ok(!("material" in mini));
  const sent = JSON.parse(app.db.prepare("SELECT body FROM mock_crypto WHERE type='invoice'").get().body);
  assert.deepEqual([sent.currency_type, sent.fiat, sent.accepted_assets, sent.amount], ["fiat", "RUB", "USDT", "500"]);
  const providerEvent = payload => JSON.stringify({ update_id: 1, update_type: "invoice_paid", payload }, null, 2);
  const webhook = (raw, signature, status = 200) => app.json("/webhooks/crypto-pay", {
    raw, headers: { "Crypto-Pay-Api-Signature": signature }, status,
  });
  const paid = { ...sent, status: "paid", paid_asset: "USDT", paid_amount: "5.00000000" };
  const good = providerEvent(paid);
  await webhook(good + " ", signatureFor(secret, good), 401);
  const badAsset = providerEvent({ ...paid, paid_asset: "TON" });
  await webhook(badAsset, signatureFor(secret, badAsset), 409);
  const badAmount = providerEvent({ ...paid, amount: "501" });
  await webhook(badAmount, signatureFor(secret, badAmount), 409);
  await app.mockPay(order.invoiceUrl, buyer);
  await webhook(good, signatureFor(secret, good));
  assert.equal((await app.op(id, "refresh", buyer)).status, "paid");
  await app.op(id, "reject", guest, {}, 404);
  await Promise.all(Array.from({ length: 6 }, () => app.op(id, "reject", seller)));
  assert.equal(app.findInvoice(id).status, "refunded");
  assert.equal(app.counts("transfer"), 1);
  const transfer = JSON.parse(app.db.prepare("SELECT body FROM mock_crypto WHERE type='transfer'").get().body);
  assert.deepEqual([transfer.amount, transfer.asset, transfer.user_id], ["5", "USDT", 800000001]);
  assert.equal(app.eventCount(id, "invoice_paid"), 1);
  assert.equal(app.eventCount(id, "refund_completed"), 1);
  await webhook(good, signatureFor(secret, good));
  assert.equal(app.findInvoice(id).status, "refunded");
});

test("UAH и USDT, публикация и один именной чек после перезапуска и повторов", async t => {
  const dir = mkdtempSync(join(tmpdir(), "wildsen-test-"));
  const dbPath = join(dir, "orders.sqlite");
  try {
    const app = await launch(t, { dbPath });
    const buyer = await app.login("buyer");
    const seller = await app.login("seller");
    const uah = await app.select(buyer, UAH);
    const usdt = await app.select(buyer, USDT);
    assert.deepEqual(await app.op(uah.id, "quote", buyer), { amount: "10", estimated: true });
    assert.deepEqual(await app.op(usdt.id, "quote", buyer), { amount: "10", estimated: false });
    const other = await app.op(usdt.id, "invoice", buyer, { material: "Оголошення" });
    await app.mockPay(other.invoiceUrl, buyer);
    assert.equal(app.findInvoice(usdt.id).paid_amount, "10");
    const order = await app.op(uah.id, "invoice", buyer, { materialUrl: "https://example.com/video" });
    const sent = JSON.parse(app.db.prepare("SELECT body FROM mock_crypto WHERE id=?").get(app.findInvoice(uah.id).invoice_id).body);
    assert.deepEqual([sent.currency_type, sent.fiat, sent.accepted_assets], ["fiat", "UAH", "USDT"]);
    await app.mockPay(order.invoiceUrl, buyer);
    assert.equal((await app.op(uah.id, "confirm", buyer)).status, "paid");
    await app.op(uah.id, "accept", seller);
    await app.op(uah.id, "publish", seller, { postUrl: "https://t.me/OtherChannel/42" }, 400);
    assert.equal((await app.op(uah.id, "publish", seller, { postUrl: "https://t.me/WildsenDemo/42" })).status, "published");
    await app.op(uah.id, "confirm", seller, {}, 404);
    await Promise.all(Array.from({ length: 5 }, () => app.op(uah.id, "confirm", buyer)));
    assert.equal(app.counts("check"), 1);
    await app.close();

    const restarted = await launch(t, { dbPath });
    const completed = await restarted.op(uah.id, "confirm", buyer);
    assert.equal(completed.status, "completed");
    assert.ok(!("hasCheck" in completed) && !("checkUrl" in completed));
    const sellerOrder = (await restarted.json("/api/web/view", { cookie: seller })).orders.find(item => item.id === uah.id);
    assert.equal(sellerOrder.hasCheck, true);
    assert.ok(!("checkUrl" in sellerOrder));
    await restarted.op(uah.id, "claim-check", buyer, {}, 404);
    const { url } = await restarted.op(uah.id, "claim-check", seller);
    assert.match(url, /^\/web\/mock-check\/\d+$/);
    await restarted.json("/api" + url, { cookie: buyer, status: 404 });
    assert.equal((await restarted.json("/api" + url, { cookie: seller })).status, "completed");
    const check = JSON.parse(restarted.db.prepare("SELECT body FROM mock_crypto WHERE type='check'").get().body);
    assert.deepEqual([check.asset, check.amount, check.pin_to_user_id], ["USDT", "10", 800000002]);
    assert.equal(restarted.counts("check"), 1);
    assert.equal(restarted.eventCount(uah.id, "payout_check_created"), 1);
    await restarted.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Testnet отделяет веб-версию и проверяет подписанный startapp и вход через Telegram", async t => {
  const token = "1:test-bot-token";
  const miniOrigin = "https://mini.example.test";
  const webOrigin = "https://web.example.test";
  const clientId = "123456789";
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test" };
  let expectedChallenge;
  const telegramFetch = async (url, options) => {
    if (url.endsWith("/jwks.json")) return Response.json({ keys: [jwk] });
    assert.match(url, /\/token$/);
    assert.equal(options.body.get("code"), "code");
    const verifier = options.body.get("code_verifier");
    assert.equal(createHash("sha256").update(verifier).digest("base64url"), expectedChallenge);
    const now = Math.floor(Date.now() / 1000);
    const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = encode({ alg: "RS256", kid: "test" }) + "." +
      encode({ iss: "https://oauth.telegram.org", aud: clientId, iat: now, exp: now + 3600, id: 333, name: "Підтверджений власник", preferred_username: "owner_tg" });
    return Response.json({ id_token: unsigned + "." + sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url") });
  };
  const config = cfg();
  config.sellers[0].channels[0].tariffs[0].prices = { UAH: "200" };
  const app = await launch(t, { local: false, token, clientId, clientSecret: "test", config, webOrigin, miniOrigin,
    botUsername: "WildsenTestBot", appName: "ads", sellerIds: { rima: 222 }, ownerId: 333, telegramFetch });
  const init = miniData(token, 333, "rima");
  const mini = { origin: miniOrigin, headers: { "X-Telegram-Init-Data": init } };
  await app.json("/api/mini/view", { ...mini, headers: { "X-Telegram-Init-Data": init.replace("rima", "lixeeny") }, status: 401 });
  await app.json("/api/mini/view", { ...mini, headers: { "X-Telegram-Init-Data": miniData(token, 333, "rima", -4000) }, status: 401 });
  assert.deepEqual((await app.json("/api/mini/view?startapp=lixeeny", mini)).sellers.map(item => item.startapp),
    ["https://t.me/WildsenTestBot/ads?startapp=rima"]);
  const order = await app.json("/api/mini/selection", { ...mini,
    data: { sellerId: "rima", channelId: "daibash", tariffId: "24h", currency: "UAH", amount: "200" } });
  await app.json("/api/web/view", { ...mini, status: 404 });
  await app.json("/api/web/orders/" + order.id + "/invoice", { data: {}, headers: mini.headers, status: 401 });
  const start = await app.call("/web/auth/start?seller=rima", { status: 303 });
  const params = new URL(start.headers.location).searchParams;
  expectedChallenge = params.get("code_challenge");
  const callback = "/web/auth/callback?code=code&state=" + params.get("state");
  const loginCookie = start.headers["set-cookie"][0].split(";")[0];
  await app.call(callback, { status: 401 });
  const login = await app.call(callback + "&seller=lead-direction", { cookie: loginCookie, status: 303 });
  assert.equal(login.headers.location, "/web?seller=rima");
  await app.call(callback, { cookie: loginCookie, status: 401 });
  const cookie = login.headers["set-cookie"][0].split(";")[0];
  assert.match(login.headers["set-cookie"][0], /HttpOnly.*Secure/);
  assert.equal((await app.json("/api/web/view", { cookie })).orders[0].id, order.id);
  assert.deepEqual(await app.json("/api/web/users", { cookie }), [{ id: 333, displayName: "Підтверджений власник", username: "owner_tg" }]);
  await app.json("/api/web/local-login", { cookie, data: { role: "buyer" }, status: 404 });
});

test("Любой покупатель оформляет заказ в Mini App, права продавца и выплаты проверяются отдельно", async t => {
  const token = "1:test-bot-token";
  const miniOrigin = "https://mini.example.test";
  const invoicePath = "https://t.me/CryptoBot/app?startapp=invoice_sample";
  let invoice;
  let created = 0;
  const cryptoFetch = async (url, options) => {
    assert.equal(options.headers["Crypto-Pay-API-Token"], secret);
    assert.equal(new URL(url).origin, "https://pay.crypt.bot");
    const data = JSON.parse(options.body);
    if (url.endsWith("/createInvoice")) {
      created++;
      assert.equal(data.fiat, "RUB");
      assert.equal(data.amount, "650");
      assert.equal(data.accepted_assets, "USDT");
      invoice = { ...data, invoice_id: 812345, status: "active",
        mini_app_invoice_url: invoicePath, web_app_invoice_url: "https://pay.crypt.bot/invoice/sample" };
      return Response.json({ ok: true, result: invoice });
    }
    if (url.endsWith("/createCheck")) {
      assert.deepEqual(data, { asset: "USDT", amount: "6.5", pin_to_user_id: 222 });
      return Response.json({ ok: true, result: { check_id: 912345, asset: "USDT", amount: "6.5",
        bot_check_url: "https://t.me/CryptoBot?start=check_sample" } });
    }
    assert.match(url, /\/getInvoices$/);
    return Response.json({ ok: true, result: { items: [invoice] } });
  };
  const messages = [];
  const botFetch = async (url, options) => {
    assert.equal(url, "https://api.telegram.org/bot" + token + "/sendMessage");
    messages.push(JSON.parse(options.body));
    return Response.json({ ok: true });
  };
  const app = await launch(t, { local: false, mode: "production", token, botUsername: "WildsenAdsBot",
    webOrigin: miniOrigin, miniOrigin, cryptoFetch, botFetch });
  const miniUser = (id, source = "", username) => ({ origin: miniOrigin,
    headers: { "X-Telegram-Init-Data": miniData(token, id, source, 0, username) } });
  const seller = miniUser(222, "", "Lixeeny");
  const owned = await app.json("/api/mini/view?seller=lixeeny", seller);
  assert.equal(owned.sellers[0].ownsStorefront, true);
  const invite = new URL(owned.sellers[0].startapp).searchParams.get("startapp");
  assert.match(invite, /^store_[A-Za-z0-9_-]{32}$/);
  const buyer = miniUser(333);
  const market = await app.json("/api/mini/view", buyer);
  assert.equal(market.sellers.length, 4);
  assert.equal(market.canSell, false);
  const anonymous = await app.json("/api/mini/view");
  assert.equal(anonymous.sellers.length, 4);
  assert.equal(anonymous.signedIn, false);
  const privateChannels = market.sellers.flatMap(item => item.channels).filter(channel => !channel.telegram);
  assert.ok(privateChannels.length > 0 && privateChannels.every(channel => channel.url === null));
  assert.equal((await app.json("/api/mini/view", miniUser(333, invite))).scope, "lixeeny");
  const locked = await app.json("/api/mini/view?market=all", miniUser(333, invite));
  assert.equal(locked.scopeLocked, true);
  assert.equal(locked.sellers.length, 1);
  assert.equal(locked.applicationLink, null);
  const fromQuery = await app.json("/api/mini/view?market=all&store=" + invite, buyer);
  assert.equal(fromQuery.scope, "lixeeny");
  assert.equal(fromQuery.scopeLocked, true);
  assert.equal((await app.json("/api/mini/view?seller=lead-direction", miniUser(222, invite, "Lixeeny"))).scope, "lixeeny");
  assert.equal((await app.json("/api/mini/view?seller=lead-direction", miniUser(333, invite))).scope, "lixeeny");
  await app.json("/api/web/view", { ...buyer, status: 404 });
  const storefront = await app.json("/api/mini/view?seller=lixeeny", buyer);
  assert.equal(storefront.sellers[0].ownsStorefront, false);
  assert.deepEqual(storefront.sellers[0].channels[0].addons.map(addon => [addon.id, addon.prices.RUB]),
    [["pin", "150"], ["reminder", "150"]]);
  const selection = { sellerId: "lixeeny", channelId: "larley-dota", tariffId: "24h", addonId: "reminder", currency: "RUB", amount: "650" };
  await app.json("/api/mini/selection", { ...seller, data: selection, status: 409 });
  await app.json("/api/mini/selection", { data: selection, status: 401 });
  const order = await app.json("/api/mini/selection", { ...buyer, data: selection });
  assert.equal(order.addon, "Напоминание");
  const base = "/api/mini/orders/" + order.id;
  const fields = { source: "telegram", materialUrl: "https://t.me/telegram/83", comment: "Разместить вечером" };
  await app.json(base + "/invoice", { ...miniUser(444, invite), data: fields, status: 404 });
  const createdOrder = await app.json(base + "/invoice", { ...buyer, data: fields });
  assert.equal(createdOrder.invoiceUrl, invoicePath);
  assert.equal(createdOrder.status, "awaiting_payment");
  assert.equal((await app.json(base + "/invoice", { ...buyer, data: fields })).invoiceUrl, invoicePath);
  assert.equal(created, 1);
  await app.flushOrderNotifications();
  assert.deepEqual(messages.map(message => message.chat_id), [333]);
  assert.match(messages[0].text, /USDT/);
  assert.equal(messages[0].reply_markup.inline_keyboard[1][0].url, invoicePath);
  await app.json(base + "/material", { ...seller, status: 404 });
  const raw = JSON.stringify({ update_type: "invoice_paid",
    payload: { ...invoice, status: "paid", paid_asset: "USDT", paid_amount: "6.5" } });
  await app.json("/webhooks/crypto-pay", { raw, headers: { "Crypto-Pay-Api-Signature": "0".repeat(64) }, status: 401 });
  assert.equal((await app.json(base + "/refresh", { ...buyer, data: {} })).status, "awaiting_payment");
  await app.json("/webhooks/crypto-pay", { raw, headers: { "Crypto-Pay-Api-Signature": signatureFor(secret, raw) } });
  const paid = await app.json(base + "/refresh", { ...buyer, data: {} });
  assert.equal(paid.status, "paid");
  assert.equal(paid.paidAmount, "6.5");
  assert.equal((await app.json(base + "/material", seller)).comment, fields.comment);
  await app.json(base + "/accept", { ...buyer, data: {}, status: 404 });
  assert.equal((await app.json(base + "/accept", { ...seller, data: {} })).status, "accepted");
  await app.json(base + "/publish", { ...seller, data: { postUrl: "https://t.me/elsewhere/42" }, status: 400 });
  assert.equal((await app.json(base + "/publish", { ...seller, data: { postUrl: "https://t.me/larley_dota/42" } })).status, "published");
  await app.json(base + "/claim-check", { ...seller, data: {}, status: 404 });
  await app.json(base + "/confirm", { ...seller, data: {}, status: 404 });
  assert.equal((await app.json(base + "/confirm", { ...buyer, data: {} })).status, "completed");
  const sale = (await app.json("/api/mini/view", seller)).orders[0];
  assert.equal(sale.hasCheck, true);
  assert.ok(!("checkUrl" in sale));
  await app.json(base + "/claim-check", { origin: miniOrigin, data: {}, status: 401 });
  await app.json(base + "/claim-check", { ...buyer, data: {}, status: 404 });
  await app.json(base + "/claim-check", { ...miniUser(444, "order_" + order.id), data: {}, status: 404 });
  await app.json(base + "/claim-check", { ...seller, origin: "https://foreign.example.test", host: new URL(miniOrigin).host, data: {}, status: 403 });
  const claim = await app.call(base + "/claim-check", { ...seller, data: {} });
  assert.deepEqual(claim.body, { url: "https://t.me/CryptoBot?start=check_sample" });
  assert.equal(claim.headers["cache-control"], "no-store");
  assert.equal(claim.headers["referrer-policy"], "no-referrer");
  assert.equal(app.eventCount(order.id, "payout_check_created"), 1);
  const queued = app.db.prepare("SELECT body, keyboard FROM wildsen_order_notifications WHERE order_id=? AND kind='invoice_paid'").get(order.id);
  const legacyKeyboard = JSON.parse(queued.keyboard);
  legacyKeyboard[0][0].text = "Відкрити замовлення";
  app.db.prepare("UPDATE wildsen_order_notifications SET body=?, keyboard=? WHERE order_id=? AND kind='invoice_paid'")
    .run(queued.body.replace(/^.+/, "Нове оплачене замовлення"), JSON.stringify(legacyKeyboard), order.id);
  await app.flushOrderNotifications();
  await app.flushOrderNotifications();
  assert.deepEqual(messages.map(message => message.chat_id), [333, 222, 333, 333, 222]);
  assert.deepEqual(messages.map(message => message.text.split("\n")[0]), [
    "Счёт готов. Оплатите заказ в USDT.",
    "Новый оплаченный заказ",
    "Продавец принял заказ",
    "Реклама опубликована. Проверьте публикацию и подтвердите выполнение в заказе.",
    "Покупатель подтвердил выполнение. Выплата готова.",
  ]);
  for (const message of messages) {
    assert.equal(message.reply_markup.inline_keyboard[0][0].text, "Открыть заказ");
    assert.equal(message.reply_markup.inline_keyboard[0][0].url, "https://t.me/WildsenAdsBot?startapp=order_" + order.id);
  }
  assert.equal(messages[0].reply_markup.inline_keyboard[1][0].text, "Оплатить в CryptoBot");
  assert.equal(messages[4].reply_markup.inline_keyboard.length, 1);
  assert.equal((await app.json("/api/mini/view", miniUser(444, "order_" + order.id))).orders.length, 0);
});

test("Оба владельца видят витрины, заявки в бету приходят @fildsen и не открывают доступ", async t => {
  const token = "1:test-bot-token";
  const origin = "https://mini.example.test";
  const messages = [];
  const app = await launch(t, { local: false, mode: "production", token, webOrigin: origin, miniOrigin: origin,
    botFetch: async (url, options) => {
      assert.equal(new URL(url).hostname, "api.telegram.org");
      assert.ok(url.endsWith("/sendMessage"));
      messages.push(JSON.parse(options.body));
      return Response.json({ ok: true });
    },
  });
  const who = (id, username, source = "") => ({ origin,
    headers: { "X-Telegram-Init-Data": miniData(token, id, source, 0, username) } });
  const primary = await app.json("/api/mini/view", who(11, "fildsen"));
  const second = await app.json("/api/mini/view", who(12, "Ivan_Hostiev"));
  assert.equal(primary.sellers.length, 4);
  assert.equal(new Set(primary.sellers.map(seller => seller.startapp)).size, 4);
  assert.deepEqual(second.sellers.map(seller => seller.startapp), primary.sellers.map(seller => seller.startapp));
  assert.equal((await app.json("/api/mini/view", who(111, "fildsen"))).canSell, false);
  const guest = who(44, "candidate", "apply");
  assert.equal((await app.json("/api/mini/view", guest)).contact, "@candidate");
  const data = { contact: "@candidate", channels: "@somechannel — 500 RUB", payment: "USDT", comment: "Вечером" };
  const path = "/api/mini/beta-application";
  await app.json(path, { data, status: 401 });
  assert.deepEqual(await app.json(path, { ...who(44, "candidate"), data }), { accepted: true });
  assert.deepEqual(await app.json(path, { ...guest, data }), { accepted: false });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].chat_id, 11);
  assert.match(messages[0].text, /@candidate.*@somechannel.*USDT.*Вечером/s);
  const market = await app.json("/api/mini/view", who(44, "candidate"));
  assert.equal(market.sellers.length, 4);
  assert.equal(market.canSell, false);
  assert.ok(market.sellers.every(item => !item.ownsStorefront));
});

test("GitHub Pages загружает Mini App с подписанными данными и разрешённым origin", async t => {
  const token = "1:test-bot-token";
  const origin = "https://mini.example.test";
  const pages = "https://wildsens.github.io";
  const app = await launch(t, { local: false, mode: "production", token, webOrigin: origin, miniOrigin: origin,
    embedOrigin: pages, sellerIds: { lixeeny: 222 } });
  const transport = { origin: pages, host: new URL(origin).host };
  const preflight = await app.call("/api/mini/selection", { ...transport, method: "OPTIONS", status: 204 });
  assert.equal(preflight.headers["access-control-allow-origin"], pages);
  assert.match(preflight.headers["access-control-allow-headers"], /X-Telegram-Init-Data/);
  const headers = { "X-Telegram-Init-Data": miniData(token, 333, "") };
  const view = await app.call("/api/mini/view", { ...transport, headers });
  assert.equal(view.headers["access-control-allow-origin"], pages);
  assert.equal(view.body.signedIn, true);
  const data = { sellerId: "lixeeny", channelId: "larley-dota", tariffId: "24h", currency: "RUB", amount: "500" };
  await app.json("/api/mini/selection", { ...transport, headers, data, origin: "https://other.example.test", status: 403 });
  await app.json("/api/mini/selection", { ...transport, data, status: 401 });
  assert.equal((await app.json("/api/mini/selection", { ...transport, headers, data })).status, "draft");
});



test("При потере ответа провайдера перевод сверяется по spend_id, чек не дублируется", async t => {
  let mock;
  const provider = async (method, data) => {
    const result = await mock.call(method, data);
    if (method === "transfer" || method === "createCheck") throw new Error("NETWORK_TIMEOUT");
    return result;
  };
  const app = await launch(t, { provider });
  mock = localProvider(app.db);
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");

  const refundable = await app.select(buyer, RUB);
  const refundInvoice = await app.op(refundable.id, "invoice", buyer, { material: "Реклама 1" });
  await app.mockPay(refundInvoice.invoiceUrl, buyer);
  assert.equal((await app.op(refundable.id, "reject", seller)).status, "refund_pending");
  assert.equal(app.counts("transfer"), 1);
  app.db.prepare("UPDATE wildsen_orders SET refund_attempt_at=0 WHERE id=?").run(refundable.id);
  assert.equal((await app.op(refundable.id, "reject", seller)).status, "refunded");
  assert.equal(app.counts("transfer"), 1);

  const payable = await app.select(buyer, USDT);
  const payoutInvoice = await app.op(payable.id, "invoice", buyer, { material: "Реклама 2" });
  await app.mockPay(payoutInvoice.invoiceUrl, buyer);
  await app.op(payable.id, "accept", seller);
  await app.op(payable.id, "publish", seller, { postUrl: "https://t.me/WildsenDemo/42" });
  assert.equal((await app.op(payable.id, "confirm", buyer)).status, "payout_review");
  assert.equal((await app.op(payable.id, "confirm", buyer)).status, "payout_review");
  assert.equal(app.counts("check"), 1);
  assert.equal(app.eventCount(payable.id, "payout_requested"), 1);
});


test("Дополнение учитывается один раз, итог проверяет сервер", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const bad = { ...RUB, addonId: "extra", amount: "500" };
  await app.json("/api/web/selection", { cookie: buyer, data: bad, status: 409 });
  await app.json("/api/web/selection", { cookie: buyer, data: { ...UAH, addonId: "extra" }, status: 409 });
  const selection = { ...RUB, addonId: "extra", amount: "650" };
  const order = await app.select(buyer, selection);
  assert.equal((await app.select(buyer, selection)).id, order.id);
  assert.notEqual((await app.select(buyer)).id, order.id);
  assert.equal(order.addon, "Закрепление или напоминание");
  assert.deepEqual(await app.op(order.id, "quote", buyer), { amount: "6.5", estimated: true });
  const invoice = await app.op(order.id, "invoice", buyer, { material: "Текст і доповнення" });
  await app.mockPay(invoice.invoiceUrl, buyer);
  assert.equal(app.findInvoice(order.id).paid_amount, "6.5");
  assert.equal((await app.op(order.id, "reject", seller)).status, "refunded");
});

test("Аватарки доступны в каталоге, полный список пользователей доступен только владельцу", async t => {
  const app = await launch(t);
  const { sellers } = await app.json("/api/mini/view?startapp=rima");
  assert.deepEqual(sellers[0].channels.map(channel => channel.avatar),
    ["/avatars/daibash.jpg", "/avatars/lesdoto.jpg", "/avatars/teamspiritl.jpg"]);
  for (const { avatar } of sellers[0].channels) {
    assert.equal((await app.call(avatar)).headers["content-type"], "image/jpeg");
  }
  await app.json("/api/web/users", { status: 401 });
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const owner = await app.login("owner");
  for (const cookie of [buyer, seller]) {
    assert.equal((await app.json("/api/web/view", { cookie })).canViewUsers, false);
    await app.json("/api/web/users", { cookie, status: 403 });
  }
  const view = await app.json("/api/web/view", { cookie: owner });
  assert.equal(view.canViewUsers, true);
  assert.ok(!("users" in view));
  assert.deepEqual((await app.json("/api/web/users", { cookie: owner })).map(row => row.id).sort(),
    [800000001, 800000002, 800000004]);
  await app.json("/api/mini/users", { cookie: owner, status: 404 });
});

test("цена с закреплением считается в витрине Максима, а тариф с ценой «от» не покупается", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const amount = { sellerId: "lixeeny", channelId: "larley-dota", tariffId: "24h", addonId: "extra", currency: "RUB", amount: "650" };
  await app.json("/api/web/selection?seller=rima", { cookie: buyer, data: amount, status: 409 });
  const order = await app.json("/api/web/selection?seller=lixeeny", { cookie: buyer, data: amount });
  assert.equal(order.seller, "Максим");
  assert.equal(order.addon, "Закрепление или напоминание");
  assert.equal(order.amount, "650");
  assert.deepEqual((await app.json("/api/web/view?seller=rima", { cookie: buyer })).orders, []);
  await app.json("/api/web/selection?seller=lead-direction", { cookie: buyer, status: 409,
    data: { sellerId: "lead-direction", channelId: "dvachannel", tariffId: "1-24", currency: "RUB", amount: "84000" } });
  const payable = await app.op(order.id, "invoice", buyer, { material: "Тестовая реклама" });
  assert.equal(payable.status, "awaiting_payment");
});

test("фиксированный тариф закрытого канала, подтверждение публикации и один чек", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const view = await app.json("/api/web/view?seller=lead-direction");
  const invite = "https://t.me/+example_invite_8";
  const channel = view.sellers[0].channels.find(item => item.url === invite);
  const order = await app.select(buyer, {
    sellerId: "lead-direction", channelId: channel.id, tariffId: "1-24", currency: "RUB", amount: "6000",
  });
  assert.equal(order.channelInviteUrl, invite);
  const payable = await app.op(order.id, "invoice", buyer, { material: "Тестовая реклама в закрытом канале" });
  await app.mockPay(payable.invoiceUrl, buyer);
  await app.op(order.id, "accept", seller);
  await app.op(order.id, "publish", seller, { postUrl: "https://t.me/DaiBash/123" }, 400);
  const privatePost = "https://t.me/c/123456789/10";
  const published = await app.op(order.id, "publish", seller, { postUrl: privatePost });
  assert.equal(published.postUrl, privatePost);
  assert.equal((await app.op(order.id, "confirm", buyer)).status, "completed");
  assert.equal(app.counts("check"), 1);
});



test("продавец видит оплаченный заказ на своей витрине в Mini App и веб-версии", async t => {
  const app = await launch(t);
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const guest = await app.login("guest");
  const order = await app.select(buyer, {
    sellerId: "lixeeny", channelId: "larley-dota", tariffId: "24h", currency: "RUB", amount: "500",
  });
  const invoice = await app.op(order.id, "invoice", buyer, { material: "Тестовый материал" });
  const scoped = surface => "/api/" + surface + "/view?seller=lixeeny";
  for (const surface of ["mini", "web"]) {
    const view = await app.json(scoped(surface), { cookie: seller });
    assert.equal(view.canSell, true);
    assert.deepEqual(view.orders, []);
  }
  await app.mockPay(invoice.invoiceUrl, buyer);
  const mini = await app.json(scoped("mini"), { cookie: seller });
  assert.deepEqual(mini.orders.map(row => [row.id, row.status, row.role]), [[order.id, "paid", "seller"]]);
  assert.ok(!("material" in mini.orders[0]) && !("invoiceUrl" in mini.orders[0]) && !("checkUrl" in mini.orders[0]));
  const web = await app.json(scoped("web"), { cookie: seller });
  assert.equal(web.orders[0].material, "Тестовый материал");
  assert.equal((await app.json(scoped("mini"), { cookie: buyer })).orders[0].role, "buyer");
  assert.deepEqual((await app.json(scoped("mini"), { cookie: guest })).orders, []);
  assert.deepEqual((await app.json("/api/web/view?seller=rima", { cookie: seller })).orders, []);
});

test("просмотры из Telegram считаются по разным публикациям и учитывают старый адрес канала", () => {
  const widget = (handle, id, views) => `<div class="tgme_widget_message" data-post="${handle}/${id}">
    <span class="tgme_widget_message_views">${views}</span><time datetime="2026-11-24T11:00:00Z"></time></div>`;
  const html = '<link rel="canonical" href="/s/Alternate?before=8">' + [
    widget("Primary", 4, "1&nbsp;200"),
    widget("Primary", 5, "1,8K"),
    widget("Primary", 5, "900K"),
    widget("Primary", 6, "3K"),
    widget("Primary", 7, "—"),
  ].join("");
  const result = parseChannelViews(html, "Alternate", new Date("2026-11-30T08:00:00Z"));
  assert.deepEqual([result.publicHandle, result.count, result.average, result.median, result.min, result.max], ["Primary", 3, 2000, 1800, 1200, 3000]);
  assert.deepEqual(result.posts.map(post => post.id), [6, 5, 4]);
  assert.equal(parseChannelViews(html, "Unrelated"), null);
  assert.equal(parseChannelViews("", "Primary"), null);
});

test("витрина и API отдают снимок просмотров без запроса Telegram с браузера", async t => {
  const app = await launch(t);
  const store = await app.json("/api/mini/view?seller=rima");
  const dai = store.sellers[0].channels[0];
  assert.ok(dai.views.count > 0 && dai.views.count <= 20 && dai.views.average > 0);
  assert.ok(!("posts" in dai.views));
  const { views } = await app.json("/api/channel-stats?handle=daibash");
  assert.equal(views.source, "telegram-public");
  assert.equal(views.median, dai.views.median);
  assert.equal(views.posts.length, views.count);
  await app.json("/api/channel-stats?handle=unlisted_handle", { status: 404 });
  const privateStore = await app.json("/api/web/view?seller=lead-direction");
  const closed = privateStore.sellers[0].channels.find(channel => channel.url.includes("/+"));
  assert.equal(closed.views, null);
});

test("живое обновление статистики сохраняется и не запрашивает канал повторно сразу", async t => {
  const fetched = [];
  const app = await launch(t, { liveStats: true, statsFetcher: async url => {
    fetched.push(url);
    return new Response('<div class="tgme_widget_message" data-post="larley_dota/42">' +
      '<span class="tgme_widget_message_views">2,5K</span><time datetime="2026-11-28T10:00:00Z"></time></div>');
  } });
  const path = "/api/channel-stats?handle=larley_dota";
  const first = await app.json(path);
  assert.equal(first.views.average, 2500);
  assert.deepEqual(await app.json(path), first);
  assert.deepEqual(fetched, ["https://t.me/s/larley_dota"]);
  const store = await app.json("/api/web/view?seller=lixeeny");
  assert.equal(store.sellers[0].channels[0].views.average, 2500);
});

test("TGStat заполняет отсутствующую статистику, а токен остаётся на сервере", async t => {
  const requests = [];
  const mockToken = "not-a-real-key";
  const app = await launch(t, { liveStats: true, tgstatToken: mockToken, statsFetcher: async (input, options) => {
    const url = new URL(input);
    requests.push(url.hostname);
    assert.equal(options.redirect, "error");
    if (url.hostname === "t.me") throw new Error("No public preview");
    assert.equal(url.hostname, "api.tgstat.ru");
    assert.equal(url.pathname, "/channels/posts");
    assert.equal(url.searchParams.get("channelId"), "@larley_dota");
    assert.equal(url.searchParams.get("token"), mockToken);
    assert.equal(url.searchParams.get("limit"), "20");
    assert.equal(url.searchParams.get("hideDeleted"), "1");
    const date = 1795946400;
    return Response.json({ status: "ok", response: { items: [
      { id: 901, date, views: 2100, link: "t.me/larley_dota/40" },
      { id: 902, date, views: 2700, link: "https://t.me/larley_dota/41" },
      { id: 903, date, views: 3200, link: "t.me/larley_dota/42", is_deleted: 1 },
      { id: 904, date, views: 9800, link: "t.me/unrelated/43" },
    ] } });
  } });
  const endpoint = "/api/channel-stats?handle=larley_dota";
  const { views } = await app.json(endpoint);
  assert.equal(views.source, "tgstat");
  assert.deepEqual([views.average, views.median, views.count], [2400, 2400, 2]);
  assert.deepEqual(views.posts.map(post => post.id), [41, 40]);
  assert.deepEqual(await app.json(endpoint), { views });
  assert.ok(!JSON.stringify(views).includes(mockToken));
  assert.deepEqual(requests, ["t.me", "api.tgstat.ru"]);
  const storefront = await app.json("/api/web/view?seller=lixeeny");
  assert.equal(storefront.sellers[0].channels[0].views.source, "tgstat");
});

test("ошибка TGStat не создаёт фиктивные просмотры", async t => {
  const app = await launch(t, { liveStats: true, tgstatToken: "not-a-real-key", statsFetcher: async input =>
    new URL(input).hostname === "t.me" ? new Response("", { status: 404 }) : Response.json({ status: "error", error: "wrong_token" }) });
  assert.deepEqual(await app.json("/api/channel-stats?handle=larley_dota"), { views: null });
});

test("бесплатные заказы WILDSEN проходят без счёта, выплаты и возврата", async t => {
  const config = cfg();
  const channel = config.sellers.find(seller => seller.id === "wildsen").channels[0];
  for (const item of [...channel.tariffs, ...channel.addons]) item.prices.RUB = "0";
  const app = await launch(t, { config, provider: method => assert.fail("Запрос к Crypto Pay: " + method) });
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const selection = { sellerId: "wildsen", channelId: "wildsen-news", tariffId: "24h",
    addonId: "pin", currency: "RUB", amount: "0" };
  const { id } = await app.select(buyer, selection);
  const fields = { source: "telegram", materialUrl: "https://t.me/telegram/83" };
  await app.json("/api/web/orders/" + id + "/material", { cookie: seller, status: 404 });
  assert.equal((await app.op(id, "quote", buyer)).amount, "0");
  const submitted = await app.op(id, "invoice", buyer, fields);
  assert.equal(submitted.status, "submitted");
  assert.equal(submitted.invoiceUrl, null);
  assert.equal((await app.op(id, "invoice", buyer, fields)).status, "submitted");
  assert.equal(app.eventCount(id, "free_order_submitted"), 1);
  assert.equal((await app.json("/api/web/orders/" + id + "/material", { cookie: seller })).materialUrl, fields.materialUrl);
  assert.equal((await app.op(id, "accept", seller)).status, "accepted");
  assert.equal((await app.op(id, "publish", seller, { postUrl: "https://t.me/WildsenNews/42" })).status, "published");
  assert.equal((await app.op(id, "confirm", buyer)).status, "completed");
  assert.equal(app.findInvoice(id).check_id, null);
  const other = await app.select(buyer, { ...selection, addonId: "reminder" });
  await app.op(other.id, "invoice", buyer, fields);
  assert.equal((await app.op(other.id, "reject", seller)).status, "rejected");
  await app.json("/api/web/selection", { cookie: buyer, data: { ...RUB, amount: "0" }, status: 409 });
  await app.json("/api/web/selection", { cookie: seller, data: selection, status: 409 });
});

test("ivan-payment: чек продавцю лише після зарахування і підтвердження виконання", async t => {
  const app = await launch(t, { dbPath: ":memory:" });
  const buyer = await app.login("buyer");
  const seller = await app.login("seller");
  const invoice = (id, cookie, action, data = {}) =>
    app.json("/api/mini/orders/" + id + "/" + action, { cookie, data });
  const draft = await app.json("/api/mini/selection", { cookie: buyer, data: RUB });
  const fields = { materialUrl: "https://t.me/telegram/83", comment: "Тестовий сценарій Івана" };
  const order = await invoice(draft.id, buyer, "invoice", fields);
  assert.equal(order.status, "awaiting_payment");
  assert.equal((await app.json("/api/mini/view", { cookie: seller })).orders.length, 0);
  assert.equal(app.counts("check"), 0);

  await app.mockPay(order.invoiceUrl, buyer);
  assert.equal((await invoice(order.id, buyer, "refresh")).status, "paid");
  assert.equal((await invoice(order.id, seller, "accept")).status, "accepted");
  assert.equal((await invoice(order.id, seller, "publish", { postUrl: "https://t.me/WildsenDemo/42" })).status, "published");
  assert.equal(app.counts("check"), 0);
  assert.equal((await invoice(order.id, buyer, "confirm")).status, "completed");
  await invoice(order.id, buyer, "confirm");
  assert.equal(app.counts("check"), 1);
  const check = JSON.parse(app.db.prepare("SELECT body FROM mock_crypto WHERE type='check'").get().body);
  assert.deepEqual([check.asset, check.amount, check.pin_to_user_id], ["USDT", "5", 800000002]);

  const anotherDraft = await app.json("/api/mini/selection", { cookie: buyer, data: RUB });
  const another = await invoice(anotherDraft.id, buyer, "invoice", fields);
  await app.mockPay(another.invoiceUrl, buyer);
  assert.equal((await invoice(another.id, seller, "reject")).status, "refunded");
  assert.equal(app.counts("transfer"), 1);
  assert.equal(app.counts("check"), 1);
});

test("Wilds Pay creates authenticated Mini App invoices and releases only one payout or refund check", async t => {
  const token = "1:test-bot-token";
  const miniOrigin = "https://mini.example.test";
  const webOrigin = "https://web.example.test";
  const config = cfg();
  config.sellers[0].channels[0].tariffs[0].prices = { RUB: "2" };
  const operations = [];
  let paid = false;
  let payoutReceived = false;
  const invoiceNumbers = new Map();
  const personalWallet = async (action, order, amount, currency) => {
    operations.push(action);
    if (action === "quote") {
      assert.deepEqual([amount, currency], ["2", "RUB"]);
      return { amount: "0.02412" };
    }
    assert.equal(amount, "0.02412");
    if (action === "invoice") {
      const invoiceId = "IV" + (812 + invoiceNumbers.size);
      invoiceNumbers.set(order, invoiceId);
      return { invoice_url: "https://t.me/send?start=IVtest-wallet", invoice_id: invoiceId, amount };
    }
    if (action === "status") return { invoice_id: paid ? invoiceNumbers.get(order) : "IV900", paid: true, amount, paid_at: "2026-12-02T00:00:00Z" };
    if (action === "payout") return { url: "https://t.me/send?start=CQtest-wallet", amount };
    if (action === "payout_status") return { received: payoutReceived };
    if (action === "refund") return { url: "https://t.me/send?start=CQtest-refund", amount };
    throw new Error("Unexpected wallet operation");
  };
  const messages = [];
  const app = await launch(t, {
    local: false, mode: "production", token, config, miniOrigin, webOrigin,
    sellerIds: { rima: 222 }, personalWallet, provider: async () => assert.fail("A Wilds Pay order must not call Crypto Pay"),
    botFetch: async (url, options) => { messages.push(JSON.parse(options.body)); return Response.json({ ok: true }); },
  });
  const buyer = { origin: miniOrigin, headers: { "X-Telegram-Init-Data": miniData(token, 333) } };
  const seller = { origin: miniOrigin, headers: { "X-Telegram-Init-Data": miniData(token, 222) } };
  assert.equal((await app.json("/api/mini/view", buyer)).personalWallet, true);
  const selection = { sellerId: "rima", channelId: "daibash", tariffId: "24h", currency: "RUB", amount: "2" };
  const draft = await app.json("/api/mini/selection", { ...buyer, data: selection });
  const miniOrder = "/api/mini/orders/" + draft.id;
  const post = { source: "telegram", materialUrl: "https://t.me/telegram/83" };
  await app.json(miniOrder + "/invoice", { ...seller, data: post, status: 404 });
  await app.json(miniOrder + "/invoice", { origin: miniOrigin, data: post, status: 401 });
  const invoice = await app.json(miniOrder + "/invoice", { ...buyer, data: post });
  assert.equal(invoice.personalWallet, true);
  assert.equal(invoice.invoiceUrl, "https://t.me/send?start=IVtest-wallet");
  assert.equal((await app.json("/api/mini/view", buyer)).orders[0].invoiceUrl, invoice.invoiceUrl);
  assert.ok((await app.json("/api/mini/view", seller)).orders.every(order => !order.invoiceUrl));
  assert.equal((await app.json(miniOrder + "/refresh", { ...buyer, data: {} })).status, "awaiting_payment");
  paid = true;
  assert.equal((await app.json(miniOrder + "/refresh", { ...buyer, data: {} })).status, "paid");
  await app.json(miniOrder + "/accept", { ...seller, data: {} });
  const channel = config.sellers[0].channels[0].telegram;
  await app.json(miniOrder + "/publish", { ...seller, data: { postUrl: "https://t.me/" + channel + "/42" } });
  await app.json(miniOrder + "/claim-check", { ...seller, data: {}, status: 404 });
  await Promise.all(Array.from({ length: 4 }, () => app.json(miniOrder + "/confirm", { ...buyer, data: {} })));
  assert.equal(operations.filter(action => action === "payout").length, 1);
  await app.json(miniOrder + "/claim-check", { ...buyer, data: {}, status: 404 });
  assert.deepEqual(await app.json(miniOrder + "/claim-check", { ...seller, data: {} }), { url: "https://t.me/send?start=CQtest-wallet" });
  async function listedOrder(account) {
    return (await app.json("/api/mini/view", account)).orders.find(order => order.id === draft.id);
  }
  await app.pollPayoutChecks();
  assert.equal((await listedOrder(seller)).hasCheck, true);
  assert.equal((await listedOrder(seller)).checkReceived, undefined);
  payoutReceived = true;
  app.db.prepare("UPDATE wildsen_orders SET payout_check_probe_at=0 WHERE id=?").run(draft.id);
  await app.pollPayoutChecks();
  assert.equal((await listedOrder(seller)).checkReceived, true);
  assert.equal((await listedOrder(seller)).hasCheck, undefined);
  const buyerOrder = await listedOrder(buyer);
  assert.equal(buyerOrder.status, "completed");
  assert.equal(buyerOrder.checkReceived, undefined);
  assert.equal(buyerOrder.hasCheck, undefined);
  await app.json(miniOrder + "/claim-check", { ...seller, data: {}, status: 404 });
  const refunded = await app.json("/api/mini/selection", { ...buyer, data: selection });
  const refundOrder = "/api/mini/orders/" + refunded.id;
  await app.json(refundOrder + "/invoice", { ...buyer, data: post });
  assert.equal((await app.json(refundOrder + "/refresh", { ...buyer, data: {} })).status, "paid");
  assert.equal((await app.json(refundOrder + "/reject", { ...seller, data: {} })).status, "refunded");
  assert.equal(operations.filter(action => action === "refund").length, 1);
  await app.json(refundOrder + "/claim-check", { ...seller, data: {}, status: 404 });
  assert.deepEqual(await app.json(refundOrder + "/claim-check", { ...buyer, data: {} }), { url: "https://t.me/send?start=CQtest-refund" });
  await app.flushOrderNotifications();
  assert.ok(messages.every(message => !/IVtest-wallet|CQtest-wallet|CQtest-refund/.test(JSON.stringify(message))));
});
