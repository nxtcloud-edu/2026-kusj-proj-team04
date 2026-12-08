import {REQ, api, asset, boot, esc, go, hodam, link, toast} from '../common.js';

const GENDERS = ['여성', '남성', '기타', '응답 안 함'];
const EDUCATIONS = ['고등학교 졸업', '대학교 재학', '대학교 휴학', '대학교 졸업(예정)', '대학원 재학', '대학원 졸업', '기타'];
const PERIODS = [[30, '가볍게 시작'], [50, '꾸준히 쌓기'], [100, '제대로 한 권']];

const me = await boot('setup', {setup: false});
const u = me.user;
const first = !u.period_days;
const interests = me.interests;
const selected = (u.interest || '').split(' / ').filter(Boolean);
const customValues = selected.filter(x => !interests.includes(x));
const custom = customValues.length > 0;
const app = document.getElementById('app');

app.innerHTML = `
<div class="container" style="max-width:760px">
  <form class="window" id="form">
    ${hodam('think', first ? '회원증을 만들어 볼까요? 알려 주신 정보로 <b>관심 분야 중심</b>의 하루 요약을 해 드려요.' : '정보를 바꾸면 다음 일기부터 요약에 반영돼요.')}
    <h2 class="mt">작성자 기본 정보</h2>
    <p class="hint">${REQ} 표시는 꼭 입력해야 하는 항목이에요.</p>
    <div class="grid2">
      <div><label for="nickname">닉네임 ${REQ}</label>
        <input id="nickname" type="text" name="nickname" maxlength="20" value="${esc(u.nickname)}" required></div>
      <div><label for="age">나이 ${REQ}</label>
        <input id="age" type="number" name="age" min="10" max="99" value="${u.age || ''}" required></div>
    </div>
    <label>성별 ${REQ}</label>
    <div class="choice">
      ${GENDERS.map((g, i) => `<input type="radio" id="g${i}" name="gender" value="${g}" required ${u.gender === g || (!u.gender && i === 3) ? 'checked' : ''}><label class="opt" for="g${i}">${g}</label>`).join('')}
    </div>
    <div class="grid2">
      <div><label for="education">학력 ${REQ}</label>
        <select id="education" name="education" required>
          ${EDUCATIONS.map(e => `<option ${u.education === e || (!u.education && e === '대학교 재학') ? 'selected' : ''}>${e}</option>`).join('')}
        </select></div>
      <div><label for="major">전공 ${REQ}</label>
        <input id="major" type="text" name="major" maxlength="40" value="${esc(u.major || '')}" placeholder="예: 컴퓨터융합소프트웨어학과" required></div>
    </div>
    <label>관심 분야 ${REQ}</label>
    <div class="choice">
      <input type="checkbox" id="i0" name="interest" value="없음" ${!u.interest ? 'checked' : ''}><label class="opt" for="i0">없음 (추천받기)</label>
      ${interests.map((it, i) => `<input type="checkbox" id="i${i + 1}" name="interest" value="${esc(it)}" ${selected.includes(it) ? 'checked' : ''}><label class="opt" for="i${i + 1}">${esc(it)}</label>`).join('')}
      <input type="checkbox" id="icustom" name="interest" value="직접 입력" ${custom ? 'checked' : ''}><label class="opt" for="icustom">직접 입력</label>
    </div>
    <input type="text" id="interest_custom" class="mt" maxlength="30" placeholder="관심 분야를 직접 적어 주세요" value="${custom ? esc(customValues.join(' / ')) : ''}" ${custom ? '' : 'hidden'}>
    <p class="hint">여러 분야를 함께 선택할 수 있어요. '없음'을 고르면 호담이가 일기를 보고 어울리는 분야를 추천해 줘요.</p>
    <label for="contact">연락처 <span class="muted">(선택 · 관심사 매칭이 성사된 상대에게만 보여요)</span></label>
    <input id="contact" type="text" name="contact" maxlength="80" value="${esc(u.contact || '')}" placeholder="예: 오픈채팅 링크, 인스타 아이디">

    <h2 class="mt">작성 기간 ${first ? REQ : ''}</h2>
    ${first ? `
      <p class="hint" style="margin-bottom:8px">기간이 끝나면 그동안의 기록이 한 권의 책이 돼요. 한 번 고르면 바꿀 수 없어요.</p>
      <div class="period-cards">
        ${PERIODS.map(([p, t]) => `<div>
          <input type="radio" id="p${p}" name="period_days" value="${p}" required ${p === 30 ? 'checked' : ''}>
          <label for="p${p}"><img src="${asset(`objects/book_portfolio_${p}d.png`)}" alt=""><b>${p}일</b><span class="muted">${t}</span></label>
        </div>`).join('')}
      </div>` : `<p><b>${u.period_days}일</b> · ${u.start_date} 시작</p>`}
    <div class="btn-row mt">
      <button class="btn" type="submit">${first ? '도서관 입장!' : '저장하기'}</button>
      ${first ? '' : `<a class="btn secondary" href="${link('library')}">돌아가기</a>`}
    </div>
  </form>
</div>`;

const customInput = document.getElementById('interest_custom');
const choices = [...document.querySelectorAll('input[name=interest]')];
choices.forEach(r => r.addEventListener('change', () => {
 if (r.checked && r.value === '없음') choices.forEach(x => {if(x !== r) x.checked = false;});
 else if(r.checked) document.getElementById('i0').checked = false;
 if(!choices.some(x => x.checked)) document.getElementById('i0').checked = true;
 customInput.hidden = !document.getElementById('icustom').checked;
 if(!customInput.hidden && r.id === 'icustom') customInput.focus();
}));

document.getElementById('form').addEventListener('submit', async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const values = new FormData(e.target).getAll('interest').filter(x => x !== '없음');
  const fields = values.map(x => x === '직접 입력' ? customInput.value.trim() : x);
  if(fields.some(x => !x)) {customInput.focus(); return toast('관심 분야를 적어 주세요.');}
  body.interest = [...new Set(fields)].join(' / ');
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    await api('/api/me', body, 'PUT');
    go(first ? 'entrance' : 'library');
  } catch (err) {
    toast(err.message);
    btn.disabled = false;
  }
});
