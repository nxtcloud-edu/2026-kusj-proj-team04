import {api, ask, boot, esc, hodam, link, toast} from '../common.js';

await boot('match');
const app = document.getElementById('app');
const STATUS = {pending: '⏳ 신청 보냄', accepted: '✅ 매칭 성사!', declined: '다음 기회에…'};

async function render() {
  const m = await api('/api/match');
  app.innerHTML = `
  <div class="container">
    <section class="window">
      ${hodam('wave', '관심 분야와 일기 키워드가 비슷한 이용자를 모았어요. 함께 프로젝트를 해 보고 싶다면 <b>열람 신청</b>을 보내 보세요! 상대가 수락하면 서로의 연락처가 공개돼요.')}
      ${m.has_contact ? '' : `<p class="flash mt">연락처가 비어 있어요. <a href="${link('setup')}">내 정보</a>에서 입력해 두면 매칭 후 상대가 연락할 수 있어요.</p>`}

      ${m.received.length ? `<h2 class="mt">받은 신청</h2><div class="match-list">${m.received.map(r => `
        <div class="match-card" data-from="${esc(r.username)}">
          <h3>${esc(r.nickname || r.username)}</h3>
          <p class="muted" style="margin:0">${esc(r.major || '-')} · ${esc(r.interest || '관심 분야 탐색 중')}</p>
          ${r.message ? `<p>“${esc(r.message)}”</p>` : ''}
          ${r.status === 'pending'
            ? '<div class="btn-row"><button class="btn sage" data-act="accepted">수락</button><button class="btn secondary" data-act="declined">거절</button></div>'
            : r.status === 'accepted' ? `<p>✅ 수락함 · 연락처: <b>${esc(r.contact || '(미입력)')}</b></p>` : '<p class="muted">거절함</p>'}
        </div>`).join('')}</div>` : ''}

      ${m.accepted.length ? `<h2 class="mt">성사된 매칭</h2><div class="match-list">${m.accepted.map(a => `
        <div class="match-card"><h3>${esc(a.nickname)}</h3><p class="muted" style="margin:0">${esc(a.interest || '-')}</p>
        <p>연락처: <b>${esc(a.contact || '(미입력)')}</b></p></div>`).join('')}</div>` : ''}

      <h2 class="mt">나와 비슷한 이용자</h2>
      ${m.candidates.length ? `<div class="match-list">${m.candidates.map(c => `
        <div class="match-card">
          <span class="score">${c.score}%</span>
          <h3>${esc(c.user.nickname)}</h3>
          <p class="muted" style="margin:0">${esc(c.user.major || '-')} · ${esc(c.user.education || '-')}</p>
          <p style="margin:4px 0">관심 분야: <b>${esc(c.user.interest || '탐색 중')}</b></p>
          ${c.common.length ? `<ul class="chips">${c.common.map(k => `<li>${esc(k)}</li>`).join('')}</ul>` : ''}
          ${m.sent[c.user.username] ? `<p class="muted">${STATUS[m.sent[c.user.username]]}</p>`
            : `<button class="btn" data-to="${esc(c.user.username)}" data-name="${esc(c.user.nickname)}">열람 신청</button>`}
        </div>`).join('')}</div>`
        : '<p class="muted">아직 비슷한 이용자가 없어요. 관심 분야를 정하거나 일기를 더 쓰면 매칭 확률이 올라가요.</p>'}
    </section>
  </div>`;

  app.querySelectorAll('button[data-to]').forEach(b => b.addEventListener('click', async () => {
    const message = await ask({
      title: `${b.dataset.name}님에게 열람 신청`,
      message: '함께하고 싶은 이유를 한마디 남겨 보세요. (선택)\n상대가 수락하면 서로의 연락처가 공개돼요.',
      input: {value: '같이 프로젝트 해 보실래요?', label: '보낼 한마디', maxLength: 200},
      ok: '신청 보내기', pose: 'wave',
    });
    if (message === null) return;
    try { await api(`/api/match/${encodeURIComponent(b.dataset.to)}`, {message}); toast('신청을 보냈어요!'); render(); }
    catch (e) { toast(e.message); }
  }));
  app.querySelectorAll('[data-from] button[data-act]').forEach(b => b.addEventListener('click', async () => {
    const from = b.closest('[data-from]').dataset.from;
    try { await api(`/api/match/respond/${encodeURIComponent(from)}`, {action: b.dataset.act}); render(); }
    catch (e) { toast(e.message); }
  }));
}

await render();
