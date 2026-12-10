import {createServer} from 'node:http';
import {randomBytes, scryptSync, timingSafeEqual, createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openDatabase} from './database.mjs';
import {configureRuntime, handle} from '../frontend/src/local/server.js';

const digest = value => createHash('sha256').update(value).digest('hex');
export function createLibraryServer({dbPath, origins = process.env.ALLOWED_ORIGINS || ''} = {}) {
  const db = openDatabase(dbPath);
  const allowed = new Set(origins.split(',').map(x => x.trim()).filter(Boolean));
  configureRuntime({
    seed: false,
    storage: {
      getItem: () => db.prepare('SELECT document FROM library_state WHERE id=1').get()?.document ?? null,
      setItem: (_key, value) => db.prepare('INSERT INTO library_state VALUES(1,?) ON CONFLICT(id) DO UPDATE SET document=excluded.document').run(value),
    },
    hashPassword(password) {
      const salt = randomBytes(16).toString('hex');
      return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('hex')}`;
    },
    checkPassword(password, stored) {
      const [scheme, salt, hash] = String(stored).split('$');
      if (scheme !== 'scrypt' || !/^[a-f0-9]{128}$/.test(hash)) return false;
      return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
    },
  });
  // 기존 엔진의 단일 상태 캐시를 보호한다. 매칭과 알림은 한 SQL 커밋으로 저장된다.
  let queue = Promise.resolve();
  const attempts = new Map();
  const server = createServer((req, res) => {
    const origin = req.headers.origin;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status, body) => { res.writeHead(status); res.end(JSON.stringify(body)); };
    if (origin && !allowed.has(origin)) return send(403, {error: '허용되지 않은 사이트예요.'});
    if (origin) {res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');}
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    if (req.method === 'OPTIONS') return send(204, {});
    let raw = '';
    req.on('data', chunk => {raw += chunk; if (Buffer.byteLength(raw) > 32768) req.destroy();});
    req.on('end', () => {
      queue = queue.then(async () => {
        const path = new URL(req.url, 'http://internal').pathname;
        if (path === '/api/demo/reset') return send(404, {error: '서버에서는 시연 초기화를 제공하지 않아요.'});
        let body;
        try {body = raw ? JSON.parse(raw) : {};} catch {return send(400, {error: 'JSON 형식을 확인해 주세요.'});}
        const auth = ['/api/login', '/api/signup'].includes(path) && req.method === 'POST';
        if (auth) {
          const key = req.socket.remoteAddress;
          const now = Date.now();
          for (const [ip, a] of attempts) if (now - a.start > 60000) attempts.delete(ip);
          const a = attempts.get(key) || {start: now, count: 0};
          attempts.set(key, a);
          if (++a.count > 20) return send(429, {error: '잠시 후 다시 시도해 주세요.'});
          if (typeof body.password !== 'string' || body.password.length > 256) return send(400, {error: '비밀번호 길이를 확인해 주세요.'});
        }
        const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
        db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
        const session = bearer ? db.prepare('SELECT username FROM sessions WHERE token_hash=? AND expires_at>?').get(digest(bearer), Date.now()) : null;
        if (path === '/api/logout' && req.method === 'POST') {
          if (bearer) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(bearer));
          return send(200, {ok: true});
        }
        const result = await handle(req.method, path, body, session ? `local.${session.username}` : null);
        if (auth && result.status === 200) {
          const token = randomBytes(32).toString('base64url');
          db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), result.data.token.slice(6), Date.now() + 7 * 86400000);
          result.data.token = token;
        }
        send(result.status, result.data);
      }).catch(err => {console.error('API request failed:', err.message); if (!res.headersSent) send(500, {error: '서버 요청을 완료하지 못했어요.'});});
    });
  });
  server.requestTimeout = 90000;
  server.on('close', () => db.close());
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createLibraryServer().listen(Number(process.env.PORT || 3001), process.env.HOST || '127.0.0.1', () => console.log('Library API started'));
}
