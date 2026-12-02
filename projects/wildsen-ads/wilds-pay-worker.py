"""Private Wilds Pay worker. Each request uses the VPS account's Telethon session."""

import asyncio
import fcntl
import json
import os
import re
import sys
from decimal import Decimal, ROUND_UP
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from telethon import TelegramClient

STATE = Path("/var/lib/wildsen-ads/telegram-payer")
ORDER_ID = re.compile(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")
AMOUNT = re.compile(r"(?:0|[1-9][0-9]{0,6})(?:\.[0-9]{1,8})?")
INVOICE_ID = re.compile(r"IV[0-9]+")
INVOICE_LINK = re.compile(r"IV[A-Za-z0-9_-]{1,100}")
CHECK_LINK = re.compile(r"[A-Za-z0-9_-]{4,100}")


def save(path, record):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(record))
    temporary.replace(path)


def link_from(message, invoice):
    links = []
    for row in message.buttons or []:
        for button in row:
            if not button.url:
                continue
            label = button.text.strip().casefold()
            if (invoice and label != "pay") or (not invoice and not re.search(r"receive|claim", label)):
                continue
            url = urlsplit(button.url)
            if url.scheme not in {"http", "https"} or url.netloc != "t.me" or url.fragment:
                continue
            if url.path.casefold() not in {"/send", "/cryptobot"}:
                continue
            params = parse_qs(url.query)
            values = params.get("start", [])
            pattern = INVOICE_LINK if invoice else CHECK_LINK
            if (set(params) == {"start"} and len(values) == 1 and pattern.fullmatch(values[0])
                    and (invoice or not values[0].startswith("IV"))):
                links.append("https://t.me/send?start=" + values[0])
    if len(links) != 1:
        raise RuntimeError("LINK_NOT_VERIFIED")
    return links[0]


def paid_receipt(text, invoice_id, amount):
    if not INVOICE_ID.fullmatch(invoice_id) or not AMOUNT.fullmatch(amount):
        return False
    pattern = (
        r"^📥[^\n]{1,160} paid your invoice #" + re.escape(invoice_id)
        + r"\. You received \N{COIN} " + re.escape(amount)
        + r" USDT \(\$[0-9]+(?:\.[0-9]+)?\)\.$"
    )
    return re.fullmatch(pattern, text.strip()) is not None


async def find_payment(client, bot, record):
    async for message in client.iter_messages(bot, min_id=record["confirmation_message_id"], limit=300):
        if not message.out and message.sender_id == bot.id and paid_receipt(
            message.raw_text, record["invoice_id"], record["amount"]
        ):
            return {"receipt_message_id": message.id, "paid_at": message.date.isoformat()}
    return None


async def create_link(client, bot, account, record, path, invoice):
    kind = "invoice" if invoice else "check"
    amount = record["amount"]
    results = await client.inline_query(bot, amount + " USDT", entity="me")
    prefix = re.compile(r"^Create " + kind + r"\s+·\s+" + re.escape(amount) + r" USDT(?:\s|$)", re.I)
    matches = [result for result in results if prefix.match(result.title or "")]
    if len(matches) != 1:
        raise RuntimeError(kind.upper() + "_UNAVAILABLE")
    record[kind + "_stage"] = "sending"
    save(path, record)

    message = await matches[0].click()
    if not message or message.via_bot_id != bot.id or message.peer_id.user_id != account.id:
        raise RuntimeError("UNEXPECTED_SAVED_MESSAGE")
    record[kind + "_message_id"] = message.id
    save(path, record)

    await finish_link(client, bot, account, record, path, invoice)


async def finish_link(client, bot, account, record, path, invoice):
    kind = "invoice" if invoice else "check"
    message_id = record.get(kind + "_message_id")
    if not message_id:
        raise RuntimeError(kind.upper() + "_RECONCILIATION_REQUIRED")
    message = await client.get_messages("me", ids=message_id)
    amount = re.escape(record["amount"])
    if (not message or message.via_bot_id != bot.id or message.peer_id.user_id != account.id
            or not re.search(r"(?<![\d.])" + amount + r" USDT\b", message.raw_text)):
        raise RuntimeError("UNEXPECTED_SAVED_MESSAGE")
    record[kind + "_url"] = link_from(message, invoice)
    record[kind + "_stage"] = "issued"
    save(path, record)


async def payout_check_received(client, bot, account, record):
    if (record.get("release_kind") != "payout" or record.get("check_stage") != "issued"
            or not record.get("check_message_id")):
        return False
    message = await client.get_messages("me", ids=record["check_message_id"])
    if (not message or message.via_bot_id != bot.id
            or getattr(message.peer_id, "user_id", None) != account.id
            or not message.edit_date):
        return False
    amount = record["amount"]
    if not re.search(r"(?<![\d.])" + re.escape(amount) + r" USDT\b", message.raw_text):
        return False
    for row in message.buttons or []:
        for button in row:
            if button.text.strip() != "✅ Received: " + amount + " USDT":
                continue
            url = urlsplit(button.url or "")
            if (url.scheme == "https" and url.netloc == "t.me"
                    and url.path.casefold() in {"/send", "/cryptobot"}):
                return True
    return False


async def resolve_invoice(client, bot, record, path):
    if record.get("invoice_id"):
        return
    ref = parse_qs(urlsplit(record["invoice_url"]).query)["start"][0]
    command = await client.send_message(bot, "/start " + ref)
    for _ in range(12):
        for message in await client.get_messages(bot, limit=8, min_id=command.id):
            if message.out or message.sender_id != bot.id:
                continue
            match = re.search(r"Confirmation #(IV[0-9]+)\b", message.raw_text)
            expected = r"^You pay: " + re.escape(record["amount"]) + r" USDT(?:\s|\.)"
            if match and re.search(expected, message.raw_text, re.M):
                record.update(invoice_id=match[1], confirmation_message_id=message.id)
                save(path, record)
                return
        await asyncio.sleep(.5)
    raise RuntimeError("INVOICE_NUMBER_NOT_VERIFIED")


async def quote_wallet(client, bot, currency, value):
    if currency not in {"RUB", "UAH", "USDT"} or not AMOUNT.fullmatch(value) or Decimal(value) <= 0:
        raise RuntimeError("INVALID_QUOTE")
    value = format(Decimal(value).normalize(), "f")

    async def usd(amount, currency):
        results = await client.inline_query(bot, amount + " " + currency, entity="me")
        prefix = re.escape(amount + " " + currency + " equals to ")
        values = [
            match[1]
            for result in results
            if (match := re.fullmatch(prefix + r"([0-9]+(?:\.[0-9]+)?) USD", (result.description or "").strip()))
        ]
        if len(values) != 1 or Decimal(values[0]) <= 0:
            raise RuntimeError("QUOTE_NOT_VERIFIED")
        return Decimal(values[0])

    if currency == "USDT":
        amount = value
        dollars = await usd(value, currency)
    else:
        dollars = await usd(value, currency)
        rate = await usd("1", "USDT")
        amount = format((dollars / rate).quantize(Decimal("0.00001"), rounding=ROUND_UP).normalize(), "f")
    if dollars <= Decimal("0.02") or Decimal(amount) <= Decimal("0.02"):
        raise RuntimeError("AMOUNT_BELOW_CHECK_MINIMUM")
    return {"amount": amount}


async def process(request):
    action = request.get("action")
    order = request.get("order", "")
    amount = request.get("amount", "")
    if action not in {"quote", "invoice", "status", "payout", "refund", "payout_status"} or not ORDER_ID.fullmatch(order):
        raise RuntimeError("INVALID_REQUEST")
    if action != "quote" and (not AMOUNT.fullmatch(amount) or Decimal(amount) <= Decimal("0.02")):
        raise RuntimeError("AMOUNT_BELOW_CHECK_MINIMUM")

    orders = STATE / "web-orders"
    orders.mkdir(mode=0o700, exist_ok=True)
    path = orders / (order + ".json")
    record = json.loads(path.read_text()) if path.exists() else {"amount": amount}
    if action != "quote" and Decimal(record["amount"]) != Decimal(amount):
        raise RuntimeError("AMOUNT_CHANGED")
    if action in {"status", "payout", "refund"} and record.get("invoice_stage") != "issued":
        raise RuntimeError("INVOICE_NOT_ISSUED")

    credentials = json.loads((STATE / "api.json").read_text())
    client = TelegramClient(str(STATE / "payer.session"), **credentials,
                            receive_updates=False, request_retries=0)
    await client.connect()
    try:
        account = await client.get_me()
        bot = await client.get_entity("send")
        alias = await client.get_entity("CryptoBot")
        if (not account or (account.username or "").casefold() != "wilds_pay"
                or not bot.bot or bot.id != alias.id):
            raise RuntimeError("UNEXPECTED_PROVIDER_ACCOUNT")
        if action == "quote":
            return await quote_wallet(client, bot, request.get("currency"), amount)
        if action == "payout_status":
            return {"received": await payout_check_received(client, bot, account, record)}
        if action == "invoice":
            if record.get("invoice_stage") == "sending":
                await finish_link(client, bot, account, record, path, True)
            elif record.get("invoice_stage") != "issued":
                await create_link(client, bot, account, record, path, True)
            await resolve_invoice(client, bot, record, path)
            return {key: record[key] for key in ("amount", "invoice_id", "invoice_url")}

        await resolve_invoice(client, bot, record, path)
        if not record.get("receipt_message_id"):
            receipt = await find_payment(client, bot, record)
            if receipt:
                record.update(receipt)
                save(path, record)
        if action == "status":
            return {"paid": bool(record.get("receipt_message_id")),
                    "invoice_id": record["invoice_id"], "amount": record["amount"],
                    "paid_at": record.get("paid_at")}

        if not record.get("receipt_message_id"):
            raise RuntimeError("PAYMENT_NOT_VERIFIED")
        if record.get("release_kind") not in (None, action):
            raise RuntimeError("FUNDS_ALREADY_RELEASED")
        if not record.get("release_kind"):
            record["release_kind"] = action
            save(path, record)
        if record.get("check_stage") == "sending":
            await finish_link(client, bot, account, record, path, False)
        elif record.get("check_stage") != "issued":
            await create_link(client, bot, account, record, path, False)
        return {"url": record["check_url"], "amount": record["amount"]}
    finally:
        await client.disconnect()


def main():
    os.umask(0o077)
    try:
        request = json.loads(sys.stdin.read(4096))
        with (STATE / "login.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            result = asyncio.run(asyncio.wait_for(process(request), timeout=25))
        print(json.dumps({"ok": True, "result": result}))
    except Exception as exc:
        code = str(exc)
        if not re.fullmatch(r"[A-Z_]{3,80}", code):
            code = "WILDS_PAY_UNAVAILABLE"
        print(json.dumps({"ok": False, "error": code}))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
