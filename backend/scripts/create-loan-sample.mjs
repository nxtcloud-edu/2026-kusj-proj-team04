/* 대출증 확인용 계정 만들기: 작성 기간 30일을 모두 채운 계정을 서버 DB에 추가한다.
 * 사용법 (backend 폴더, 서버를 멈춘 상태에서):
 *   npm run sample:loan -- [--days 29] <아이디> <비밀번호> [닉네임]
 * - --days: 채울 일기 수(1~30, 기본 30). 29로 하면 오늘 하루만 비워 두어, 체험자가 오늘 일기를 쓰고 바로 포트폴리오를 엮을 수 있다.
 *   작성 기간은 오늘 끝나므로 다음 날부터는 기간이 지나 새 일기를 쓸 수 없다. (부스 당일에 만들 것)
 * - 서버는 DB 내용을 메모리에 들고 있으므로, 켜진 채로 실행하면 서버가 이 계정을 덮어쓴다. 그래서 켜져 있으면 멈춘다.
 * - 이미 있는 아이디는 건드리지 않는다. 다른 계정·세션은 바꾸지 않는다.
 * - 일기 30편은 빠르게 만들기 위해 규칙 기반 요약을 쓴다. (최종 포트폴리오는 사이트에서 엮을 때 AI를 쓴다)
 */
import {randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';

const args = process.argv.slice(2);
let days = 30;
const flag = args.indexOf('--days');
if (flag >= 0) { days = Number(args[flag + 1]); args.splice(flag, 2); }
const [username, password, nickname = '대출증 확인'] = args;
if (!username || !password || !Number.isInteger(days) || days < 1 || days > 30) {
  console.error('사용법: npm run sample:loan -- [--days 1~30] <아이디> <비밀번호> [닉네임]');
  process.exit(1);
}

const port = Number(process.env.PORT || 3001);
const running = await fetch(`http://127.0.0.1:${port}/api/health`, {signal: AbortSignal.timeout(1500)}).then(() => true, () => false);
if (running) {
  console.error(`포트 ${port}에서 서버가 실행 중이에요. 서버를 멈춘 뒤 다시 실행해 주세요.`);
  process.exit(1);
}

delete process.env.AI_URL; // 30편을 AI로 요약하면 몇 분 걸리므로 규칙 기반 요약을 쓴다.
const {openDatabase} = await import('../database.mjs');
const {configureRuntime, handle} = await import('../../frontend/src/local/server.js');
const {DEMO_DIARY} = await import('../../frontend/src/local/seed.js');

const db = openDatabase(process.env.DB_PATH || './data/library.db');
const getDoc = () => db.prepare('SELECT document FROM library_state WHERE id=1').get()?.document ?? null;
const setDoc = value => db.prepare('INSERT INTO library_state VALUES(1,?) ON CONFLICT(id) DO UPDATE SET document=excluded.document').run(value);
const runtime = {
  seed: false,
  storage: {getItem: getDoc, setItem: (_key, value) => setDoc(value)},
  hashPassword(pw) {
    const salt = randomBytes(16).toString('hex');
    return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString('hex')}`;
  },
  checkPassword(pw, stored) {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !/^[a-f0-9]{128}$/.test(hash)) return false;
    return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(pw, salt, 64));
  },
};
configureRuntime(runtime);

async function call(method, path, body, token) {
  const r = await handle(method, path, body, token);
  if (r.status !== 200) throw new Error(`${method} ${path}: ${r.data?.error || r.status}`);
  return r.data;
}

try {
  const {token} = await call('POST', '/api/signup', {username, password, nickname});
  await call('PUT', '/api/me', {nickname, age: 23, gender: '응답 안 함', education: '대학교 재학',
    major: '컴퓨터융합소프트웨어학과', interest: '개발·IT', period_days: 30}, token);

  // 작성 기간 시작일을 29일 전으로 옮겨 오늘까지 30일을 채울 수 있게 한다.
  const {today} = await call('GET', '/api/me', undefined, token);
  const start = new Date(Date.parse(today + 'T00:00:00Z') - 29 * 86400000).toISOString().slice(0, 10);
  const doc = JSON.parse(getDoc());
  doc.users[username].start_date = start;
  setDoc(JSON.stringify(doc));
  configureRuntime(runtime);

  const diary = [...DEMO_DIARY, '30일 동안 쓴 일기를 돌아봤다. 처음엔 문법도 헷갈렸는데 이제는 작은 서비스를 직접 만들어 배포까지 할 수 있게 됐다.'];
  const colors = ['pink', 'blue', 'sage', 'yellow', 'lavender', 'peach', 'teal'];
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.parse(start + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    await call('POST', '/api/entries', {date, content: diary[i % diary.length], color: colors[i % 7]}, token);
  }
  const {progress} = await call('GET', '/api/me', undefined, token);
  console.log(`계정 ${username}을 만들었어요. 작성 ${progress.written}/${progress.period}일, 오늘 일기 ${progress.wrote_today ? '있음' : '비어 있음'}, 포트폴리오 엮기 가능: ${progress.complete}`);
} catch (err) {
  console.error('만들지 못했어요:', err.message);
  process.exitCode = 1;
} finally {
  db.close();
}
