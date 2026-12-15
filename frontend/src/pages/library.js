import {initWorld} from '../world.js';
import {api, asset, boot, esc, hodam, link, makeFinalPortfolio, progressBar, showFlash} from '../common.js';
import {initWalk} from '../walk.js';

const me = await boot('library');
const {user: u, progress: prog, reminder} = me;
const {entries} = await api('/api/entries');
const recent = entries.slice(-5).reverse();
const app = document.getElementById('app');

const pose = prog.complete ? 'cheer' : (prog.wrote_today ? 'read' : 'wave');
const msg = prog.complete && !prog.final_id
  ? `축하해요, ${esc(u.nickname)}님! 작성 기간을 모두 채웠어요. 이제 <b>책 모양 포트폴리오</b>를 엮을 수 있어요!`
  : prog.complete ? `${esc(u.nickname)}님의 포트폴리오가 완성됐어요. 대출증도 출력해 보세요!`
  : prog.wrote_today ? '오늘 일기 잘 읽었어요! 내일도 책장에서 만나요.'
  : `어서 와요, ${esc(u.nickname)}님. 오늘은 어떤 하루였나요? 호담이를 움직여 책장이나 책상으로 가 볼까요?`;
const deskHref = prog.period_over ? link('shelf') : link('write', {date: prog.today});

// 장소 좌표는 배경 이미지(1440×960) 기준 x1,y1,x2,y2
const spots = [
  ['110,380,570,700', '', link('shelf'), '📚 책장 — 책 꺼내서 일기 쓰기'],
  ['870,380,1330,700', '', link('shelf'), '📚 책장 — 지난 일기 다시 읽기'],
  ['610,550,835,700', '', deskHref, '✏️ 책상 — 오늘 일기 쓰기'],
  ['700,70,870,190', '690,290,880,340', link('match'), '📌 게시판 — 관심사 매칭'],
  ['1150,0,1320,295', '1150,215,1320,330', link('portfolio'), '🪜 2층 — 포트폴리오 서가'],
  ['110,740,330,940', '', link('setup'), '🪪 안내 데스크 — 내 정보'],
];

app.innerHTML = `
<div class="container">
  <div id="flash"></div><a class="btn secondary" href="${link('entrance')}" style="margin-bottom:12px">← 앞마당으로</a>
  ${reminder ? `<div class="reminder ${reminder.level}">
    <img src="${asset('character/hodam_sleep.png')}" alt="">
    <div style="flex:1"><b>작성 알림</b><br>${esc(reminder.text)}</div>
    <a class="btn" href="${deskHref}">책 꺼내기</a>
  </div>` : ''}

  <section class="map-wrap">
    <div class="map" id="map" tabindex="0" aria-label="도서관 로비. 방향키나 WASD로 걷고, 스페이스나 엔터로 들어가요. 바닥을 눌러 이동할 수도 있어요.">
      ${spots.map(([r, z, href, label]) => `<a class="spot" data-rect="${r}" ${z ? `data-zone="${z}"` : ''} href="${href}" data-label="${label}"></a>`).join('')}
      <img class="player" id="player" src="${asset('character/hodam_idle.png')}" alt="호담 (나)">
      <img class="fg" src="${asset('backgrounds/fg_library_desk.png')}" data-rect="610,465,835,695" alt="">
      <img class="fg" src="${asset('backgrounds/fg_library_stools.png')}" data-rect="650,750,795,805" alt="">
      <div class="spot-tip" id="spot-tip" hidden></div>
    </div>
    <div class="map-help">
      <span><kbd>←↑↓→</kbd>/<kbd>WASD</kbd> 걷기 · <kbd>Space</kbd>/<kbd>Enter</kbd> 들어가기 · 바닥을 눌러도 이동해요</span>
      <div class="dpad" aria-hidden="true">
        <button type="button" data-dir="up">▲</button><button type="button" data-dir="left">◀</button>
        <button type="button" data-dir="act">●</button><button type="button" data-dir="right">▶</button>
        <button type="button" data-dir="down">▼</button>
      </div>
    </div>
  </section>

  <div class="lobby mt">
    <section class="dialog">
      ${hodam(pose, msg, `<img class="next" src="${asset('ui/arrow_next.png')}" alt="">`)}
      <h2 class="mt">나의 독서 기록</h2>
      ${progressBar(prog.percent)}
      <div class="stat-row mt">
        <div class="stat"><b>${prog.written}</b>권 작성</div>
        <div class="stat"><b>${prog.period}</b>일 기간</div>
        <div class="stat"><b>${prog.percent}%</b>진행</div>
        <div class="stat"><b>D-${prog.remaining_days}</b>${prog.end}</div>
      </div>
      <p class="muted" style="margin:8px 0 0">관심 분야: <b>${esc(u.interest || '아직 없음 (일기를 쓰면 추천해 드려요)')}</b>
        ${me.ai_enabled || !import.meta.env.DEV ? '' : '<span class="badge" title="개발 서버에서만 보이는 표시: VITE_AI_URL(호담 AI Lambda)이 없어 규칙 기반 요약을 사용 중">기본 요약 모드</span>'}</p>
      <div class="btn-row mt">
        <a class="btn" href="${deskHref}"><img src="${asset('icons/32/icon_pencil.png')}" alt="">${prog.wrote_today ? '오늘 일기 다시 보기' : '오늘 일기 쓰기'}</a>
        ${prog.complete ? (prog.final_id
          ? `<a class="btn sage" href="${link('book', {id: prog.final_id})}">포트폴리오 보기</a>`
          : '<button class="btn sage" id="make-final" type="button">포트폴리오 엮기</button>') : ''}
      </div>
    </section>
    <aside class="panel">
      <div class="menu-tiles">
        <a href="${link('shelf')}"><img src="${asset('icons/icon_bookshelf.png')}" alt="">책장<small>일기 쓰기·다시 읽기</small></a>
        <a href="${link('portfolio')}"><img src="${asset('icons/icon_book.png')}" alt="">포트폴리오<small>책 · 대출증</small></a>
        <a href="${link('match')}"><img src="${asset('icons/icon_people.png')}" alt="">관심사 매칭<small>함께할 팀원 찾기</small></a>
        <a href="${link('setup')}"><img src="${asset('icons/icon_tag.png')}" alt="">내 정보<small>관심 분야 바꾸기</small></a>
      </div>
      <h3 class="mt">최근에 쓴 책</h3>
      ${recent.length ? `<ul class="recent">${recent.map(e => `<li><a href="${link('write', {date: e.entry_date})}">
          <span class="d">${e.entry_date.slice(5)}</span><span>${esc(e.title || e.analysis?.headline || e.content.slice(0, 24))}</span></a></li>`).join('')}</ul>`
        : '<p class="muted">아직 쓴 책이 없어요. 첫 권을 꺼내 볼까요?</p>'}
      <p class="hint mt">📜 책을 꾸준히 쓰다 보면 책장 사이에 무언가 숨어 있을지도…</p>
    </aside>
  </div>
</div>`;

showFlash(document.getElementById('flash'));
const map = document.getElementById('map');
initWalk(map);
// 들어오면 맨 위가 아니라 로비 지도가 상단 메뉴 바로 아래에 맞춰 보이게 한다.
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; // 새로고침해도 지도에 맞춘다
let alignedY = null;
function alignMap() {
  const bar = document.querySelector('.topbar')?.offsetHeight || 0;
  window.scrollTo({top: Math.max(0, map.getBoundingClientRect().top + window.scrollY - bar - 8)});
  alignedY = window.scrollY;
}
alignMap();
map.focus({preventScroll: true});
// 글꼴·알림 종이 늦게 붙으면 상단 메뉴 높이가 바뀌므로, 처음 2초 동안 직접 스크롤하지 않았다면 다시 맞춘다.
const topbar = document.querySelector('.topbar');
if (topbar && window.ResizeObserver) {
  const watch = new window.ResizeObserver(() => { if (window.scrollY === alignedY) alignMap(); });
  watch.observe(topbar);
  setTimeout(() => watch.disconnect(), 2000);
}
document.fonts?.ready.then(() => { if (window.scrollY === alignedY) alignMap(); });
const mk = document.getElementById('make-final');
if (mk) mk.addEventListener('click', () => makeFinalPortfolio(mk));

initWorld();
