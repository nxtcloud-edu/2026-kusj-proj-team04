import {api, boot, esc, hodam, toast, go, link} from '../common.js';

await boot('match');
const app = document.getElementById('app');
const STATUS = {pending: '⏳ 신청 보냄', accepted: '✅ 매칭 성사!', declined: '다음 기회에…'};

async function render() {
  const m = await api('/api/match');
  app.innerHTML = `
  <div class="container">
    <section class="window">
      ${hodam('wave', '관심 분야와 일기 키워드가 비슷한 이용자를 모았어요. 함께 프로젝트를 해 보고 싶다면 <b>열람 신청</b>을 보내 보세요! 수락하면 둘만의 대화방이 자동으로 열려요. 연락처를 나누지 않고 여기서 이야기해 보세요.')}

      ${m.received.length ? `<h2 class="mt">받은 신청</h2><div class="match-list">${m.received.map(r => `
        <div class="match-card" data-from="${esc(r.username)}">
          <h3>${esc(r.nickname || r.username)}</h3>
          <p class="muted" style="margin:0">${esc(r.major || '-')} · ${esc(r.interest || '관심 분야 탐색 중')}</p>
          ${r.message ? `<p>“${esc(r.message)}”</p>` : ''}
          ${r.status === 'pending'
            ? '<div class="btn-row"><button class="btn sage" data-act="accepted">수락</button><button class="btn secondary" data-act="declined">거절</button></div>'
            : r.status === 'accepted' ? `<p>✅ 수락함 · 도서관 알림함에 소식을 전했어요.</p>` : '<p class="muted">거절함</p>'}
        </div>`).join('')}</div>` : ''}

      ${m.accepted.length ? `<h2 class="mt">성사된 매칭</h2><div class="match-list">${m.accepted.map(a => `
        <div class="match-card"><h3>${esc(a.nickname)}</h3><p class="muted" style="margin:0">${esc(a.interest || '-')}</p>
        <p>함께 성장할 동료가 되었어요. 아래 대화하기에서 이야기해 보세요.</p></div>`).join('')}</div>` : ''}

      <p class="mt"><a class="btn sage" href="${link('chat')}">동료와 대화하기 →</a></p><h2 class="mt">나와 비슷한 이용자</h2>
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

  app.querySelectorAll('button[data-to]').forEach(b => b.addEventListener('click', () => {
    const form = document.createElement('form');
    form.className = 'match-letter mt';
    form.innerHTML = '<label>동료에게 남길 한마디 (선택)<textarea name="message" maxlength="200" rows="3">같이 프로젝트 해 보실래요?</textarea></label><div class="btn-row"><button class="btn" type="submit">신청 전하기</button><button class="btn secondary" type="button" data-cancel>접어 두기</button></div>';
    b.hidden = true; b.after(form); form.querySelector('textarea').focus();
    form.querySelector('[data-cancel]').onclick = () => {form.remove(); b.hidden = false; b.focus();};
    form.addEventListener('submit', async e => {
      e.preventDefault(); const submit = form.querySelector('[type=submit]'); submit.disabled = true;
      try {await api('/api/match/' + encodeURIComponent(b.dataset.to), {message: form.elements.message.value}); toast('사서의 소식함으로 신청을 전했어요!'); await render();}
      catch (err) {toast(err.message); submit.disabled = false;}
    });
  }));
  app.querySelectorAll('[data-from] button[data-act]').forEach(b => b.addEventListener('click', async () => {
    const from = b.closest('[data-from]').dataset.from;
    try { const result = await api(`/api/match/respond/${encodeURIComponent(from)}`, {action: b.dataset.act}); if (result.room_id) go('chat', {room: result.room_id}); else await render(); }
    catch (e) { toast(e.message); }
  }));
}

await render();
