import {BOOK_COLORS, api, asset, boot, esc, link, param, thinkingHTML, toast} from '../common.js';
import {renderSummary} from '../summary.js';

const me = await boot('shelf');
const {user: u, progress: prog} = me;
const app = document.getElementById('app');
const date = /^\d{4}-\d{2}-\d{2}$/.test(param('date') || '') ? param('date') : prog.today;
const lastDay = prog.today < prog.end ? prog.today : prog.end;

if (date < prog.start || date > lastDay) {
  app.innerHTML = `<div class="container"><div class="dialog center">
    <p>그 날짜의 책은 꺼낼 수 없어요. (작성 기간 안의 오늘 이전 날짜만 가능)</p>
    <a class="btn" href="${link('shelf')}">책장으로</a></div></div>`;
  throw new Error('bad date');
}

let entry = null;
try { entry = (await api(`/api/entries/${date}`)).entry; } catch (_) { /* 아직 안 쓴 날 */ }
const color = BOOK_COLORS.includes(param('color')) ? param('color') : (entry?.book_color || u.book_color || 'pink');
const dayNo = Math.round((new Date(date) - new Date(prog.start)) / 86400000) + 1;
document.title = `${date} 일기 · 일기가 경력으로`;

const memo = e => e?.analysis
  ? `<b>${esc(e.analysis.headline)}</b><br>${(e.analysis.keywords || []).slice(0, 5).map(k => '#' + esc(k)).join(' ')}`
  : `일기를 다 쓰면 아래 버튼을 눌러요.<br>관심 분야 <b>${esc(u.interest || '(없음)')}</b> 중심으로<br>호담이가 하루를 요약해 줄게요.`;

app.innerHTML = `
<div class="container">
  <div class="btn-row no-print" style="margin-bottom:8px">
    <a class="btn secondary" href="${link('shelf')}">← 책장으로</a>
    <span class="badge">DAY ${dayNo}</span>
  </div>
  <div class="book-open" id="book">
    <div class="page left">
      <div class="date">${date} · ${dayNo}일째</div>
      <label class="sr-only" for="title">제목</label>
      <input class="title" id="title" type="text" maxlength="60" placeholder="오늘의 제목" value="${esc(entry?.title || '')}">
      <label class="sr-only" for="content">일기</label>
      <textarea id="content" maxlength="5000" placeholder="오늘 무엇을 했고, 무엇을 느꼈나요?&#10;작은 일이라도 괜찮아요. 무엇을 · 왜 · 어떻게 · 결과를 적으면 포트폴리오가 더 풍성해져요.">${esc(entry?.content || '')}</textarea>
      <div class="counter"><span id="count">0</span> / 5000</div>
    </div>
    <div class="page right" id="right-page">
      <div class="date">호담이의 메모</div>
      <div id="right-body" class="memo">${memo(entry)}</div>
    </div>
  </div>
  <div class="btn-row mt" style="justify-content:center">
    <button class="btn" id="save" type="button"><img src="${asset('icons/32/icon_check.png')}" alt="">${entry ? '다시 요약받기' : '책 덮고 호담이에게 맡기기'}</button>
  </div>
  <section id="result" class="summary-card dialog" ${entry ? '' : 'hidden'}></section>
</div>`;

const content = document.getElementById('content');
const count = document.getElementById('count');
const upd = () => { count.textContent = content.value.length; };
content.addEventListener('input', upd); upd();

const result = document.getElementById('result');
if (entry) renderSummary(result, date, entry.analysis, entry.followups, u.interest || '');

document.getElementById('save').addEventListener('click', async ev => {
  const btn = ev.currentTarget;
  const body = {date, color, title: document.getElementById('title').value, content: content.value};
  if (body.content.trim().length < 10) return toast('일기를 조금만 더 써 주세요. (10자 이상)');
  btn.disabled = true;
  result.hidden = false;
  result.innerHTML = thinkingHTML('호담이가 일기를 읽고 있어요…');
  result.scrollIntoView({behavior: 'smooth', block: 'start'});
  try {
    const data = await api('/api/entries', body);
    renderSummary(result, date, data.analysis, data.followups, u.interest || '');
    document.getElementById('right-body').innerHTML = memo(data.entry);
    if (data.progress.complete && !data.progress.final_id) toast('작성 기간을 모두 채웠어요! 로비에서 포트폴리오를 엮어 보세요 📖', 6000);
    else if (data.note) toast('어라? 책장 쪽에서 바스락 소리가 났어요… 📜', 6000);
    else toast('책장에 꽂아 두었어요!');
  } catch (e) {
    result.innerHTML = `<p>${esc(e.message)}</p>`;
  } finally {
    btn.disabled = false;
  }
});
