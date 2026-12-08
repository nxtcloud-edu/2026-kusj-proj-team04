"""경험 도서관 — 일기가 경력으로???

도서관 콘셉트 일기 서비스. 실행: `python app.py` 또는 `gunicorn -w 2 -b 0.0.0.0:8000 app:app`
"""
import os
import secrets
from datetime import date, datetime, timedelta, timezone
from functools import wraps

from flask import Flask, abort, flash, jsonify, redirect, render_template, request, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

import ai
from db import close_db, dumps, get_db, init_db, loads

KST = timezone(timedelta(hours=9))
PERIODS = (30, 50, 100)
BOOK_COLORS = ["pink", "blue", "sage", "yellow", "lavender", "peach", "teal"]
NOTE_EVERY = int(os.environ.get("NOTE_EVERY", "7"))  # 일기 N편마다 책장에 쪽지가 숨는다
GENDERS = ["여성", "남성", "기타", "응답 안 함"]
EDUCATIONS = ["고등학교 졸업", "대학교 재학", "대학교 휴학", "대학교 졸업(예정)", "대학원 재학", "대학원 졸업", "기타"]
INTERESTS = list(ai.FIELDS.keys())

def _secret_key():
    """SECRET_KEY 환경 변수가 없으면 data/secret_key 파일에 한 번 만들어 재사용한다 (워커·재시작 간 세션 유지)."""
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "secret_key")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        with open(path, "w") as fh:
            fh.write(secrets.token_hex(32))
    with open(path) as fh:
        return fh.read().strip()


app = Flask(__name__)
app.config["SECRET_KEY"] = _secret_key()
app.config["JSON_AS_ASCII"] = False
app.teardown_appcontext(close_db)
# CSS/JS 캐시 무효화용 버전 (파일 수정 시각)
_static = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
ASSET_VERSION = str(int(max(os.path.getmtime(os.path.join(_static, f)) for f in ("css/style.css", "js/app.js", "js/walk.js"))))
init_db()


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


def current_user():
    uid = session.get("uid")
    if not uid:
        return None
    return get_db().execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        user = current_user()
        if user is None:
            if request.path.startswith("/api/"):
                return jsonify(error="로그인이 필요해요."), 401
            return redirect(url_for("index"))
        if not user["period_days"] and request.endpoint not in ("setup", "logout"):
            return redirect(url_for("setup"))
        return view(user, *args, **kwargs)

    return wrapper


def profile_of(user):
    return {k: user[k] for k in ("nickname", "age", "gender", "education", "major", "interest", "period_days")}


def entry_dict(row):
    d = dict(row)
    d["analysis"] = loads(row["analysis"], {})
    d["followups"] = loads(row["followups"], [])
    return d


def user_entries(user_id, after=None):
    sql = "SELECT * FROM entries WHERE user_id = ?"
    args = [user_id]
    if after:
        sql += " AND entry_date > ?"
        args.append(after)
    sql += " ORDER BY entry_date"
    return [entry_dict(r) for r in get_db().execute(sql, args).fetchall()]


def progress_of(user):
    """작성 기간 진행 상황."""
    db = get_db()
    written = db.execute("SELECT COUNT(*) FROM entries WHERE user_id = ?", (user["id"],)).fetchone()[0]
    start = parse_date(user["start_date"]) or today()
    period = user["period_days"] or 30
    end = start + timedelta(days=period - 1)
    elapsed = min(max((today() - start).days + 1, 1), period)
    wrote_today = db.execute("SELECT 1 FROM entries WHERE user_id = ? AND entry_date = ?",
                             (user["id"], today().isoformat())).fetchone() is not None
    last = db.execute("SELECT MAX(entry_date) FROM entries WHERE user_id = ?", (user["id"],)).fetchone()[0]
    final = db.execute("SELECT id FROM portfolios WHERE user_id = ? AND kind = 'final' ORDER BY id DESC LIMIT 1",
                       (user["id"],)).fetchone()
    complete = written >= period or (today() > end and written > 0)
    return {
        "written": written,
        "period": period,
        "percent": min(100, round(written * 100 / period)),
        "start": start.isoformat(),
        "end": end.isoformat(),
        "elapsed": elapsed,
        "remaining_days": max(0, (end - today()).days),
        "wrote_today": wrote_today,
        "last_date": last,
        "complete": complete,
        "final_id": final["id"] if final else None,
        "period_over": today() > end,
    }


def reminder_of(user, prog):
    """작성 독촉 알림 내용 (없으면 None)."""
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
    """이스터에그: 일기 NOTE_EVERY 편마다 책장 사이에 쪽지가 숨는다."""
    return prog["written"] - (user["last_note_at"] or 0) >= NOTE_EVERY and not prog["complete"]


def ok_entry_date(user, d):
    start = parse_date(user["start_date"])
    if d is None or start is None:
        return False
    end = start + timedelta(days=user["period_days"] - 1)
    return start <= d <= min(today(), end)


@app.context_processor
def inject_globals():
    return {"ai_enabled": ai.ai_enabled(), "BOOK_COLORS": BOOK_COLORS, "asset_v": ASSET_VERSION}


# ---------------------------------------------------------------------------
# 인증 · 기본 정보
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    user = current_user()
    if user:
        return redirect(url_for("library") if user["period_days"] else url_for("setup"))
    return render_template("landing.html")


@app.post("/signup")
def signup():
    username = request.form.get("username", "").strip()
    password = request.form.get("password", "")
    nickname = request.form.get("nickname", "").strip() or username
    if len(username) < 3 or len(password) < 4:
        flash("아이디는 3자, 비밀번호는 4자 이상이어야 해요.")
        return redirect(url_for("index"))
    db = get_db()
    if db.execute("SELECT 1 FROM users WHERE username = ?", (username,)).fetchone():
        flash("이미 있는 아이디예요.")
        return redirect(url_for("index"))
    cur = db.execute("INSERT INTO users (username, password_hash, nickname) VALUES (?, ?, ?)",
                     (username, generate_password_hash(password), nickname[:20]))
    db.commit()
    session.clear()
    session["uid"] = cur.lastrowid
    return redirect(url_for("setup"))


@app.post("/login")
def login():
    username = request.form.get("username", "").strip()
    password = request.form.get("password", "")
    user = get_db().execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        flash("아이디 또는 비밀번호가 맞지 않아요.")
        return redirect(url_for("index"))
    session.clear()
    session["uid"] = user["id"]
    return redirect(url_for("index"))


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("index"))


@app.route("/setup", methods=["GET", "POST"])
@login_required
def setup(user):
    """작성자 기본 정보 + 작성 기간 설정. 기간은 처음 한 번만 고를 수 있다."""
    first_time = not user["period_days"]
    if request.method == "POST":
        f = request.form
        interest = f.get("interest", "").strip()
        if interest == "직접 입력":
            interest = f.get("interest_custom", "").strip()
        if interest == "없음":
            interest = ""
        try:
            age = int(f.get("age") or 0) or None
        except ValueError:
            age = None
        values = [f.get("nickname", user["nickname"]).strip()[:20] or user["nickname"], age, f.get("gender"),
                  f.get("education"), f.get("major", "").strip()[:40], interest[:30], f.get("contact", "").strip()[:80]]
        db = get_db()
        if first_time:
            try:
                period = int(f.get("period_days", 0))
            except ValueError:
                period = 0
            if period not in PERIODS:
                flash("작성 기간을 30 / 50 / 100일 중에서 골라 주세요.")
                return redirect(url_for("setup"))
            db.execute("""UPDATE users SET nickname=?, age=?, gender=?, education=?, major=?, interest=?, contact=?,
                          period_days=?, start_date=? WHERE id=?""", values + [period, today().isoformat(), user["id"]])
        else:
            db.execute("""UPDATE users SET nickname=?, age=?, gender=?, education=?, major=?, interest=?, contact=?
                          WHERE id=?""", values + [user["id"]])
        db.commit()
        return redirect(url_for("library"))
    return render_template("setup.html", user=user, first_time=first_time, periods=PERIODS, genders=GENDERS,
                           educations=EDUCATIONS, interests=INTERESTS)


# ---------------------------------------------------------------------------
# 도서관 로비 · 책장 · 일기
# ---------------------------------------------------------------------------

@app.route("/library")
@login_required
def library(user):
    prog = progress_of(user)
    recent = get_db().execute("SELECT * FROM entries WHERE user_id = ? ORDER BY entry_date DESC LIMIT 5",
                              (user["id"],)).fetchall()
    return render_template("library.html", user=user, prog=prog, reminder=reminder_of(user, prog),
                           recent=[entry_dict(r) for r in recent], today=today().isoformat())


@app.route("/shelf")
@login_required
def shelf(user):
    prog = progress_of(user)
    entries = user_entries(user["id"])
    by_date = {e["entry_date"]: e for e in entries}
    start = parse_date(prog["start"])
    slots = []
    for i in range(prog["period"]):
        d = start + timedelta(days=i)
        e = by_date.get(d.isoformat())
        slots.append({"date": d.isoformat(), "day": i + 1, "entry": e,
                      "writable": e is None and d <= today(), "future": d > today()})
    note_slot = None
    if note_available(user, prog):
        # 쪽지는 작성한 책들 사이 어딘가에 숨는다 (날짜 기반으로 위치 고정)
        written_idx = [i for i, s in enumerate(slots) if s["entry"]]
        note_slot = written_idx[(prog["written"] * 7) % len(written_idx)] if written_idx else None
    return render_template("shelf.html", user=user, prog=prog, slots=slots, note_slot=note_slot,
                           today=today().isoformat())


@app.route("/write")
@login_required
def write(user):
    d = parse_date(request.args.get("date")) or today()
    if not ok_entry_date(user, d):
        flash("그 날짜의 책은 꺼낼 수 없어요. (작성 기간 안의 오늘 이전 날짜만 가능)")
        return redirect(url_for("shelf"))
    row = get_db().execute("SELECT * FROM entries WHERE user_id = ? AND entry_date = ?",
                           (user["id"], d.isoformat())).fetchone()
    entry = entry_dict(row) if row else None
    color = request.args.get("color")
    if color not in BOOK_COLORS:
        color = (entry or {}).get("book_color") or user["book_color"] or "pink"
    day_no = (d - parse_date(user["start_date"])).days + 1
    return render_template("write.html", user=user, entry=entry, date=d.isoformat(), color=color, day_no=day_no)


@app.route("/entry/<int:entry_id>")
@login_required
def entry_view(user, entry_id):
    row = get_db().execute("SELECT * FROM entries WHERE id = ? AND user_id = ?", (entry_id, user["id"])).fetchone()
    if not row:
        abort(404)
    return redirect(url_for("write", date=row["entry_date"]))


@app.post("/api/entries")
@login_required
def api_save_entry(user):
    data = request.get_json(silent=True) or {}
    content = (data.get("content") or "").strip()
    title = (data.get("title") or "").strip()[:60]
    d = parse_date(data.get("date")) or today()
    color = data.get("color") if data.get("color") in BOOK_COLORS else "pink"
    if len(content) < 10:
        return jsonify(error="일기를 조금만 더 써 주세요. (10자 이상)"), 400
    if len(content) > 5000:
        return jsonify(error="일기는 5,000자까지 쓸 수 있어요."), 400
    if not ok_entry_date(user, d):
        return jsonify(error="작성 기간 안의 오늘 이전 날짜에만 쓸 수 있어요."), 400

    db = get_db()
    existing = db.execute("SELECT * FROM entries WHERE user_id = ? AND entry_date = ?",
                          (user["id"], d.isoformat())).fetchone()
    analysis = ai.analyze_entry(profile_of(user), content)
    # 추가 질문: 기존에 답한 질문은 유지하고, 새 질문을 덧붙인다
    old_followups = loads(existing["followups"], []) if existing else []
    answered = [f for f in old_followups if f.get("a")]
    asked = {f["q"] for f in answered}
    followups = answered + [{"q": q, "a": ""} for q in analysis.get("followup_questions", []) if q not in asked]

    if existing:
        db.execute("""UPDATE entries SET title=?, content=?, book_color=?, analysis=?, followups=?,
                      updated_at=CURRENT_TIMESTAMP WHERE id=?""",
                   (title, content, color, dumps(analysis), dumps(followups), existing["id"]))
        entry_id = existing["id"]
    else:
        cur = db.execute("""INSERT INTO entries (user_id, entry_date, title, content, book_color, analysis, followups)
                            VALUES (?, ?, ?, ?, ?, ?, ?)""",
                         (user["id"], d.isoformat(), title, content, color, dumps(analysis), dumps(followups)))
        entry_id = cur.lastrowid
    db.execute("UPDATE users SET book_color = ? WHERE id = ?", (color, user["id"]))
    db.commit()
    prog = progress_of(current_user())
    return jsonify(id=entry_id, analysis=analysis, followups=followups, progress=prog,
                   note=note_available(current_user(), prog))


@app.post("/api/entries/<int:entry_id>/followups")
@login_required
def api_followups(user, entry_id):
    db = get_db()
    row = db.execute("SELECT * FROM entries WHERE id = ? AND user_id = ?", (entry_id, user["id"])).fetchone()
    if not row:
        return jsonify(error="일기를 찾을 수 없어요."), 404
    answers = (request.get_json(silent=True) or {}).get("answers", [])
    followups = loads(row["followups"], [])
    for i, f in enumerate(followups):
        if i < len(answers) and isinstance(answers[i], str) and answers[i].strip():
            f["a"] = answers[i].strip()[:1000]
    # 답변을 반영해 하루 요약을 다시 만든다
    analysis = ai.analyze_entry(profile_of(user), row["content"], followups)
    analysis["followup_questions"] = []  # 답변 후에는 질문을 더 늘리지 않는다
    db.execute("UPDATE entries SET followups = ?, analysis = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
               (dumps(followups), dumps(analysis), entry_id))
    db.commit()
    return jsonify(analysis=analysis, followups=followups)


@app.post("/api/interest")
@login_required
def api_interest(user):
    field = ((request.get_json(silent=True) or {}).get("interest") or "").strip()[:30]
    if not field:
        return jsonify(error="분야를 골라 주세요."), 400
    get_db().execute("UPDATE users SET interest = ? WHERE id = ?", (field, user["id"]))
    get_db().commit()
    return jsonify(ok=True, interest=field)


@app.route("/api/reminder")
@login_required
def api_reminder(user):
    prog = progress_of(user)
    return jsonify(reminder=reminder_of(user, prog), wrote_today=prog["wrote_today"])


# ---------------------------------------------------------------------------
# 포트폴리오 (최종 · 이스터에그 중간)
# ---------------------------------------------------------------------------

def _save_portfolio(user, kind, entries):
    data = ai.generate_portfolio(profile_of(user), entries, kind)
    db = get_db()
    cur = db.execute("""INSERT INTO portfolios (user_id, kind, data, entry_count, range_start, range_end)
                        VALUES (?, ?, ?, ?, ?, ?)""",
                     (user["id"], kind, dumps(data), len(entries), entries[0]["entry_date"], entries[-1]["entry_date"]))
    db.commit()
    return cur.lastrowid


@app.route("/portfolio")
@login_required
def portfolio_list(user):
    prog = progress_of(user)
    rows = get_db().execute("SELECT * FROM portfolios WHERE user_id = ? ORDER BY id DESC", (user["id"],)).fetchall()
    items = [dict(r, data=loads(r["data"], {})) for r in rows]
    return render_template("portfolio_list.html", user=user, prog=prog, items=items)


@app.post("/api/portfolio/final")
@login_required
def api_portfolio_final(user):
    prog = progress_of(user)
    if not prog["complete"]:
        return jsonify(error=f"작성 기간이 끝나면 만들 수 있어요. ({prog['written']}/{prog['period']}일)"), 400
    entries = user_entries(user["id"])
    if not entries:
        return jsonify(error="일기가 한 편도 없어요."), 400
    return jsonify(id=_save_portfolio(user, "final", entries))


@app.post("/api/note")
@login_required
def api_note(user):
    """책장 속 쪽지 발견 → 마지막 중간 포트폴리오 이후의 기록으로 중간 결과물을 만든다."""
    prog = progress_of(user)
    if not note_available(user, prog):
        return jsonify(error="쪽지가 사라졌어요…"), 400
    db = get_db()
    last_mid = db.execute("SELECT range_end FROM portfolios WHERE user_id = ? AND kind = 'mid' ORDER BY id DESC LIMIT 1",
                          (user["id"],)).fetchone()
    entries = user_entries(user["id"], after=last_mid["range_end"] if last_mid else None) or user_entries(user["id"])
    pid = _save_portfolio(user, "mid", entries)
    db.execute("UPDATE users SET last_note_at = ? WHERE id = ?", (prog["written"], user["id"]))
    db.commit()
    return jsonify(id=pid)


@app.route("/portfolio/<int:pid>")
@login_required
def portfolio_view(user, pid):
    row = get_db().execute("SELECT * FROM portfolios WHERE id = ? AND user_id = ?", (pid, user["id"])).fetchone()
    if not row:
        abort(404)
    p = dict(row, data=loads(row["data"], {}))
    entries = [e for e in user_entries(user["id"]) if p["range_start"] <= e["entry_date"] <= p["range_end"]]
    return render_template("portfolio.html", user=user, p=p, entries=entries,
                           issued=datetime.now(KST).strftime("%Y.%m.%d"))


# ---------------------------------------------------------------------------
# 관심사 매칭
# ---------------------------------------------------------------------------

def _user_keywords(user_id):
    words = set()
    for r in get_db().execute("SELECT analysis FROM entries WHERE user_id = ? ORDER BY entry_date DESC LIMIT 30",
                              (user_id,)).fetchall():
        a = loads(r["analysis"], {})
        words.update(k.lower() for k in a.get("keywords", []))
        words.update(k.lower() for k in a.get("skills", []))
    return words


@app.route("/match")
@login_required
def match(user):
    db = get_db()
    mine = _user_keywords(user["id"])
    my_interest = (user["interest"] or "").strip()
    candidates = []
    for o in db.execute("SELECT * FROM users WHERE id != ? AND period_days IS NOT NULL", (user["id"],)).fetchall():
        theirs = _user_keywords(o["id"])
        common = sorted(mine & theirs)
        union = mine | theirs
        score = (len(common) / len(union) * 60) if union else 0
        if my_interest and o["interest"] and my_interest == o["interest"]:
            score += 40
        elif my_interest and o["interest"] and (my_interest in o["interest"] or o["interest"] in my_interest):
            score += 25
        if score <= 0:
            continue
        candidates.append({"user": o, "score": round(min(score, 100)), "common": common[:6]})
    candidates.sort(key=lambda c: c["score"], reverse=True)

    sent = {r["to_user"]: r for r in db.execute("SELECT * FROM match_requests WHERE from_user = ?", (user["id"],))}
    received = db.execute("""SELECT m.*, u.nickname, u.major, u.interest, u.contact FROM match_requests m
                             JOIN users u ON u.id = m.from_user WHERE m.to_user = ? ORDER BY m.id DESC""",
                          (user["id"],)).fetchall()
    accepted_sent = db.execute("""SELECT m.*, u.nickname, u.contact, u.interest FROM match_requests m
                                  JOIN users u ON u.id = m.to_user WHERE m.from_user = ? AND m.status = 'accepted'""",
                               (user["id"],)).fetchall()
    return render_template("match.html", user=user, candidates=candidates[:20], sent=sent, received=received,
                           accepted_sent=accepted_sent)


@app.post("/api/match/<int:to_id>")
@login_required
def api_match_request(user, to_id):
    if to_id == user["id"]:
        return jsonify(error="자기 자신에게는 요청할 수 없어요."), 400
    db = get_db()
    if not db.execute("SELECT 1 FROM users WHERE id = ?", (to_id,)).fetchone():
        return jsonify(error="사용자를 찾을 수 없어요."), 404
    msg = ((request.get_json(silent=True) or {}).get("message") or "").strip()[:200]
    db.execute("INSERT OR IGNORE INTO match_requests (from_user, to_user, message) VALUES (?, ?, ?)",
               (user["id"], to_id, msg))
    db.commit()
    return jsonify(ok=True)


@app.post("/api/match/respond/<int:req_id>")
@login_required
def api_match_respond(user, req_id):
    action = (request.get_json(silent=True) or {}).get("action")
    if action not in ("accepted", "declined"):
        return jsonify(error="잘못된 요청이에요."), 400
    db = get_db()
    cur = db.execute("UPDATE match_requests SET status = ? WHERE id = ? AND to_user = ?", (action, req_id, user["id"]))
    db.commit()
    if cur.rowcount == 0:
        return jsonify(error="요청을 찾을 수 없어요."), 404
    return jsonify(ok=True)


@app.route("/healthz")
def healthz():
    return {"ok": True, "ai": ai.ai_enabled()}


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
