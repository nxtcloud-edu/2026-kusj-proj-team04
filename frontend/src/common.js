/* 모든 화면이 함께 쓰는 도우미: API 호출, 로그인 토큰, 상단 메뉴, 토스트, 작성 알림 */
import './style.css';

// VITE_API_URL 이 비어 있으면 서버 없이 브라우저 안에서 동작한다 (src/local/, 데이터는 localStorage).
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const LOCAL_MODE = !API_URL;
const TOKEN_KEY = 'kyunghum-token';
let memoryToken = null;

export const asset = p => `/assets/${p}`;
export const BOOK_COLORS = ['pink', 'blue', 'sage', 'yellow', 'lavender', 'peach', 'teal'];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || memoryToken; } catch (_) { return memoryToken; }
}
export function setToken(t) {
  memoryToken = t;
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (_) { /* 저장소 사용 불가 */ }
}

export function go(page, params) {
  const q = params ? '?' + new URLSearchParams(params).toString() : '';
  location.href = `/${page}.html${q}`;
}
export const link = (page, params) => `/${page}.html${params ? '?' + new URLSearchParams(params).toString() : ''}`;
export const param = name => new URLSearchParams(location.search).get(name);

export async function api(path, body, method) {
  const headers = {'Content-Type': 'application/json'};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const verb = method || (body === undefined ? 'GET' : 'POST');
  let res, data = {};
  if (LOCAL_MODE) {
    const {handle} = await import('./local/server.js');
    const out = await handle(verb, path, body === undefined ? {} : JSON.parse(JSON.stringify(body)), token);
    res = {status: out.status, ok: out.status < 400};
    data = out.data;
  } else {
    try {
      res = await fetch(API_URL + path, {
        method: verb,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (_) {
      throw new Error('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    }
    try { data = await res.json(); } catch (_) { /* 빈 응답 */ }
  }
  if (res.status === 401 && path !== '/api/login') {
    setToken(null);
    flash('다시 로그인해 주세요.');
    go('index');
    throw new Error(data.error || '로그인이 필요해요.');
  }
  if (!res.ok) throw new Error(data.error || `요청에 실패했어요 (${res.status})`);
  return data;
}

/* 페이지 이동 후에 보여 줄 한 줄 메시지 */
export function flash(msg) {
  try { sessionStorage.setItem('kyunghum-flash', msg); } catch (_) { /* 무시 */ }
}
export function showFlash(container) {
  let msg = null;
  try { msg = sessionStorage.getItem('kyunghum-flash'); sessionStorage.removeItem('kyunghum-flash'); } catch (_) { /* 무시 */ }
  if (msg && container) container.insertAdjacentHTML('afterbegin', `<div class="flash">${esc(msg)}</div>`);
}

let toastTimer;
export function toast(msg, ms = 3000) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

export function thinkingHTML(text) {
  return `<div class="thinking"><img src="${asset('character/hodam_read.png')}" alt=""><p><b>${esc(text)}</b><br><span class="muted">잠시만 기다려 주세요.</span></p></div>`;
}

/* 로그인 확인 + 상단 메뉴. setup:false 이면 기간 설정 전이어도 통과 */
export async function boot(active, {setup = true} = {}) {
  if (!getToken()) { go('index'); throw new Error('login required'); }
  const me = await api('/api/me');
  if (setup && !me.user.period_days) { go('setup'); throw new Error('setup required'); }
  renderTopbar(active);
  startReminder(me);
  return me;
}

function renderTopbar(active) {
  const items = [
    ['library', 'home', '로비'], ['shelf', 'bookshelf', '책장'], ['portfolio', 'book', '포트폴리오'],
    ['match', 'people', '매칭'], ['setup', 'pencil', '내 정보'],
  ];
  const header = document.createElement('header');
  header.className = 'topbar';
  header.innerHTML = `
    <a class="brand" href="${link('library')}"><img class="pixel" src="${asset('objects/crest_book.png')}" alt="">경험 도서관</a>
    <nav>
      ${items.map(([p, icon, label]) => `<a href="${link(p)}" class="${p === active ? 'active' : ''}"><img class="pixel" src="${asset(`icons/32/icon_${icon}.png`)}" alt="">${label}</a>`).join('')}
      <a href="#" id="logout">나가기</a>
    </nav>
    <button class="bell" id="bell" type="button" title="작성 알림"><img class="pixel" src="${asset('icons/32/icon_bell.png')}" alt="알림"><span class="dot"></span></button>`;
  document.body.prepend(header);
  header.querySelector('#logout').addEventListener('click', e => { e.preventDefault(); setToken(null); go('index'); });
}

/* 작성 독촉 알림: 종 아이콘 + 브라우저 알림 */
function startReminder(me) {
  const bell = document.getElementById('bell');
  if (!bell) return;
  let last = me.reminder || null;
  const apply = (notify) => {
    bell.classList.toggle('on', !!last);
    bell.title = last ? last.text : (me.progress ? '오늘 일기를 썼어요!' : '작성 기간을 정하면 알림을 보내 드려요.');
    if (last && notify && 'Notification' in window && Notification.permission === 'granted') {
      const key = 'hodam-notified-' + new Date().toDateString() + '-' + last.level;
      let seen = false;
      try { seen = !!localStorage.getItem(key); localStorage.setItem(key, '1'); } catch (_) { /* 무시 */ }
      if (!seen) new Notification('경험 도서관 · 호담', {body: last.text, icon: asset('character/hodam_avatar.png')});
    }
  };
  bell.addEventListener('click', async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (_) { /* 무시 */ }
    }
    toast(last ? last.text : '오늘 일기를 이미 썼어요. 멋져요! 🐯', 4000);
  });
  apply(true);
  setInterval(async () => {
    try { last = (await api('/api/me')).reminder || null; apply(true); } catch (_) { /* 무시 */ }
  }, 30 * 60 * 1000);
}

/* 쪽지 발견 → 중간 포트폴리오 */
export async function discoverNote(note) {
  if (note.classList.contains('found')) return;
  note.classList.add('found');
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(52,38,50,.6);display:grid;place-items:center;z-index:3000;padding:16px';
  overlay.innerHTML = `<div class="dialog" style="max-width:520px;width:100%;text-align:center">
      <img src="${asset('objects/note_hidden_glow.png')}" alt="" style="width:120px;image-rendering:pixelated">
      <h2>책장 사이에서 쪽지를 발견했다!</h2>
      <p>“지금까지 쌓은 기록, 한번 묶어 볼래?” — 호담</p>
      ${thinkingHTML('중간 결과물 포트폴리오를 엮는 중…')}
    </div>`;
  document.body.appendChild(overlay);
  try {
    const data = await api('/api/note', {});
    go('book', {id: data.id});
  } catch (e) {
    overlay.remove();
    toast(e.message);
  }
}

export async function makeFinalPortfolio(btn) {
  btn.disabled = true;
  const old = btn.innerHTML;
  btn.textContent = '호담이가 책을 엮는 중… (최대 30초)';
  try {
    const data = await api('/api/portfolios/final', {});
    go('book', {id: data.id});
  } catch (e) {
    toast(e.message);
    btn.disabled = false;
    btn.innerHTML = old;
  }
}

/* 9-slice 호담 말풍선 */
export function hodam(pose, text, extra = '') {
  return `<div class="hodam">
    <img class="char" src="${asset(`character/hodam_${pose}.png`)}" alt="호담">
    <div class="bubble"><span class="name">호담</span><p style="margin:0">${text}</p>${extra}</div>
  </div>`;
}

export const progressBar = pct => `<div class="progress" aria-label="작성 진행률 ${pct}%"><div class="fill" style="width: calc((100% - 16px) * ${pct / 100})"></div></div>`;
export const REQ = '<span class="req" title="필수 입력">⁕</span>';
