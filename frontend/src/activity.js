// 대사와 조건은 UI에서 분리한다. 날짜는 실제 기록 날짜를 사용하며 미래 기록은 제외한다.
export const ENCOUNTER = {probability: .35, cooldownMs: 6 * 60 * 60 * 1000};
export const LINES = {
  steady: ['혹시 책 한 권 더 쓰실 생각인가요? 요즘 기세가 대단한데요?', '도서관장님도 당신의 성실함에 놀랐답니다.', '이 정도면 호담이가 아니라 당신이 사서 해야겠는데요?', '오늘도 미래의 자신에게 선물을 남겼군요!', '몰래 지켜보고 있었는데… 꽤 멋진 하루를 보냈네요!'],
  returning: ['책에 먼지가 쌓이기 시작했어요. 제가 닦고 있긴 하지만요…', '오늘의 이야기 한 줄만 남겨주고 가는 건 어때요?', '호담이는 기다리는 것도 업무랍니다. 그런데 조금 심심하네요.', '펜이 쉬는 날도 있지요. 다시 만나서 반가워요!'],
  growing: ['한 권 한 권, 당신만의 도서관이 자라고 있어요.', '짧은 이야기라도 괜찮아요. 오늘의 당신을 책장에 남겨 주세요.', '이 도서관의 다음 장은 언제든 당신을 기다려요.'],
};
const serial = date => Date.parse(date + 'T00:00:00Z') / 86400000;
export function activity(entries, today) {
  const days = [...new Set(entries.map(e => e.entry_date).filter(d => d <= today))].sort();
  const last = days.at(-1);
  const gap = last ? serial(today) - serial(last) : null;
  let streak = 0, cursor = serial(today) - (gap === 0 ? 0 : 1);
  const dates = new Set(days.map(serial));
  while (dates.has(cursor--)) streak++;
  const recent = days.filter(d => serial(today) - serial(d) < 7).length;
  return {streak, recent, gap, total: days.length, group: gap !== null && gap >= 4 ? 'returning' : streak >= 3 || recent >= 4 ? 'steady' : 'growing'};
}
export function encounter(username, entries, today, {random = Math.random, now = Date.now(), storage = localStorage} = {}) {
  const key = 'hodam-encounter-' + username;
  try {
    const old = JSON.parse(storage.getItem(key) || '{}');
    if (now - (old.at || 0) < ENCOUNTER.cooldownMs || random() >= ENCOUNTER.probability) return null;
    const state = activity(entries, today);
    const choices = LINES[state.group].filter(line => line !== old.line);
    const line = choices[Math.floor(random() * choices.length)];
    storage.setItem(key, JSON.stringify({at: now, line}));
    return line;
  } catch {return null;}
}
