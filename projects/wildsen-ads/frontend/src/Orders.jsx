import { useState } from "react";
import { Action, amount, ExternalLink, Field, Form, Section } from "./ui.jsx";
import { MaterialDetails, MaterialForm } from "./PostMaterial.jsx";
import { runtimeUrl } from "./entry.mjs";

const statuses = {
  draft: "Заказ сохранён",
  invoice_review: "Счёт проверяется",
  awaiting_payment: "Ожидает оплаты",
  expired: "Срок оплаты истёк",
  paid: "Оплачено · ожидает решения продавца",
  submitted: "Заказ отправлен · ожидает решения продавца",
  rejected: "Продавец отклонил заказ",
  accepted: "Продавец принял заказ · ожидает публикации",
  refund_pending: "Отклонено · возврат в обработке",
  refunded: "Полная сумма возвращена",
  published: "Публикация готова · ожидает подтверждения покупателя",
  payout_review: "Выполнение подтверждено · выплата проверяется",
  payout_retry: "Выполнение подтверждено · выплату можно повторить",
  completed: "Выполнение подтверждено",
};

function Annotation({ order, className }) {
  const tariff = order.tariff + (order.addon ? " + " + order.addon : "");
  return <p className={className}>{[order.seller, order.channel, tariff, amount(order.amount, order.currency)].join(" · ")}</p>;
}

function Status({ order }) {
  let label = statuses[order.status] ?? order.status;
  if (order.role === "buyer" && ["payout_review", "payout_retry"].includes(order.status)) label = statuses.completed;
  if (order.role === "seller" && order.status === "completed") {
    if (order.checkReceived) label += " · чек получен";
    else if (order.hasCheck) label += " · чек готов";
  }
  return <p className="status">{label}</p>;
}

function BuyerActions({ order, onCheckout, onOrderAction, mini, local }) {
  const { status, invoiceUrl } = order;
  const needsRefresh = ["invoice_review", "awaiting_payment", "expired"].includes(status);
  const canConfirm = ["published", "payout_retry"].includes(status);
  if (status !== "draft" && !invoiceUrl && !needsRefresh && !canConfirm && !order.hasCheck) return null;
  return (
    <div className="actions">
      {status === "draft" && <Action className="primary" onAction={() => onCheckout(order)}>
        {order.materialAttached ? (mini ? "Оформить заказ" : "К оформлению") : "Добавить пост"}
      </Action>}
      {invoiceUrl && <a className="button primary" href={local && mini ? runtimeUrl(invoiceUrl + "?return=mini") : invoiceUrl}
        onClick={mini && !local ? openCryptoBot : undefined}>
        {local ? "Открыть тестовый счёт" : "Оплатить в CryptoBot"}
      </a>}
      {order.hasCheck && <Action className="primary" onAction={() => onOrderAction(order, "claim-check")}>Получить возврат в CryptoBot</Action>}
      {needsRefresh && <Action onAction={() => onOrderAction(order, "refresh")}>Проверить оплату</Action>}
      {canConfirm && (
        <Action className="primary" onAction={() => onOrderAction(order, "confirm")}>
          {status === "published" ? "Подтвердить выполнение" : "Повторить выплату"}
        </Action>
      )}
    </div>
  );
}

function openCryptoBot(event) {
  const app = window.Telegram?.WebApp;
  if (!app?.initData || !app.openTelegramLink || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  app.openTelegramLink(event.currentTarget.href);
}

function SellerActions({ order, mini, onOrderAction }) {
  function reject() {
    const question = order.amount === "0" ? "Отклонить бесплатный заказ?" : order.personalWallet
      ? "Отклонить заказ и создать чек на возврат покупателю?" : "Отклонить заказ и вернуть покупателю всю уплаченную сумму?";
    const app = mini && window.Telegram?.WebApp;
    if (app?.initData && app.isVersionAtLeast?.("6.2") && app.showConfirm) {
      return new Promise((resolve, rejectAction) => {
        app.showConfirm(question, confirmed => {
          if (!confirmed) return resolve();
          onOrderAction(order, "reject").then(resolve, rejectAction);
        });
      });
    }
    if (window.confirm(question)) return onOrderAction(order, "reject");
  }
  if (["paid", "submitted"].includes(order.status)) {
    return (
      <div className="actions">
        <Action className="primary" onAction={() => onOrderAction(order, "accept")}>Принять</Action>
        <Action onAction={reject}>{order.amount === "0" ? "Отклонить" : order.personalWallet ? "Отклонить и запросить возврат" : "Отклонить и вернуть USDT"}</Action>
      </div>
    );
  }
  if (order.status === "accepted") {
    return (
      <Form className="stack" submitLabel="Сохранить публикацию" onAction={fields => onOrderAction(order, "publish", fields)}>
        <Field label="Ссылка на публикацию"><input name="postUrl" type="url" required placeholder="https://t.me/channel/123" /></Field>
      </Form>
    );
  }
  if (!order.hasCheck) return null;
  return (
    <div className="actions">
      <Action className="primary" onAction={() => onOrderAction(order, "claim-check")}>Получить USDT в CryptoBot</Action>
    </div>
  );
}

function OrderCard({ order, mini, local, onCheckout, onOrderAction, onMaterial }) {
  const showMaterial = !mini && (order.role === "seller" || order.status !== "draft");
  const expires = order.invoiceExpiresAt ? new Date(order.invoiceExpiresAt) : null;
  return (
    <article className="card">
      <h3>{order.channel} · {order.tariff}</h3>
      <Annotation order={order} className="muted" />
      <Status order={order} />
      {order.date && <p>Желаемая дата · {order.date}</p>}
      {order.paidAmount && <p>Оплачено {amount(order.paidAmount, "USDT")}</p>}
      {(order.channelInviteUrl || order.postUrl) && (
        <div className="order-links">
          {order.channelInviteUrl && <ExternalLink href={order.channelInviteUrl}>Приглашение в закрытый канал</ExternalLink>}
          {order.postUrl && <ExternalLink href={order.postUrl}>Открыть публикацию</ExternalLink>}
        </div>
      )}
      {showMaterial && <MaterialDetails order={order} material={order} />}
      {mini && order.status !== "draft" && order.materialAttached && <div className="actions">
        <Action onAction={() => onMaterial(order)}>Посмотреть пост</Action>
      </div>}
      {expires && Number.isFinite(expires.getTime()) && <p className="muted">Срок действия счёта · {expires.toLocaleString("ru-RU")}</p>}
      {order.role === "buyer"
        ? <BuyerActions {...{ order, onCheckout, onOrderAction, mini, local }} />
        : <SellerActions {...{ order, mini, onOrderAction }} />}
    </article>
  );
}

export function Orders({ orders, canSell, initialRole, mini, local, reload, onCheckout, onOrderAction, onMaterial }) {
  const [role, setRole] = useState(initialRole ?? (canSell ? "seller" : "buyer"));
  const visible = orders.filter(order => order.role === role);
  return (
    <Section id="orders" title={role === "seller" ? "Заказы продавца" : "Заказы"} controls={<Action onAction={reload}>Обновить статусы</Action>}>
      {canSell && !initialRole && (
        <div className="actions order-switch" aria-label="Раздел заказов">
          <button type="button" aria-pressed={role === "seller"} onClick={() => setRole("seller")}>Продажи</button>
          <button type="button" aria-pressed={role === "buyer"} onClick={() => setRole("buyer")}>Покупки</button>
        </div>
      )}
      {visible.length
        ? visible.map(order => <OrderCard key={order.id} {...{ order, mini, local, onCheckout, onOrderAction, onMaterial }} />)
        : <p className="muted">{role === "seller" ? "Здесь появятся входящие заказы." : "Заказов пока нет."}</p>}
    </Section>
  );
}

function QuoteLine({ quote }) {
  return <p className="price">{quote.estimated ? "Примерно к оплате" : "К оплате"} · {amount(quote.amount, "USDT")}</p>;
}

export function Checkout({ order, material, quote, mini, reload, loadPhoto, onSubmit }) {
  return (
    <Section title={mini ? "Рекламный пост" : "Оформление заказа"} controls={<Action onAction={reload}>Назад к витрине</Action>}>
      <MaterialForm {...{ order, material, mini, loadPhoto, onSubmit }}>
        <Annotation order={order} />
        {order.amount === "0" && <p className="muted">Бесплатное размещение</p>}
        {quote && order.amount !== "0" && <><QuoteLine quote={quote} /><p className="muted">{quote.estimated
          ? (quote.personalWallet ? "Сумма в USDT уточняется при создании счёта." : "CryptoBot покажет точную сумму в USDT перед подтверждением. Она зависит от курса на момент оплаты.")
          : "Оплата в USDT через CryptoBot."}</p></>}
      </MaterialForm>
    </Section>
  );
}

export function OrderMaterial({ order, material, reload, loadPhoto }) {
  return (
    <Section title="Рекламный пост" controls={<Action onAction={reload}>Назад к заказам</Action>}>
      <div className="card stack">
        <Annotation order={order} className="muted" />
        <MaterialDetails {...{ order, material, loadPhoto }} />
      </div>
    </Section>
  );
}

export function OrderPayment({ order, local, reload, onOrderAction }) {
  return (
    <Section title="Оплата заказа" controls={<Action onAction={reload}>Назад к заказам</Action>}>
      <div className="card stack">
        <Annotation order={order} />
        <Status order={order} />
        {order.status === "awaiting_payment" && <p className="muted">
          {local ? "Тестовый счёт для проверки сценария оплаты." : order.invoiceUrl
            ? "Откройте счёт в CryptoBot и вернитесь к заказу после оплаты."
            : "Ссылка на счёт пока недоступна. Попробуйте проверить оплату."}
        </p>}
        <BuyerActions {...{ order, local, onOrderAction }} mini />
      </div>
    </Section>
  );
}

export function Simulator({ order, quote, onPay, returnUrl }) {
  return (
    <section className="card stack">
      <Annotation order={order} />
      <Status order={order} />
      {quote && order.status === "awaiting_payment" && (
        <><QuoteLine quote={quote} /><Action className="primary" onAction={onPay}>Имитировать оплату USDT</Action></>
      )}
      {!quote && <p>{amount(order.paidAmount, "USDT")} · закреплён за тестовым продавцом</p>}
      <a href={returnUrl}>К заказам</a>
    </section>
  );
}
