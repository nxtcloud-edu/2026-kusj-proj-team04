/* 경험 도서관 공통 스크립트 */

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

let toastTimer;
function toast(msg, ms = 3000) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

async function api(url, body, method = 'POST') {
  const res = await fetch(url, {
    method,
    headers: {'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch (_) { /* 비어 있는 응답 */ }
  if (!res.ok) throw new Error(data.error || `요청에 실패했어요 (${res.status})`);
  return data;
}

const asset = p => `${window.STATIC}assets/${p}`;

function thinkingHTML(text) {
  return `<div class="thinking"><img src="${asset('character/hodam_read.png')}" alt=""><p><b>${esc(text)}</b><br><span class="muted">잠시만 기다려 주세요.</span></p></div>`;
}

/* ---------- 하루 요약 카드 ---------- */
function renderSummary(el, entryId, a, followups, interest) {
  if (!a) { el.hidden = true; return; }
  el.hidden = false;
  const pose = a.achieved ? 'cheer' : 'think';
  const list = (arr, cls = '') => (arr && arr.length) ? `<ul class="chips ${cls}">${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const icon = name => `<img src="${asset('icons/32/icon_' + name + '.png')}" alt="">`;

  let html = `
    <div class="hodam">
      <img class="char" src="${asset('character/hodam_' + pose + '.png')}" alt="호담">
      <div class="bubble">
        <span class="name">호담의 하루 요약</span>
        ${a.source === 'rule' ? '<span class="badge" title="API 키가 없어 규칙 기반으로 요약했어요">기본 요약</span>' : ''}
        <p class="headline" style="margin:4px 0">${esc(a.headline)}</p>
        <p style="margin:0">${esc(a.summary)}</p>
      </div>
    </div>`;

  if (a.achievements && a.achievements.length) {
    html += `<div class="box"><h3>${icon('sparkle')}오늘의 성과</h3><ul>${a.achievements.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }
  if ((a.skills && a.skills.length) || (a.keywords && a.keywords.length)) {
    html += `<div class="box"><h3>${icon('tag')}역량 · 키워드</h3>${list(a.skills)}${list(a.keywords, 'pink')}</div>`;
  }
  if (a.question) {
    html += `<div class="box"><h3>${icon('question')}호담이의 질문</h3><p style="margin:0">${esc(a.question)}</p></div>`;
  }
  if (a.recommendations && a.recommendations.length) {
    html += `<div class="box"><h3>${icon('chart')}${a.achieved ? '다음 단계' : '이런 활동은 어때요?'}</h3><ul>${a.recommendations.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }
  // 관심 분야 추천 (관심 분야 '없음' 사용자)
  if (!interest && a.suggested_fields && a.suggested_fields.length) {
    html += `<div class="box" id="field-box"><h3>${icon('heart')}관심 분야 추천</h3>
      <p style="margin:0 0 8px">${esc(a.field_message || '오늘 이런 활동을 했네요! 이런 분야는 어때요?')}</p>
      <div class="btn-row">${a.suggested_fields.map(f => `<button class="btn sage" type="button" data-field="${esc(f)}">${esc(f)}로 정하기</button>`).join('')}</div></div>`;
  }
  // 추가 질문
  const pending = (followups || []).filter(f => !f.a);
  const answered = (followups || []).filter(f => f.a);
  if (pending.length) {
    html += `<div class="box" id="fq-box"><h3>${icon('pencil')}추가 질문 <span class="muted" style="font-weight:400">— 포트폴리오에 쓸 재료가 조금 부족해요!</span></h3>
      ${(followups || []).map((f, i) => f.a ? '' : `<div class="followup-q"><p>Q. ${esc(f.q)}</p><textarea data-i="${i}" maxlength="1000" placeholder="짧게라도 답해 주면 포트폴리오가 풍성해져요"></textarea></div>`).join('')}
      <div class="btn-row mt"><button class="btn" type="button" id="fq-save">답변 남기기</button><span class="muted">건너뛰어도 괜찮아요.</span></div></div>`;
  }
  if (answered.length) {
    html += `<div class="box"><h3>${icon('check')}추가 질문 답변</h3>${answered.map(f => `<p style="margin:0 0 6px"><b>Q. ${esc(f.q)}</b><br>A. ${esc(f.a)}</p>`).join('')}</div>`;
  }
  el.innerHTML = html;

  el.querySelectorAll('[data-field]').forEach(b => b.addEventListener('click', async () => {
    try {
      await api('/api/interest', {interest: b.dataset.field});
      document.getElementById('field-box').innerHTML = `<h3>${icon('heart')}관심 분야 추천</h3><p style="margin:0">좋아요! 이제 <b>${esc(b.dataset.field)}</b> 중심으로 요약해 드릴게요.</p>`;
      toast(`관심 분야를 '${b.dataset.field}'(으)로 정했어요!`);
    } catch (e) { toast(e.message); }
  }));

  const save = el.querySelector('#fq-save');
  if (save) save.addEventListener('click', async () => {
    const answers = (followups || []).map((f, i) => {
      const t = el.querySelector(`textarea[data-i="${i}"]`);
      return t ? t.value : '';
    });
    if (!answers.some(x => x.trim())) return toast('한 개 이상 답해 주세요.');
    save.disabled = true;
    const box = el.querySelector('#fq-box');
    box.innerHTML = thinkingHTML('답변을 반영해 다시 요약하고 있어요…');
    try {
      const data = await api(`/api/entries/${entryId}/followups`, {answers});
      renderSummary(el, entryId, data.analysis, data.followups, interest);
      toast('답변을 포트폴리오 재료로 담았어요!');
    } catch (e) { toast(e.message); save.disabled = false; }
  });
}

/* ---------- 포트폴리오 ---------- */
async function makeFinalPortfolio(btn) {
  btn.disabled = true;
  const old = btn.innerHTML;
  btn.textContent = '호담이가 책을 엮는 중… (최대 1분)';
  try {
    const data = await api('/api/portfolio/final', {});
    location.href = `/portfolio/${data.id}`;
  } catch (e) {
    toast(e.message);
    btn.disabled = false;
    btn.innerHTML = old;
  }
}

/* ---------- 이스터에그: 책장 속 쪽지 ---------- */
async function discoverNote(note) {
  if (note.classList.contains('found')) return;
  note.classList.add('found');
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(52,38,50,.6);display:grid;place-items:center;z-index:90;padding:16px';
  overlay.innerHTML = `<div class="dialog" style="max-width:520px;width:100%;text-align:center">
      <img src="${asset('objects/note_hidden_glow.png')}" alt="" style="width:120px;image-rendering:pixelated">
      <h2>책장 사이에서 쪽지를 발견했다!</h2>
      <p>“지금까지 쌓은 기록, 한번 묶어 볼래?” — 호담</p>
      ${thinkingHTML('중간 결과물 포트폴리오를 엮는 중…')}
    </div>`;
  document.body.appendChild(overlay);
  try {
    const data = await api('/api/note', {});
    location.href = `/portfolio/${data.id}`;
  } catch (e) {
    overlay.remove();
    toast(e.message);
  }
}

/* ---------- 작성 독촉 알림 ---------- */
(function reminder() {
  if (!window.LOGGED_IN) return;
  const bell = document.getElementById('bell');
  if (!bell) return;
  let last = null;

  async function check(notify) {
    try {
      const res = await fetch('/api/reminder');
      if (!res.ok) return;
      const {reminder} = await res.json();
      last = reminder;
      bell.classList.toggle('on', !!reminder);
      bell.title = reminder ? reminder.text : '오늘 일기를 썼어요!';
      if (reminder && notify && 'Notification' in window && Notification.permission === 'granted') {
        const key = 'hodam-notified-' + new Date().toDateString() + '-' + reminder.level;
        let seen = false;
        try { seen = !!localStorage.getItem(key); localStorage.setItem(key, '1'); } catch (_) { /* 저장소 사용 불가 */ }
        if (!seen) new Notification('경험 도서관 · 호담', {body: reminder.text, icon: asset('character/hodam_avatar.png')});
      }
    } catch (_) { /* 네트워크 오류는 조용히 무시 */ }
  }

  bell.addEventListener('click', async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (_) { /* 무시 */ }
    }
    toast(last ? last.text : '오늘 일기를 이미 썼어요. 멋져요! 🐯', 4000);
  });

  check(true);
  setInterval(() => check(true), 30 * 60 * 1000); // 열어 둔 탭에서 30분마다 확인
})();
