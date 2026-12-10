import {asset} from './common.js';

let closeCurrent;
export function talk(lines) {
  closeCurrent?.();
  const previous = document.activeElement;
  const root = document.createElement('section');
  root.className = 'hodam-conversation';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '사서 호담과 대화');
  root.innerHTML = `<img class="conversation-character pixel" src="${asset('character/hodam_wave.png')}" alt="호담">
    <div class="dialog"><div class="conversation-head"><b>사서 호담</b><button class="text-btn" data-close aria-label="대화 닫기">닫기 ×</button></div>
    <p class="conversation-text" aria-hidden="true"></p><p class="sr-only" aria-live="polite"></p>
    <button class="btn secondary" data-next>이야기 듣기 ▸</button></div>`;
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
    timer = setInterval(() => {text.textContent = chars.slice(0, ++count).join(''); if (count >= chars.length) finishLine();}, 35);
  };
  const close = () => {
    if (closing) return; closing = true; clearInterval(timer);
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
    e.preventDefault(); (document.activeElement === next ? closeButton : next).focus();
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
  '어서 와요! 이 대출증은 당신의 경험을 한 권으로 엮은 포트폴리오에 함께 들어가는 기록표예요.',
  '도서명과 작성자, 발급일을 적고 이 책의 대표 경험을 최대 열 개까지 날짜와 함께 담았어요. 표의 완독 도장은 그 경험을 담았다는 표시랍니다.',
  '위쪽의 인쇄 / PDF 저장 버튼을 누르면 책과 대출증을 함께 간직할 수 있어요. 프린터 대신 PDF 저장을 골라도 좋아요.',
  '실제 책을 빌리거나 반납하는 이용권은 아니에요. 서가에서 책을 다시 열어 성장의 흔적을 돌아보세요. 당신의 다음 이야기도 기다릴게요!',
];
