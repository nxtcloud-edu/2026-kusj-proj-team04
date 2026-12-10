import {talk} from '../dialogue.js';
import {encounter} from '../activity.js';
import {BOOK_COLORS, api, asset, boot, discoverNote, esc, go, hodam, link, showFlash} from '../common.js';

const me = await boot('shelf');
const {user: u, progress: prog} = me;
const {entries} = await api('/api/entries');
const byDate = Object.fromEntries(entries.map(e => [e.entry_date, e]));
const today = prog.today;
const app = document.getElementById('app');

// 작성 기간의 날짜 칸
const start = new Date(prog.start + 'T00:00:00');
const slots = Array.from({length: prog.period}, (_, i) => {
  const d = new Date(start);
  d.setDate(d.getDate() + i);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return {date: iso, day: i + 1, entry: byDate[iso], future: iso > today};
});
// 이스터에그: 작성한 책들 사이 어딘가에 쪽지가 숨는다
const greeting = encounter(u.username, entries, today);
let noteSlot = -1;
if (me.note || greeting) {
  const written = slots.map((s, i) => s.entry ? i : -1).filter(i => i >= 0);
  if (written.length) noteSlot = written[(prog.written * 7) % written.length];
}

let color = u.book_color || 'pink';
const perRow = prog.period === 30 ? 15 : 25;
const rows = [];
for (let i = 0; i < slots.length; i += perRow) rows.push(slots.slice(i, i + perRow));

const spine = s => {
  let html;
  if (s.entry) {
    html = `<a class="spine" data-color="${s.entry.book_color || 'pink'}" href="${link('write', {date: s.date})}"
      title="${s.date} · ${esc(s.entry.title || s.entry.analysis?.headline || '')}"><span class="num">${s.day}</span></a>`;
  } else if (s.future) {
    html = `<span class="spine future" title="${s.date}"><span class="num sr-only">${s.day}</span></span>`;
  } else {
    html = `<button type="button" class="spine empty ${s.date === today ? 'today' : ''}" data-date="${s.date}"
      title="${s.date}${s.date === today ? ' (오늘)' : ' · 밀린 일기 쓰기'}"><span class="num">${s.day}</span></button>`;
  }
  if (s.day - 1 === noteSlot) html += '<button type="button" class="hidden-note" id="hidden-note" title="책 사이에 뭔가 끼어 있다…" aria-label="숨겨진 쪽지"></button>';
  return html;
};

app.innerHTML = `
<div class="container">
  <div id="flash"></div>
  <section class="window shelf-wrap">
    ${hodam('idle', prog.wrote_today
      ? '오늘의 책은 이미 꽂혀 있어요. 책을 눌러 다시 펼쳐 보거나, 놓친 날의 빈칸을 채워 보세요.'
      : '반짝이는 <b>오늘의 빈칸</b>을 눌러 책을 꺼내요. 먼저 책 색깔을 골라 볼까요?')}
    <div class="btn-row mt" style="justify-content:space-between">
      <div>
        <b>꺼낼 책 색깔</b>
        <div class="color-pick mt" id="color-pick" role="radiogroup" aria-label="책 색깔">
          ${BOOK_COLORS.map(c => `<button type="button" role="radio" data-color="${c}" aria-label="${c}" aria-checked="${c === color}"
            class="${c === color ? 'sel' : ''}" style="background-image:url(${asset(`objects/book_spine_${c}.png`)})"></button>`).join('')}
        </div>
      </div>
      <div class="stat-row">
        <div class="stat"><b>${prog.written}/${prog.period}</b>꽂힌 책</div>
        ${prog.wrote_today ? `<a class="btn sage" href="${link('write', {date: today})}">오늘 책 펼치기</a>`
          : (prog.period_over ? '' : '<button class="btn" type="button" id="pull-today">오늘 책 꺼내기</button>')}
      </div>
    </div>
    <div class="shelf mt">
      ${rows.map(r => `<div class="shelf-row">${r.map(spine).join('')}</div>`).join('')}
    </div>
    <div class="legend">
      <span>📕 꽂힌 책 = 작성한 날 (눌러서 다시 읽기)</span>
      <span>⬚ 빈칸 = 아직 안 쓴 날 (눌러서 쓰기)</span>
      <span>· 점선 = 다가올 날</span>
    </div>
  </section>
</div>`;

showFlash(document.getElementById('flash'));

document.querySelectorAll('#color-pick button').forEach(b => b.addEventListener('click', () => {
  color = b.dataset.color;
  document.querySelectorAll('#color-pick button').forEach(x => {
    x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', x === b);
  });
}));

function pull(slot) {
  // 빈칸에 고른 색 책이 꽂혔다가 → 위로 쑥 빠져나오는 연출
  slot.classList.remove('empty', 'today');
  slot.dataset.color = color;
  void slot.offsetWidth;
  slot.classList.add('pulled');
  setTimeout(() => go('write', {date: slot.dataset.date, color}), 650);
}
document.querySelectorAll('.spine.empty').forEach(s => s.addEventListener('click', () => pull(s)));
document.getElementById('pull-today')?.addEventListener('click', () => {
  const slot = document.querySelector(`.spine.empty[data-date="${today}"]`);
  if (slot) { slot.scrollIntoView({block: 'center'}); pull(slot); } else go('write', {date: today, color});
});
const note = document.getElementById('hidden-note');
if (note) note.addEventListener('click', () => {
  if (greeting && !note.dataset.greeted) {note.dataset.greeted = 'true'; talk([greeting, ...(me.note ? ['쪽지에 지금까지의 이야기를 묶어 두었어요. 대화를 마치고 쪽지를 한 번 더 눌러 펼쳐 보세요.'] : [])]); if (!me.note) note.classList.add('found');}
  else if (me.note) discoverNote(note);
});
