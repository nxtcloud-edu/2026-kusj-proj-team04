/* 브라우저 안에서 도는 '서버'.
 *
 * /api/... 주소로 요청을 받아 처리하고, 데이터는 이 브라우저의 localStorage 에 저장한다.
 * 그래서 S3 같은 정적 호스팅에 dist/ 만 올려도 모든 화면이 동작한다.
 * (다른 기기·브라우저와 데이터가 공유되지 않으며, 매칭 후보도 이 브라우저에 있는 계정끼리만 보인다)
 */
import {aiEnabled, analyzeEntry, fallbackAnalysis, FIELDS, generatePortfolio} from './ai.js';
import {DEMO_DIARY, FRIEND_DIARY} from './seed.js';
import {uuid} from '../uuid.js';

let runtime = {};
export function configureRuntime(options) { runtime = options; memoryDb = null; }
const storage = () => runtime.storage || localStorage;
const DB_KEY = 'kyunghum-local-db';
const PERIODS = [30, 50, 100];
const BOOK_COLORS = ['pink', 'blue', 'sage', 'yellow', 'lavender', 'peach', 'teal'];
const NOTE_EVERY = Number(import.meta.env?.VITE_NOTE_EVERY || 7);
const PROFILE_FIELDS = ['nickname', 'age', 'gender', 'education', 'major', 'interest'];
const DAY = 86400000;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// ---------------------------------------------------------------------------
// 날짜 (서비스 기준 시간: 한국 시간)
// ---------------------------------------------------------------------------

const kstNow = () => new Date(Date.now() + 9 * 3600000);
const iso = d => d.toISOString().slice(0, 10);
const today = () => iso(kstNow());
const nowIso = () => kstNow().toISOString().replace('Z', '+09:00');
const parseDate = s => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) ? s : null);
const addDays = (s, n) => iso(new Date(Date.parse(s + 'T00:00:00Z') + n * DAY));
const diffDays = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / DAY);

// ---------------------------------------------------------------------------
// 저장소 (localStorage 에 JSON 하나)
// ---------------------------------------------------------------------------

let memoryDb = null;
function load() {
  if (memoryDb) return memoryDb;
  let raw;
  try { raw = storage().getItem(DB_KEY); }
  catch (_) { throw new HttpError(503, '브라우저 저장소에 접근할 수 없어요. 사이트 데이터 허용 설정을 확인해 주세요.'); }
  try { memoryDb = raw === null ? null : JSON.parse(raw); }
  catch (_) { throw new HttpError(503, '저장된 데이터를 읽지 못했어요. 기존 데이터를 보호하기 위해 초기화하지 않았어요.'); }
  if (raw !== null && (!memoryDb || typeof memoryDb.users !== 'object' || !memoryDb.users || !memoryDb.entries || !memoryDb.portfolios || !Array.isArray(memoryDb.matches))) {
    memoryDb = null;
    throw new HttpError(503, '저장된 데이터 형식을 확인해야 해요. 기존 데이터를 보호하기 위해 초기화하지 않았어요.');
  }
  if (!memoryDb) { memoryDb = {users: {}, entries: {}, portfolios: {}, matches: []}; if (runtime.seed !== false) seed(memoryDb); save(); }
  return memoryDb;
}
function save() {
  try { storage().setItem(DB_KEY, JSON.stringify(memoryDb)); } catch (_) {
    memoryDb = null;
    throw new HttpError(507, '브라우저에 저장하지 못했어요. 저장 공간과 사이트 데이터 허용 설정을 확인한 뒤 다시 시도해 주세요.');
  }
}
const db = () => load();
/* AI 응답을 기다리는 동안 다른 탭이 저장했을 수 있으니, 기다린 뒤에는 저장소를 다시 읽는다. */
const reload = () => { memoryDb = null; };
const entriesOf = u => Object.values(db().entries[u] || {}).sort((a, b) => a.entry_date.localeCompare(b.entry_date));
const portfoliosOf = u => [...(db().portfolios[u] || [])].sort((a, b) => b.id.localeCompare(a.id));
const putEntry = (u, e) => { (db().entries[u] ||= {})[e.entry_date] = e; };
const updateUser = (u, fields) => Object.assign(db().users[u], fields);

/* 비밀번호 해시: 데이터가 이 브라우저에만 있으므로 보안용이 아니라 평문 저장을 피하는 정도 */
function hashPassword(pw, salt) {
  if (runtime.hashPassword) return runtime.hashPassword(pw);
  salt ||= Math.random().toString(36).slice(2, 10);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  const s = salt + ':' + pw;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `local$${salt}$${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}`;
}
const checkPassword = (pw, stored) => runtime.checkPassword ? runtime.checkPassword(pw, stored) : typeof stored === 'string' && hashPassword(pw, stored.split('$')[1]) === stored;

// ---------------------------------------------------------------------------
// 시연 데이터 (처음 열었을 때 한 번)
// ---------------------------------------------------------------------------

function seed(d) {
  const t = today();
  const mkUser = (username, nickname, major, start) => {
    d.users[username] = {username, password_hash: hashPassword('demo1234'), nickname, age: 23, gender: '응답 안 함',
      education: '대학교 재학', major, interest: '개발·IT', period_days: 30, start_date: start,
      book_color: 'pink', last_note_at: 0, created_at: nowIso()};
    d.entries[username] = {};
  };
  const mkEntry = (username, date, text, color) => {
    const now = nowIso();
    d.entries[username][date] = {entry_date: date, title: '', content: text, book_color: color,
      analysis: fallbackAnalysis({interest: '개발·IT'}, text), followups: [], created_at: now, updated_at: now};
  };
  const start = addDays(t, -29);
  mkUser('demo', '호랑이학생', '컴퓨터융합소프트웨어학과', start);
  DEMO_DIARY.forEach((text, i) => mkEntry('demo', addDays(start, i), text, BOOK_COLORS[i % 7]));
  mkUser('friend', '세종개발자', '인공지능사이버보안학과', addDays(t, -5));
  FRIEND_DIARY.forEach((text, i) => mkEntry('friend', addDays(t, -(5 - i)), text, 'blue'));
  d.matches.push({from_user: 'friend', to_user: 'demo', message: '백엔드 같이 공부하실래요?', status: 'pending'});
}

const DEMO_USERS = ['demo', 'friend'];

/* 부스 시연용: demo·friend 계정만 처음 상태(오늘 기준 29/30일)로 되돌린다. 다른 계정은 건드리지 않는다. */
function resetDemo() {
  const d = db();
  for (const u of DEMO_USERS) {
    delete d.users[u];
    delete d.entries[u];
    delete d.portfolios[u];
  }
  d.matches = d.matches.filter(m => !DEMO_USERS.includes(m.from_user) && !DEMO_USERS.includes(m.to_user));
  seed(d);
  return {ok: true};
}

// ---------------------------------------------------------------------------
// 도우미
// ---------------------------------------------------------------------------

const pick = (u, keys) => Object.fromEntries(keys.map(k => [k, u?.[k] ?? null]));
const publicUser = u => pick(u, ['username', ...PROFILE_FIELDS, 'period_days', 'start_date', 'book_color']);
const profileOf = u => pick(u, ['nickname', 'age', 'gender', 'education', 'major', 'interest', 'period_days']);

function progressOf(user) {
  const entries = entriesOf(user.username);
  const written = entries.length;
  const start = parseDate(user.start_date) || today();
  const period = user.period_days || 30;
  const end = addDays(start, period - 1);
  const t = today();
  const finals = portfoliosOf(user.username).filter(p => p.kind === 'final');
  return {
    written,
    period,
    percent: Math.min(100, Math.round(written * 100 / period)),
    start,
    end,
    remaining_days: Math.max(0, diffDays(end, t)),
    wrote_today: entries.some(e => e.entry_date === t),
    last_date: entries.length ? entries.at(-1).entry_date : null,
    complete: written >= period || (t > end && written > 0),
    final_id: finals.length ? finals[0].id : null,
    period_over: t > end,
    today: t,
  };
}

function reminderOf(prog) {
  if (prog.complete || prog.wrote_today || prog.period_over) return null;
  const t = today();
  const missed = prog.last_date ? diffDays(t, prog.last_date) - 1 : diffDays(t, prog.start);
  const hour = kstNow().getUTCHours();
  let level, text;
  if (missed >= 2) [level, text] = ['urgent', `벌써 ${missed}일째 책장이 조용해요… 호담이가 기다리다 잠들었어요. 지금 한 줄만 써 볼까요?`];
  else if (missed === 1) [level, text] = ['warn', '어제 일기를 건너뛰었어요. 오늘은 꼭 한 권 꺼내 봐요!'];
  else if (hour >= 20) [level, text] = ['warn', '오늘이 가기 전에 일기 한 편 어때요? 하루를 경력으로 바꿀 시간이에요.'];
  else [level, text] = ['info', '오늘의 일기를 아직 쓰지 않았어요.'];
  return {level, text, missed: Math.max(missed, 0)};
}

const noteAvailable = (user, prog) => prog.written - (user.last_note_at || 0) >= NOTE_EVERY && !prog.complete;

function okEntryDate(user, d) {
  if (!d || !user.start_date || !user.period_days) return false;
  const end = addDays(user.start_date, user.period_days - 1);
  const last = today() < end ? today() : end;
  return user.start_date <= d && d <= last;
}

function needSetup(user) {
  if (!user.period_days) throw new HttpError(409, '먼저 기본 정보와 작성 기간을 정해 주세요.');
}

const str = v => (typeof v === 'string' ? v : v == null ? '' : String(v));

// ---------------------------------------------------------------------------
// 인증 (토큰 = 이 브라우저 안에서만 쓰는 표시)
// ---------------------------------------------------------------------------

const makeToken = username => `local.${username}`;
const readToken = token => (token?.startsWith('local.') ? token.slice(6) : null);

function signup(body) {
  const username = str(body.username).trim();
  const password = str(body.password);
  const nickname = str(body.nickname).trim() || username;
  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) throw new HttpError(400, '아이디는 영문·숫자 3~30자로 만들어 주세요.');
  if (password.length < 4) throw new HttpError(400, '비밀번호는 4자 이상이어야 해요.');
  if (db().users[username]) throw new HttpError(409, '이미 있는 아이디예요.');
  db().users[username] = {username, password_hash: hashPassword(password), nickname: nickname.slice(0, 20),
    book_color: 'pink', last_note_at: 0, created_at: nowIso()};
  return {token: makeToken(username)};
}

function login(body) {
  const username = str(body.username).trim();
  const user = db().users[username];
  if (!user) throw new HttpError(401, '이 브라우저와 주소에 등록된 계정이 없어요. 가입한 브라우저와 주소(localhost / 127.0.0.1 포함)가 같은지 확인해 주세요.');
  if (!checkPassword(str(body.password), user.password_hash)) throw new HttpError(401, '비밀번호가 맞지 않아요. 대소문자와 입력 내용을 확인해 주세요.');
  return {token: makeToken(username)};
}

// ---------------------------------------------------------------------------
// 내 정보 · 진행 상황
// ---------------------------------------------------------------------------

function me(_b, user) {
  const out = {user: publicUser(user), ai_enabled: aiEnabled(), interests: Object.keys(FIELDS), today: today()};
  if (user.period_days) {
    const prog = progressOf(user);
    Object.assign(out, {progress: prog, reminder: reminderOf(prog), note: noteAvailable(user, prog)});
  }
  return out;
}

function updateMe(body, user) {
  const firstTime = !user.period_days;
  let interest = str(body.interest).trim();
  if (interest === '없음') interest = '';
  const age = parseInt(body.age, 10) || null;
  const fields = {
    nickname: str(body.nickname || user.nickname).trim().slice(0, 20) || user.nickname,
    age,
    gender: str(body.gender).slice(0, 10),
    education: str(body.education).slice(0, 20),
    major: str(body.major).trim().slice(0, 40),
    interest: interest.slice(0, 500),
  };
  if (['age', 'gender', 'education', 'major'].some(k => !fields[k])) throw new HttpError(400, '필수 항목을 입력해 주세요.');
  if (firstTime) {
    const period = parseInt(body.period_days, 10) || 0;
    if (!PERIODS.includes(period)) throw new HttpError(400, '작성 기간을 30 / 50 / 100일 중에서 골라 주세요.');
    Object.assign(fields, {period_days: period, start_date: today()});
  }
  updateUser(user.username, fields);
  return {ok: true};
}

function setInterest(body, user) {
  const field = str(body.interest).trim().slice(0, 30);
  if (!field) throw new HttpError(400, '분야를 골라 주세요.');
  updateUser(user.username, {interest: field});
  return {ok: true, interest: field};
}

// ---------------------------------------------------------------------------
// 일기
// ---------------------------------------------------------------------------

const listEntries = (_b, user) => ({entries: entriesOf(user.username)});

function getEntry(_b, user, d) {
  const entry = db().entries[user.username]?.[d];
  if (!entry) throw new HttpError(404, '그 날의 일기가 없어요.');
  return {entry};
}

async function saveEntry(body, user) {
  needSetup(user);
  const content = str(body.content).trim();
  const title = str(body.title).trim().slice(0, 60);
  const d = parseDate(body.date) || today();
  const color = BOOK_COLORS.includes(body.color) ? body.color : 'pink';
  if (content.length < 10) throw new HttpError(400, '일기를 조금만 더 써 주세요. (10자 이상)');
  if (content.length > 5000) throw new HttpError(400, '일기는 5,000자까지 쓸 수 있어요.');
  if (!okEntryDate(user, d)) throw new HttpError(400, '작성 기간 안의 오늘 이전 날짜에만 쓸 수 있어요.');

  const existing = db().entries[user.username]?.[d];
  const analysis = await analyzeEntry(profileOf(user), content);
  reload();
  const answered = (existing?.followups || []).filter(f => f.a);
  const asked = new Set(answered.map(f => f.q));
  const followups = [...answered, ...(analysis.followup_questions || []).filter(q => !asked.has(q)).map(q => ({q, a: ''}))];
  const now = nowIso();
  const entry = {entry_date: d, title, content, book_color: color, analysis, followups,
    created_at: existing?.created_at || now, updated_at: now};
  putEntry(user.username, entry);
  updateUser(user.username, {book_color: color});
  const prog = progressOf(user);
  return {entry, analysis, followups, progress: prog, note: noteAvailable(user, prog)};
}

async function saveFollowups(body, user, d) {
  const entry = db().entries[user.username]?.[d];
  if (!entry) throw new HttpError(404, '일기를 찾을 수 없어요.');
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const followups = entry.followups || [];
  followups.forEach((f, i) => {
    if (typeof answers[i] === 'string' && answers[i].trim()) f.a = answers[i].trim().slice(0, 1000);
  });
  const analysis = await analyzeEntry(profileOf(user), entry.content, followups);
  reload();
  analysis.followup_questions = [];
  Object.assign(entry, {followups, analysis, updated_at: nowIso()});
  putEntry(user.username, entry);
  return {analysis, followups};
}

// ---------------------------------------------------------------------------
// 포트폴리오
// ---------------------------------------------------------------------------

async function savePortfolio(user, kind, entries) {
  const data = await generatePortfolio(profileOf(user), entries, kind);
  reload();
  const stamp = kstNow().toISOString().replace(/\D/g, '').slice(0, 14);
  const p = {id: stamp + Math.random().toString(16).slice(2, 6), kind, data, entry_count: entries.length,
    range_start: entries[0].entry_date, range_end: entries.at(-1).entry_date, created_at: nowIso()};
  (db().portfolios[user.username] ||= []).push(p);
  return p;
}

function listPortfolios(_b, user) {
  needSetup(user);
  return {portfolios: portfoliosOf(user.username), progress: progressOf(user)};
}

function getPortfolio(_b, user, pid) {
  const p = portfoliosOf(user.username).find(x => x.id === pid);
  if (!p) throw new HttpError(404, '포트폴리오를 찾을 수 없어요.');
  const entries = entriesOf(user.username).filter(e => p.range_start <= e.entry_date && e.entry_date <= p.range_end);
  return {portfolio: p, entries, user: publicUser(user)};
}

async function makeFinal(_b, user) {
  needSetup(user);
  const prog = progressOf(user);
  if (!prog.complete) throw new HttpError(400, `작성 기간이 끝나면 만들 수 있어요. (${prog.written}/${prog.period}일)`);
  const entries = entriesOf(user.username);
  if (!entries.length) throw new HttpError(400, '일기가 한 편도 없어요.');
  return {id: (await savePortfolio(user, 'final', entries)).id};
}

async function findNote(_b, user) {
  needSetup(user);
  const prog = progressOf(user);
  if (!noteAvailable(user, prog)) throw new HttpError(400, '쪽지가 사라졌어요…');
  const mids = portfoliosOf(user.username).filter(p => p.kind === 'mid');
  const all = entriesOf(user.username);
  const after = all.filter(e => !mids.length || e.entry_date > mids[0].range_end);
  const p = await savePortfolio(user, 'mid', after.length ? after : all);
  updateUser(user.username, {last_note_at: prog.written});
  return {id: p.id};
}

// ---------------------------------------------------------------------------
// 관심사 매칭 (이 브라우저에 있는 계정끼리)
// ---------------------------------------------------------------------------

/* 비교용 키(소문자·띄어쓰기 없음) → 화면에 보일 원래 표기 */
function keywordsOf(username) {
  const words = new Map();
  for (const e of entriesOf(username).slice(-30)) {
    const a = e.analysis || {};
    [...(a.keywords || []), ...(a.skills || [])].forEach(k => {
      const shown = String(k).trim();
      const key = shown.toLowerCase().replace(/\s+/g, '');
      if (key && !words.has(key)) words.set(key, shown);
    });
  }
  return words;
}

const card = u => pick(u, ['username', 'nickname', 'major', 'education', 'interest']);

function match(_b, user) {
  const mine = keywordsOf(user.username);
  const myInterest = (user.interest || '').trim();
  const users = db().users;
  const candidates = [];
  for (const o of Object.values(users)) {
    if (o.username === user.username || !o.period_days) continue;
    const theirs = keywordsOf(o.username);
    const common = [...mine.keys()].filter(w => theirs.has(w)).sort().map(w => mine.get(w));
    const union = new Set([...mine.keys(), ...theirs.keys()]);
    let score = union.size ? common.length / union.size * 60 : 0;
    const oi = o.interest || '';
    if (myInterest && oi && myInterest === oi) score += 40;
    else if (myInterest && oi && myInterest.split(' / ').some(x => oi.split(' / ').includes(x))) score += 25;
    if (score > 0) candidates.push({user: card(o), score: Math.round(Math.min(score, 100)), common: common.slice(0, 6)});
  }
  candidates.sort((a, b) => b.score - a.score);

  const ms = db().matches;
  const sentList = ms.filter(m => m.from_user === user.username);
  const sent = Object.fromEntries(sentList.map(m => [m.to_user, m.status]));
  const received = ms.filter(m => m.to_user === user.username).map(m => {
    const o = users[m.from_user] || {};
    const item = {...card(o), username: m.from_user, message: m.message, status: m.status};

    return item;
  });
  const accepted = sentList.filter(m => m.status === 'accepted')
    .map(m => card(users[m.to_user] || {}));
  return {candidates: candidates.slice(0, 20), sent, received, accepted};
}

function matchRequest(body, user, toUser) {
  if (toUser === user.username) throw new HttpError(400, '자기 자신에게는 요청할 수 없어요.');
  if (!db().users[toUser]) throw new HttpError(404, '사용자를 찾을 수 없어요.');
  if (!db().matches.some(m => m.from_user === user.username && m.to_user === toUser)) {
    notify(toUser, user, 'request', '열람 신청을 보냈어요.');
    db().matches.push({from_user: user.username, to_user: toUser, message: str(body.message).trim().slice(0, 200), status: 'pending'});
  }
  return {ok: true};
}

function matchRespond(body, user, fromUser) {
  if (!['accepted', 'declined'].includes(body.action)) throw new HttpError(400, '잘못된 요청이에요.');
  const m = db().matches.find(x => x.from_user === fromUser && x.to_user === user.username);
  if (!m) throw new HttpError(404, '요청을 찾을 수 없어요.');
  if (m.status !== 'pending') throw new HttpError(409, '이미 응답한 신청이에요.');
  m.status = body.action;
  notify(fromUser, user, body.action, body.action === 'accepted' ? '열람 신청을 수락했어요. 함께 성장해 봐요!' : '이번에는 함께하지 못하지만 다음 이야기를 응원해요.');
  const room = body.action === 'accepted' ? ensureRoom(fromUser, user.username) : null;
  return {ok: true, room_id: room?.id || null};
}

// ---------------------------------------------------------------------------
// 수신자 소유권을 인증 사용자 기준으로 검사한다.
function notify(recipient, sender, kind, text) {
  (db().notifications ||= []).push({id: uuid(), recipient, kind,
    text: (sender.nickname || sender.username) + '님이 ' + text, created_at: nowIso(), read: false});
}
function notifications(_body, user) {
  const items = (db().notifications || []).filter(n => n.recipient === user.username).reverse();
  return {items, unread: items.filter(n => !n.read).length};
}
function readNotification(body, user, id) {
  const item = (db().notifications || []).find(n => n.id === id && n.recipient === user.username);
  if (!item) throw new HttpError(404, '알림을 찾을 수 없어요.');
  if (typeof body.read !== 'boolean') throw new HttpError(400, '읽음 상태가 필요해요.');
  item.read = body.read;
  return {ok: true};
}

// 두 참가자의 방은 방향에 관계없이 하나만 존재한다. 수락과 같은 저장에 포함된다.
function ensureRoom(a, b) {
  const rooms = db().chat_rooms ||= [];
  let room = rooms.find(r => r.members.includes(a) && r.members.includes(b));
  if (!room) {room = {id: uuid(), members: [a, b].sort(), messages: [], created_at: nowIso()}; rooms.push(room);}
  return room;
}
function listChats(_body, user) {
  let changed = false;
  // 기존에 수락한 매칭도 최초 조회 시 안전하게 방을 연결한다.
  for (const m of db().matches.filter(m => m.status === 'accepted' && [m.from_user, m.to_user].includes(user.username))) {
    const before = (db().chat_rooms || []).length;
    ensureRoom(m.from_user, m.to_user);
    changed ||= before !== db().chat_rooms.length;
  }
  if (changed) save();
  return {rooms: (db().chat_rooms || []).filter(r => r.members.includes(user.username)).map(r => ({id: r.id,
    partner: card(db().users[r.members.find(n => n !== user.username)]), created_at: r.created_at,
    last_message: r.messages.at(-1)?.content || ''}))};
}
function ownedRoom(user, id) {
  const room = (db().chat_rooms || []).find(r => r.id === id && r.members.includes(user.username));
  if (!room) throw new HttpError(404, '대화방을 찾을 수 없어요.');
  return room;
}
function chatMessages(_body, user, id, before) {
  const room = ownedRoom(user, id);
  const all = room.messages.filter(m => !before || m.seq < Number(before));
  return {messages: all.slice(-50), has_more: all.length > 50};
}
function sendMessage(body, user, id) {
  const room = ownedRoom(user, id);
  const content = str(body.content).trim();
  if (!content || content.length > 2000) throw new HttpError(400, '메시지는 1~2,000자로 적어 주세요.');
  if (!/^[a-f0-9-]{36}$/.test(body.client_id || '')) throw new HttpError(400, '메시지 식별자를 확인해 주세요.');
  const old = room.messages.find(m => m.sender === user.username && m.client_id === body.client_id);
  if (old) return {message: old};
  if (room.messages.filter(m => m.sender === user.username && Date.now() - Date.parse(m.created_at) < 60000).length >= 30) throw new HttpError(429, '대화가 너무 빨라요. 잠시 후 다시 보내 주세요.');
  const message = {seq: (room.messages.at(-1)?.seq || 0) + 1, sender: user.username,
    content, client_id: body.client_id, created_at: nowIso()};
  room.messages.push(message);
  return {message};
}

// 라우팅
// ---------------------------------------------------------------------------

const DATE = '(\\d{4}-\\d{2}-\\d{2})';
const NAME = '([A-Za-z0-9_.-]{1,30})';
const ROUTES = [
  ['GET', '/api/health', () => ({ok: true, ai: aiEnabled()}), false],
  ['POST', '/api/signup', signup, false],
  ['POST', '/api/login', login, false],
  ['POST', '/api/demo/reset', resetDemo, false],
  ['GET', '/api/me', me, true],
  ['PUT', '/api/me', updateMe, true],
  ['POST', '/api/interest', setInterest, true],
  ['GET', '/api/entries', listEntries, true],
  ['POST', '/api/entries', saveEntry, true],
  ['GET', `/api/entries/${DATE}`, getEntry, true],
  ['POST', `/api/entries/${DATE}/followups`, saveFollowups, true],
  ['GET', '/api/portfolios', listPortfolios, true],
  ['POST', '/api/portfolios/final', makeFinal, true],
  ['GET', '/api/portfolios/(\\w+)', getPortfolio, true],
  ['POST', '/api/note', findNote, true],
  ['GET', '/api/notifications', notifications, true],
  ['PUT', '/api/notifications/([a-f0-9-]{36})', readNotification, true],
  ['GET', '/api/chats', listChats, true],
  ['GET', '/api/chats/([a-f0-9-]{36})/messages', chatMessages, true],
  ['GET', '/api/chats/([a-f0-9-]{36})/messages/before/([0-9]+)', chatMessages, true],
  ['POST', '/api/chats/([a-f0-9-]{36})/messages', sendMessage, true],
  ['GET', '/api/match', match, true],
  ['POST', `/api/match/respond/${NAME}`, matchRespond, true],
  ['POST', `/api/match/${NAME}`, matchRequest, true],
].map(([m, p, fn, auth]) => [m, new RegExp(`^${p}$`), fn, auth]);

/* fetch 대신 쓰는 함수: {status, data} 를 돌려준다 */
export async function handle(method, path, body, token) {
  try {
    // 다른 탭의 계정 변경을 반영한다.
    memoryDb = null;
    for (const [m, re, fn, auth] of ROUTES) {
      const hit = path.match(re);
      if (m !== method || !hit) continue;
      let user = null;
      if (auth) {
        const username = readToken(token);
        user = username ? db().users[username] : null;
        if (!user) throw new HttpError(401, '로그인이 필요해요.');
      }
      const data = await fn(body && typeof body === 'object' ? body : {}, user, ...hit.slice(1));
      if (method !== 'GET' && path !== '/api/login') save();
      return {status: 200, data: JSON.parse(JSON.stringify(data))};
    }
    throw new HttpError(404, '없는 주소예요.');
  } catch (err) {
    if (err instanceof HttpError) return {status: err.status, data: {error: err.message}};
    console.error(err);
    return {status: 500, data: {error: '문제가 생겼어요. 잠시 후 다시 시도해 주세요.'}};
  }
}
