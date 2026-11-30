"""Owner and group administrator API for the Tail Bot Mini App."""

import hmac
import json
import re
import sqlite3
import time
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl


class ReportAccessError(Exception):
    pass


def telegram_user(raw, token, now):
    try:
        pairs = parse_qsl(raw, strict_parsing=True, keep_blank_values=True, max_num_fields=32)
        fields = dict(pairs)
        if len(fields) != len(pairs):
            return None
        supplied = fields.pop("hash")
        if not re.fullmatch(r"[0-9a-f]{64}", supplied):
            return None
        message = "\n".join(f"{key}={value}" for key, value in sorted(fields.items())).encode()
        key = hmac.digest(b"WebAppData", token.encode(), "sha256")
        if not hmac.compare_digest(supplied, hmac.digest(key, message, "sha256").hex()):
            return None
        if not -30 <= now - int(fields["auth_date"]) <= 900:
            return None
        user_id = json.loads(fields["user"])["id"]
        return user_id if type(user_id) is int and 0 < user_id < 2**52 else None
    except (ValueError, TypeError, KeyError):
        return None


def dashboard(db, api, user_id, owner_id, group_id, telegram_error):
    is_owner = bool(owner_id and user_id == owner_id)
    chats = []
    if owner_id:
        if is_owner:
            chats = db.execute("SELECT chat, title, username FROM managed_chats ORDER BY title, chat").fetchall()
        report_chats = db.execute(
            "SELECT DISTINCT r.chat FROM reports r JOIN managed_chats m ON m.chat = r.chat"
        ).fetchall()
    else:
        report_chats = db.execute(
            "SELECT DISTINCT chat FROM reports WHERE ? IS NULL OR chat = ?", (group_id, group_id)
        ).fetchall()
    allowed = {}
    for (chat_id,) in report_chats:
        try:
            member = api("getChatMember", chat_id=chat_id, user_id=user_id)
        except telegram_error:
            continue
        if member["status"] in {"creator", "administrator"}:
            allowed[chat_id] = member
    reports = []
    archive = []
    if allowed:
        placeholders = ",".join("?" for _ in allowed)
        for destination, condition, order in (
            (reports, "d.report_id IS NULL", "r.id"),
            (archive, "d.report_id IS NOT NULL", "d.decided_at"),
        ):
            for row in db.execute(
                f"SELECT r.id, r.chat, r.title, r.message, r.target_name, r.reason, "
                f"d.action, d.decided_at, d.mute_minutes FROM reports r "
                f"LEFT JOIN report_decisions d ON d.report_id = r.id "
                f"WHERE r.chat IN ({placeholders}) AND {condition} ORDER BY {order} DESC, r.id DESC",
                tuple(allowed),
            ):
                report_id, chat, title, message, name, reason, action, date, minutes = row
                private_id = re.fullmatch(r"-100(\d+)", str(chat))
                member = allowed[chat]
                creator = member["status"] == "creator"
                destination.append({
                    "id": report_id, "title": title, "target": name, "reason": reason,
                    "link": f"https://t.me/c/{private_id[1]}/{message}" if private_id else None,
                    "decision": action, "decidedAt": date, "muteMinutes": minutes,
                    "canMute": bool(private_id and (creator or member.get("can_restrict_members"))),
                    "canBan": creator or bool(member.get("can_restrict_members")),
                    "canDelete": creator or bool(member.get("can_delete_messages")),
                })
    tails = db.execute(
        """SELECT t.chat, COALESCE(m.title, CAST(t.chat AS TEXT)), t.length, t.day
           FROM tails t LEFT JOIN managed_chats m ON m.chat = t.chat
           WHERE t.user = ?
             AND ((? AND m.chat IS NOT NULL) OR (NOT ? AND (? IS NULL OR t.chat = ?)))
           ORDER BY t.length DESC, t.chat""",
        (user_id, bool(owner_id), bool(owner_id), group_id, group_id),
    ).fetchall()
    return {
        "isOwner": is_owner,
        "chats": [{"id": str(chat), "title": title, "username": username}
                  for chat, title, username in chats],
        "reports": reports,
        "archive": archive,
        "tails": [{"id": str(chat), "title": title, "length": length, "day": day}
                  for chat, title, length, day in tails],
    }


def decide_report(db, api, user_id, owner_id, group_id, body):
    report_id = body.get("reportId")
    decision = body.get("decision")
    if (type(report_id) is not int or not 0 < report_id < 2**63
            or decision not in ("accept", "reject", "mute", "ban", "delete")):
        raise ValueError("Выбери действие для репорта.")
    minutes = body.get("minutes") if decision == "mute" else None
    if decision == "mute" and (type(minutes) is not int or not 1 <= minutes <= 525600):
        raise ValueError("Укажи длительность мута от 1 до 525600 минут.")
    row = db.execute("SELECT chat, target, message FROM reports WHERE id = ?", (report_id,)).fetchone()
    if row is None:
        raise ReportAccessError
    chat, target, message = row
    if owner_id:
        if not db.execute("SELECT 1 FROM managed_chats WHERE chat = ?", (chat,)).fetchone():
            raise ReportAccessError
    elif group_id is not None and chat != group_id:
        raise ReportAccessError
    member = api("getChatMember", chat_id=chat, user_id=user_id)
    role = member.get("status")
    required = {"mute": "can_restrict_members", "ban": "can_restrict_members", "delete": "can_delete_messages"}
    if role != "creator" and (role != "administrator" or (
            decision in required and not member.get(required[decision])
    )):
        raise ReportAccessError
    with db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM report_decisions WHERE report_id = ?", (report_id,)).fetchone():
            return
        if decision in ("mute", "ban") and target == user_id:
            raise ValueError("Нельзя применить это действие к себе.")
        if decision == "mute":
            api("restrictChatMember", chat_id=chat, user_id=target,
                permissions={"can_send_messages": False, "can_send_audios": False,
                             "can_send_documents": False, "can_send_photos": False,
                             "can_send_videos": False, "can_send_video_notes": False,
                             "can_send_voice_notes": False, "can_send_polls": False,
                             "can_send_other_messages": False, "can_add_web_page_previews": False},
                use_independent_chat_permissions=True, until_date=int(time.time()) + 60 * minutes)
        elif decision == "ban":
            api("banChatMember", chat_id=chat, user_id=target)
        elif decision == "delete":
            api("deleteMessage", chat_id=chat, message_id=message)
        db.execute("INSERT INTO report_decisions VALUES (?, ?, ?, ?, ?)",
                   (report_id, decision, int(time.time()), user_id, minutes))


def make_server(port, origin, db_path, token, owner_id, group_id, api, add_group, telegram_error):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def respond(self, status, body=None):
            raw = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Vary", "Origin")
            if self.headers.get("Origin") == origin:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
            if raw:
                self.wfile.write(raw)

        def do_OPTIONS(self):
            self.respond(204 if self.headers.get("Origin") == origin and self.path == "/tail-api" else 403)

        def do_POST(self):
            if self.path != "/tail-api" or self.headers.get("Origin") != origin:
                self.respond(403, {"error": "Недопустимый адрес запроса."})
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 16384 or self.headers.get_content_type() != "application/json":
                    raise ValueError
                self.connection.settimeout(10)
                body = json.loads(self.rfile.read(size))
                if not isinstance(body, dict) or not isinstance(body.get("initData"), str):
                    raise ValueError
            except (ValueError, OSError):
                self.respond(400, {"error": "Некорректный запрос."})
                return
            user_id = telegram_user(body["initData"], token, time.time())
            if user_id is None:
                self.respond(401, {"error": "Сессия Telegram недействительна или истекла. Открой Mini App заново."})
                return
            action = body.get("action")
            if action == "add" and (not owner_id or user_id != owner_id):
                self.respond(403, {"error": "Добавлять группы может только владелец бота."})
                return
            try:
                with closing(sqlite3.connect(db_path)) as db:
                    if action == "add":
                        reference = body.get("chat")
                        if not isinstance(reference, str) or len(reference) > 65:
                            raise ValueError("Укажи @username или ID группы.")
                        add_group(db, reference.strip())
                        self.respond(200, {"added": True})
                    elif action == "dashboard":
                        self.respond(200, dashboard(db, api, user_id, owner_id, group_id, telegram_error))
                    elif action == "report_decision":
                        decide_report(db, api, user_id, owner_id, group_id, body)
                        self.respond(200, {"saved": True})
                    else:
                        raise ValueError("Неизвестное действие.")
            except ReportAccessError:
                self.respond(403, {"error": "У тебя нет прав на это действие в группе."})
            except ValueError as error:
                self.respond(400, {"error": str(error)})
            except telegram_error as error:
                status = 400 if error.code in {400, 403} else 502
                message = ("Telegram не выполнил действие. Проверь права бота и доступность сообщения или участника."
                           if action == "report_decision" else
                           "Telegram не подтвердил группу. Проверь ID и что бот добавлен.")
                self.respond(status, {"error": message})
            except sqlite3.Error:
                self.respond(503, {"error": "Хранилище временно недоступно."})

    return ThreadingHTTPServer(("127.0.0.1", port), Handler)
