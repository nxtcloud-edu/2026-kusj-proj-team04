CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
-- 기존 브라우저 비즈니스 모델을 변경하지 않고 서버에서 원자적으로 보존한다.
CREATE TABLE IF NOT EXISTS library_state(id INTEGER PRIMARY KEY CHECK(id = 1), document TEXT NOT NULL CHECK(json_valid(document)));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
INSERT OR IGNORE INTO schema_migrations(version) VALUES (1);
