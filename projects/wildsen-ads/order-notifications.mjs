const messages = {
  invoice_created: ["buyer_id", "Счёт готов. Оплатите заказ в USDT."],
  invoice_paid: ["seller_telegram_id", "Новый оплаченный заказ"],
  free_order_submitted: ["seller_telegram_id", "Новый бесплатный заказ"],
  seller_accepted: ["buyer_id", "Продавец принял заказ"],
  seller_rejected: ["buyer_id", "Продавец отклонил заказ"],
  refund_check_created: ["buyer_id", "Возврат готов. Откройте заказ, чтобы получить USDT."],
  seller_published: ["buyer_id", "Реклама опубликована. Проверьте публикацию и подтвердите выполнение в заказе."],
  payout_check_created: ["seller_telegram_id", "Покупатель подтвердил выполнение. Выплата готова."],
  free_order_confirmed: ["seller_telegram_id", "Покупатель подтвердил выполнение бесплатного заказа."],
};

const openOrderLabel = "Открыть заказ";
const payLabel = "Оплатить в CryptoBot";

export function orderNotifications({ db, token, botUsername, appName, fetcher = fetch }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wildsen_order_notifications (
      order_id TEXT NOT NULL, kind TEXT NOT NULL, chat_id INTEGER NOT NULL,
      body TEXT NOT NULL, keyboard TEXT NOT NULL, next_attempt INTEGER NOT NULL,
      delivered_at INTEGER, PRIMARY KEY (order_id, kind)
    );
    CREATE INDEX IF NOT EXISTS wildsen_order_notifications_pending
      ON wildsen_order_notifications(next_attempt) WHERE delivered_at IS NULL;
  `);
  const add = db.prepare("INSERT OR IGNORE INTO wildsen_order_notifications VALUES (?, ?, ?, ?, ?, 0, NULL)");
  const due = db.prepare(`SELECT order_id, kind FROM wildsen_order_notifications
    WHERE delivered_at IS NULL AND next_attempt <= ? ORDER BY next_attempt, rowid LIMIT 10`);
  const claim = db.prepare(`UPDATE wildsen_order_notifications SET next_attempt=?
    WHERE order_id=? AND kind=? AND delivered_at IS NULL AND next_attempt<=? RETURNING *`);
  const delivered = db.prepare("UPDATE wildsen_order_notifications SET delivered_at=? WHERE order_id=? AND kind=?");
  const defer = db.prepare("UPDATE wildsen_order_notifications SET next_attempt=? WHERE order_id=? AND kind=?");
  const appUrl = "https://t.me/" + botUsername + (appName ? "/" + appName : "") + "?startapp=order_";
  const endpoint = "https://api.telegram.org/bot" + token + "/sendMessage";

  function enqueue(order, kind, fields) {
    const message = messages[kind];
    if (!message) return;
    const [recipient, title] = message;
    const keyboard = [[{ text: openOrderLabel, url: appUrl + order.id }]];
    if (kind === "invoice_created") {
      const invoiceUrl = fields.mini_invoice_url ?? fields.invoice_url;
      if (!invoiceUrl) return;
      if (!order.wallet_amount) keyboard.push([{ text: payLabel, url: invoiceUrl }]);
    }
    const body = [title, order.channel_name + " · " + order.tariff_name, order.amount + " " + order.currency].join("\n");
    add.run(order.id, kind, fields[recipient] ?? order[recipient], body, JSON.stringify(keyboard));
  }

  let payableOrder;

  async function flush() {
    for (const item of due.all(Date.now())) {
      const now = Date.now();
      const row = claim.get(now + 60000, item.order_id, item.kind, now);
      if (!row) continue;
      if (row.kind === "invoice_created") {
        payableOrder ??= db.prepare(`SELECT 1 FROM wildsen_orders
          WHERE id=? AND status='awaiting_payment' AND archived_at IS NULL
          AND (invoice_expires_at IS NULL OR julianday(invoice_expires_at) > julianday('now'))`);
        if (!payableOrder.get(row.order_id)) {
          delivered.run(now, row.order_id, row.kind);
          continue;
        }
      }
      try {
        const keyboard = JSON.parse(row.keyboard);
        const message = messages[row.kind];
        let body = row.body;
        if (message) {
          // Localize notifications that were queued before the translation.
          const [, ...details] = body.split("\n");
          body = [message[1], ...details].join("\n");
          keyboard[0][0].text = openOrderLabel;
          if (row.kind === "invoice_created" && keyboard[1]?.[0]) keyboard[1][0].text = payLabel;
        }
        if (row.kind === "payout_check_created" || row.kind === "refund_check_created") keyboard.splice(1);
        const response = await fetcher(endpoint, {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: row.chat_id, text: body,
            reply_markup: { inline_keyboard: keyboard },
            link_preview_options: { is_disabled: true } }),
        });
        const result = await response.json();
        if (response.ok && result.ok === true) {
          delivered.run(Date.now(), row.order_id, row.kind);
        } else {
          const wait = Number(result.parameters?.retry_after);
          if (response.status === 429 && Number.isFinite(wait) && wait > 0) {
            const next = Date.now() + wait * 1000;
            defer.run(next, row.order_id, row.kind);
            return;
          }
          if ([400, 403].includes(response.status)) {
            defer.run(Date.now() + 300000, row.order_id, row.kind);
          }
        }
      } catch {
        // Leave the durable claim to expire so the worker can retry.
      }
    }
  }

  return { enqueue, flush };
}
