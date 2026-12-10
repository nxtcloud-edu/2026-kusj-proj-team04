import {initWorld} from '../world.js';
import {REQ, api, ask, asset, getToken, go, setToken, showFlash} from '../common.js';

const app = document.getElementById('app');

if (getToken()) {
  // 이미 로그인했다면 마당(또는 기본 정보 입력)에서 시작
  try {
    const me = await api('/api/me');
    go(me.user.period_days ? 'entrance' : 'setup');
    await new Promise(() => {});
  } catch { /* 유효하지 않은 세션은 api에서 정리한다. 네트워크 오류는 기존 토큰을 보존한다. */ }
}

app.innerHTML = `
  <div class="auth">
    <div class="sign">
      <h1>경험 도서관</h1>
      <p>매일 쓰는 일기가 쌓여 한 권의 포트폴리오가 됩니다</p>
    </div>
    <div class="dialog" id="box">
      <div class="hodam">
        <img class="char" src="${asset('character/hodam_wave.png')}" alt="사서 호담">
        <div class="bubble">
          <span class="name">호담</span>
          <p style="margin:0">안녕하세요! 저는 이 도서관 사서 호담이에요. 하루하루의 기록을 모아 <b>책 모양 포트폴리오</b>로 엮어 드릴게요.</p>
        </div>
      </div>
      <p class="hint">${import.meta.env.VITE_API_URL ? '회원증으로 로그인하면 어느 기기에서든 나의 도서관을 만날 수 있어요.' : '계정과 일기는 이 브라우저에 저장돼요. 가입한 브라우저와 같은 사이트 주소에서 로그인해 주세요.'}</p>
      <div id="msg" role="alert"></div>
      <div class="tabs mt" role="tablist">
        <button type="button" class="on" data-tab="login">도서관 출입</button>
        <button type="button" data-tab="signup">회원증 만들기</button>
      </div>
      <form data-panel="login">
        <label for="l-id">아이디 ${REQ}</label>
        <input id="l-id" type="text" name="username" required autocomplete="username">
        <label for="l-pw">비밀번호 ${REQ}</label>
        <input id="l-pw" type="password" name="password" required autocomplete="current-password">
        <div class="btn-row mt"><button class="btn" type="submit">입장하기</button></div>
        <p class="hint mt" ${import.meta.env.VITE_API_URL ? 'hidden' : ''}>시연 계정: <b>demo</b> / <b>demo1234</b>
          <button type="button" class="text-btn" id="demo-reset">처음 상태로 되돌리기</button></p>
      </form>
      <form data-panel="signup" hidden>
        <label for="s-id">아이디 ${REQ} <span class="muted">(영문·숫자 3자 이상)</span></label>
        <input id="s-id" type="text" name="username" required minlength="3" pattern="[A-Za-z0-9_.\\-]{3,30}" autocomplete="username">
        <label for="s-pw">비밀번호 ${REQ} <span class="muted">(4자 이상)</span></label>
        <input id="s-pw" type="password" name="password" required minlength="4" autocomplete="new-password">
        <label for="s-nick">닉네임 <span class="muted">(선택)</span></label>
        <input id="s-nick" type="text" name="nickname" maxlength="20" placeholder="도서관에서 불릴 이름">
        <div class="btn-row mt"><button class="btn sage" type="submit">회원증 발급</button></div>
      </form>
    </div>
  </div>`;

showFlash(document.getElementById('msg'));

// 한글 등 허용되지 않는 아이디는 브라우저 기본 문구 대신 이유를 알려 준다.
const idInput = document.getElementById('s-id');
const ID_RULE = '아이디는 영문, 숫자와 _ . - 만 써서 3~30자로 만들어 주세요. (한글은 닉네임에 써 주세요)';
const clearIdRule = () => idInput.setCustomValidity('');
idInput.addEventListener('input', clearIdRule);
idInput.addEventListener('change', clearIdRule);
idInput.addEventListener('invalid', () => {
  if (idInput.validity.patternMismatch) idInput.setCustomValidity(ID_RULE);
});

document.getElementById('demo-reset').addEventListener('click', async e => {
  const yes = await ask({
    title: '시연 계정을 처음 상태로 되돌릴까요?',
    message: 'demo·friend 계정의 일기와 포트폴리오를 지우고 오늘 기준 29/30일 상태로 다시 만들어요.\n다른 계정은 그대로 남아요.',
    ok: '되돌리기', pose: 'surprise',
  });
  if (!yes) return;
  e.target.disabled = true;
  try {
    await api('/api/demo/reset', {});
    document.getElementById('msg').innerHTML = '<div class="flash mt">시연 계정을 처음 상태로 되돌렸어요. demo / demo1234 로 입장해 보세요.</div>';
  } catch (err) {
    document.getElementById('msg').innerHTML = `<div class="flash mt">${err.message}</div>`;
  }
  e.target.disabled = false;
});

document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== b.dataset.tab; });
}));

document.querySelectorAll('form[data-panel]').forEach(form => form.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  const body = Object.fromEntries(new FormData(form));
  try {
    const {token} = await api(form.dataset.panel === 'login' ? '/api/login' : '/api/signup', body);
    setToken(token);
    const me = await api('/api/me');
    go(me.user.period_days ? 'entrance' : 'setup');
  } catch (err) {
    document.getElementById('msg').innerHTML = `<div class="flash mt">${err.message}</div>`;
    btn.disabled = false;
  }
}));

initWorld();
