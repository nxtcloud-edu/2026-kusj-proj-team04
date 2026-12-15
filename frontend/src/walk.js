/* 도서관 로비를 걸어 다니는 미니 맵.
 * 좌표는 모두 배경 이미지(1440×960) 픽셀 기준이고, 화면에는 % 로 환산해 그린다.
 * - 방향키/WASD: 이동, Space/Enter: 가까운 곳 들어가기
 * - 바닥 클릭/터치: 그 지점으로 걸어감, 장소 클릭: 그 앞까지 걸어가서 들어감
 */
export function initWalk(map, options = {}) {
  const W = 1440, H = 960;
  const player = document.getElementById('player');
  const tip = document.getElementById('spot-tip');
  const SPEED = 330;               // px/s (이미지 좌표)
  const FOOT = {w: 24, h: 14};     // 발밑 충돌 상자 반폭/높이

  // 지나갈 수 없는 곳 (가구)
  const SOLID = options.solids || [
    [110, 390, 330, 700], [350, 390, 570, 700],       // 왼쪽 책장
    [870, 390, 1090, 700], [1110, 390, 1330, 700],    // 오른쪽 책장
    [640, 630, 805, 690],                             // 책상 (다리 쪽)
    [110, 745, 330, 960], [1110, 745, 1330, 960],     // 아래 책장
    [35, 820, 120, 960], [1320, 820, 1410, 960],      // 화분
  ];
  const wallY = options.wallY || (x => (x > 1150 && x < 1320) ? 225 : 305); // 벽 (계단 쪽은 조금 더 안쪽까지)

  const rectOf = s => s.split(',').map(Number);
  const spots = [...map.querySelectorAll('.spot')].map(el => {
    const r = rectOf(el.dataset.rect);
    const z = el.dataset.zone ? rectOf(el.dataset.zone) : [r[0] - 40, r[1] - 40, r[2] + 40, r[3] + 40];
    Object.assign(el.style, {
      left: (r[0] / W * 100) + '%', top: (r[1] / H * 100) + '%',
      width: ((r[2] - r[0]) / W * 100) + '%', height: ((r[3] - r[1]) / H * 100) + '%',
    });
    el.setAttribute('aria-label', el.dataset.label);
    return {el, r, z, label: el.dataset.label, href: el.getAttribute('href')};
  });

  // 앞 레이어: 배경에서 오려 낸 가구. 아래 가장자리(y)가 캐릭터 발보다 아래면 캐릭터를 가린다.
  for (const el of map.querySelectorAll('.fg')) {
    const [x1, y1, x2, y2] = rectOf(el.dataset.rect);
    Object.assign(el.style, {
      left: (x1 / W * 100) + '%', top: (y1 / H * 100) + '%',
      width: ((x2 - x1) / W * 100) + '%', height: ((y2 - y1) / H * 100) + '%',
      zIndex: y2,
    });
  }

  // 위치 기억 (같은 탭 안에서만)
  const storageKey = options.storageKey || 'hodam-pos';
  let pos = options.start || {x: 720, y: 900};
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (saved && free(saved.x, saved.y)) pos = saved;
  } catch (_) { /* 저장소 사용 불가 */ }

  function free(x, y) {
    if (x < 40 || x > W - 40 || y > H - 8 || y < wallY(x)) return false;
    const fx1 = x - FOOT.w, fx2 = x + FOOT.w, fy1 = y - FOOT.h, fy2 = y;
    return !SOLID.some(([a, b, c, d]) => fx1 < c && fx2 > a && fy1 < d && fy2 > b);
  }

  const keys = new Set();
  let target = null;        // {x, y, spot}
  let facingLeft = false;
  let near = null;

  function draw(moving) {
    player.style.left = (pos.x / W * 100) + '%';
    player.style.top = (pos.y / H * 100) + '%';
    player.classList.toggle('walk', moving);
    player.classList.toggle('flip', facingLeft);
    player.style.zIndex = Math.round(pos.y);
  }

  function nearest() {
    return spots.find(s => pos.x >= s.z[0] && pos.x <= s.z[2] && pos.y >= s.z[1] && pos.y <= s.z[3] + 60) || null;
  }

  function updateNear() {
    const n = nearest();
    if (n === near) return;
    near && near.el.classList.remove('near');
    near = n;
    if (near) {
      near.el.classList.add('near');
      tip.hidden = false;
      tip.textContent = near.label + ' (Enter / Space)';
      const cx = Math.min(Math.max((near.r[0] + near.r[2]) / 2, 200), W - 200);
      tip.style.left = (cx / W * 100) + '%';
      tip.style.top = (Math.max(near.r[1], 60) / H * 100) + '%';
    } else {
      tip.hidden = true;
    }
  }

  const setPose = name => { player.src = player.src.replace(/hodam_\w+\.png/, `hodam_${name}.png`); };

  function enter(spot) {
    if (!spot) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify(pos)); } catch (_) { /* 무시 */ }
    setPose('wave');
    setTimeout(() => { location.href = spot.href; }, 180);
  }

  // 뒤로가기로 돌아오면 브라우저가 들어갈 때의 화면(손 흔드는 호담)을 그대로 보여 주므로 처음 상태로 되돌린다.
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    setPose('idle');
    keys.clear();
    target = null;
  });

  // 장소 앞에서 설 자리: 영역 아래쪽 가운데에서 가장 가까운 빈 바닥
  function standPoint(spot) {
    const cx = (spot.z[0] + spot.z[2]) / 2;
    for (let dy = 0; dy < 200; dy += 10) {
      for (const dx of [0, -60, 60, -120, 120]) {
        const x = cx + dx, y = spot.z[3] + dy;
        if (free(x, y)) return {x, y};
      }
    }
    return {x: cx, y: spot.z[3]};
  }

  // 가구를 돌아가는 길찾기: 20px 격자 BFS → 직선으로 보이는 점은 건너뛰어 경로를 매끄럽게
  const CELL = 20;
  function clear(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8);
    for (let i = 1; i <= n; i++) {
      if (!free(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false;
    }
    return true;
  }
  function snap(p) {
    let best = null, bd = Infinity;
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const x = (Math.round(p.x / CELL) + dx) * CELL, y = (Math.round(p.y / CELL) + dy) * CELL;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bd && free(x, y)) { bd = d; best = {x, y}; }
    }
    return best;
  }
  function findPath(goal) {
    if (clear(pos, goal) && free(goal.x, goal.y)) return [goal];
    const start = snap(pos), end = snap(goal);
    if (!start || !end) return [];
    const key = p => p.x + ',' + p.y;
    const prev = new Map([[key(start), null]]);
    const queue = [start];
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    let found = false;
    for (let qi = 0; qi < queue.length && qi < 6000; qi++) {
      const c = queue[qi];
      if (c.x === end.x && c.y === end.y) { found = true; break; }
      for (const [ax, ay] of dirs) {
        const n = {x: c.x + ax * CELL, y: c.y + ay * CELL};
        const k = key(n);
        if (prev.has(k) || !free(n.x, n.y) || !clear(c, n)) continue;
        prev.set(k, c); queue.push(n);
      }
    }
    if (!found) return [];
    const raw = [];
    for (let c = end; c; c = prev.get(key(c))) raw.unshift(c);
    if (free(goal.x, goal.y) && clear(end, goal)) raw.push(goal);
    const path = [];
    let from = pos, i = 0;
    while (i < raw.length) {
      let j = raw.length - 1;
      while (j > i && !clear(from, raw[j])) j--;
      path.push(raw[j]); from = raw[j]; i = j + 1;
    }
    return path;
  }
  function goTo(point, spot) {
    const path = findPath(point);
    target = path.length ? {path, spot} : null;
    if (!target && spot && nearest() === spot) enter(spot);
  }

  let last = performance.now();
  function step(now) {
    // 프레임이 늦게 와도 같은 속도로 움직이도록 작은 단계로 나눠 처리
    let total = Math.min((now - last) / 1000, 0.25);
    last = now;
    let moving = false;
    while (total > 0) {
      const dt = Math.min(total, 1 / 60);
      total -= dt;
      moving = tick(dt) || moving;
    }
    draw(moving);
    updateNear();
    requestAnimationFrame(step);
  }

  function tick(dt) {
    let dx = 0, dy = 0;
    if (keys.has('left')) dx -= 1;
    if (keys.has('right')) dx += 1;
    if (keys.has('up')) dy -= 1;
    if (keys.has('down')) dy += 1;
    if (dx || dy) target = null;
    else if (target) {
      const wp = target.path[0];
      const tx = wp.x - pos.x, ty = wp.y - pos.y;
      const d = Math.hypot(tx, ty);
      if (d < 4) {
        target.path.shift();
        if (!target.path.length) {
          const spot = target.spot;
          target = null;
          if (spot) enter(spot);
        }
        return true;
      }
      const sp = Math.min(SPEED * dt, d);   // 목표점을 지나치지 않게
      dx = tx / d * sp / (SPEED * dt); dy = ty / d * sp / (SPEED * dt);
    }
    const moving = !!(dx || dy);
    if (moving) {
      const len = Math.max(Math.hypot(dx, dy), target ? 1 : 0) || 1;
      const sx = dx / len * SPEED * dt, sy = dy / len * SPEED * dt;
      if (dx) facingLeft = dx < 0;
      // 축별로 따로 움직여 벽을 따라 미끄러지게
      let blocked = true;
      if (free(pos.x + sx, pos.y)) { pos.x += sx; blocked = false; }
      if (free(pos.x, pos.y + sy)) { pos.y += sy; blocked = false; }
      if (blocked && target) {
        const spot = target.spot; target = null;
        if (spot && nearest() === spot) enter(spot);
      }
    }
    return moving;
  }

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  };
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  window.addEventListener('keydown', e => {
    if (typing(e)) return;
    const k = KEYMAP[e.code];
    if (k) {
      keys.add(k); e.preventDefault();
    } else if ((e.code === 'Space' || e.code === 'Enter') && near && (document.activeElement === map || document.activeElement === document.body)) {
      e.preventDefault(); enter(near);
    }
  });
  window.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys.delete(k); });
  window.addEventListener('blur', () => keys.clear());

  // 클릭/터치로 이동
  map.addEventListener('click', e => {
    e.preventDefault();
    map.focus({preventScroll: true});
    const spotEl = e.target.closest('.spot');
    if (spotEl) {
      const spot = spots.find(s => s.el === spotEl);
      if (nearest() === spot) return enter(spot);
      goTo(standPoint(spot), spot);
      return;
    }
    const box = map.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width * W;
    const y = (e.clientY - box.top) / box.height * H;
    goTo({x, y: Math.max(y, wallY(x))}, null);
  });

  // 모바일 방향 패드
  document.querySelectorAll('.dpad button').forEach(b => {
    const dir = b.dataset.dir;
    b.addEventListener('contextmenu', e => e.preventDefault()); // 길게 눌러도 메뉴가 뜨지 않게
    if (dir === 'act') { b.addEventListener('click', () => enter(near)); return; }
    const on = e => { e.preventDefault(); keys.add(dir); };
    const off = () => keys.delete(dir);
    b.addEventListener('pointerdown', on);
    // iOS Safari는 pointer 이벤트를 막아도 길게 누르면 글자 선택·돋보기가 뜨므로 터치 자체의 기본 동작을 막는다.
    b.addEventListener('touchstart', e => e.preventDefault(), {passive: false});
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, off));
  });

  draw(false);
  requestAnimationFrame(step);
}
