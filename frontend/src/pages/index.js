import {REQ, LOCAL_MODE, api, asset, getToken, go, setToken, showFlash} from '../common.js';

const app = document.getElementById('app');

if (getToken()) {
  // 이미 로그인했다면 바로 로비(또는 기본 정보 입력)로
  api('/api/me').then(me => go(me.user.period_days ? 'entrance' : 'setup')).catch(() => setToken(null));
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
      ${LOCAL_MODE ? '<p class="hint">현재 브라우저 저장 모드예요. 가입한 브라우저와 같은 사이트 주소에서 로그인해 주세요. localhost와 127.0.0.1의 계정은 별도로 저장돼요.</p>' : ''}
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
