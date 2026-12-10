-- 기존 사용자/일기/알림과 JSON 속성을 보존하며 채팅 저장 필드를 추가한다.
UPDATE library_state SET document = json_set(document, '$.chat_rooms', json('[]'))
WHERE json_type(document, '$.chat_rooms') IS NULL;
INSERT OR IGNORE INTO schema_migrations(version) VALUES (2);
