// 기기 현지 날짜/시간을 사용한다. 위치·날씨 API 호출 없이 기본 시간대를 유지한다.
export function worldAt(date = new Date()) {
  const month = date.getMonth() + 1, h = date.getHours() + date.getMinutes() / 60;
  const season = month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter';
  const phase = h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 19 ? 'evening' : 'night';
  return {season, phase, dawn: Math.max(0, Math.min(1, (h - 5) / 2))};
}

const PALETTE = {
  spring: {green: [188, 216, 158], flower: [246, 194, 207]},
  summer: {green: [92, 155, 94], flower: [118, 178, 104]},
  autumn: {green: [204, 145, 81], flower: [215, 133, 87]},
  winter: {green: [220, 230, 231], flower: [236, 236, 242]},
};
const cache = new Map();
async function seasonalImage(source, season) {
  const key = source + season;
  if (!cache.has(key)) cache.set(key, new Promise(resolve => {
    const image = new Image(); image.src = source;
    image.onload = () => {
      const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), data = pixels.data;
      const palette = PALETTE[season];
      // 기존 픽셀의 명암과 테두리를 보존하며 잎/꽃 색상만 교체한다.
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const green = g > r + 8 && g > b + 12 && r > 70;
        const pink = r > g + 15 && b > g && r > 175 && g > 120;
        if (!green && !pink) continue;
        const target = green ? palette.green : palette.flower;
        const shade = (r + g + b) / 3 - (green ? 185 : 211);
        for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, target[c] + shade));
      }
      ctx.putImageData(pixels, 0, 0); resolve(canvas.toDataURL());
    };
    image.onerror = () => resolve(source);
  }));
  return cache.get(key);
}
export function initWorld() {
  const outdoor = [...document.querySelectorAll('.map.outdoor, .scene.entrance')];
  const indoor = [...document.querySelectorAll('.map:not(.outdoor)')];
  for (const map of indoor) {
    for (const left of [6.25, 23.61]) {
      const view = document.createElement('div'); view.className = 'living-window'; view.style.left = left + '%'; view.setAttribute('aria-hidden', 'true');
      view.innerHTML = '<i class="world-moon"></i><i class="world-stars"></i><i class="world-cloud c1"></i><i class="world-cloud c2"></i><i class="world-cloud c3"></i><i class="world-tree t1"></i><i class="world-tree t2"></i><i class="window-cross"></i>';
      map.prepend(view);
    }
  }
  for (const el of outdoor) {const veil = document.createElement('div'); veil.className = 'world-veil'; veil.setAttribute('aria-hidden', 'true'); el.prepend(veil);}
  let previous = '', generation = 0;
  const refresh = async () => {
    const {season, phase, dawn} = worldAt();
    document.documentElement.dataset.season = season; document.documentElement.dataset.phase = phase;
    document.documentElement.style.setProperty('--dawn-light', dawn);
    if (previous === season) return;
    previous = season; const ticket = ++generation;
    for (const el of outdoor) {
      const source = el.classList.contains('map') ? '/assets/backgrounds/bg_campus_entrance.png' : '/assets/backgrounds/bg_campus_entrance_blank.png';
      const url = await seasonalImage(source, season);
      if (ticket === generation) el.style.backgroundImage = `url("${url}")`;
    }
  };
  refresh();
  const timer = setInterval(refresh, 60000);
  const visible = () => {if (!document.hidden) refresh();};
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pagehide', () => {clearInterval(timer); document.removeEventListener('visibilitychange', visible);}, {once: true});
}
