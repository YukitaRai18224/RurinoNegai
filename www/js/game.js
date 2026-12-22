(() => {
'use strict';

const SAVE_KEY = 'rurinonegai.save.v1';
const SPEED = 190;          // px/s
const RADIUS = 12;          // 플레이어 충돌 반경

// ---------- 이미지 자리표시자 ----------
// assets/ruri.png 가 있으면 자동으로 루리 이미지를 사용합니다. (없으면 임시 도형)
const IMAGES = {};
function loadImage(key, src) {
  const img = new Image();
  img.onload = () => { IMAGES[key] = img; };
  img.src = src; // 없으면 조용히 무시
}
loadImage('ruri', 'assets/ruri.png');

// ---------- 유틸 ----------
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const $ = id => document.getElementById(id);

// ---------- 저장 상태 ----------
let save = loadSave();
function freshSave() { return { collected: {}, keyTowns: [], region: 'rain', pos: null }; }
function loadSave() {
  try { return Object.assign(freshSave(), JSON.parse(localStorage.getItem(SAVE_KEY))); } catch { return freshSave(); }
}
function persist() { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }

function regionStars(id) { return (save.collected[id] || []).length; }
function totalStars() { return REGION_ORDER.reduce((n, id) => n + regionStars(id), 0); }
function keysEarned() { const t = totalStars(); return KEY_THRESHOLDS.filter(k => t >= k).length; }
function pendingKeys() { return keysEarned() - save.keyTowns.length; }
function isOpen(id) {
  if (id === 'rain') return true;
  if (id === 'cats') return totalStars() >= CAT_UNLOCK_STARS;
  if (id === 'sky') return totalStars() >= SKY_UNLOCK_STARS;
  return save.keyTowns.includes(id);
}

// ---------- 맵 생성 ----------
const mapCache = {};
function buildRegion(id) {
  if (mapCache[id]) return mapCache[id];
  const def = REGIONS[id], { w, h } = def, rnd = mulberry32(hashStr(id));
  const solid = Array.from({ length: h }, () => Array(w).fill(false));
  const deco = Array.from({ length: h }, () => Array(w).fill(null));
  const path = Array.from({ length: h }, () => Array(w).fill(false));
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    if (border || rnd() < def.density) { solid[y][x] = true; deco[y][x] = border ? def.decor[0] : pick(def.decor); }
  }

  const spawn = def.start || [Math.floor(w / 2), Math.floor(h / 2)];
  const gates = def.gates.map(g => ({ ...g, spawn: [g.x + g.dir[0], g.y + g.dir[1]] }));
  const carve = (x, y) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) { solid[y][x] = false; deco[y][x] = null; } };
  const carvePath = (x, y) => { carve(x, y); if (x > 0 && y > 0 && x < w - 1 && y < h - 1) path[y][x] = true; };

  const hub = spawn[0] === Math.floor(w / 2) ? spawn : [Math.floor(w / 2), Math.floor(h / 2)];
  const route = (ax, ay, bx, by) => {  // L자 길 (폭 1)
    let x = ax, y = ay;
    while (x !== bx) { carvePath(x, y); x += Math.sign(bx - x); }
    while (y !== by) { carvePath(x, y); y += Math.sign(by - y); }
    carvePath(x, y);
  };
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) carvePath(spawn[0] + dx, spawn[1] + dy);
  for (const g of gates) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) carve(g.x + dx, g.y + dy);
    route(g.spawn[0], g.spawn[1], hub[0], hub[1]);
  }

  // 길을 따라 이동 가능한 타일만 별 후보로 (flood fill)
  const seen = Array.from({ length: h }, () => Array(w).fill(false));
  const stack = [hub], reach = [];
  seen[hub[1]][hub[0]] = true;
  while (stack.length) {
    const [x, y] = stack.pop(); reach.push([x, y]);
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !solid[ny][nx] && !seen[ny][nx]) { seen[ny][nx] = true; stack.push([nx, ny]); }
    }
  }
  const cand = reach.filter(([x, y]) =>
    !gates.some(g => Math.abs(g.x - x) + Math.abs(g.y - y) < 3) && Math.abs(spawn[0] - x) + Math.abs(spawn[1] - y) > 1);
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  const stars = [];
  for (let minD = 5; stars.length < def.stars && minD >= 0; minD--) {   // 간격을 점점 완화
    for (const c of cand) {
      if (stars.length >= def.stars) break;
      if (stars.some(s => s.x === c[0] && s.y === c[1])) continue;
      if (stars.every(s => Math.abs(s.x - c[0]) + Math.abs(s.y - c[1]) >= minD)) stars.push({ x: c[0], y: c[1] });
    }
  }

  // 정적 레이어(바닥/장식)를 미리 그려둠
  const cv = document.createElement('canvas'); cv.width = w * TILE; cv.height = h * TILE;
  const c = cv.getContext('2d');
  const gr = mulberry32(hashStr(id + 'g'));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    c.fillStyle = path[y][x] ? def.path : def.ground[(x + y) % 2];
    c.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (!path[y][x] && gr() < 0.12) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x * TILE + gr() * 30, y * TILE + gr() * 30, 6, 3); }
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${TILE * 0.85}px serif`;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (deco[y][x]) {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x * TILE + TILE / 2, y * TILE + TILE * 0.82, TILE * 0.32, TILE * 0.12, 0, 0, 7); c.fill();
    c.fillStyle = '#000'; c.fillText(deco[y][x], x * TILE + TILE / 2, y * TILE + TILE / 2);
  }
  return (mapCache[id] = { def, w, h, solid, stars, gates, spawn, layer: cv });
}

// ---------- 게임 상태 ----------
const canvas = $('game'), ctx = canvas.getContext('2d');
let region, map, player, camera = { x: 0, y: 0 }, fade = 0, fadeDir = 0, fadeCb = null;
let particles = [], paused = false, time = 0, gateMsgAt = 0;
const keys = {};

function enterRegion(id, spawnTile, announce = true) {
  save.region = id; region = id; map = buildRegion(id);
  const [sx, sy] = spawnTile || map.spawn;
  player = { x: (sx + 0.5) * TILE, y: (sy + 0.5) * TILE, face: [0, 1], walk: 0 };
  initParticles(); persist(); updateHud();
  if (announce) showBanner(`${map.def.icon} ${map.def.name}`);
}
function travel(gate) {
  const from = region, to = gate.to;
  startFade(() => {
    const dest = buildRegion(to);
    const back = dest.gates.find(g => g.to === from);
    enterRegion(to, back ? back.spawn : null);
    sfx(520, .12, 'triangle');
  });
}
function startFade(cb) { fadeDir = 1; fadeCb = cb; paused = true; }

// ---------- 입력 ----------
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); } });
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.querySelectorAll('#dpad button').forEach(b => {
  const k = b.dataset.k;
  const on = e => { keys[k] = true; e.preventDefault(); }, off = () => { keys[k] = false; };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
});

// ---------- 효과음 ----------
let actx;
function sfx(freq, dur, type = 'sine') {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = .08;
    g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch {}
}

// ---------- UI ----------
let toastTimer, bannerTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }
function showBanner(msg) { const b = $('banner'); b.textContent = msg; b.classList.add('show'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2200); }
function updateHud() {
  const t = totalStars();
  $('total-stars').textContent = t;
  $('hud-region').textContent = `${map.def.icon} ${map.def.name}  ⭐ ${regionStars(region)}/${map.def.stars}`;
  const goals = [[CAT_UNLOCK_STARS, '고양이들의 마을'], ...KEY_THRESHOLDS.map(k => [k, '열쇠']), [SKY_UNLOCK_STARS, '하늘의 성']];
  const next = goals.find(([n]) => t < n);
  $('hud-next').textContent = next ? `다음 보상: ${next[1]} (별 ${next[0]}개)` : '모든 보상을 받았어요!';
  renderPanel();
}
function renderPanel() {
  $('region-list').innerHTML = REGION_ORDER.map(id => {
    const d = REGIONS[id], open = isOpen(id);
    const state = open ? '<span class="open">열림</span>' : `<span class="lock">🔒 ${unlockText(id)}</span>`;
    return `<li><span>${d.icon} ${d.name} (${regionStars(id)}/${d.stars})</span>${state}</li>`;
  }).join('');
}
$('btn-panel').onclick = () => $('panel').classList.toggle('hidden');
$('btn-close').onclick = () => $('panel').classList.add('hidden');
$('btn-reset').onclick = () => {
  if (!confirm('저장된 진행을 모두 지우고 처음부터 시작할까요?')) return;
  save = freshSave(); persist(); $('panel').classList.add('hidden'); enterRegion('rain');
};

function checkKeyModal() {
  const pend = pendingKeys();
  const modal = $('modal');
  if (pend <= 0) { modal.classList.add('hidden'); return; }
  const choices = KEY_TOWNS.filter(id => !save.keyTowns.includes(id));
  $('key-choices').innerHTML = '';
  for (const id of choices) {
    const b = document.createElement('button');
    b.textContent = `${REGIONS[id].icon} ${REGIONS[id].name}`;
    b.onclick = () => {
      save.keyTowns.push(id); persist(); sfx(880, .25, 'triangle');
      toast(`${REGIONS[id].icon} ${REGIONS[id].name}이(가) 열렸어요! 비가 내리는 마을의 문으로 가 보세요.`);
      updateHud(); checkKeyModal();
    };
    $('key-choices').appendChild(b);
  }
  modal.classList.remove('hidden');
}

// ---------- 별 / 문 ----------
function collectStars() {
  const got = save.collected[region] || (save.collected[region] = []);
  map.stars.forEach((s, i) => {
    if (got.includes(i)) return;
    const dx = (s.x + 0.5) * TILE - player.x, dy = (s.y + 0.5) * TILE - player.y;
    if (dx * dx + dy * dy < (TILE * 0.55) ** 2) {
      const before = totalStars();
      got.push(i); sfx(980 + got.length * 12, .15);
      const after = totalStars();
      persist(); updateHud();
      announceMilestones(before, after);
      checkKeyModal();
    }
  });
}
function announceMilestones(a, b) {
  const crossed = n => a < n && b >= n;
  if (crossed(CAT_UNLOCK_STARS)) toast('🐱 고양이들의 마을이 열렸어요!');
  if (crossed(SKY_UNLOCK_STARS)) toast('🏰 하늘의 성이 열렸어요!');
  if (b === 100) toast('🌟 모든 별을 모았어요!');
}
function checkGates() {
  for (const g of map.gates) {
    const gx = (g.x + 0.5) * TILE, gy = (g.y + 0.5) * TILE;
    const d = Math.hypot(player.x - gx, player.y - gy);
    if (isOpen(g.to)) { if (d < TILE * 0.6) return travel(g); }
    else if (d < TILE * 1.3 && time - gateMsgAt > 2.5) {
      gateMsgAt = time;
      toast(`🔒 ${REGIONS[g.to].name} — ${unlockText(g.to)}가 필요해요`);
    }
  }
}

// ---------- 이동 / 충돌 ----------
function blocked(px, py) {
  for (const [ox, oy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    const tx = Math.floor((px + ox * RADIUS) / TILE), ty = Math.floor((py + oy * RADIUS) / TILE);
    if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h || map.solid[ty][tx]) return true;
    const g = map.gates.find(g => g.x === tx && g.y === ty);
    if (g && !isOpen(g.to)) return true;   // 잠긴 문은 통과 불가
  }
  return false;
}
function update(dt) {
  time += dt;
  if (fadeDir) {
    fade += fadeDir * dt * 4;
    if (fade >= 1 && fadeDir > 0) { fade = 1; fadeDir = -1; fadeCb && fadeCb(); }
    else if (fade <= 0 && fadeDir < 0) { fade = 0; fadeDir = 0; paused = false; }
  }
  updateParticles(dt);
  if (paused || !$('modal').classList.contains('hidden')) return;
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) {
    const l = Math.hypot(dx, dy); dx /= l; dy /= l; player.face = [dx, dy]; player.walk += dt * 10;
    const nx = player.x + dx * SPEED * dt, ny = player.y + dy * SPEED * dt;
    if (!blocked(nx, player.y)) player.x = nx;
    if (!blocked(player.x, ny)) player.y = ny;
  }
  collectStars(); checkGates();
}

// ---------- 분위기 파티클 ----------
function initParticles() {
  const n = { rain: 160, paws: 24, confetti: 70, ghosts: 10, balloons: 14, sparkle: 50 }[map.def.ambient] || 0;
  particles = Array.from({ length: n }, () => newParticle(true));
}
function newParticle(init) {
  const W = canvas.width, H = canvas.height, a = map.def.ambient;
  const p = { x: Math.random() * W, y: init ? Math.random() * H : -20, s: 0.5 + Math.random(), ph: Math.random() * 6.28 };
  if (a === 'balloons' || a === 'ghosts') { p.y = init ? Math.random() * H : H + 30; p.glyph = a === 'ghosts' ? '👻' : pickOf(['🎈', '🎈', '🎈']); }
  if (a === 'paws') p.glyph = '🐾';
  if (a === 'confetti') p.col = pickOf(['#ff6b8a', '#ffd166', '#6bd6ff', '#9be564', '#c792ea']);
  return p;
}
function pickOf(a) { return a[Math.floor(Math.random() * a.length)]; }
function updateParticles(dt) {
  const a = map.def.ambient, H = canvas.height;
  for (const p of particles) {
    if (a === 'rain') { p.y += 700 * p.s * dt; p.x -= 90 * p.s * dt; }
    else if (a === 'paws') { p.y += 25 * p.s * dt; p.x += Math.sin(time + p.ph) * 20 * dt; }
    else if (a === 'confetti') { p.y += 60 * p.s * dt; p.x += Math.sin(time * 2 + p.ph) * 40 * dt; }
    else if (a === 'ghosts' || a === 'balloons') { p.y -= 22 * p.s * dt; p.x += Math.sin(time + p.ph) * 25 * dt; }
    else if (a === 'sparkle') { p.y += 14 * p.s * dt; }
    if (p.y > H + 30 || p.y < -40 || p.x < -30) { Object.assign(p, newParticle(false)); if (a === 'rain') { p.x = Math.random() * canvas.width * 1.2; } }
  }
}
function drawParticles() {
  const a = map.def.ambient;
  ctx.save();
  if (a === 'ghosts') { ctx.fillStyle = 'rgba(30,20,60,.22)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  if (a === 'rain') { ctx.fillStyle = 'rgba(30,50,80,.18)'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.strokeStyle = 'rgba(210,230,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of particles) {
    if (a === 'rain') { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 4, p.y - 14 * p.s); }
    else if (a === 'confetti') { ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 6, 4); }
    else if (a === 'sparkle') { ctx.fillStyle = `rgba(255,255,255,${.4 + .4 * Math.sin(time * 3 + p.ph)})`; ctx.fillRect(p.x, p.y, 3, 3); }
    else { ctx.globalAlpha = a === 'ghosts' ? .45 : a === 'paws' ? .3 : .8; ctx.font = `${a === 'paws' ? 20 : 34}px serif`; ctx.fillText(p.glyph, p.x, p.y); ctx.globalAlpha = 1; }
  }
  if (a === 'rain') ctx.stroke();
  ctx.restore();
}

// ---------- 렌더 ----------
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; canvas.dpr = dpr;
}
addEventListener('resize', resize);

function render() {
  const W = canvas.width, H = canvas.height, z = canvas.dpr;
  const mw = map.w * TILE * z, mh = map.h * TILE * z;
  const cx = mw <= W ? (mw - W) / 2 : Math.max(0, Math.min(mw - W, player.x * z - W / 2));
  const cy = mh <= H ? (mh - H) / 2 : Math.max(0, Math.min(mh - H, player.y * z - H / 2));
  ctx.fillStyle = '#0d1020'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(-cx, -cy); ctx.scale(z, z);
  ctx.drawImage(map.layer, 0, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  // 문
  for (const g of map.gates) {
    const x = (g.x + 0.5) * TILE, y = (g.y + 0.5) * TILE, open = isOpen(g.to), pulse = 1 + Math.sin(time * 3) * 0.06;
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
    ctx.fillStyle = open ? 'rgba(255,240,160,.85)' : 'rgba(70,70,90,.8)';
    ctx.beginPath(); ctx.arc(0, 0, TILE * 0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = open ? '#fff' : '#999'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = `${TILE * 0.55}px serif`; ctx.fillStyle = '#000'; ctx.fillText(open ? REGIONS[g.to].icon : '🔒', 0, 2);
    ctx.restore();
    ctx.font = '700 13px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = '#fff';
    ctx.strokeText(REGIONS[g.to].name, x, y - TILE * 0.75); ctx.fillText(REGIONS[g.to].name, x, y - TILE * 0.75);
  }

  // 별
  const got = save.collected[region] || [];
  map.stars.forEach((s, i) => {
    if (got.includes(i)) return;
    const x = (s.x + 0.5) * TILE, y = (s.y + 0.5) * TILE + Math.sin(time * 3 + i) * 4;
    ctx.fillStyle = 'rgba(255,230,120,.28)'; ctx.beginPath(); ctx.arc(x, y, TILE * 0.42 + Math.sin(time * 4 + i) * 3, 0, 7); ctx.fill();
    ctx.font = `${TILE * 0.7}px serif`; ctx.fillStyle = '#000'; ctx.fillText('⭐', x, y);
  });

  drawPlayer();
  ctx.restore();

  ctx.save(); ctx.scale(1, 1);
  drawParticles();
  ctx.restore();
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
}

function drawPlayer() {
  const { x, y } = player, moving = keys.up || keys.down || keys.left || keys.right;
  const bob = moving ? Math.abs(Math.sin(player.walk)) * 3 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 13, 5, 0, 0, 7); ctx.fill();
  if (IMAGES.ruri) {                       // 추후 이미지가 있으면 사용
    const im = IMAGES.ruri, h = TILE * 1.3, w = h * im.width / im.height;
    ctx.drawImage(im, x - w / 2, y + 14 - h - bob, w, h); return;
  }
  // 임시 루리: 파란 머리 + 얼굴
  ctx.fillStyle = '#4f7bd9'; ctx.beginPath(); ctx.arc(x, y - 4 - bob, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe3c8'; ctx.beginPath(); ctx.arc(x, y - 2 - bob, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#333';
  const fx = player.face[0] * 3, fy = player.face[1] * 2;
  ctx.beginPath(); ctx.arc(x - 4 + fx, y - 3 - bob + fy, 1.8, 0, 7); ctx.arc(x + 4 + fx, y - 3 - bob + fy, 1.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff7aa8'; ctx.beginPath(); ctx.arc(x + 11, y - 13 - bob, 4, 0, 7); ctx.fill();
  ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = '#fff';
  ctx.strokeText('루리', x, y - 28 - bob); ctx.fillText('루리', x, y - 28 - bob);
}

// ---------- 시작 ----------
resize();
let startId = REGIONS[save.region] && isOpen(save.region) ? save.region : 'rain';
enterRegion(startId, null, true);
checkKeyModal();
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__game = { get save() { return save; }, get map() { return map; }, get player() { return player; }, totalStars, collectAll(id) { const m = buildRegion(id); save.collected[id] = m.stars.map((_, i) => i); persist(); updateHud(); checkKeyModal(); }, enterRegion, isOpen };
})();
