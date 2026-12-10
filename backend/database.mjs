import {DatabaseSync} from 'node:sqlite';
import {mkdirSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export function openDatabase(path = process.env.DB_PATH || './data/library.db') {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), {recursive: true});
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  db.exec(readFileSync(new URL('./migrations/001_library.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('./migrations/002_chat_rooms.sql', import.meta.url), 'utf8'));
  return db;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = openDatabase();
  console.log('Library migrations 001/002 applied (existing data preserved).');
  db.close();
}
