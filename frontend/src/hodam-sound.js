// 외부 음원 없이 짧은 게임풍 전자음을 합성한다. 클릭으로 시작한 대화에서만 사용.
export function createHodamVoice() {
  let context, muted = false, last = -1, stopped = false;
  try {muted = localStorage.getItem('hodam-voice-muted') === 'true';} catch { /* 기본값 유지 */ }
  function unlock() {
    if (muted || stopped) return;
    try {context ||= new window.AudioContext(); context.resume().catch(() => {});} catch { /* 오디오 미지원 시 텍스트 유지 */ }
  }
  unlock();
  return {
    get muted() {return muted;},
    toggle() {muted = !muted; try {localStorage.setItem('hodam-voice-muted', String(muted));} catch { /* 무시 */ } if (muted) context?.suspend().catch(() => {}); else unlock();},
    syllable(character, index) {
      if (muted || stopped || !context || context.state !== 'running' || /\s|[.,!?…]/.test(character)) return;
      const now = context.currentTime;
      if (now - last < .085) return;
      last = now;
      const tone = context.createOscillator(), gain = context.createGain();
      tone.type = 'triangle'; tone.frequency.setValueAtTime([440, 660, 520, 780, 590][index % 5], now);
      tone.frequency.exponentialRampToValueAtTime(330 + index % 3 * 90, now + .055);
      gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(.045, now + .008); gain.gain.exponentialRampToValueAtTime(.001, now + .065);
      tone.connect(gain); gain.connect(context.destination); tone.start(now); tone.stop(now + .07);
      tone.onended = () => {tone.disconnect(); gain.disconnect();};
    },
    close() {stopped = true; context?.close().catch(() => {});},
  };
}
