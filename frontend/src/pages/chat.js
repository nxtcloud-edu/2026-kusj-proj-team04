import {api, boot, esc, hodam, param, toast} from '../common.js';
import {uuid} from '../uuid.js';

const {user} = await boot('chat');
const app = document.getElementById('app');
app.innerHTML = `<div class="container"><section class="window">
  ${hodam('read', '함께할 동료를 만났군요! 이곳은 매칭된 두 사람만 들어올 수 있는 대화방이에요.')}
  <div class="chat-layout mt"><aside><h2>동료의 대화방</h2><div id="chat-rooms"></div></aside>
  <section class="chat-desk" aria-label="동료와 대화"><h2 id="chat-title">대화방을 골라 주세요</h2>
    <p class="hint">도착한 편지는 약 4초마다 확인해요.</p><button class="text-btn" id="chat-older" hidden>이전 편지 보기</button>
    <div id="chat-messages" class="chat-messages" role="log" aria-label="주고받은 편지" aria-live="polite"></div>
    <p id="chat-status" role="status"></p>
    <form id="chat-form" hidden><label for="chat-content">동료에게 남길 이야기</label>
      <textarea id="chat-content" maxlength="2000" rows="3" required placeholder="어떤 프로젝트를 함께 해 볼까요?"></textarea>
      <button class="btn mt" type="submit">편지 보내기</button></form>
  </section></div></section></div>`;
const roomsEl = document.getElementById('chat-rooms'), messagesEl = document.getElementById('chat-messages');
const title = document.getElementById('chat-title'), status = document.getElementById('chat-status');
const form = document.getElementById('chat-form'), input = document.getElementById('chat-content'), older = document.getElementById('chat-older');
let rooms = [], selected = null, generation = 0, messages = new Map(), polling = false, sending = false;
let pending = null;
const drafts = new Map();

function appendMessages(items) {
  const atBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 60;
  for (const m of items) {
    if (messages.has(m.seq)) continue;
    messages.set(m.seq, m);
    const el = document.createElement('article'); el.dataset.seq = m.seq;
    el.className = 'chat-letter' + (m.sender === user.username ? ' mine' : '');
    el.innerHTML = `<b>${m.sender === user.username ? '나' : esc(rooms.find(r => r.id === selected)?.partner.nickname || m.sender)}</b><p>${esc(m.content)}</p><time>${esc(new Date(m.created_at).toLocaleString())}</time>`;
    const next = [...messagesEl.children].find(child => Number(child.dataset.seq) > m.seq);
    messagesEl.insertBefore(el, next || null);
  }
  if (atBottom) messagesEl.scrollTop = messagesEl.scrollHeight;
}
async function refreshMessages(history = false) {
  if (!selected || polling && !history) return;
  const room = selected, ticket = generation; polling = true;
  older.disabled = true;
  const before = Math.min(...messages.keys());
  try {
    const data = await api(`/api/chats/${room}/messages${history && Number.isFinite(before) ? '/before/' + before : ''}`);
    if (ticket !== generation) return;
    const height = messagesEl.scrollHeight, top = messagesEl.scrollTop;
    appendMessages(data.messages);
    if (history) messagesEl.scrollTop = top + messagesEl.scrollHeight - height;
    if (history || messages.size <= 50) older.hidden = !data.has_more;
    status.textContent = messages.size ? '' : '첫 편지를 남겨 보세요.';
  } catch (err) {if (ticket === generation) status.textContent = '편지를 확인하지 못했어요. ' + err.message;}
  finally {if (ticket === generation) {polling = false; older.disabled = false;}}
}
async function selectRoom(id) {
  if (sending || id === selected) return;
  if (selected) drafts.set(selected, input.value);
  selected = id; generation++; polling = false; pending = null; messages = new Map(); messagesEl.replaceChildren();
  input.value = drafts.get(id) || ''; form.hidden = false; older.hidden = true;
  title.textContent = (rooms.find(r => r.id === id)?.partner.nickname || '동료') + '님과의 이야기';
  status.textContent = '편지를 가져오는 중…';
  roomsEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.room === id)));
  window.history.replaceState(null, '', '?room=' + encodeURIComponent(id));
  await refreshMessages();
}
async function refreshRooms() {
  try {
    rooms = (await api('/api/chats')).rooms;
    const focused = document.activeElement?.dataset.room;
    roomsEl.innerHTML = rooms.length ? rooms.map(r => `<button class="chat-room" data-room="${esc(r.id)}" aria-pressed="${r.id === selected}"><b>${esc(r.partner.nickname || r.partner.username)}</b><small>${esc(r.last_message.slice(0, 40) || '첫 이야기를 기다려요')}</small></button>`).join('') : '<p class="muted">매칭 신청을 수락하면 둘만의 방이 생겨요.</p>';
    roomsEl.querySelectorAll('button').forEach(b => {b.onclick = () => selectRoom(b.dataset.room); if (b.dataset.room === focused) b.focus({preventScroll: true});});
    if (!selected && rooms.length) {
      const requested = param('room');
      if (requested && !rooms.some(r => r.id === requested)) toast('참여 중인 대화방을 골라 주세요.');
      await selectRoom(rooms.some(r => r.id === requested) ? requested : rooms[0].id);
    }
  } catch (err) {status.textContent = err.message;}
}
form.addEventListener('submit', async e => {
  e.preventDefault(); if (sending || !selected || !input.value.trim()) return;
  const room = selected, content = input.value.trim();
  if (!pending || pending.content !== content) pending = {content, client_id: uuid()};
  sending = true; const button = form.querySelector('button'); button.disabled = true; input.readOnly = true;
  try {
    const data = await api(`/api/chats/${room}/messages`, pending);
    appendMessages([data.message]); messagesEl.scrollTop = messagesEl.scrollHeight;
    input.value = ''; drafts.delete(room); pending = null; status.textContent = '편지를 전했어요.';
  } catch (err) {status.textContent = err.message + ' 작성한 내용은 남겨 두었어요. 다시 보내 주세요.';}
  finally {sending = false; button.disabled = false; input.readOnly = false; input.focus();}
});
older.onclick = () => refreshMessages(true);
await refreshRooms();
const timer = setInterval(async () => {if (!document.hidden) {await refreshMessages(); await refreshRooms();}}, 4000);
const visible = () => {if (!document.hidden) {refreshMessages(); refreshRooms();}};
document.addEventListener('visibilitychange', visible);
window.addEventListener('pagehide', () => {clearInterval(timer); document.removeEventListener('visibilitychange', visible);}, {once: true});
