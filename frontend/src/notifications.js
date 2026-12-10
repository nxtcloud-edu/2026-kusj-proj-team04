import {api, esc, link} from './common.js';

export function initNotifications(reminder) {
  const bell = document.getElementById('bell');
  bell.title = '도서관 알림함'; bell.setAttribute('aria-label', '도서관 알림함');
  bell.setAttribute('aria-expanded', 'false'); bell.setAttribute('aria-controls', 'library-notifications');
  const panel = document.createElement('aside');
  panel.id = 'library-notifications'; panel.className = 'notification-box panel'; panel.hidden = true;
  panel.setAttribute('aria-label', '도서관 알림함');
  document.body.append(panel);
  let items = [], refreshing = false;
  const render = () => {
    const unread = items.filter(n => !n.read).length;
    bell.querySelector('.dot').textContent = unread > 99 ? '99+' : unread;
    bell.classList.toggle('on', unread > 0);
    bell.setAttribute('aria-label', `도서관 알림함, 읽지 않은 알림 ${unread}개`);
    const focused = panel.contains(document.activeElement) ? document.activeElement.dataset.id || 'close' : null;
    panel.innerHTML = `<div class="conversation-head"><h3>사서의 소식함</h3><button class="text-btn" data-close>닫기 ×</button></div>
      ${reminder ? `<p class="hint">호담의 메모 · ${esc(reminder.text)}</p>` : ''}
      <div role="status" class="sr-only">읽지 않은 알림 ${unread}개</div>
      ${items.length ? items.map(n => `<article class="notification-letter ${n.read ? 'read' : ''}"><p>${esc(n.text)}</p><small>${esc(new Date(n.created_at).toLocaleString())}</small>
      <div class="btn-row"><a href="${link('match')}">게시판으로</a><button class="text-btn" data-id="${esc(n.id)}" data-read="${!n.read}">${n.read ? '읽지 않음으로' : '읽음으로'}</button></div></article>`).join('') : '<p>아직 도착한 소식이 없어요.</p>'}`;
    panel.querySelector('[data-close]').onclick = close;
    if (focused) (focused === 'close' ? panel.querySelector('[data-close]') : panel.querySelector('[data-id="' + focused + '"]'))?.focus({preventScroll: true});
    panel.querySelectorAll('[data-id]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try {await api(`/api/notifications/${b.dataset.id}`, {read: b.dataset.read === 'true'}, 'PUT'); await refresh();}
      catch (err) {b.disabled = false; status(err.message);}
    });
  };
  const status = message => {let el = panel.querySelector('[data-error]'); if (!el) {el = document.createElement('p'); el.dataset.error = ''; el.setAttribute('role', 'alert'); panel.append(el);} el.textContent = message;};
  function close() {panel.hidden = true; bell.setAttribute('aria-expanded', 'false'); bell.focus();}
  async function refresh() {
    if (refreshing) return; refreshing = true;
    try {items = (await api('/api/notifications')).items; render();}
    catch (err) {if (!panel.hidden) status(err.message);}
    finally {refreshing = false;}
  }
  bell.onclick = () => {panel.hidden = !panel.hidden; bell.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) {refresh(); panel.querySelector('[data-close]')?.focus();}};
  document.addEventListener('keydown', e => {if (e.key === 'Escape' && !panel.hidden) close();});
  document.addEventListener('pointerdown', e => {if (!panel.hidden && !panel.contains(e.target) && !bell.contains(e.target)) close();});
  document.addEventListener('visibilitychange', () => {if (!document.hidden) refresh();});
  window.addEventListener('storage', refresh);
  setInterval(() => {if (!document.hidden) refresh();}, 20000);
  render(); refresh();
}
