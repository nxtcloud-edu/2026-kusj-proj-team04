import {createHodamVoice} from './hodam-sound.js';
import {asset} from './common.js';

let closeCurrent;
export function talk(lines) {
  closeCurrent?.();
  const voice = createHodamVoice();
  const previous = document.activeElement;
  const root = document.createElement('section');
  root.className = 'hodam-conversation';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '사서 호담과 대화');
  root.innerHTML = `<img class="conversation-character pixel" src="${asset('character/hodam_wave.png')}" alt="호담">
    <div class="dialog"><div class="conversation-head"><b>사서 호담</b><button class="text-btn" data-sound type="button"></button><button class="text-btn" data-close aria-label="대화 닫기">닫기 ×</button></div>
    <p class="conversation-text" aria-hidden="true"></p><p class="sr-only" aria-live="polite"></p>
    <button class="btn secondary" data-next>이야기 듣기 ▸</button></div>`;
  const soundButton = root.querySelector('[data-sound]');
  const soundLabel = () => {soundButton.textContent = voice.muted ? '소리 켜기' : '소리 끄기'; soundButton.setAttribute('aria-pressed', String(!voice.muted));};
  soundButton.onclick = () => {voice.toggle(); soundLabel();}; soundLabel();
  const text = root.querySelector('.conversation-text');
  const accessible = root.querySelector('[aria-live]');
  const next = root.querySelector('[data-next]');
  const closeButton = root.querySelector('[data-close]');
  let index = 0, count = 0, timer, closing = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finishLine = () => {clearInterval(timer); count = Array.from(lines[index]).length; text.textContent = lines[index]; next.textContent = index === lines.length - 1 ? '이야기 마치기' : '다음 이야기 ▸';};
  const render = () => {
    clearInterval(timer); count = 0; text.textContent = ''; accessible.textContent = lines[index];
    next.textContent = '눌러서 모두 읽기 ▸';
    if (reduced) return finishLine();
    const chars = Array.from(lines[index]);
    timer = setInterval(() => {text.textContent = chars.slice(0, ++count).join(''); voice.syllable(chars[count - 1], count); if (count >= chars.length) finishLine();}, 35);
  };
  const close = () => {
    if (closing) return; closing = true; clearInterval(timer); voice.close();
    document.removeEventListener('keydown', keydown, true);
    document.removeEventListener('click', outside, true);
    root.classList.add('leaving');
    setTimeout(() => {root.remove(); if (previous?.isConnected) previous.focus({preventScroll: true});}, reduced ? 0 : 180);
    closeCurrent = null;
  };
  const advance = () => {if (count < Array.from(lines[index]).length) finishLine(); else if (++index < lines.length) render(); else close();};
  function keydown(e) {
    if (e.key === 'Escape') {e.preventDefault(); e.stopImmediatePropagation(); close();}
    // 로비의 키보드 이동으로 대화 중 캐릭터가 움직이지 않게 한다.
    if (e.key !== 'Tab') {e.stopImmediatePropagation(); return;}
    e.preventDefault(); const buttons = [soundButton, closeButton, next]; const current = buttons.indexOf(document.activeElement); buttons[(current + (e.shiftKey ? 2 : 1)) % 3].focus();
  }
  function outside(e) {if (!root.contains(e.target)) {e.preventDefault(); e.stopImmediatePropagation();}}
  document.addEventListener('click', outside, true);
  document.addEventListener('keydown', keydown, true);
  next.addEventListener('click', advance);
  text.addEventListener('click', advance);
  closeButton.addEventListener('click', close);
  document.body.append(root); closeCurrent = close; render(); next.focus({preventScroll: true});
}

export const CARD_HELP = [
  '대출증은 이 책에 담긴 나의 활동을 한눈에 보는 요약표예요. 긴 일기를 전부 읽지 않아도, 내가 어떤 일을 했는지 빠르게 돌아볼 수 있어요.',
  '예를 들어 일기에 “팀 프로젝트 발표를 마쳤다”고 썼다면, 책에서 고른 대표 경험이 날짜와 함께 대출증에 적혀요. 이런 경험을 최대 10개까지 모아 보여 줘요.',
  '대출증 위쪽에는 책 제목과 내 이름이, 아래 표에는 날짜와 대표 경험이 있어요. “완독”은 이 책에 담긴 경험이라는 표시예요. 따로 누르거나 완료 처리할 필요는 없어요.',
  '간직하고 싶다면 화면 위의 “대출증과 함께 인쇄 / PDF 저장”을 눌러 주세요. 인쇄 창에서 PDF 저장을 고르면 책과 대출증을 파일로 보관할 수 있어요.',
  '이름은 대출증이지만 실제 책을 빌리는 이용권은 아니에요. 내가 쌓아 온 경험을 도서관의 기록표처럼 간직하는 거예요. 나중에 이 책을 펼치면 다시 볼 수 있답니다!',
];
