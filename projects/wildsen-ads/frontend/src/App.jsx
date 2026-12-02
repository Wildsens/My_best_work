import { useCallback, useEffect, useRef, useState } from "react";
import Catalog from "./Catalog.jsx";
import { Checkout, OrderMaterial, OrderPayment, Orders, Simulator } from "./Orders.jsx";
import { Action, actionContext, Field, Form, Section } from "./ui.jsx";
import { embeddedRoot, miniHref, runtimeUrl } from "./entry.mjs";

const mode = embeddedRoot ? "mini" : document.body.dataset.mode;
const mini = mode === "mini";
const webApp = mini ? window.Telegram?.WebApp : null;
const base = mini ? "/api/mini" : "/api/web";
const params = new URLSearchParams(location.search);
const seller = params.get("seller");
const launch = mini ? params.get("startapp") : null;
const storefrontLaunch = mini ? [params.get("tgWebAppStartParam"), launch].find(value =>
  /^store_[A-Za-z0-9_-]{32}$/.test(value ?? "")) : null;
const scopeQuery = mini && params.get("market") === "all" ? "?market=all" :
  seller ? "?seller=" + encodeURIComponent(seller)
  : launch ? "?startapp=" + encodeURIComponent(launch) : "";
const orderLaunch = mini ? [webApp?.initDataUnsafe?.start_param, params.get("tgWebAppStartParam"), launch]
  .find(value => /^order_[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value ?? ""))?.slice(6) : null;
const mockPath = mode.startsWith("mock-") ? location.pathname.slice(4) : null;
const roles = { buyer: "Покупатель", seller: "Продавец", guest: "Другой пользователь", owner: "Владелец" };
const subtitles = {
  mini: "Выберите продавца, добавьте рекламный пост и оплатите размещение через Crypto Pay.",
  web: "Выберите продавца, оформите размещение и отслеживайте заказ.",
  "mock-pay": "Локальная имитация счёта Crypto Pay",
  "mock-check": "Локальная имитация именного чека Crypto Bot",
};

function request(path, data, prefix = base, signal) {
  const headers = {};
  const multipart = data instanceof FormData;
  if (data !== undefined && !multipart) headers["Content-Type"] = "application/json";
  if (prefix === base && webApp?.initData) headers["X-Telegram-Init-Data"] = webApp.initData;
  const url = new URL(runtimeUrl(prefix + path));
  if (mini && prefix === base && storefrontLaunch) url.searchParams.set("store", storefrontLaunch);
  return fetch(url, {
    method: data === undefined ? "GET" : "POST",
    headers,
    body: multipart ? data : JSON.stringify(data),
    signal,
  });
}

async function api(path, data, prefix) {
  const response = await request(path, data, prefix);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? "Не удалось загрузить данные. Попробуйте ещё раз.");
  return result;
}
const orderUrl = (order, action) => "/orders/" + order.id + "/" + action;
async function loadPhoto(order, signal) {
  const response = await request(orderUrl(order, "material-photo"), undefined, base, signal);
  if (!response.ok) throw new Error("Фото не загрузилось.");
  return response.blob();
}
function materialFormData(fields) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value != null) data.set(name, value);
  }
  return data;
}

function Account({ view, onLocalLogin, onLogout, onUsers }) {
  const [role, setRole] = useState(() => sessionStorage.getItem("localRole") || "buyer");
  return (
    <div id="account">
      {view.local && !embeddedRoot ? (
        <div className="actions">
          <select aria-label="Тестовый аккаунт" value={role} onChange={event => setRole(event.target.value)}>
            {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <Action onAction={() => onLocalLogin(role)}>Войти локально</Action>
        </div>
      ) : !mini && (view.signedIn
        ? <Action onAction={onLogout}>Выйти</Action>
        : <a href={"/web/auth/start" + scopeQuery} className="button primary">Войти через Telegram</a>)}
      {mode === "web" && view.canViewUsers && <Action onAction={onUsers}>Пользователи</Action>}
    </div>
  );
}

function Users({ users, reload }) {
  return (
    <Section title="Пользователи" controls={<Action onAction={reload}>Назад к заказам и каталогу</Action>}>
      {users.length ? (
        <ul className="user-list">
          {users.map(user => (
            <li className="user-row" key={user.id}>
              <strong className="user-name">{user.displayName || "Имя не указано"}</strong>
              <span className="muted">{user.username ? "@" + user.username + " · " : ""}Telegram ID {user.id}</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Пользователей пока нет.</p>}
    </Section>
  );
}

function BetaGate({ view, submitted, onApply, onBack }) {
  return (
    <Section title="Заявка продавца в закрытую бету"
      controls={onBack ? <Action onAction={onBack}>К витринам</Action> : <a href={miniHref("?market=all")}>К витринам</a>}>
      {submitted ? <p className="card">{submitted}</p> : view.signedIn ?
        <Form className="card stack" submitLabel="Отправить заявку" onAction={onApply}>
          <Field label="ТГ для связи"><input name="contact" defaultValue={view.contact} maxLength={120} required /></Field>
          <Field label="Каналы и цены в них"><textarea name="channels" rows={4} maxLength={1800} required /></Field>
          <Field label="Желаемая оплата"><input name="payment" maxLength={400} required /></Field>
          <Field label="Комментарий (необязательно)"><textarea name="comment" rows={3} maxLength={700} /></Field>
        </Form> : <p className="card">Войдите, чтобы отправить заявку.</p>}
    </Section>
  );
}

export default function App() {
  const [view, setView] = useState(null);
  const [panel, setPanel] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [focusedOrderId, setFocusedOrderId] = useState(orderLaunch);
  const [notificationsAllowed, setNotificationsAllowed] = useState(Boolean(webApp?.initDataUnsafe?.user?.allows_write_to_pm));
  const inFlight = useRef(false);
  const workspace = useRef(null);
  const noticeElement = useRef(null);
  const pendingInvoice = panel?.type === "payment" && panel.order.status === "awaiting_payment" ? panel.order.id : null;
  const waitingForPublication = mini && !panel && view?.orders?.some(order =>
    order.role === "buyer" && ["paid", "accepted"].includes(order.status));

  const keepOrder = useCallback(order => {
    setView(current => ({ ...current, orders: [order, ...current.orders.filter(existing => existing.id !== order.id)] }));
  }, []);

  const reload = useCallback(async () => {
    const current = await api("/view" + scopeQuery);
    setView(current);
    // Keep the account switcher visible even when the simulated invoice belongs to another actor.
    setPanel(null);
    if (mockPath) {
      const result = await api(mockPath);
      setPanel({ type: "simulator", ...(mode === "mock-pay" ? result : { order: result }) });
    }
  }, []);

  useEffect(() => {
    webApp?.ready();
    reload().catch(cause => setNotice({ text: cause.message, problem: true }));
  }, [reload]);

  useEffect(() => {
    if (["checkout", "material", "payment"].includes(panel?.type)) workspace.current?.scrollIntoView({ block: "start" });
  }, [panel?.type]);

  useEffect(() => {
    if (notice?.problem) noticeElement.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  useEffect(() => {
    if (!pendingInvoice) return;
    let stopped = false;
    let checking = false;
    async function refreshOnReturn() {
      if (checking || document.hidden || inFlight.current) return;
      checking = true;
      try {
        const order = await api(orderUrl({ id: pendingInvoice }, "refresh"), {});
        if (!stopped) {
          keepOrder(order);
          setPanel(current => current?.type === "payment" && current.order.id === pendingInvoice ? { type: "payment", order } : current);
        }
      } catch {
        // Manual status refresh is available if the connection has not resumed.
      } finally {
        checking = false;
      }
    }
    document.addEventListener("visibilitychange", refreshOnReturn);
    webApp?.onEvent?.("activated", refreshOnReturn);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", refreshOnReturn);
      webApp?.offEvent?.("activated", refreshOnReturn);
    };
  }, [pendingInvoice, keepOrder]);

  useEffect(() => {
    if (!waitingForPublication) return;
    const controller = new AbortController();
    let checking = false;
    async function refreshOrders() {
      if (checking || document.hidden || inFlight.current) return;
      checking = true;
      try {
        const response = await request("/view" + scopeQuery, undefined, base, controller.signal);
        if (!response.ok) return;
        const current = await response.json();
        if (!controller.signal.aborted && !inFlight.current) setView(current);
      } catch {
        // The order list can still be refreshed manually.
      } finally {
        checking = false;
      }
    }
    const timer = window.setInterval(refreshOrders, 15000);
    webApp?.onEvent?.("activated", refreshOrders);
    return () => {
      window.clearInterval(timer);
      controller.abort();
      webApp?.offEvent?.("activated", refreshOrders);
    };
  }, [waitingForPublication]);

  async function run(task) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    try {
      await task();
    } catch (cause) {
      setNotice({ text: cause.message || "Попробуйте ещё раз.", problem: true });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function localLogin(role) {
    await api("/local-login", { role }, "/api/web");
    sessionStorage.setItem("localRole", role);
    await reload();
    setNotice({ text: "Тестовый аккаунт · " + roles[role] });
  }

  async function checkout(order) {
    const [material, quote] = await Promise.all([
      api(orderUrl(order, "material")),
      api(orderUrl(order, "quote")).catch(cause => {
        if (!mini) throw cause;
        return null;
      }),
    ]);
    setPanel({ type: "checkout", order, quote, material });
  }

  async function showMaterial(order) {
    const material = await api(orderUrl(order, "material"));
    setPanel({ type: "material", order, material });
  }

  async function pick(selection, storefront) {
    if (storefront.ownsStorefront || !storefront.acceptsOrders) return;
    if (!view.signedIn) {
      if (!view.local) {
        location.assign(mini ? storefront.startapp : "/web/auth/start" + scopeQuery);
      } else {
        setNotice({ text: "Выберите тестовый аккаунт покупателя и войдите." });
        document.querySelector("#account select")?.focus();
      }
      return;
    }
    const order = await api("/selection" + scopeQuery, selection);
    keepOrder(order);
    return checkout(order);
  }

  async function orderAction(order, action, fields = {}) {
    if (action === "claim-check") {
      const { url } = await api(orderUrl(order, action) + scopeQuery, {});
      if (view.local) return location.assign(runtimeUrl(url + (mini ? "?return=mini" : "")));
      if (webApp?.initData && webApp.openTelegramLink) return webApp.openTelegramLink(url);
      return location.assign(url);
    }
    const updated = await api(orderUrl(order, action), fields);
    if (panel?.type === "payment") {
      keepOrder(updated);
      setPanel({ type: "payment", order: updated });
      return;
    }
    await reload();
  }

  async function submitMaterial(order, fields, intent) {
    const save = mini && intent === "save";
    const updated = await api(orderUrl(order, save ? "material" : "invoice"), materialFormData(fields));
    if (save) {
      keepOrder(updated);
      setPanel(null);
      setNotice({ text: order.amount === "0" ? "Пост сохранён. Отправить его можно через «Оформить заказ»." :
        "Пост сохранён. Создать счёт можно через «Оформить заказ»." });
      return;
    }
    if (updated.status === "submitted") {
      keepOrder(updated);
      setPanel(null);
      setNotice({ text: "Бесплатный заказ отправлен продавцу." });
      return;
    }
    if (mini) {
      keepOrder(updated);
      setPanel({ type: "payment", order: updated });
      return;
    }
    if (updated.invoiceUrl) location.assign(updated.invoiceUrl);
    else await reload();
  }

  async function applyForBeta(fields) {
    const result = await api("/beta-application" + scopeQuery, fields);
    setPanel({ type: "applied", message: result.accepted ? "Заявка принята. Владелец свяжется с вами в Telegram." :
      "Ваша заявка уже зарегистрирована." });
  }

  let content = null;
  if (panel?.type === "checkout") content = <Checkout key={panel.order.id} {...panel} mini={mini}
    reload={reload} loadPhoto={loadPhoto} onSubmit={submitMaterial} />;
  else if (panel?.type === "material") content = <OrderMaterial {...panel} reload={reload} loadPhoto={loadPhoto} />;
  else if (panel?.type === "payment") content = <OrderPayment order={panel.order} local={view.local} reload={reload} onOrderAction={orderAction} />;
  else if (panel?.type === "users") content = <Users users={panel.users} reload={reload} />;
  else if (panel?.type === "simulator") {
    const returnUrl = params.get("return") === "mini" ? "/mini?seller=" + encodeURIComponent(panel.order.sellerId) + "#orders" : "/web";
    content = <Simulator order={panel.order} quote={panel.quote} returnUrl={returnUrl} onPay={async () => {
      await api(mockPath, {});
      location.assign(returnUrl);
    }} />;
  } else if (view?.access || ["apply", "applied"].includes(panel?.type)) {
    content = <BetaGate view={view} submitted={panel?.message} onApply={applyForBeta}
      onBack={view.access ? undefined : () => setPanel(null)} />;
  } else if (view && focusedOrderId) {
    const order = view.orders.find(item => item.id === focusedOrderId);
    const back = <Action onAction={() => setFocusedOrderId(null)}>Ко всем моим заказам</Action>;
    content = <>{back}{order ? <Orders orders={[order]} initialRole={order.role} canSell={order.role === "seller"}
      mini={mini} local={view.local} reload={reload} onCheckout={checkout} onOrderAction={orderAction} onMaterial={showMaterial} />
      : <p className="card">Заказ недоступен для этого аккаунта.</p>}</>;
  } else if (view && !mockPath) {
    const orders = view.signedIn && <Orders key={view.canSell ? "seller" : "buyer"} orders={view.orders}
      canSell={view.canSell} mini={mini} local={view.local} reload={reload}
      onCheckout={checkout} onOrderAction={orderAction} onMaterial={showMaterial} />;
    content = <>{!mini && !view.scope && orders}<Catalog view={view} mini={mini} onPick={pick} />{(mini || view.scope) && orders}</>;
  }

  return (
    <actionContext.Provider value={{ busy, run }}>
      <main>
        <header className="top">
          <div className="brand"><span className="brand-icon" aria-hidden="true">W</span> WILDSEN Ads</div>
          {view && <Account view={view} onLocalLogin={localLogin} onLogout={async () => {
            await api("/logout", {});
            setPanel(null);
            await reload();
          }} onUsers={async () => setPanel({ type: "users", users: await api("/users") })} />}
        </header>
        <div className="intro">
          <h1 id="title">{focusedOrderId ? "Заказ" : view?.scope ? view.sellers[0].name : "Реклама в Telegram"}</h1>
          {!focusedOrderId && <p id="subtitle">{mini && view?.personalWallet ? "Выберите продавца, добавьте рекламный пост и оплатите счёт Wilds Pay в USDT." : view?.scope ? "Выберите канал, срок размещения и дополнения." : subtitles[mode]}</p>}
          {view?.signedIn && !notificationsAllowed && webApp?.isVersionAtLeast?.("6.9") && webApp.requestWriteAccess &&
            <Action onAction={() => webApp.requestWriteAccess(allowed => setNotificationsAllowed(Boolean(allowed)))}>
              Включить уведомления о заказах
            </Action>}
          {view?.applicationLink && !focusedOrderId && !mockPath && <p>{mini && view.signedIn
            ? !["apply", "applied"].includes(panel?.type) && <Action onAction={() => setPanel({ type: "apply" })}>Подать заявку продавца</Action>
            : <a href={view.applicationLink}>Подать заявку продавца</a>}</p>}
        </div>
        <p id="notice" ref={noticeElement} role="status" hidden={!notice} className={notice?.problem ? "problem" : undefined}>{notice?.text}</p>
        <div id="workspace" ref={workspace}>{content}</div>
      </main>
    </actionContext.Provider>
  );
}
