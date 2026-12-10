import {initWorld} from '../world.js';
import {asset, boot, esc, link} from '../common.js';
import {initWalk} from '../walk.js';
const {user} = await boot('entrance');
document.getElementById('app').innerHTML = `
<div class="container courtyard">
 <div class="courtyard-title"><span>경험이 책이 되는 곳</span><h1>오늘의 이야기는 여기서 시작해요</h1><p>${esc(user.nickname)}님, 앞마당을 걸어 도서관 문 앞으로 와 주세요.</p></div>
 <section class="map-wrap">
 <div class="map outdoor" id="map" tabindex="0" aria-label="도서관 앞마당. 방향키 또는 WASD로 이동하고 문 앞에서 Enter로 입장하세요.">
 <a class="spot" data-rect="615,350,825,520" data-zone="590,500,850,600" href="${link('library')}" data-label="도서관 입장"></a>
 <img class="player" id="player" src="${asset('character/hodam_idle.png')}" alt="내 캐릭터 호담">
 <div class="spot-tip" id="spot-tip" role="status" hidden></div></div>
 <div class="map-help"><span><kbd>↑↓←→</kbd> / <kbd>WASD</kbd> 이동 · 문 앞에서 <kbd>Enter</kbd> / <kbd>Space</kbd> 입장<br>길을 누르면 걸어가요. 문을 누르면 문 앞까지 걸어가 입장해요.</span>
 <div class="dpad" aria-label="캐릭터 조작"><button type="button" data-dir="up" aria-label="위로">▲</button><button type="button" data-dir="left" aria-label="왼쪽으로">◀</button><button type="button" data-dir="act" aria-label="입장">●</button><button type="button" data-dir="right" aria-label="오른쪽으로">▶</button><button type="button" data-dir="down" aria-label="아래로">▼</button></div></div>
 </section><p class="courtyard-caption">🌸 천천히 걸어도 괜찮아요. 오늘의 경험을 한 권씩 쌓아 가요.</p></div>`;
const map = document.getElementById('map');
initWalk(map, {storageKey:'hodam-courtyard-pos', start:{x:720,y:880}, wallY:x => x >= 590 && x <= 850 ? 510 : 590, solids:[[0,650,590,960],[850,650,1440,960],[80,555,260,700]]});
map.focus({preventScroll:true});

initWorld();
