"""SQLite 저장소. 외부 DB 서버 없이 파일 하나(data/library.db)로 동작합니다."""
import json
import os
import sqlite3

from flask import g

DB_PATH = os.environ.get("DATABASE_PATH", os.path.join(os.path.dirname(__file__), "data", "library.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    nickname TEXT NOT NULL,
    age INTEGER,
    gender TEXT,
    education TEXT,
    major TEXT,
    interest TEXT,              -- '' 이면 관심 분야 없음
    contact TEXT,               -- 관심사 매칭이 성사되면 공개되는 연락처
    period_days INTEGER,        -- 30 / 50 / 100
    start_date TEXT,            -- YYYY-MM-DD
    book_color TEXT DEFAULT 'pink',
    last_note_at INTEGER DEFAULT 0,   -- 마지막으로 쪽지를 발견했을 때의 일기 수
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    entry_date TEXT NOT NULL,
    title TEXT,
    content TEXT NOT NULL,
    book_color TEXT,
    analysis TEXT,              -- AI 하루 요약 JSON
    followups TEXT,             -- [{"q": ..., "a": ...}] JSON
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, entry_date)
);

CREATE TABLE IF NOT EXISTS portfolios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL,         -- 'final' | 'mid'
    data TEXT NOT NULL,         -- 포트폴리오 JSON
    entry_count INTEGER,
    range_start TEXT,
    range_end TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS match_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_user INTEGER NOT NULL REFERENCES users(id),
    to_user INTEGER NOT NULL REFERENCES users(id),
    message TEXT,
    status TEXT DEFAULT 'pending',   -- pending / accepted / declined
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(from_user, to_user)
);
"""


def get_db():
    if "db" not in g:
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(_exc=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA)
    conn.commit()
    conn.close()


def loads(text, default=None):
    if not text:
        return default
    try:
        return json.loads(text)
    except (TypeError, ValueError):
        return default


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False)
