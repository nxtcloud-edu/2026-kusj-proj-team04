import {api, asset, boot, esc, link, param} from '../common.js';

await boot('portfolio');
const app = document.getElementById('app');
const id = param('id');
let res;
try {
  res = await api(`/api/portfolios/${encodeURIComponent(id || '')}`);
} catch (e) {
  app.innerHTML = `<div class="container"><div class="dialog center"><p>${esc(e.message)}</p><a class="btn" href="${link('portfolio')}">서가로</a></div></div>`;
  throw e;
}
const {portfolio: p, entries, user: u} = res;
const d = p.data || {};
const list = arr => (arr || []).map(x => `<li>${esc(x)}</li>`).join('');
const issued = new Date().toLocaleDateString('ko-KR', {year: 'numeric', month: '2-digit', day: '2-digit'}).replace(/\s/g, '').replace(/\.$/, '');
const rows = (d.highlights || []).slice(0, 10);
document.title = `${d.title || '포트폴리오'} · 일기가 경력으로`;

app.innerHTML = `
<div class="container">
  <div class="btn-row no-print" style="margin-bottom:12px">
    <a class="btn secondary" href="${link('portfolio')}">← 서가로</a>
    <button class="btn" type="button" id="print"><img src="${asset('icons/32/icon_clip.png')}" alt="">대출증과 함께 인쇄 / PDF 저장</button>
    <a class="btn sage" href="#card">🪪 대출증 보기</a>
  </div>

  <article class="pbook">
    <header class="cover ${p.kind === 'mid' ? 'lav' : ''}">
      <div class="frame">
        <img class="crest" src="${asset('objects/crest_book.png')}" alt="">
        <div class="series">경험 도서관 ${p.kind === 'final' ? '세계경험전집' : '쪽지 속 중간 기록'} · ${p.entry_count}</div>
        <h1>${esc(d.title)}</h1>
        <p style="margin:0">${esc(d.subtitle)}</p>
        <p style="margin:8px 0 0;opacity:.85">${esc(u.nickname)} 지음 · 사서 호담 엮음</p>
      </div>
    </header>
    <section class="pg">
      <h2>들어가며</h2><p>${esc(d.introduction)}</p>
      <h2 class="mt">작성자</h2>
      <p style="margin:0">${esc(u.nickname)} · ${u.age || '-'}세 · ${esc(u.education || '-')}<br>
        ${esc(u.major || '-')} · 관심 분야 <b>${esc(u.interest || '탐색 중')}</b></p>
    </section>
    <section class="pg">
      <h2>핵심 역량</h2><ul>${list(d.core_competencies)}</ul>
      <h2 class="mt">어울리는 길</h2><ul class="chips lav">${list(d.recommended_roles)}</ul>
    </section>
    <section class="pg full">
      <h2>대표 경험</h2>
      <ul class="timeline">${(d.highlights || []).map(h => `<li><span class="d">${esc(h.date)}</span><br><b>${esc(h.title)}</b><br>${esc(h.description)}</li>`).join('')}</ul>
    </section>
    <section class="pg"><h2>성장 이야기</h2><p>${esc(d.growth_story)}</p></section>
    <section class="pg">
      <h2>다음 장(章)</h2><ul>${list(d.next_steps)}</ul>
      ${d.source === 'rule' && import.meta.env.DEV ? '<p class="hint">※ 기본 요약 모드로 엮은 책이에요. AI Lambda 주소(VITE_AI_URL)를 연결하면 호담이가 더 풍성하게 써 줘요.</p>' : ''}
    </section>
  </article>

  <div class="card-intro no-print" id="card">
    <h2>🪪 도서 대출증</h2>
    <p>이 책을 한 장으로 줄인 요약 카드예요. 기간 동안의 <b>대표 경험</b>을 날짜순으로 최대 10개 적고, 다 읽은 책처럼 '완독' 도장을 찍었어요.</p>
    <p>위의 <b>대출증과 함께 인쇄 / PDF 저장</b>을 누르면 책과 대출증을 함께 저장할 수 있어요. 대출증은 새 쪽에 따로 인쇄돼요. 자기소개서나 면접을 준비할 때 경험 목록으로 써 보세요.</p>
  </div>
  <div class="card-wrap">
    <div class="checkout" aria-label="도서 대출증">
      <div class="head">도 서 대 출 증</div>
      <div class="meta">
        <b>도서명</b> ${esc(d.title)}<br>
        <b>대출자</b> ${esc(u.nickname)} (${esc(u.major || '-')}) · <b>발급</b> ${issued}
      </div>
      <table>
        <colgroup><col class="c1"><col class="c2"><col class="c3"></colgroup>
        <thead><tr><th>날짜</th><th>기록</th><th>상태</th></tr></thead>
        <tbody>
          ${rows.map(h => `<tr><td>${esc((h.date || '').slice(2))}</td><td>${esc(h.title)}</td><td>완독</td></tr>`).join('')}
          ${'<tr><td></td><td></td><td></td></tr>'.repeat(10 - rows.length)}
        </tbody>
      </table>
      <img class="stamp" src="${asset('objects/stamp_done.png')}" alt="완료 도장">
    </div>
  </div>

  <details class="dialog no-print">
    <summary><b>이 책에 담긴 일기 ${entries.length}편 보기</b></summary>
    <ul class="recent mt">${entries.map(e => `<li><a href="${link('write', {date: e.entry_date})}"><span class="d">${e.entry_date}</span><span>${esc(e.analysis?.headline || e.content.slice(0, 30))}</span></a></li>`).join('')}</ul>
  </details>
</div>`;

document.getElementById('print').addEventListener('click', () => window.print());
