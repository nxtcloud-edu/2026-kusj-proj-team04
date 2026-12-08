import {api, asset, boot, esc, hodam, link, makeFinalPortfolio, progressBar} from '../common.js';

await boot('portfolio');
const {portfolios, progress: prog} = await api('/api/portfolios');
const app = document.getElementById('app');

const msg = prog.complete && !prog.final_id ? '작성 기간이 끝났어요! 지금까지의 기록을 한 권의 책으로 엮어 드릴게요.'
  : prog.complete ? '완성된 포트폴리오를 펼쳐 보고, 도서 대출증으로 출력해 보세요.'
  : `작성 기간(${prog.written}/${prog.period}일)이 끝나면 최종 포트폴리오를 엮을 수 있어요. 책장 속 쪽지를 찾으면 <b>중간 결과물</b>도 받을 수 있답니다.`;

app.innerHTML = `
<div class="container">
  <section class="window">
    ${hodam(prog.complete ? 'cheer' : 'read', msg)}
    <div class="mt">${progressBar(prog.percent)}</div>
    ${prog.complete && !prog.final_id ? '<div class="btn-row mt"><button class="btn sage" id="make-final" type="button">📖 포트폴리오 엮기</button></div>' : ''}
    <h2 class="mt">나의 포트폴리오 서가</h2>
    ${portfolios.length ? `<div class="p-list">${portfolios.map(it => `
      <a class="p-item" href="${link('book', {id: it.id})}">
        <img src="${asset(`objects/book_portfolio_${it.kind === 'final' ? prog.period : 30}d.png`)}" alt="">
        <span class="t">${esc(it.data?.title || '포트폴리오')}</span>
        <span class="muted">${it.kind === 'final' ? '최종본' : '📜 중간 결과물'} · ${it.entry_count}편 · ${it.range_start.slice(5)}~${it.range_end.slice(5)}</span>
      </a>`).join('')}</div>` : '<p class="muted">아직 엮인 책이 없어요.</p>'}
  </section>
</div>`;

const mk = document.getElementById('make-final');
if (mk) mk.addEventListener('click', () => makeFinalPortfolio(mk));
