"""경험 도서관 API (AWS Lambda + API Gateway HTTP API).

모든 요청은 lambda_handler 하나로 들어오고, 경로에 따라 아래 함수들로 나뉩니다.
인증은 로그인 때 받은 토큰을 `Authorization: Bearer <토큰>` 헤더로 보내는 방식입니다.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from datetime import date, datetime, timedelta, timezone

import ai
import store

KST = timezone(timedelta(hours=9))
PERIODS = (30, 50, 100)
BOOK_COLORS = ["pink", "blue", "sage", "yellow", "lavender", "peach", "teal"]
NOTE_EVERY = int(os.environ.get("NOTE_EVERY", "7"))
TOKEN_DAYS = 30
PROFILE_FIELDS = ("nickname", "age", "gender", "education", "major", "interest", "contact")


class HttpError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


# ---------------------------------------------------------------------------
# 도우미
# ---------------------------------------------------------------------------

def today():
    return datetime.now(KST).date()


def parse_date(s):
    try:
        return date.fromisoformat(s)
    except (TypeError, ValueError):
        return None


def _secret():
    key = os.environ.get("SECRET_KEY")
    if not key:
        raise HttpError(500, "서버 설정(SECRET_KEY)이 비어 있어요.")
    return key.encode()


def hash_password(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 200_000).hex()
    return f"pbkdf2${salt}${digest}"


def check_password(pw, stored):
    try:
        _, salt, _digest = stored.split("$")
    except (AttributeError, ValueError):
        return False
    return hmac.compare_digest(hash_password(pw, salt), stored)


def make_token(username):
    payload = base64.urlsafe_b64encode(json.dumps(
        {"u": username, "exp": int(time.time()) + TOKEN_DAYS * 86400}).encode()).decode().rstrip("=")
    sig = hmac.new(_secret(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def read_token(token):
    try:
        payload, sig = token.split(".")
        if not hmac.compare_digest(hmac.new(_secret(), payload.encode(), hashlib.sha256).hexdigest(), sig):
            return None
        data = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        return data["u"] if data["exp"] > time.time() else None
    except (ValueError, KeyError, TypeError):
        return None


def public_user(u):
    return {k: u.get(k) for k in ("username", *PROFILE_FIELDS, "period_days", "start_date", "book_color")}


def profile_of(u):
    return {k: u.get(k) for k in ("nickname", "age", "gender", "education", "major", "interest", "period_days")}


def progress_of(user, entries=None):
    entries = store.list_entries(user["username"]) if entries is None else entries
    written = len(entries)
    start = parse_date(user.get("start_date")) or today()
    period = user.get("period_days") or 30
    end = start + timedelta(days=period - 1)
    t = today()
    finals = [p for p in store.list_portfolios(user["username"]) if p["kind"] == "final"]
    return {
        "written": written,
        "period": period,
        "percent": min(100, round(written * 100 / period)),
        "start": start.isoformat(),
        "end": end.isoformat(),
        "remaining_days": max(0, (end - t).days),
        "wrote_today": any(e["entry_date"] == t.isoformat() for e in entries),
        "last_date": entries[-1]["entry_date"] if entries else None,
        "complete": written >= period or (t > end and written > 0),
        "final_id": finals[0]["id"] if finals else None,
        "period_over": t > end,
        "today": t.isoformat(),
    }


def reminder_of(prog):
    if prog["complete"] or prog["wrote_today"] or prog["period_over"]:
        return None
    last = parse_date(prog["last_date"])
    missed = (today() - last).days - 1 if last else (today() - parse_date(prog["start"])).days
    hour = datetime.now(KST).hour
    if missed >= 2:
        level, text = "urgent", f"벌써 {missed}일째 책장이 조용해요… 호담이가 기다리다 잠들었어요. 지금 한 줄만 써 볼까요?"
    elif missed == 1:
        level, text = "warn", "어제 일기를 건너뛰었어요. 오늘은 꼭 한 권 꺼내 봐요!"
    elif hour >= 20:
        level, text = "warn", "오늘이 가기 전에 일기 한 편 어때요? 하루를 경력으로 바꿀 시간이에요."
    else:
        level, text = "info", "오늘의 일기를 아직 쓰지 않았어요."
    return {"level": level, "text": text, "missed": max(missed, 0)}


def note_available(user, prog):
    return prog["written"] - (user.get("last_note_at") or 0) >= NOTE_EVERY and not prog["complete"]


def ok_entry_date(user, d):
    start = parse_date(user.get("start_date"))
    if d is None or start is None or not user.get("period_days"):
        return False
    end = start + timedelta(days=user["period_days"] - 1)
    return start <= d <= min(today(), end)


def need_setup(user):
    if not user.get("period_days"):
        raise HttpError(409, "먼저 기본 정보와 작성 기간을 정해 주세요.")


# ---------------------------------------------------------------------------
# 인증
# ---------------------------------------------------------------------------

def signup(body, _user):
    username = (body.get("username") or "").strip()
    password = body.get("password") or ""
    nickname = (body.get("nickname") or "").strip() or username
    if not re.fullmatch(r"[A-Za-z0-9_.-]{3,30}", username):
        raise HttpError(400, "아이디는 영문·숫자 3~30자로 만들어 주세요.")
    if len(password) < 4:
        raise HttpError(400, "비밀번호는 4자 이상이어야 해요.")
    ok = store.create_user({"username": username, "password_hash": hash_password(password), "nickname": nickname[:20],
                            "book_color": "pink", "last_note_at": 0, "created_at": datetime.now(KST).isoformat()})
    if not ok:
        raise HttpError(409, "이미 있는 아이디예요.")
    return {"token": make_token(username)}


def login(body, _user):
    username = (body.get("username") or "").strip()
    user = store.get_user(username)
    if not user or not check_password(body.get("password") or "", user.get("password_hash")):
        raise HttpError(401, "아이디 또는 비밀번호가 맞지 않아요.")
    return {"token": make_token(username)}


# ---------------------------------------------------------------------------
# 내 정보 · 진행 상황
# ---------------------------------------------------------------------------

def me(_body, user):
    out = {"user": public_user(user), "ai_enabled": ai.ai_enabled(), "interests": list(ai.FIELDS.keys()),
           "today": today().isoformat()}
    if user.get("period_days"):
        prog = progress_of(user)
        out.update(progress=prog, reminder=reminder_of(prog), note=note_available(user, prog))
    return out


def update_me(body, user):
    first_time = not user.get("period_days")
    interest = (body.get("interest") or "").strip()
    if interest == "없음":
        interest = ""
    try:
        age = int(body.get("age") or 0) or None
    except (TypeError, ValueError):
        age = None
    fields = {
        "nickname": (body.get("nickname") or user["nickname"]).strip()[:20] or user["nickname"],
        "age": age,
        "gender": (body.get("gender") or "")[:10],
        "education": (body.get("education") or "")[:20],
        "major": (body.get("major") or "").strip()[:40],
        "interest": interest[:500],
        "contact": (body.get("contact") or "").strip()[:80],
    }
    missing = [k for k, label in (("age", "나이"), ("gender", "성별"), ("education", "학력"), ("major", "전공"))
               if not fields[k]]
    if missing:
        raise HttpError(400, "필수 항목을 입력해 주세요.")
    if first_time:
        try:
            period = int(body.get("period_days") or 0)
        except (TypeError, ValueError):
            period = 0
        if period not in PERIODS:
            raise HttpError(400, "작성 기간을 30 / 50 / 100일 중에서 골라 주세요.")
        fields.update(period_days=period, start_date=today().isoformat())
    store.update_user(user["username"], fields)
    return {"ok": True}


def set_interest(body, user):
    field = (body.get("interest") or "").strip()[:30]
    if not field:
        raise HttpError(400, "분야를 골라 주세요.")
    store.update_user(user["username"], {"interest": field})
    return {"ok": True, "interest": field}


# ---------------------------------------------------------------------------
# 일기
# ---------------------------------------------------------------------------

def list_entries(_body, user):
    return {"entries": store.list_entries(user["username"])}


def get_entry(_body, user, d):
    entry = store.get_entry(user["username"], d)
    if not entry:
        raise HttpError(404, "그 날의 일기가 없어요.")
    return {"entry": entry}


def save_entry(body, user):
    need_setup(user)
    content = (body.get("content") or "").strip()
    title = (body.get("title") or "").strip()[:60]
    d = parse_date(body.get("date")) or today()
    color = body.get("color") if body.get("color") in BOOK_COLORS else "pink"
    if len(content) < 10:
        raise HttpError(400, "일기를 조금만 더 써 주세요. (10자 이상)")
    if len(content) > 5000:
        raise HttpError(400, "일기는 5,000자까지 쓸 수 있어요.")
    if not ok_entry_date(user, d):
        raise HttpError(400, "작성 기간 안의 오늘 이전 날짜에만 쓸 수 있어요.")

    existing = store.get_entry(user["username"], d.isoformat())
    analysis = ai.analyze_entry(profile_of(user), content)
    answered = [f for f in (existing or {}).get("followups", []) if f.get("a")]
    asked = {f["q"] for f in answered}
    followups = answered + [{"q": q, "a": ""} for q in analysis.get("followup_questions", []) if q not in asked]
    now = datetime.now(KST).isoformat()
    entry = {"entry_date": d.isoformat(), "title": title, "content": content, "book_color": color,
             "analysis": analysis, "followups": followups,
             "created_at": (existing or {}).get("created_at", now), "updated_at": now}
    store.put_entry(user["username"], entry)
    store.update_user(user["username"], {"book_color": color})
    prog = progress_of(user)
    return {"entry": entry, "analysis": analysis, "followups": followups, "progress": prog,
            "note": note_available(user, prog)}


def save_followups(body, user, d):
    entry = store.get_entry(user["username"], d)
    if not entry:
        raise HttpError(404, "일기를 찾을 수 없어요.")
    answers = body.get("answers") or []
    followups = entry.get("followups", [])
    for i, f in enumerate(followups):
        if i < len(answers) and isinstance(answers[i], str) and answers[i].strip():
            f["a"] = answers[i].strip()[:1000]
    analysis = ai.analyze_entry(profile_of(user), entry["content"], followups)
    analysis["followup_questions"] = []
    entry.update(followups=followups, analysis=analysis, updated_at=datetime.now(KST).isoformat())
    store.put_entry(user["username"], entry)
    return {"analysis": analysis, "followups": followups}


# ---------------------------------------------------------------------------
# 포트폴리오
# ---------------------------------------------------------------------------

def _save_portfolio(user, kind, entries):
    data = ai.generate_portfolio(profile_of(user), entries, kind)
    p = {"id": datetime.now(KST).strftime("%Y%m%d%H%M%S") + secrets.token_hex(2), "kind": kind, "data": data,
         "entry_count": len(entries), "range_start": entries[0]["entry_date"], "range_end": entries[-1]["entry_date"],
         "created_at": datetime.now(KST).isoformat()}
    store.put_portfolio(user["username"], p)
    return p


def list_portfolios(_body, user):
    need_setup(user)
    return {"portfolios": store.list_portfolios(user["username"]), "progress": progress_of(user)}


def get_portfolio(_body, user, pid):
    p = store.get_portfolio(user["username"], pid)
    if not p:
        raise HttpError(404, "포트폴리오를 찾을 수 없어요.")
    entries = [e for e in store.list_entries(user["username"]) if p["range_start"] <= e["entry_date"] <= p["range_end"]]
    return {"portfolio": p, "entries": entries, "user": public_user(user)}


def make_final(_body, user):
    need_setup(user)
    prog = progress_of(user)
    if not prog["complete"]:
        raise HttpError(400, f"작성 기간이 끝나면 만들 수 있어요. ({prog['written']}/{prog['period']}일)")
    entries = store.list_entries(user["username"])
    if not entries:
        raise HttpError(400, "일기가 한 편도 없어요.")
    return {"id": _save_portfolio(user, "final", entries)["id"]}


def find_note(_body, user):
    need_setup(user)
    prog = progress_of(user)
    if not note_available(user, prog):
        raise HttpError(400, "쪽지가 사라졌어요…")
    mids = [p for p in store.list_portfolios(user["username"]) if p["kind"] == "mid"]
    all_entries = store.list_entries(user["username"])
    entries = [e for e in all_entries if not mids or e["entry_date"] > mids[0]["range_end"]] or all_entries
    p = _save_portfolio(user, "mid", entries)
    store.update_user(user["username"], {"last_note_at": prog["written"]})
    return {"id": p["id"]}


# ---------------------------------------------------------------------------
# 관심사 매칭
# ---------------------------------------------------------------------------

def _keywords(username):
    words = set()
    for e in store.list_entries(username)[-30:]:
        a = e.get("analysis") or {}
        words.update(k.lower() for k in a.get("keywords", []))
        words.update(k.lower() for k in a.get("skills", []))
    return words


def _card(u):
    return {k: u.get(k) for k in ("username", "nickname", "major", "education", "interest")}


def match(_body, user):
    mine = _keywords(user["username"])
    my_interest = (user.get("interest") or "").strip()
    candidates = []
    users = {u["username"]: u for u in store.all_users()}
    for o in users.values():
        if o["username"] == user["username"] or not o.get("period_days"):
            continue
        theirs = _keywords(o["username"])
        common = sorted(mine & theirs)
        union = mine | theirs
        score = (len(common) / len(union) * 60) if union else 0
        oi = o.get("interest") or ""
        if my_interest and oi and my_interest == oi:
            score += 40
        elif my_interest and oi and set(my_interest.split(" / ")) & set(oi.split(" / ")):
            score += 25
        if score > 0:
            candidates.append({"user": _card(o), "score": round(min(score, 100)), "common": common[:6]})
    candidates.sort(key=lambda c: c["score"], reverse=True)

    sent = {m["to_user"]: m["status"] for m in store.sent_matches(user["username"])}
    received = []
    for m in store.received_matches(user["username"]):
        o = users.get(m["from_user"], {})
        item = {**_card(o), "username": m["from_user"], "message": m.get("message"), "status": m["status"]}
        if m["status"] == "accepted":
            item["contact"] = o.get("contact")
        received.append(item)
    accepted = [{**_card(users.get(m["to_user"], {})), "contact": users.get(m["to_user"], {}).get("contact")}
                for m in store.sent_matches(user["username"]) if m["status"] == "accepted"]
    return {"candidates": candidates[:20], "sent": sent, "received": received, "accepted": accepted,
            "has_contact": bool(user.get("contact"))}


def match_request(body, user, to_user):
    if to_user == user["username"]:
        raise HttpError(400, "자기 자신에게는 요청할 수 없어요.")
    if not store.get_user(to_user):
        raise HttpError(404, "사용자를 찾을 수 없어요.")
    store.put_match(user["username"], to_user, (body.get("message") or "").strip()[:200])
    return {"ok": True}


def match_respond(body, user, from_user):
    action = body.get("action")
    if action not in ("accepted", "declined"):
        raise HttpError(400, "잘못된 요청이에요.")
    if not store.set_match_status(user["username"], from_user, action):
        raise HttpError(404, "요청을 찾을 수 없어요.")
    return {"ok": True}


# ---------------------------------------------------------------------------
# 라우팅
# ---------------------------------------------------------------------------

DATE = r"(\d{4}-\d{2}-\d{2})"
NAME = r"([A-Za-z0-9_.-]{1,30})"
ROUTES = [
    ("GET", r"/api/health", lambda b, u: {"ok": True, "ai": ai.ai_enabled()}, False),
    ("POST", r"/api/signup", signup, False),
    ("POST", r"/api/login", login, False),
    ("GET", r"/api/me", me, True),
    ("PUT", r"/api/me", update_me, True),
    ("POST", r"/api/interest", set_interest, True),
    ("GET", r"/api/entries", list_entries, True),
    ("POST", r"/api/entries", save_entry, True),
    ("GET", rf"/api/entries/{DATE}", get_entry, True),
    ("POST", rf"/api/entries/{DATE}/followups", save_followups, True),
    ("GET", r"/api/portfolios", list_portfolios, True),
    ("POST", r"/api/portfolios/final", make_final, True),
    ("GET", r"/api/portfolios/(\w+)", get_portfolio, True),
    ("POST", r"/api/note", find_note, True),
    ("GET", r"/api/match", match, True),
    ("POST", rf"/api/match/respond/{NAME}", match_respond, True),
    ("POST", rf"/api/match/{NAME}", match_request, True),
]

CORS_HEADERS = {
    "Access-Control-Allow-Origin": os.environ.get("ALLOWED_ORIGIN", "*"),
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
}


def _resp(status, data):
    return {"statusCode": status, "headers": {"Content-Type": "application/json; charset=utf-8", **CORS_HEADERS},
            "body": json.dumps(data, ensure_ascii=False)}


def lambda_handler(event, _context=None):
    http = (event.get("requestContext") or {}).get("http") or {}
    method = http.get("method") or event.get("httpMethod") or "GET"
    path = event.get("rawPath") or event.get("path") or "/"
    if method == "OPTIONS":
        return {"statusCode": 204, "headers": CORS_HEADERS, "body": ""}
    try:
        raw = event.get("body") or ""
        if raw and event.get("isBase64Encoded"):
            raw = base64.b64decode(raw).decode()
        try:
            body = json.loads(raw) if raw else {}
        except ValueError:
            raise HttpError(400, "요청 형식이 올바르지 않아요.")
        if not isinstance(body, dict):
            body = {}

        for m, pattern, fn, auth in ROUTES:
            match_ = re.fullmatch(pattern, path)
            if m != method or not match_:
                continue
            user = None
            if auth:
                headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
                token = (headers.get("authorization") or "").removeprefix("Bearer ").strip()
                username = read_token(token) if token else None
                user = store.get_user(username) if username else None
                if not user:
                    raise HttpError(401, "로그인이 필요해요.")
            return _resp(200, fn(body, user, *match_.groups()))
        raise HttpError(404, "없는 주소예요.")
    except HttpError as exc:
        return _resp(exc.status, {"error": exc.message})
    except Exception as exc:  # 예상 못 한 오류는 로그로 남기고 500
        print("ERROR", repr(exc))
        import traceback

        traceback.print_exc()
        return _resp(500, {"error": "서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요."})
