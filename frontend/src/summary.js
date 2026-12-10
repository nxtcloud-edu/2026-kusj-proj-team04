import {api, asset, esc, thinkingHTML, toast} from './common.js';

/* ---------- 하루 요약 카드 ---------- */
export function renderSummary(el, entryDate, a, followups, interest) {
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
        ${a.source === 'rule' && import.meta.env.DEV ? '<span class="badge" title="개발 서버에서만 보이는 표시: AI Lambda 없이 규칙 기반으로 요약했어요">기본 요약</span>' : ''}
        <p class="headline" style="margin:4px 0">${esc(a.headline)}</p>
        <p style="margin:0">${esc(a.summary)}</p>
      </div>
    </div>`;

  if (a.achievements && a.achievements.length) {
    html += `<div class="box"><h3>${icon('sparkle')}오늘의 성과</h3><ul>${a.achievements.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }
  // 같은 낱말이 역량(초록)과 키워드(분홍)에 두 번 보이지 않게, 대소문자·띄어쓰기를 무시하고 한 번만 보여 준다.
  const seen = new Set();
  const once = arr => (arr || []).filter(x => {
    const k = String(x).toLowerCase().replace(/\s+/g, '');
    if (!k || seen.has(k)) return false;
    seen.add(k); return true;
  });
  const skills = once(a.skills), keywords = once(a.keywords);
  if (skills.length || keywords.length) {
    html += `<div class="box"><h3>${icon('tag')}역량 · 키워드</h3>${list(skills)}${list(keywords, 'pink')}</div>`;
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
      const data = await api(`/api/entries/${entryDate}/followups`, {answers});
      renderSummary(el, entryDate, data.analysis, data.followups, interest);
      toast('답변을 포트폴리오 재료로 담았어요!');
    } catch (e) { toast(e.message); save.disabled = false; }
  });
}

