(() => {
'use strict';

const SAVE_KEY = 'rurinonegai.save.v1';
const SPEED = 190;          // px/s
const RADIUS = 12;          // 플레이어 충돌 반경

// ---------- 이미지 자리표시자 ----------
// assets/characters/<id>.png (1:1 SD 캐릭터). 없으면 임시 도형으로 표시합니다.
const IMAGES = {};
function loadImage(key, src) {
  const img = new Image();
  img.onload = () => { IMAGES[key] = img; };
  img.src = src; // 없으면 조용히 무시
}
['ruri', 'ruri_side', 'ruri_back', ...NPC_ORDER, ...CAT_ORDER].forEach(id => loadImage(id, `assets/characters/${id}.png`));
OUTFIT_ORDER.forEach(id => loadImage('outfit_' + id, `assets/outfits/${id}.png`));
for (const v in OUTFIT_VIEWS) OUTFIT_VIEWS[v].own.forEach(id => loadImage(`outfit_${id}_${v}`, `assets/outfits/${id}_${v}.png`));   // 옆·뒤를 볼 때의 장식

// ---------- 유틸 ----------
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const $ = id => document.getElementById(id);

// ---------- 저장 상태 ----------
let save = loadSave();
if (typeof save.coins !== 'number') save.coins = totalStarsOf(save) * COIN_PER_STAR;   // 예전 저장 데이터는 이미 모은 별만큼 코인 지급
function freshSave() { return { tut: 'new', collected: {}, keyTowns: [], region: 'rain', pos: null, affection: {}, met: {}, talks: {}, events: {}, seen: {}, coins: null, monte: null, hide: null, told: {}, companions: [], placedRocks: {}, rockHalos: {}, cats: {}, heard: {}, holding: {}, marketSeed: Math.floor(Math.random() * 1e9), featherWeek: null, gt: START_GT, tickets: {}, concertsSeen: {}, wardrobe: {}, equipped: {}, inventory: {}, fruitReady: {}, gifts: {}, likesKnown: {} }; }
function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY)), s = Object.assign(freshSave(), raw);
    // 튜토리얼이 생기기 전부터 하던 저장 데이터에는 자동으로 띄우지 않음
    if (raw && raw.tut === undefined && (Object.keys(s.met).length || Object.values(s.collected).some(l => l.length))) s.tut = 'done';
    return s;
  } catch { return freshSave(); }
}
for (const id of NPC_ORDER) {   // startAffection 이 있는 NPC는 이미 만난 저장 데이터도 그 값 이상으로 보정
  const st = NPCS[id].startAffection;
  if (st && save.met[id] && (save.affection[id] || 0) < st) save.affection[id] = st;
}
if (save.wardrobe.stone_candy && !save.inventory.stone_candy) save.inventory.stone_candy = 1;   // 개수제 이전에 만든 돌사탕
if (save.wardrobe.halo && !save.inventory.halo) save.inventory.halo = 1;   // 개수제 이전에 만든 헤일로
save.companions = (save.companions || []).filter(id => NPCS[id] && !NPCS[id].pet).slice(0, MAX_COMPANIONS);
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} }   // 저장소를 못 쓰는 환경(샌드박스 등)에서도 게임은 계속 진행

function totalStarsOf(sv) { return REGION_ORDER.reduce((n, id) => n + (sv.collected[id] || []).length, 0); }
function regionStars(id) { return (save.collected[id] || []).length; }
function totalStars() { return REGION_ORDER.reduce((n, id) => n + regionStars(id), 0); }
function keysEarned() { const t = totalStars(); return KEY_THRESHOLDS.filter(k => t >= k).length; }
function pendingKeys() { return keysEarned() - save.keyTowns.length; }      // 아직 쓰지 않고 가방에 있는 열쇠 수
const canUnlock = id => KEY_TOWNS.includes(id) && !save.keyTowns.includes(id) && pendingKeys() > 0;
function isOpen(id) {
  if (id === 'rain') return true;
  if (id === 'cats') return totalStars() >= CAT_UNLOCK_STARS;
  if (id === 'sky') return totalStars() >= SKY_UNLOCK_STARS;
  return save.keyTowns.includes(id);
}

// ---------- 맵 생성 ----------
const mapCache = {};
const DIR8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
function stoneSpotNear(s, rng, free, gates) {
  const c = DIR8.map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).filter(t => free(t.x + ',' + t.y) && gates.every(g => Math.abs(g.x - t.x) + Math.abs(g.y - t.y) >= 2));
  return c.length ? c[Math.floor(rng() * c.length)] : null;
}
function buildRegion(id) {
  if (mapCache[id]) return mapCache[id];
  const def = REGIONS[id], { w, h } = def, rnd = mulberry32(hashStr(id));
  // 구역(zone): def.zones 가 있으면 구역별로 지형/장식/별 수를 따로 정함. 구역 밖은 갈 수 없는 빈 공간.
  const zones = def.zones || [{ id: 'all', name: null, x: 0, y: 0, w, h, ground: def.ground, path: def.path, decor: def.decor, density: def.density, stars: def.stars }];
  const zoneOf = Array.from({ length: h }, () => Array(w).fill(-1));
  zones.forEach((z, zi) => { for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) zoneOf[y][x] = zi; });
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && zoneOf[y][x] >= 0;
  const isBorder = (x, y) => inside(x, y) && !(inside(x + 1, y) && inside(x - 1, y) && inside(x, y + 1) && inside(x, y - 1));
  const isWater = (x, y) => { const z = zones[zoneOf[y][x]]; return !!(z && z.water && x < z.x + z.water); };

  const solid = Array.from({ length: h }, () => Array(w).fill(false));
  const deco = Array.from({ length: h }, () => Array(w).fill(null));
  const path = Array.from({ length: h }, () => Array(w).fill(false));
  const bd = Array.from({ length: h }, () => Array(w).fill(false));
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const zi = zoneOf[y][x];
    if (zi < 0) { solid[y][x] = true; continue; }
    const z = zones[zi], b = isBorder(x, y); bd[y][x] = b;
    if (isWater(x, y)) { solid[y][x] = true; continue; }
    if (b || rnd() < z.density) { solid[y][x] = true; deco[y][x] = b ? (z.border || z.decor[0]) : pick(z.decor); }
  }

  const spawn = def.start || [Math.floor(w / 2), Math.floor(h / 2)];
  const gates = def.gates.map(g => ({ ...g, spawn: [g.x + g.dir[0], g.y + g.dir[1]] }));
  const canCarve = (x, y) => inside(x, y) && !bd[y][x] && !isWater(x, y);
  const carve = (x, y) => { if (canCarve(x, y)) { solid[y][x] = false; deco[y][x] = null; } };
  const carvePath = (x, y) => { carve(x, y); if (canCarve(x, y)) path[y][x] = true; };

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
  if (def.zones) for (const z of zones) route(z.x + (z.w >> 1), z.y + (z.h >> 1), hub[0], hub[1]);   // 모든 구역이 중앙과 이어지게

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
  zones.forEach((z, zi) => {                        // 구역별로 별 배치 (간격을 점점 완화)
    const zc = cand.filter(([x, y]) => zoneOf[y][x] === zi), mine = [];
    for (let minD = 5; mine.length < z.stars && minD >= 0; minD--) {
      for (const c of zc) {
        if (mine.length >= z.stars) break;
        if (mine.some(s => s.x === c[0] && s.y === c[1])) continue;
        if (mine.every(s => Math.abs(s.x - c[0]) + Math.abs(s.y - c[1]) >= minD)) mine.push({ x: c[0], y: c[1] });
      }
    }
    stars.push(...mine);
  });

  // NPC 배치: 별과 같은 난수를 쓰지 않아 별 위치에 영향 없음. 도달 가능한 타일에만 놓음.
  const nr = mulberry32(hashStr(id + 'npc')), npcs = [];
  const taken = new Set(stars.map(s => s.x + ',' + s.y));
  const npcCand = reach.filter(([x, y]) => !taken.has(x + ',' + y) && !path[y][x] &&
    gates.every(g => Math.abs(g.x - x) + Math.abs(g.y - y) >= 3) && Math.abs(spawn[0] - x) + Math.abs(spawn[1] - y) > 2);
  for (let i = npcCand.length - 1; i > 0; i--) { const j = Math.floor(nr() * (i + 1)); [npcCand[i], npcCand[j]] = [npcCand[j], npcCand[i]]; }
  for (const nid of NPC_ORDER.filter(n => (NPCS[n].region === id || (NPCS[n].alsoIn || []).includes(id)) && !NPCS[n].pet)) {
    const nz = NPCS[nid].zone ? zones.findIndex(z => z.id === NPCS[nid].zone) : -1;
    const inZ = c => nz < 0 || zoneOf[c[1]][c[0]] === nz;
    const spaced = c => npcs.every(n => Math.abs(n.x - c[0]) + Math.abs(n.y - c[1]) >= 4);
    const spot = (def.npcSpots || {})[nid], away = (c, s) => Math.abs(c[0] - s[0]) + Math.abs(c[1] - s[1]);
    let pos;
    if (spot) {                        // 마을 데이터에 자리가 정해진 NPC
      pos = npcCand.filter(spaced).sort((a, b) => away(a, spot) - away(b, spot))[0];
    } else if (NPCS[nid].near === 'hub') {   // 촌장: 시작 지점 근처
      pos = reach.filter(c => inZ(c) && !taken.has(c[0] + ',' + c[1]) && !path[c[1]][c[0]] && Math.abs(hub[0] - c[0]) + Math.abs(hub[1] - c[1]) >= 3)
        .sort((a, b) => (Math.abs(hub[0] - a[0]) + Math.abs(hub[1] - a[1])) - (Math.abs(hub[0] - b[0]) + Math.abs(hub[1] - b[1])))[0];
    } else if (NPCS[nid].shore) {     // 물가(구역의 가장 서쪽)
      pos = npcCand.filter(inZ).sort((a, b) => a[0] - b[0]).find(spaced);
    } else {
      pos = npcCand.find(c => inZ(c) && spaced(c));
    }
    pos = pos || npcCand.filter(inZ).pop() || npcCand.pop();
    if (pos) { npcs.push({ id: nid, x: pos[0], y: pos[1] }); taken.add(pos[0] + ',' + pos[1]); }
  }
  // 분신술: clones 가 있는 NPC는 같은 맵 곳곳에 같은 NPC(같은 호감도·대화)가 더 서 있음
  for (const nid of NPC_ORDER.filter(n => NPCS[n].region === id && NPCS[n].clones)) {
    for (let k = 0; k < NPCS[nid].clones; k++) {
      const same = npcs.filter(n => n.id === nid), far = d => c => same.every(n => Math.abs(n.x - c[0]) + Math.abs(n.y - c[1]) >= d) && npcs.every(n => Math.abs(n.x - c[0]) + Math.abs(n.y - c[1]) >= 3);
      const pos = [9, 7, 5, 3].map(d => npcCand.find(c => !taken.has(c[0] + ',' + c[1]) && far(d)(c))).find(Boolean);
      if (pos) { npcs.push({ id: nid, x: pos[0], y: pos[1], clone: true }); taken.add(pos[0] + ',' + pos[1]); }
    }
  }

  // 과일 나무: 별/NPC와 다른 난수 사용(기존 배치 불변). 구역마다 고르게, 4종류가 순환 배정
  const frr = mulberry32(hashStr(id + 'fruit')), fruits = [];
  const fCand = reach.filter(([x, y]) => !taken.has(x + ',' + y) && gates.every(g => Math.abs(g.x - x) + Math.abs(g.y - y) >= 3) && Math.abs(spawn[0] - x) + Math.abs(spawn[1] - y) > 2);
  for (let i = fCand.length - 1; i > 0; i--) { const j = Math.floor(frr() * (i + 1)); [fCand[i], fCand[j]] = [fCand[j], fCand[i]]; }
  const off = Math.floor(frr() * FRUIT_ORDER.length), fTotal = FRUIT_SPOTS[id] || 0, fPer = Math.ceil(fTotal / zones.length);
  zones.forEach((z, zi) => {
    let n = 0;
    for (const c of fCand) {
      if (fruits.length >= fTotal || n >= fPer) break;
      if (zoneOf[c[1]][c[0]] !== zi) continue;
      if (fruits.every(f => Math.abs(f.x - c[0]) + Math.abs(f.y - c[1]) >= 4)) { fruits.push({ x: c[0], y: c[1], fruit: FRUIT_ORDER[(off + fruits.length) % FRUIT_ORDER.length] }); taken.add(c[0] + ',' + c[1]); n++; }
    }
  });

  // 길거리 꽃 + 추가 바위(앉는 자리): 별/NPC/과일과 다른 난수. 걸을 수 있는 곳(도달 가능 타일)에만, 지나다니는 길을 막지 않도록 둘 다 장애물 아님
  const flr = mulberry32(hashStr(id + 'flower')), flowers = [], rocks = [];
  const xCand = reach.filter(([x, y]) => !taken.has(x + ',' + y) && gates.every(g => Math.abs(g.x - x) + Math.abs(g.y - y) >= 3) && Math.abs(spawn[0] - x) + Math.abs(spawn[1] - y) > 1);
  for (let i = xCand.length - 1; i > 0; i--) { const j = Math.floor(flr() * (i + 1)); [xCand[i], xCand[j]] = [xCand[j], xCand[i]]; }
  const fT = FLOWER_SPOTS[id] || FLOWER_SPOTS_DEFAULT, rT = ROCK_SPOTS[id] || ROCK_SPOTS_DEFAULT;
  for (const c of xCand) {
    const k = c[0] + ',' + c[1]; if (taken.has(k)) continue;
    if (flowers.length < fT && flowers.every(f => Math.abs(f.x - c[0]) + Math.abs(f.y - c[1]) >= 3)) { flowers.push({ x: c[0], y: c[1] }); taken.add(k); }
    else if (rocks.length < rT && rocks.every(f => Math.abs(f.x - c[0]) + Math.abs(f.y - c[1]) >= 6)) { rocks.push({ x: c[0], y: c[1] }); taken.add(k); }
    if (flowers.length >= fT && rocks.length >= rT) break;
  }
  const seats = rocks.map(r => ({ x: r.x, y: r.y }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (deco[y][x] === '🪨') seats.push({ x, y });   // 지형의 바위도 앉을 수 있음
  // 바위마다 걸어갈 수 있는 옆 타일 하나에 돌멩이 자리
  const reachSet = new Set(reach.map(([x, y]) => x + ',' + y)), sr = mulberry32(hashStr(id + 'stone')), stones = [];
  for (const s of seats) { const c = stoneSpotNear(s, sr, k => reachSet.has(k) && !taken.has(k), gates); if (c) { stones.push(c); taken.add(c.x + ',' + c.y); } }
  // 생선: 지형의 🐟 장식을 줍는 자리로 바꿈. 주운 뒤 보이지 않는 벽이 남지 않도록 장애물이 아니게 하고, 그 너머로 새로 갈 수 있는 곳도 이동 가능 타일에 포함
  const fishes = [], walk4 = DIR8.slice(0, 4);
  const spread = (x, y) => { const st = [[x, y]]; while (st.length) { const [a, b] = st.pop(), k = a + ',' + b; if (!inside(a, b) || solid[b][a] || reachSet.has(k)) continue; reachSet.add(k); for (const [dx, dy] of walk4) st.push([a + dx, b + dy]); } };
  for (let more = true; more;) {
    more = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (deco[y][x] !== FISH.icon || !walk4.some(([dx, dy]) => reachSet.has((x + dx) + ',' + (y + dy)))) continue;
      deco[y][x] = null; solid[y][x] = false; fishes.push({ x, y }); taken.add(x + ',' + y); spread(x, y); more = true;
    }
  }
  // 고양이: 다른 배치가 모두 끝난 뒤 별도 난수로, 서로 멀리 떨어진 곳에. x,y: 현재 위치(칸, 소수), hx,hy: 집, tx,ty: 걸어가는 칸
  const ctr = mulberry32(hashStr(id + 'cat')), cats = [], md = (a, x, y) => Math.abs(a.x - x) + Math.abs(a.y - y);
  const catIds = CAT_ORDER.filter(c => CATS[c].region === id), cCand = !catIds.length ? [] : reach.filter(([x, y]) => x > 2 && y > 4 && x < w - 3 && y < h - 3 && !taken.has(x + ',' + y) && !path[y][x] && gates.every(g => md(g, x, y) >= 4) && Math.abs(spawn[0] - x) + Math.abs(spawn[1] - y) >= 4 && npcs.every(n => md(n, x, y) >= 4));
  for (let i = cCand.length - 1; i > 0; i--) { const j = Math.floor(ctr() * (i + 1)); [cCand[i], cCand[j]] = [cCand[j], cCand[i]]; }
  for (const cid of catIds) {
    const pos = [16, 12, 8, 4, 1].map(d => cCand.find(([x, y]) => cats.every(c => md(c, x, y) >= d))).find(Boolean);
    if (pos) cats.push({ id: cid, x: pos[0], y: pos[1], hx: pos[0], hy: pos[1], tx: pos[0], ty: pos[1], wait: ctr() * 4, moving: false, flip: false });
  }
  for (const r of save.placedRocks[id] || []) { rocks.push(r); seats.push(r); if (r.stone) stones.push(r.stone); }

  // 바닥 색 / 잔무늬 (그릴 때 보이는 타일만 그림)
  const gr = mulberry32(hashStr(id + 'g'));
  const gcol = Array.from({ length: h }, () => Array(w).fill(null)), speck = Array.from({ length: h }, () => Array(w).fill(null));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const zi = zoneOf[y][x]; if (zi < 0) continue;
    const z = zones[zi];
    gcol[y][x] = isWater(x, y) ? ['#4f93c6', '#4a8cc0'][(x + y) % 2] : path[y][x] ? z.path : z.ground[(x + y) % 2];
    if (!path[y][x] && gr() < 0.12) speck[y][x] = [gr() * 30, gr() * 30];
  }
  return (mapCache[id] = { def, w, h, solid, deco, gcol, speck, zoneOf, zones, stars, gates, npcs: npcs.filter(n => !save.companions.includes(n.id)), npcsAll: npcs, fruits, flowers, rocks, seats, stones, fishes, cats, reachSet, spawn });
}

// 이모지 스프라이트 캐시 (매 프레임 fillText 하지 않도록)
const spriteCache = {};
function emojiSprite(e) {
  if (spriteCache[e]) return spriteCache[e];
  const S = TILE * 2, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${S * 0.85}px serif`;
  g.fillText(e, S / 2, S / 2 + 2); return (spriteCache[e] = c);
}
function drawMap(vx, vy, vw, vh) {
  const x0 = Math.max(0, Math.floor(vx / TILE)), x1 = Math.min(map.w - 1, Math.floor((vx + vw) / TILE));
  const y0 = Math.max(0, Math.floor(vy / TILE)), y1 = Math.min(map.h - 1, Math.floor((vy + vh) / TILE));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const col = map.gcol[y][x]; if (!col) continue;
    ctx.fillStyle = col; ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    const sp = map.speck[y][x];
    if (sp) { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x * TILE + sp[0], y * TILE + sp[1], 6, 3); }
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const e = map.deco[y][x]; if (!e) continue;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x * TILE + TILE / 2, y * TILE + TILE * 0.82, TILE * 0.32, TILE * 0.12, 0, 0, 7); ctx.fill();
    ctx.drawImage(emojiSprite(e), x * TILE, y * TILE, TILE, TILE);
  }
}

// ---------- 게임 상태 ----------
const canvas = $('game'), ctx = canvas.getContext('2d');
let region, map, player, camera = { x: 0, y: 0, y0: 0 }, fade = 0, fadeDir = 0, fadeCb = null;
let particles = [], paused = false, time = 0, gateMsgAt = 0;
const keys = {};
let gateHold = null;        // 방금 나온 문. 이동 키를 한 번 떼거나 멀어질 때까지 막아 두어, 키를 누른 채로 두 마을을 끝없이 오가는 것을 방지

let curZone = -1;
const zoneIndexAt = (px, py) => { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); return map.zoneOf[ty] && map.zoneOf[ty][tx] !== undefined ? map.zoneOf[ty][tx] : -1; };
const zoneName = () => (curZone >= 0 && map.zones[curZone].name) || '';
function trackZone() {      // 구역이 바뀌면 이름 표시
  const zi = zoneIndexAt(player.x, player.y);
  if (zi >= 0 && zi !== curZone) { curZone = zi; updateHud(); if (zoneName() && !noticeHeld()) showBanner(zoneName()); }
}
function enterRegion(id, spawnTile, announce = true) {
  if (hs) { endHide(); toast('🐾 다른 곳으로 이동해서 숨바꼭질이 끝났어요'); }
  save.region = id; region = id; map = buildRegion(id); gateHold = null;
  const [sx, sy] = spawnTile || map.spawn;
  player = { x: (sx + 0.5) * TILE, y: (sy + 0.5) * TILE, face: [0, 1], dir: 'down', walk: 0 };   // face: 마지막으로 움직인 방향, dir: 바라보는 쪽(DIRS)
  curZone = zoneIndexAt(player.x, player.y);
  initParticles(); persist(); updateHud(); nearNpc = null; nearFruit = null;
  if (announce) showBanner(`${map.def.icon} ${map.def.name}` + (zoneName() ? ` · ${zoneName()}` : ''));
  if (REGION_INTRO[id] && !save.seen[id]) showNarration(id);
}
function travel(gate) {
  const from = region, to = gate.to;
  startFade(() => {
    const dest = buildRegion(to);
    const back = dest.gates.find(g => g.to === from);
    enterRegion(to, back ? back.spawn : null); gateHold = back || null;
    if (back) turn(...back.dir);      // 문을 등지고 나옴
    sfx(520, .12, 'triangle');
  });
}
function startFade(cb) { fadeDir = 1; fadeCb = cb; paused = true; }

// ---------- 입력 ----------
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (concert) { if (['Space', 'Enter', 'KeyE'].includes(e.code)) { if (!e.repeat) concertWave(); } else if (e.code === 'Escape' && concert.phase !== 'end') { concert.phase = 'end'; leaveConcert(); } e.preventDefault(); return; }
  if (tutModalOpen()) { if (!e.repeat) { if (['Space', 'Enter', 'KeyE'].includes(e.code)) $('tut-ok').click(); else if (e.code === 'Escape' && !$('tut-no').classList.contains('hidden')) $('tut-no').click(); } e.preventDefault(); return; }
  if (narrationOpen()) { if (['Space', 'Enter', 'KeyE'].includes(e.code)) closeNarration(); e.preventDefault(); return; }
  if (keyModalOpen()) { if (!e.repeat) { if (e.code === 'Escape') closeKeyModal(); else if (/^Digit[1-3]$/.test(e.code)) useKey(lockedTowns()[+e.code.slice(5) - 1]); } e.preventDefault(); return; }
  if (monteOpen()) { if (e.code === 'Escape') closeMonte(); else if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) montePick(+e.code.slice(-1) - 1); e.preventDefault(); return; }
  if (puzzleOpen()) { if (!e.repeat) { if (e.code === 'Escape') closePuzzle(); else if (['Space', 'Enter', 'KeyE'].includes(e.code)) puzzleGo(); else if (/^Digit[1-4]$/.test(e.code)) puzzleAnswer(+e.code.slice(5) - 1); } e.preventDefault(); return; }
  if (shopOpen()) { if (e.code === 'Escape') closeShop(); e.preventDefault(); return; }
  if (!$('timeslip').classList.contains('hidden')) { if (e.code === 'Escape' || e.code === 'KeyT') closeSlip(); e.preventDefault(); return; }
  if (dialogOpen()) {
    if (['Space', 'Enter', 'KeyE'].includes(e.code)) { if (!e.repeat) dialogAdvance(); e.preventDefault(); }
    else if (/^Digit[1-9]$/.test(e.code)) { dialogChoose(+e.code.slice(5) - 1); e.preventDefault(); }
    return;
  }
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  else if (e.code === 'KeyI' && !e.repeat) { toggleInv(); e.preventDefault(); }
  else if (e.code === 'KeyT' && !e.repeat) { openSlip(); e.preventDefault(); }
  else if (['Space', 'Enter', 'KeyE'].includes(e.code) && !e.repeat) { tryInteract(); e.preventDefault(); }
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
$('btn-act').addEventListener('pointerdown', e => { e.preventDefault(); if (concert) return concertWave(); dialogOpen() ? dialogAdvance() : tryInteract(); });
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

// ---------- 첫 입장 안내문 ----------
const narrationOpen = () => !$('narration').classList.contains('hidden');
function showNarration(id) {
  save.seen[id] = true; persist();
  for (const k in keys) keys[k] = false;
  $('narration-text').textContent = REGION_INTRO[id];
  $('narration').classList.remove('hidden');
}
function closeNarration() { $('narration').classList.add('hidden'); }
$('narration-ok').onclick = closeNarration;

// ---------- UI ----------
let toastTimer, bannerTimer, noticeUntil = 0;
const noticeHeld = () => performance.now() < noticeUntil;      // 열쇠 획득처럼 놓치면 안 되는 알림이 떠 있는 동안에는 구역 이름이 덮어쓰지 않음
function toast(msg, ms = 2400) { const t = $('toast'); t.textContent = msg; t.classList.toggle('up', dialogOpen()); t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms); }
function showBanner(msg, ms = 2200) { const b = $('banner'); b.textContent = msg; b.classList.add('show'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), ms); }
// 「별을 찾았다!」 메시지. 게임을 멈추지 않고 글자만 띄우므로 떠 있는 동안에도 계속 움직일 수 있음
const STAR_MSG_MS = 2200;      // style.css 의 starmsg 길이와 같게
let starMsgTimer;
const starMsgOn = () => $('star-msg').classList.contains('show');
function showStarMsg(n) {
  const m = $('star-msg'); m.classList.remove('show', 'top'); $('star-coin').textContent = `🪙 +${COIN_PER_STAR * n}`;
  fitStarMsg(); void m.offsetWidth; m.classList.add('show');      // 연달아 주우면 처음부터 다시 뜸
  clearTimeout(starMsgTimer); starMsgTimer = setTimeout(() => m.classList.remove('show'), STAR_MSG_MS);
}
function fitStarMsg() {       // 지금 자리(정보 줄 바로 아래, .top 이면 화면 맨 위)가 루리나 마을 이름·열쇠 알림과 겹치고 다른 자리는 비어 있으면 그쪽으로 비켜남
  const m = $('star-msg'), b = $('banner'), hud = $('hud').getBoundingClientRect(), h = m.offsetHeight, now = +m.classList.contains('top');
  const foot = player.y - camera.y + 14, inLine = Math.abs(player.x - camera.x - innerWidth / 2) < m.offsetWidth / 2 + 30;
  const busy = y => (inLine && foot > y && foot - SPRITE - 12 < y + h) || (b.classList.contains('show') && b.offsetTop + 6 < y + h && b.offsetTop + b.offsetHeight > y);
  const spots = [hud.bottom + 8, hud.top]; if (busy(spots[now]) && !busy(spots[1 - now])) m.classList.toggle('top');
}
function updateHud() {
  const t = totalStars();
  $('total-stars').textContent = t; $('coins').textContent = save.coins;
  $('hud-region').textContent = `${map.def.icon} ${map.def.name}${zoneName() ? ' · ' + zoneName() : ''}  ⭐ ${regionStars(region)}/${map.def.stars}`;
  const goals = [[CAT_UNLOCK_STARS, '고양이들의 마을'], ...KEY_THRESHOLDS.map(k => [k, '열쇠']), [SKY_UNLOCK_STARS, '하늘의 성']];
  const next = goals.find(([n]) => t < n);
  $('hud-next').textContent = next ? `다음 보상: ${next[1]} (별 ${next[0]}개)` : '모든 보상을 받았어요!';
  const nk = pendingKeys(), bag = $('btn-inv');      // 쓰지 않은 열쇠가 있으면 가방 버튼에 표시
  bag.textContent = nk > 0 ? `🎒 🔑${nk}` : '🎒'; bag.classList.toggle('haskey', nk > 0); bag.title = nk > 0 ? '가방 (I) · 쓸 수 있는 열쇠가 있어요' : '가방 (I)';
  renderPanel(); renderInv();
}
function renderPanel() {
  $('friend-list').innerHTML = NPC_ORDER.map(id => {
    const n = NPCS[id], met = save.met[id], pts = save.affection[id] || 0, lv = affectionLevel(pts);
    return `<li><img src="${portraitFor(id)}" alt="" style="${met ? '' : 'filter:brightness(0)'}"><span class="fl-name">${met ? n.name : '???'}${isCompanion(id) ? ' 🤝' : ''} <small>${REGIONS[n.region].icon}${(n.alsoIn || []).map(r => REGIONS[r].icon).join('')}</small><span class="fl-lv">${met ? LEVEL_NAMES[lv] + ' · ' + pts + '/' + AFFECTION_MAX + (save.likesKnown[id] ? ' · 좋아하는 과일 ' + FRUITS[save.likesKnown[id]].icon : '') + (LISTEN_STORIES[id] ? ` · 👂\u00a0${(save.heard[id] || []).filter(Boolean).length}/${LISTEN_STORIES[id].length}` : '') : '아직 만나지 못했어요'}</span></span><span>${met ? hearts(pts) : ''}</span></li>`;
  }).join('');
  $('region-list').innerHTML = REGION_ORDER.map(id => {
    const d = REGIONS[id], open = isOpen(id);
    const state = open ? '<span class="open">열림</span>' : `<span class="lock">${canUnlock(id) ? '🔑 열쇠 사용 가능' : '🔒 ' + unlockText(id)}</span>`;
    return `<li><span>${d.icon} ${d.name} (${regionStars(id)}/${d.stars})</span>${state}</li>`;
  }).join('');
}
$('btn-panel').onclick = () => { const closed = $('panel').classList.toggle('hidden'); if (closed) tutEvent('panel'); };
$('btn-close').onclick = () => { $('panel').classList.add('hidden'); tutEvent('panel'); };
$('btn-tut').onclick = () => { $('panel').classList.add('hidden'); save.tut = 'new'; persist(); showTutModal('welcome'); };
let resetTimer = null;
$('btn-reset').onclick = () => {      // confirm() 대신 2단계 버튼 (confirm 이 막힌 환경 대응)
  const b = $('btn-reset');
  if (!resetTimer) {
    b.textContent = '정말 지울까요? 한 번 더 누르세요';
    resetTimer = setTimeout(() => { resetTimer = null; b.textContent = '처음부터 다시'; }, 3000); return;
  }
  clearTimeout(resetTimer); resetTimer = null; b.textContent = '처음부터 다시';
  save = freshSave(); save.coins = 0; persist(); $("panel").classList.add("hidden"); for (const k in mapCache) delete mapCache[k]; sit = null; gaze = false; enterRegion("rain"); applyCompanions(); showTutModal('welcome');
};

// ---------- 열쇠 ----------
// 별 20·40·60개에 하나씩 얻어 가방에 보관(가진 수 = 얻은 수 − 열쇠로 연 마을 수). 가방의 「열쇠 사용」을 눌러야 열 마을을 고르는 창이 뜸
const keyModalOpen = () => !$('modal').classList.contains('hidden');
const lockedTowns = () => KEY_TOWNS.filter(id => !save.keyTowns.includes(id));
function openKeyModal() {
  const n = pendingKeys(); if (n <= 0) return;
  for (const k in keys) keys[k] = false;
  $('key-text').textContent = `어느 마을의 문을 열까요? (가진 열쇠 ${n}개)`;
  $('key-choices').innerHTML = lockedTowns().map(id => `<button data-town="${id}">${REGIONS[id].icon} ${REGIONS[id].name}</button>`).join('');
  $('modal').classList.remove('hidden');
}
function closeKeyModal() { $('modal').classList.add('hidden'); }
function useKey(id) {
  if (pendingKeys() <= 0 || !lockedTowns().includes(id)) return;
  save.keyTowns.push(id); persist(); closeKeyModal(); toggleInv(false); updateHud(); sfx(880, .25, 'triangle');
  const left = pendingKeys();
  toast(`🔓 ${REGIONS[id].icon} ${REGIONS[id].name}이 열렸어요! 비가 내리는 마을의 문으로 가 보세요.${left ? ` (남은 열쇠 ${left}개)` : ''}`, 4000);
}
$('key-choices').onclick = e => { const b = e.target.closest('[data-town]'); if (b) useKey(b.dataset.town); };
$('key-later').onclick = closeKeyModal;

// ---------- 별 / 문 ----------
function collectStars() {
  const got = save.collected[region] || (save.collected[region] = []); let found = 0;
  map.stars.forEach((s, i) => {
    if (got.includes(i)) return;
    const dx = (s.x + 0.5) * TILE - player.x, dy = (s.y + 0.5) * TILE - player.y;
    if (dx * dx + dy * dy < (TILE * 0.55 * (buffOn('banana') ? 1.9 : 1)) ** 2) {
      const before = totalStars();
      got.push(i); tutEvent('star'); save.coins += COIN_PER_STAR; sfx(980 + got.length * 12, .15);
      const after = totalStars();
      persist(); updateHud(); found++;
      announceMilestones(before, after);
    }
  });
  if (found) showStarMsg(found);
}
function announceMilestones(a, b) {
  const crossed = n => a < n && b >= n;
  if (crossed(CAT_UNLOCK_STARS)) toast('🐱 고양이들의 마을이 열렸어요!');
  if (KEY_THRESHOLDS.some(crossed)) { noticeUntil = performance.now() + 4000; showBanner('🔑 열쇠를 얻었어요!', 4000); sfx(1320, .3, 'triangle'); toast('🎒 가방에서 「열쇠 사용」을 누르면 원하는 때에 마을 하나를 골라 열 수 있어요', 4000); }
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
      toast(canUnlock(g.to) ? `🔒 ${REGIONS[g.to].name} — 🔑 가방에서 「열쇠 사용」을 누르면 열 수 있어요` : `🔒 ${REGIONS[g.to].name} — ${unlockText(g.to)}가 필요해요`);
    }
  }
}

// ---------- 이동 / 충돌 ----------
function blocked(px, py) {
  for (const [ox, oy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    const tx = Math.floor((px + ox * RADIUS) / TILE), ty = Math.floor((py + oy * RADIUS) / TILE);
    if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h || map.solid[ty][tx]) return true;
    const g = map.gates.find(g => g.x === tx && g.y === ty);
    if (g && (!isOpen(g.to) || g === gateHold)) return true;   // 잠긴 문, 방금 나온 문은 통과 불가
  }
  return false;
}
function update(dt) {
  time += dt; if (starMsgOn()) fitStarMsg(); updateTut(dt); fitView(dt); updatePetHover();
  if (fadeDir) {
    fade += fadeDir * dt * 4;
    if (fade >= 1 && fadeDir > 0) { fade = 1; fadeDir = -1; fadeCb && fadeCb(); }
    else if (fade <= 0 && fadeDir < 0) { fade = 0; fadeDir = 0; paused = false; }
  }
  if (concert) { updateConcert(dt); return; }
  updateParticles(dt);
  if (paused || dialogOpen() || narrationOpen() || keyModalOpen() || !$('timeslip').classList.contains('hidden') || monteOpen() || tutModalOpen()) { if (dialogOpen()) for (const k in keys) keys[k] = false; return; }
  if (hs) updateHide(dt);
  if (hs && hs.phase === 'count') return;          // 셋을 세는 동안은 움직이지 않음
  advanceTime(dt); updatePet(dt); updateFollowers(dt); updateCats(dt); if (!hs) checkPairScenes();
  if (sit) { advanceTime(dt * SIT_TIME_MUL); if (gaze) updateBirds(dt); if (keys.up || keys.down || keys.left || keys.right) standUp(); else { updateNearNpc(); return; } }
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (gateHold && ((!dx && !dy) || Math.hypot((gateHold.x + .5) * TILE - player.x, (gateHold.y + .5) * TILE - player.y) > TILE * 2.5)) gateHold = null;
  if (dx || dy) {
    const l = Math.hypot(dx, dy); dx /= l; dy /= l; player.face = [dx, dy]; player.walk += dt * 10; turn(dx, dy);
    const sp = SPEED * (buffOn('apple') ? 1.3 : 1), nx = player.x + dx * sp * dt, ny = player.y + dy * sp * dt;
    const ox = player.x, oy = player.y;
    if (!blocked(nx, player.y)) player.x = nx;
    if (!blocked(player.x, ny)) player.y = ny;
    tutEvent('move', Math.hypot(player.x - ox, player.y - oy) / TILE);
  }
  collectStars(); checkGates(); updateNearNpc(); updateBuffHud(); trackZone();
}

// ---------- 루리가 바라보는 쪽 ----------
const DIRS = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
function turn(dx, dy) {          // 걷는 쪽을 봄. 대각선으로 걸을 때는 보고 있던 쪽을 유지하고, 둘 다 아니면 좌우를 먼저 봄
  const h = dx < 0 ? 'left' : dx > 0 ? 'right' : '', v = dy < 0 ? 'up' : dy > 0 ? 'down' : '';
  if (player.dir !== h && player.dir !== v) player.dir = h || v;
}
function lookAt(x, y) {          // 그 자리(px)를 바라봄. 바위에 앉아 있을 때는 그대로
  const dx = x - player.x, dy = y - player.y; if (sit || (!dx && !dy)) return;
  player.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
}
const lookAtTile = o => lookAt((o.x + .5) * TILE, (o.y + .5) * TILE);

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
// ---------- 달력·시계·계절 ----------
let cal = calOf(save.gt), saveTick = 0, seasonPs = [];
// ---------- 퀸의 깃털 시세 ----------
const featherCache = {};
function featherInfo(week) { const k = `feather:${save.marketSeed}:${week}`; return featherCache[k] || (featherCache[k] = featherWeek(mulberry32(hashStr(k)))); }
const featherPrice = () => { const i = featherSlot(cal.weekday, cal.hour); return i < 0 ? null : featherInfo(cal.week).prices[i]; };   // 지금 시세 (일요일은 null)
function fadeFeathers() {     // 산 주가 지났으면 빛바랜 깃털로 (시간이 흐르거나 타임슬립하거나 접속할 때 확인)
  const n = save.inventory.feather || 0;
  if (!n || save.featherWeek === cal.week) return;
  save.inventory.feather = 0; save.inventory.feather_faded = Math.min(FRUIT_MAX, (save.inventory.feather_faded || 0) + n); save.featherWeek = null; persist(); updateHud();
  setTimeout(() => toast(`🪶 한 주가 지나 깃털 ${n}장이 빛바래 버렸어요…`), 1800);
}
function advanceTime(dt) {
  save.gt += dt * GAME_MIN_PER_REAL_SEC;
  if ((saveTick += dt) > 5) { saveTick = 0; persist(); }
  const c = calOf(save.gt);
  if (c.minute !== cal.minute || c.dayIndex !== cal.dayIndex) {
    const cal0 = cal, newDay = c.dayIndex !== cal.dayIndex, newSeason = c.season !== cal.season || c.year !== cal.year;
    cal = c; updateClock();
    if (newSeason) showBanner(`${SEASONS[c.season].icon} ${SEASONS[c.season].name}이(가) 찾아왔어요`);
    else if (newDay && c.hour < 1) toast(`📅 ${c.month}월 ${c.day}일 (${WEEKDAYS[c.weekday]})이 되었어요${c.weekday === 0 ? ' · 🪶 퀸이 깃털을 파는 날!' : c.weekday === 6 && save.inventory.feather ? ' · 🪶 깃털은 오늘까지만 팔 수 있어요' : ''}`);
    if (newDay && c.day === CONCERT_DAY) setTimeout(() => showBanner(`🎤 오늘은 팡파레 콘서트 날! 입장 17:00~18:00${CONCERT_FREE_MONTHS.includes(c.month) ? ' · 야미에게 무료 티켓' : ''}`), 600);
    else if (!newDay && c.day === CONCERT_DAY && c.minute >= CONCERT_OPEN && cal0.minute < CONCERT_OPEN) showBanner('🎤 콘서트 입장 시작! 축제 마을의 블루에게 가 보세요');
  }
}
function updateClock() {
  cal = calOf(save.gt); const s = SEASONS[cal.season], p = n => String(n).padStart(2, '0');
  $('hud-time').innerHTML = `${s.icon} ${s.name} · ${cal.month}월 ${cal.day}일(${WEEKDAYS[cal.weekday]}) <b>${p(cal.hour)}:${p(cal.min)}</b> <small>${cal.year}년차</small>`;
  fadeFeathers();
}
function seasonFxOn() { return map.def.ambient !== 'rain'; }
function updateSeasonFx(dt) {
  const s = SEASONS[cal.season].id, W = canvas.width, H = canvas.height, night = nightAlpha(cal.minute / 60) > 0.2;
  const want = !seasonFxOn() ? 0 : s === 'summer' ? (night ? 18 : 0) : 34;
  while (seasonPs.length < want) seasonPs.push({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random(), ph: Math.random() * 6.28 });
  if (seasonPs.length > want) seasonPs.length = want;
  for (const p of seasonPs) {
    if (s === 'summer') { p.x += Math.sin(time + p.ph) * 18 * dt; p.y += Math.cos(time * .7 + p.ph) * 14 * dt; continue; }
    p.y += (s === 'winter' ? 55 : s === 'autumn' ? 45 : 38) * p.s * dt; p.x += Math.sin(time * 1.3 + p.ph) * (s === 'winter' ? 22 : 38) * dt;
    if (p.y > H + 12) { p.y = -12; p.x = Math.random() * W; }
  }
}
function drawSeasonFx() {
  const s = SEASONS[cal.season].id, z = canvas.dpr;
  for (const p of seasonPs) {
    if (s === 'summer') { ctx.fillStyle = `rgba(255,240,130,${0.35 + 0.6 * Math.abs(Math.sin(time * 2 + p.ph))})`; ctx.beginPath(); ctx.arc(p.x, p.y, 3.2 * z, 0, 7); ctx.fill(); continue; }
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(time * p.s + p.ph);
    if (s === 'winter') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(0, 0, (2 + p.s * 1.8) * z, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = s === 'spring' ? 'rgba(255,170,200,.9)' : (p.s > 1 ? 'rgba(214,92,36,.9)' : 'rgba(230,160,40,.9)'); ctx.beginPath(); ctx.ellipse(0, 0, 6 * z, 3.2 * z, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
}
function drawDayTint() {
  const W = canvas.width, H = canvas.height, t = SEASONS[cal.season].tint, h = cal.minute / 60, na = nightAlpha(h);
  ctx.fillStyle = `rgba(${t[0]},${t[1]},${t[2]},${t[3]})`; ctx.fillRect(0, 0, W, H);
  if (h >= 16.5 && h < 19.5) { ctx.fillStyle = `rgba(255,140,60,${0.14 * (1 - Math.abs(h - 18) / 1.5)})`; ctx.fillRect(0, 0, W, H); }   // 노을
  if (na > 0) { ctx.fillStyle = `rgba(8,16,52,${na})`; ctx.fillRect(0, 0, W, H); }
}
// ---------- 타임슬립 ----------
function openSlip() { if (dialogOpen() || narrationOpen()) return; renderSlip(); $('timeslip').classList.remove('hidden'); }
function closeSlip() { $('timeslip').classList.add('hidden'); }
function slipTo(gt, label) {
  save.gt = Math.max(save.gt, gt); persist(); cal = calOf(save.gt); updateClock(); closeSlip();
  startFade(() => { updateHud(); sfx(500, .3, 'sine'); showBanner(`⏳ ${label} — ${SEASONS[cal.season].icon} ${cal.month}월 ${cal.day}일(${WEEKDAYS[cal.weekday]}) ${String(cal.hour).padStart(2, '0')}:${String(cal.min).padStart(2, '0')}`); });
}
function renderSlip() {
  const c = calOf(save.gt), nextSeasonGt = () => { let mi = (Math.floor(c.mi / 3) + 1) * 3; const y = Math.floor(c.dayIndex / DAYS_PER_YEAR); let doy = 0; for (let i = 0; i < (mi % 12); i++) doy += MONTHS[i][1]; return ((y + (mi >= 12 ? 1 : 0)) * DAYS_PER_YEAR + doy) * 1440 + 6 * 60; };
  const nextMorning = (Math.floor(save.gt / 1440) + 1) * 1440 + 6 * 60;
  const opts = [['+1시간', save.gt + 60], ['+6시간', save.gt + 360], ['내일 아침', nextMorning], ['+7일', save.gt + 7 * 1440], ['+30일', save.gt + 30 * 1440], [`다음 계절 (${SEASONS[(c.season + 1) % 4].icon} ${SEASONS[(c.season + 1) % 4].name})`, nextSeasonGt()]];
  $('slip-now').textContent = `지금: ${c.year}년차 ${SEASONS[c.season].icon} ${SEASONS[c.season].name} ${c.month}월 ${c.day}일(${WEEKDAYS[c.weekday]}) ${String(c.hour).padStart(2, '0')}:${String(c.min).padStart(2, '0')}`;
  $('slip-quick').innerHTML = opts.map((o, i) => `<button data-slip="${i}">${o[0]}</button>`).join('');
  $('slip-quick').onclick = e => { const b = e.target.closest('[data-slip]'); if (b) slipTo(opts[+b.dataset.slip][1], opts[+b.dataset.slip][0]); };
  const mSel = $('slip-month'), dSel = $('slip-day');
  if (!mSel.options.length) {
    MONTHS.forEach(m => mSel.add(new Option(`${m[0]}월`, m[0]))); mSel.onchange = fillDays;
  }
  mSel.value = c.month; fillDays(); dSel.value = c.day;
  function fillDays() { const n = MONTHS.find(m => m[0] === +mSel.value)[1], keep = +dSel.value || 1; dSel.innerHTML = ''; for (let d = 1; d <= n; d++) dSel.add(new Option(`${d}일`, d)); dSel.value = Math.min(keep, n); }
  $('slip-go').onclick = () => slipTo(gtOfDate(save.gt, +mSel.value, +dSel.value), `${mSel.value}월 ${dSel.value}일로`);
}
$('btn-sky').addEventListener('pointerdown', e => { e.preventDefault(); toggleGaze(); });
$('hud-time').onclick = openSlip; $('slip-close').onclick = closeSlip;
function pickOf(a) { return a[Math.floor(Math.random() * a.length)]; }
function updateParticles(dt) {
  updateSeasonFx(dt);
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
  if (concert) { ctx.setTransform(1, 0, 0, 1, 0, 0); drawConcert(); if (fade > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fade + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); } return; }
  const W = canvas.width, H = canvas.height, z = canvas.dpr;
  const mw = map.w * TILE * z, mh = map.h * TILE * z;
  const cx = mw <= W ? (mw - W) / 2 : Math.max(0, Math.min(mw - W, player.x * z - W / 2));
  const cy0 = mh <= H ? (mh - H) / 2 : Math.max(0, Math.min(mh - H, player.y * z - H / 2)), cy = cy0 - Math.round(viewShift * z);      // 소수점만큼 밀면 타일 사이에 줄이 보이므로 반올림
  camera.x = cx / z; camera.y = cy / z; camera.y0 = cy0 / z;      // 화면 좌표 → 맵 좌표 변환용 (콩콩이 클릭), y0 은 밀기 전(fitView)
  ctx.fillStyle = '#0d1020'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(-cx, -cy); ctx.scale(z, z);
  drawMap(cx / z, cy / z, W / z, H / z);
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

  const actors = map.npcs.map(n => ({ y: (n.y + 0.5) * TILE + 14, draw: () => drawNpc(n) }));
  map.fruits.forEach((f, i) => actors.push({ y: (f.y + 0.5) * TILE + 14, draw: () => drawFruitSpot(f, i) }));
  map.flowers.forEach((f, i) => actors.push({ y: (f.y + 0.5) * TILE + 8, draw: () => drawFlowerSpot(f, i) }));
  map.stones.forEach(s => { if (stoneReady(s)) actors.push({ y: (s.y + 0.5) * TILE, draw: () => drawStone(s) }); });
  map.fishes.forEach(s => { if (fishReady(s)) actors.push({ y: (s.y + 0.5) * TILE, draw: () => drawFish(s) }); });
  map.cats.forEach(c => actors.push({ y: (c.y + 0.5) * TILE + 14, draw: () => drawCat(c) }));
  map.rocks.forEach(r => actors.push({ y: (r.y + 0.5) * TILE - 4, draw: () => drawRock(r) }));
  haloList().forEach(k => actors.push({ y: (+k.split(',')[1] + .5) * TILE - 3, draw: () => drawRockHalo(k) }));
  followers.forEach(f => { if (f.reg === region) actors.push({ y: f.y + 14, draw: () => drawFollower(f) }); });
  actors.push({ y: player.y + 14, draw: drawPlayer });
  if (pet.reg === region) actors.push({ y: pet.y + 14, draw: drawPet });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
  if (buffOn('peach')) drawRadar();
  drawTutTarget();
  ctx.restore();

  drawDayTint();
  ctx.save(); ctx.scale(1, 1);
  drawParticles(); drawSeasonFx();
  ctx.restore();
  if (gaze) drawSky();
  if (hs && hs.phase === 'count') {
    ctx.fillStyle = 'rgba(8,8,24,.93)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${46 * z}px sans-serif`; ctx.fillText(['셋!', '둘…', '하나…'][Math.max(0, Math.ceil(hs.t) - 1)] || '', W / 2, H / 2);
    ctx.font = `${18 * z}px sans-serif`; ctx.fillText('🙈 루리가 눈을 감고 숫자를 세고 있어요', W / 2, H / 2 + 50 * z);
  }
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
}

const SPRITE = TILE * 1.35;   // 1:1 캐릭터 이미지 표시 크기
const mirrors = new Map();
function mirrored(im) {       // 좌우를 뒤집은 그림 (뒷모습에서는 정면과 좌우가 반대)
  if (im && !mirrors.has(im)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = im.width; c.height = im.height;
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0); mirrors.set(im, c);
  }
  return mirrors.get(im);
}
function outfitImage(id, view) {
  const plain = IMAGES['outfit_' + id], own = IMAGES[`outfit_${id}_${view}`];
  return own || (view === 'back' ? mirrored(IMAGES[`outfit_${id}_side`] || plain) : plain);
}
// 착용 중인 장식 이미지 (루리 그림의 뒤쪽 / 앞쪽). 방향별 규칙은 outfits.js 의 OUTFIT_VIEWS
function equippedLayers(view = 'front') {
  const V = OUTFIT_VIEWS[view];
  const pickImgs = slots => slots.map(s => save.equipped[s]).filter(o => o && !V.hide.includes(o)).map(o => outfitImage(o, view)).filter(Boolean);
  return { back: pickImgs(V.under), front: pickImgs(V.over) };
}
const portraitCache = {};
function portraitFor(speakerId) {     // 대화창 얼굴: 루리는 착용한 장식을, NPC는 선물받은 돌사탕을 합성
  const plain = `assets/characters/${speakerId}.png`;
  if (speakerId !== 'ruri') {
    const im = IMAGES[speakerId], candy = IMAGES.outfit_stone_candy, k = 'hold:' + speakerId;
    if (!save.holding[speakerId] || !im || !candy) return plain;
    if (portraitCache[k]) return portraitCache[k];
    try {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      g.drawImage(im, 0, 0, 256, 256); if (HOLD_LEFT.includes(speakerId)) { g.translate(256, 0); g.scale(-1, 1); } g.drawImage(candy, 0, 0, 256, 256);
      return (portraitCache[k] = c.toDataURL());
    } catch { return plain; }
  }
  if (!IMAGES.ruri) return plain;
  const L = equippedLayers(); if (!L.back.length && !L.front.length) return plain;
  const key = JSON.stringify(save.equipped) + L.back.length + L.front.length;
  if (portraitCache[key]) return portraitCache[key];
  try {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    L.back.forEach(i => g.drawImage(i, 0, 0, 256, 256)); g.drawImage(IMAGES.ruri, 0, 0, 256, 256); L.front.forEach(i => g.drawImage(i, 0, 0, 256, 256));
    return (portraitCache[key] = c.toDataURL());
  } catch { return plain; }
}
const LABEL_UP = { halo: 9, cat_ears: 5, straw_hat: 3 };      // 머리 장식을 가리지 않게 이름을 올리는 높이(px)
function drawChar(id, x, footY, flip, bob, label, fallback, size = SPRITE, view = 'front') {      // view: 루리가 보는 방향의 그림
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, footY, 16, 6, 0, 0, 7); ctx.fill();
  if (!IMAGES[id + '_' + view]) view = 'front';        // 방향 그림이 없으면 정면 그림으로
  const im = IMAGES[view === 'front' ? id : id + '_' + view];
  if (im) {
    ctx.save(); ctx.translate(x, 0); if (flip) ctx.scale(-1, 1);
    const L = id === 'ruri' ? equippedLayers(view) : null, dy = footY - size + 4 - bob;
    if (L) L.back.forEach(i => ctx.drawImage(i, -size / 2, dy, size, size));
    ctx.drawImage(im, -size / 2, dy, size, size);
    if (L) L.front.forEach(i => ctx.drawImage(i, -size / 2, dy, size, size));
    else if (save.holding[id] && IMAGES.outfit_stone_candy) { if (HOLD_LEFT.includes(id)) ctx.scale(-1, 1); ctx.drawImage(IMAGES.outfit_stone_candy, -size / 2, dy, size, size); }
    ctx.restore();
  } else {                                      // 이미지가 없을 때의 임시 도형
    ctx.fillStyle = fallback || '#888'; ctx.beginPath(); ctx.arc(x, footY - 22 - bob, 18, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe3c8'; ctx.beginPath(); ctx.arc(x, footY - 20 - bob, 13, 0, 7); ctx.fill();
  }
  ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = '#fff';
  const ly = footY - size + 2 - bob - (id === 'ruri' && LABEL_UP[save.equipped.head] || 0);
  ctx.strokeText(label, x, ly); ctx.fillText(label, x, ly);
}
const VIEW_OF = { down: 'front', up: 'back', left: 'side', right: 'side' };      // 옆모습 그림은 오른쪽을 보므로 왼쪽은 뒤집어 씀
function drawPlayer() {
  const moving = keys.up || keys.down || keys.left || keys.right, left = player.dir === 'left', view = VIEW_OF[player.dir];
  if (sit) {
    const fy = player.y + 14; ctx.save(); ctx.translate(0, fy); ctx.scale(1, .86); ctx.translate(0, -fy);
    drawChar('ruri', player.x, fy, left, Math.sin(time * 1.5) * 1.2, '루리', '#4f7bd9', SPRITE, view); ctx.restore();
    ctx.font = `${TILE * .4}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#000';
    ctx.globalAlpha = .5 + .5 * Math.sin(time * 2); ctx.fillText('♪', player.x + 26 + Math.sin(time) * 4, player.y - SPRITE * .7 - (time * 14 % 18)); ctx.globalAlpha = 1; return;
  }
  drawChar('ruri', player.x, player.y + 14, left, moving ? Math.abs(Math.sin(player.walk)) * 3 : 0, '루리', '#4f7bd9', SPRITE, view);
}
function drawNpc(n) {
  const x = (n.x + 0.5) * TILE, y = (n.y + 0.5) * TILE + 14, d = NPCS[n.id];
  const near = nearNpc === n, bob = Math.sin(time * 2 + n.x) * 1.5 + (near ? 2 : 0);
  drawChar(n.id, x, y, player.x < x, bob, d.name + (save.met[n.id] ? '' : ' ❔'), '#c88');
  if (near && !dialogOpen()) {
    ctx.font = `${TILE * 0.5}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('💬', x + SPRITE * 0.4, y - SPRITE + 4 + Math.sin(time * 5) * 3);
  }
}

// ---------- 호감도 / 대화 ----------
let nearNpc = null, dlg = null, typeTimer = null;
const dialogOpen = () => !!dlg;
const hearts = pts => { const lv = affectionLevel(pts); return '❤️'.repeat(lv) + '🤍'.repeat(5 - lv); };
const today = () => 'd' + Math.floor(save.gt / 1440);   // 하루 = 게임 속 하루 (현실 90분 또는 타임슬립)

function updateNearNpc() {
  const mul = buffOn('orange') ? 1.6 : 1;
  let best = null, bd = TILE * 1.4 * mul;
  for (const n of map.npcs) {
    const d = Math.hypot((n.x + 0.5) * TILE - player.x, (n.y + 0.5) * TILE - player.y);
    if (d < bd) { bd = d; best = n; }
  }
  nearNpc = best;
  let bf = null, fd = TILE * 1.2 * mul, idle = null, id = TILE * 1.2 * mul;     // idle: 다시 자라는 중인 나무/꽃 (다른 대상이 없을 때만 안내)
  map.fruits.forEach((f, i) => {
    const d = Math.hypot((f.x + 0.5) * TILE - player.x, (f.y + 0.5) * TILE - player.y);
    if (!fruitReady(i)) { if (d < id) { id = d; idle = { fruit: { f, i } }; } }
    else if (d < fd) { fd = d; bf = { f, i }; }
  });
  nearPet = false; nearFlower = nearRock = nearStone = nearFish = nearCat = null;
  $('btn-sky').classList.toggle('hidden', !sit); document.body.classList.toggle('sitting', !!sit); $('btn-sky').textContent = gaze ? '👀 그만 보기' : '☁️ 하늘 바라보기';
  if (sit) { nearNpc = null; nearFruit = null; nearFollower = null; $('interact-hint').textContent = gaze ? '👀 Space / E : 그만 보기 · 이동 : 일어나기' : '🪨 Space / E / 이동 : 일어나기'; $('interact-hint').classList.remove('hidden'); $('btn-act').classList.add('near'); return; }
  nearFruit = bf && (!best || fd < bd) ? bf : null;     // NPC와 나무가 둘 다 가까우면 더 가까운 쪽
  if (nearFruit) nearNpc = null;
  if (!nearNpc && !nearFruit) {      // 꽃 · 돌멩이 · 생선 · 고양이 · 바위 중 가장 가까운 것 하나만
    let nd = Infinity, set = null;
    const dist = o => Math.hypot((o.x + 0.5) * TILE - player.x, (o.y + 0.5) * TILE - player.y);
    const cand = (list, r, ok, pick) => list.forEach((o, i) => { const d = dist(o); if (d < TILE * r * mul && d < nd && ok(o, i)) { nd = d; set = () => pick(o, i); } });
    cand(map.flowers, 1.1, (f, i) => flowerReady(i), (f, i) => { nearFlower = { f, i }; });
    cand(map.stones, 1.1, stoneReady, s => { nearStone = s; });
    cand(map.fishes, 1.2, fishReady, s => { nearFish = s; });
    cand(map.cats, 1.4, () => true, c => { nearCat = c; });
    cand(map.seats, 1.4, () => true, s => { nearRock = s; });
    if (set) set();
    map.flowers.forEach((f, i) => { const d = dist(f); if (d < Math.min(id, TILE * 1.1 * mul) && !flowerReady(i)) { id = d; idle = { flower: { f, i } }; } });
  }
  nearFollower = null;
  const none = () => !(nearNpc || nearFruit || nearFlower || nearStone || nearRock || nearFish || nearCat || nearFollower);
  if (none()) { let fd = TILE * 1.4 * mul; for (const f of followers) { const d = Math.hypot(f.x - player.x, f.y - player.y); if (f.reg === region && d < fd) { fd = d; nearFollower = f; } } }
  if (idle && none()) { nearFruit = idle.fruit || null; nearFlower = idle.flower || null; }
  if (hs) {      // 숨바꼭질 중에는 콩콩이를 찾는 것이 최우선
    nearPet = hs.phase === 'seek' && hideDist() < 1.7;
    if (nearPet) nearNpc = nearFruit = nearFlower = nearStone = nearRock = nearFish = nearCat = nearFollower = null;
  }
  const h = $('interact-hint'), target = !none() || nearPet;
  h.classList.toggle('hidden', !target && !petHover);
  if (nearNpc) h.textContent = `💬 Space / E : ${NPCS[nearNpc.id].name}와(과) 대화`;
  else if (nearFlower) { const ic = FLOWERS[SEASONS[cal.season].id].icon; h.textContent = flowerReady(nearFlower.i) ? `${ic} Space / E : 꽃 채집` : '🌱 꽃이 다시 자라는 중'; }
  else if (nearStone) h.textContent = '🪨 Space / E : 돌멩이 줍기';
  else if (nearRock) h.textContent = '🪨 Space / E : 바위에 앉기';
  else if (nearFollower) h.textContent = `💬 Space / E : ${NPCS[nearFollower.id].name}와(과) 대화 (동행 중)`;
  else if (nearFish) h.textContent = `${FISH.icon} Space / E : ${FISH.name} 줍기`;
  else if (nearCat) h.textContent = `🐱 Space / E : ${CATS[nearCat.id].name}와 놀기`;
  else if (nearPet) h.textContent = '❗ Space / E / 클릭 : 콩콩이 찾았다!';
  else if (nearFruit) { const fr = FRUITS[nearFruit.f.fruit]; h.textContent = fruitReady(nearFruit.i) ? `${fr.icon} Space / E : ${fr.name} 채집` : `🌱 ${fr.name} 나무 (열매가 다시 자라는 중)`; }
  else if (petHover) h.textContent = '🐾 클릭 : 콩콩이와 놀기';
  $('btn-act').classList.toggle('near', !!target);
}
function tryInteract() {
  if (paused || tutModalOpen() || narrationOpen() || dialogOpen() || (hs && hs.phase === 'count')) return;
  if (sit) { if (gaze) { gaze = false; updateNearNpc(); return; } return standUp(); }
  if (nearNpc) { lookAtTile(nearNpc); startTalk(nearNpc.id); } else if (nearFruit) gather(nearFruit.i); else if (nearFlower) gatherFlower(nearFlower.i); else if (nearStone) gatherStone(nearStone); else if (nearFish) pickFish(nearFish); else if (nearCat) { lookAtTile(nearCat); startCat(nearCat.id); } else if (nearRock) sitRock(nearRock); else if (nearFollower) { lookAt(nearFollower.x, nearFollower.y); startTalk(nearFollower.id); } else if (nearPet) foundPet();
}

// ---------- 콩콩이 클릭 ----------
// 콩콩이와의 대화는 콩콩이를 직접 클릭/터치해야 열림(Space/E 로는 열리지 않음). 숨바꼭질 중에는 가까이 간 뒤 숨은 자리를 클릭해도 찾을 수 있음
let mouse = null, petHover = false, petPress = null;      // mouse: 마우스의 화면 좌표, petPress: 콩콩이 위에서 누르기 시작한 포인터
const canClickPet = () => !paused && !concert && !gaze && !dialogOpen() && !narrationOpen() && !tutModalOpen() && pet.reg === region && (!hs || nearPet);
function petHit(cx, cy, pad) {
  const r = canvas.getBoundingClientRect(), x = cx - r.left + camera.x, y = cy - r.top + camera.y;
  if (hs) return Math.abs(x - (hs.x + .5) * TILE) < TILE * .5 + pad && Math.abs(y - hs.y * TILE) < TILE + pad;      // 숨은 장식과 그 위로 내민 얼굴
  return ((x - pet.x) / (44 + pad)) ** 2 + ((y - pet.y + 1) / (18 + pad)) ** 2 <= 1;                               // 그림에서 몸과 팔이 차지하는 타원
}
function updatePetHover() {
  const on = !!mouse && canClickPet() && petHit(mouse.x, mouse.y, 3);
  if (on !== petHover) { petHover = on; canvas.style.cursor = on ? 'pointer' : ''; }
}
canvas.addEventListener('pointerdown', e => {
  if (concert) return concertWave();
  petPress = e.button === 0 && canClickPet() && petHit(e.clientX, e.clientY, e.pointerType === 'mouse' ? 3 : 12) ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
});
canvas.addEventListener('pointerup', e => {
  const p = petPress; if (!p || p.id !== e.pointerId) return; petPress = null;
  if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 30 || !canClickPet()) return;
  if (hs) return foundPet();
  $('btn-sky').classList.add('hidden'); lookAt(pet.x, pet.y); startTalk('kongkong');      // 앉은 채로도 놀 수 있음 (하늘 버튼은 대화가 끝나면 다시 나옴)
});
canvas.addEventListener('pointercancel', () => { petPress = null; });
canvas.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; });
canvas.addEventListener('pointerleave', () => { mouse = null; });
canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // 터치 뒤에 따라오는 클릭이 방금 열린 대화창 버튼을 누르지 않게

// ---------- 길거리 꽃 채집 / 바위에 앉기 ----------
const flowerKey = i => `${region}:f${i}`;
const flowerReady = i => fruitRdy(flowerKey(i)) <= save.gt;
function gatherFlower(i) {
  const s = SEASONS[cal.season].id, k = 'flower_' + s, fl = FLOWERS[s];
  if (!flowerReady(i)) return toast('🌱 꽃이 다시 자라는 중이에요');
  if (count(k) >= FRUIT_MAX) return toast(`${fl.icon} ${fl.name}을(를) 더 들 수 없어요 (최대 ${FRUIT_MAX}개)`);
  const got = Math.min(1 + (Math.random() < 0.3 ? 1 : 0), FRUIT_MAX - count(k));
  save.inventory[k] = count(k) + got; save.fruitReady[flowerKey(i)] = save.gt + FLOWER_REGROW_SEC * GAME_MIN_PER_REAL_SEC;
  persist(); updateHud(); updateNearNpc(); sfx(980, .1, 'triangle'); toast(`${fl.icon} ${fl.name} +${got}`);
}
// ---------- 돌멩이 / 인공 바위 ----------
const stoneKey = s => `${region}:s${s.x},${s.y}`;
const stoneReady = s => fruitRdy(stoneKey(s)) <= save.gt;
function gatherStone(s) {
  if (!stoneReady(s)) return;
  if (count('stone') >= FRUIT_MAX) return toast(`${STONE.icon} ${STONE.name}를 더 들 수 없어요 (최대 ${FRUIT_MAX}개)`);
  save.inventory.stone = count('stone') + 1; save.fruitReady[stoneKey(s)] = save.gt + STONE_REGROW_SEC * GAME_MIN_PER_REAL_SEC;
  persist(); updateHud(); updateNearNpc(); sfx(360, .1, 'triangle'); toast(`${STONE.icon} ${STONE.name} +1`);
}
// ---------- 생선 / 고양이 (고양이들의 마을, 설정과 대사는 cats.js) ----------
const fishKey = s => `${region}:fish${s.x},${s.y}`;
const fishReady = s => fruitRdy(fishKey(s)) <= save.gt;
function pickFish(s) {
  if (!fishReady(s)) return;
  if (count('fish') >= FRUIT_MAX) return toast(`${FISH.icon} ${FISH.name}을 더 들 수 없어요 (최대 ${FRUIT_MAX}마리)`);
  const first = !save.events.fish; save.events.fish = true;
  save.inventory.fish = count('fish') + 1; save.fruitReady[fishKey(s)] = save.gt + FISH_REGROW_SEC * GAME_MIN_PER_REAL_SEC;
  persist(); updateHud(); updateNearNpc(); sfx(620, .12, 'triangle');
  toast(first ? `${FISH.icon} ${FISH.name}을 주웠어요! 마을의 고양이들에게 줄 수 있어요` : `${FISH.icon} ${FISH.name} +1 (${count('fish')}마리)`);
}
function drawFish(s) {
  const x = (s.x + 0.5) * TILE, y = (s.y + 0.5) * TILE + 10, flap = Math.max(0, Math.sin(time * 2 + s.x * 1.3 + s.y * 2.1)) ** 8, z = TILE * .84;   // 가끔 파닥
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y + 5, 15 - flap * 4, 5 - flap, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y - z * .3 - flap * 7); ctx.rotate(Math.sin(time * 26) * .2 * flap); ctx.drawImage(emojiSprite(FISH.icon), -z / 2, -z / 2, z, z); ctx.restore();
  if (nearFish === s && !dialogOpen()) { ctx.font = `${TILE * .4}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('✋', x, y - TILE * .85 + Math.sin(time * 5) * 3); }
}
const CAT_SPEED = .9, CAT_ROAM = 3;       // 걷는 속도(칸/초), 집에서 돌아다니는 범위(칸)
function updateCats(dt) {
  for (const c of map.cats) {
    const px = (c.x + .5) * TILE; c.moving = false;
    if (Math.hypot(px - player.x, (c.y + .5) * TILE - player.y) < TILE * 2.2) { c.flip = player.x < px; c.wait = Math.max(c.wait, 1); continue; }   // 루리가 가까이 오면 멈춰서 바라봄
    if ((c.wait -= dt) > 0) continue;
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), step = CAT_SPEED * dt;
    if (d > step) { c.x += dx / d * step; c.y += dy / d * step; c.moving = true; if (Math.abs(dx) > .05) c.flip = dx < 0; continue; }
    c.x = c.tx; c.y = c.ty; if (Math.random() < .5) c.wait = 1.5 + Math.random() * 4;
    const busy = new Set([...map.npcs, ...map.fruits, ...map.flowers, ...map.stones, ...map.seats, ...map.fishes, ...map.stars, ...map.gates].map(o => o.x + ',' + o.y));
    const next = DIR8.slice(0, 4).map(([a, b]) => [c.tx + a, c.ty + b]).filter(([x, y]) => map.reachSet.has(x + ',' + y) && !busy.has(x + ',' + y) && Math.abs(x - c.hx) <= CAT_ROAM && Math.abs(y - c.hy) <= CAT_ROAM);
    if (next.length) [c.tx, c.ty] = pickOf(next);
  }
}
function drawCat(c) {
  const x = (c.x + .5) * TILE, y = (c.y + .5) * TILE + 14, hop = c.moving ? Math.abs(Math.sin(time * 9 + c.hx)) * 4 : Math.sin(time * 1.8 + c.hx) * 1.2, size = SPRITE * .84;
  drawChar(c.id, x, y, c.flip, hop, CATS[c.id].name + ((save.cats[c.id] || {}).met ? '' : ' ❔'), '#c88', size);
  if (nearCat === c && !dialogOpen()) { ctx.font = `${TILE * 0.5}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('💬', x + size * .55, y - size + 2 + Math.sin(time * 5) * 3); }
}
const catOf = id => save.cats[id] || (save.cats[id] = { met: false, fed: 0, piece: false });
const catFish = id => { const n = catOf(id).fed; return Array.from({ length: FISH_PER_PIECE }, (_, i) => `<span${i < n ? '' : ' style="filter:grayscale(1);opacity:.3"'}>${FISH.icon}</span>`).join(''); };   // 대화창 이름 옆의 진행 표시 (남은 횟수는 흐리게)
function startCat(id) {
  const n = CATS[id], c = catOf(id), first = !c.met;
  dlg = { npcId: id, last: null }; $('dialog').classList.remove('hidden'); $('interact-hint').classList.add('hidden');
  if (first) { c.met = true; persist(); }
  sfx(first ? 760 : 700, .15, 'triangle'); gainText(0); say(id, n.name, first ? n.intro : pickOf(n.greet), null, () => catMenu());
}
function catMenu() {
  const id = dlg.npcId, n = CATS[id];
  say('ruri', '루리', `${n.name}와 뭘 할까?`, [
    { label: `${FISH.icon} 생선 주기 (${count('fish')}마리)`, fn: () => feedCat() },
    { label: '🤚 쓰다듬기', fn: () => { sfx(820, .12, 'triangle'); say(id, n.name, pickOf(n.pat), null, () => catMenu()); } },
    { label: '👋 또 올게!', fn: () => closeDialog() },
  ]);
}
function feedCat() {
  const id = dlg.npcId, n = CATS[id], c = catOf(id);
  if (count('fish') < 1) return say('ruri', '루리', '(생선이 없네… 마을 곳곳에 떨어져 있으니 주워 오자!)', null, () => catMenu());
  save.inventory.fish = count('fish') - 1; c.fed++;
  const gift = !c.piece && c.fed >= FISH_PER_PIECE;      // 꼬리 조각은 한 마리당 한 번만
  if (gift) { c.piece = true; save.inventory.tail_piece = count('tail_piece') + 1; }
  persist(); updateHud(); sfx(1000, .2, 'triangle');
  say(id, n.name, `${FISH.icon} ${pickOf(n.eat)}${c.piece ? '' : `\n(생선 ${c.fed}/${FISH_PER_PIECE})`}`, null, () => gift ? catGift(id) : catMenu());
}
function catGift(id) {
  const n = CATS[id], k = count('tail_piece');
  sfx(1200, .3, 'triangle'); toast(`🐾 ${n.pieceName} 꼬리 조각을 받았어요! (${k}/${TAIL_PIECES})`);
  say(id, n.name, n.piece, null, () => say('ruri', '루리', k >= TAIL_PIECES ? '꼬리 조각을 모두 모았어! 리사의 작업대에서 고양이 꼬리 장식을 만들 수 있을 거야!'
    : `이건… 고양이 꼬리 장식의 조각이잖아? 고마워, ${n.name}! 다른 고양이들에게서도 모아서 리사의 작업대로 가져가 보자. (${k}/${TAIL_PIECES})`, null, () => catMenu()));
}
const canBuild = () => !paused && !sit && !concert && !dialogOpen() && !narrationOpen();
function placeRock() {        // 바라보는 쪽 타일부터, 막혀 있으면 주변 타일에 설치
  if (count('rock') < 1 || !canBuild()) return;
  const list = save.placedRocks[region] = save.placedRocks[region] || [];
  if (list.length >= PLACED_ROCK_MAX) return toast(`이 지역에는 인공 바위를 더 놓을 수 없어요 (최대 ${PLACED_ROCK_MAX}개)`);
  const used = new Set([...map.stars, ...map.npcsAll, ...map.fruits, ...map.flowers, ...map.seats, ...map.stones, ...map.fishes].map(o => o.x + ',' + o.y));
  const free = k => map.reachSet.has(k) && !used.has(k);
  const px = Math.floor(player.x / TILE), py = Math.floor(player.y / TILE), front = DIRS[player.dir];
  const t = [front, ...DIR8].map(([dx, dy]) => ({ x: px + dx, y: py + dy })).find(t => !(t.x === px && t.y === py) && free(t.x + ',' + t.y) && map.gates.every(g => Math.abs(g.x - t.x) + Math.abs(g.y - t.y) >= 3));
  if (!t) return toast('여기에는 놓을 자리가 없어요. 조금 넓은 곳으로 가 볼까요?');
  used.add(t.x + ',' + t.y); t.stone = stoneSpotNear(t, Math.random, free, map.gates);
  if (t.stone) { map.stones.push(t.stone); save.fruitReady[stoneKey(t.stone)] = save.gt + STONE_REGROW_SEC * GAME_MIN_PER_REAL_SEC; }   // 설치 직후에는 돌멩이가 없음 (설치·회수 반복으로 얻는 것 방지)
  list.push(t); map.rocks.push(t); map.seats.push(t); save.inventory.rock = count('rock') - 1;
  persist(); updateHud(); updateNearNpc(); toggleInv(false); sfx(300, .2, 'triangle'); toast('🪨 인공 바위를 설치했어요! 앉아서 쉴 수 있어요');
}
function nearestPlacedRock() {
  let best = null, bd = TILE * 2;
  for (const r of save.placedRocks[region] || []) { const d = Math.hypot((r.x + .5) * TILE - player.x, (r.y + .5) * TILE - player.y); if (d < bd) { bd = d; best = r; } }
  return best;
}
function pickupRock() {
  if (!canBuild()) return;
  const r = nearestPlacedRock(); if (!r) return toast('가까이에 회수할 인공 바위가 없어요');
  if (count('rock') >= FRUIT_MAX) return toast(`인공 바위를 더 들 수 없어요 (최대 ${FRUIT_MAX}개)`);
  const drop = (arr, o) => { const i = arr.indexOf(o); if (i >= 0) arr.splice(i, 1); };
  const halo = hasHalo(r); if (halo) dropHalo(r);        // 쓰고 있던 헤일로도 함께 가방으로
  drop(save.placedRocks[region], r); drop(map.rocks, r); drop(map.seats, r);
  if (r.stone) { drop(map.stones, r.stone); delete save.fruitReady[stoneKey(r.stone)]; }
  save.inventory.rock = count('rock') + 1; persist(); updateHud(); updateNearNpc(); toggleInv(false); sfx(420, .15, 'triangle'); toast(`🪨 인공 바위를 회수했어요${halo ? ' (헤일로도 함께)' : ''}`);
}
// 바위에 헤일로 씌우기: 모양만 바뀌고 바위의 기능(앉기, 하늘 바라보기, 돌멩이)은 그대로. 지형/추가/인공 바위 모두 가능
const haloList = () => save.rockHalos[region] || [];
const hasHalo = s => haloList().includes(s.x + ',' + s.y);
function nearestSeat(ok) {
  if (sit) return ok(sit.s) ? sit.s : null;      // 앉아 있으면 그 바위
  let best = null, bd = TILE * 2;
  for (const s of map.seats) { const d = Math.hypot((s.x + .5) * TILE - player.x, (s.y + .5) * TILE - player.y); if (d < bd && ok(s)) { bd = d; best = s; } }
  return best;
}
const canDecorate = () => !paused && !concert && !dialogOpen() && !narrationOpen();
function putHalo() {
  if (count('halo') < 1 || !canDecorate()) return;
  const s = nearestSeat(s => !hasHalo(s)); if (!s) return toast('가까이에 헤일로를 씌울 바위가 없어요');
  (save.rockHalos[region] = save.rockHalos[region] || []).push(s.x + ',' + s.y);
  save.inventory.halo = count('halo') - 1;
  if (!count('halo')) { delete save.wardrobe.halo; if (save.equipped.head === 'halo') delete save.equipped.head; }   // 마지막 하나면 루리 머리에서 옮겨 감
  persist(); updateHud(); toggleInv(false); sfx(1300, .25, 'triangle'); toast('😇 바위에 헤일로를 씌워 주었어요!');
}
function dropHalo(s) {       // 바위에서 헤일로를 빼서 가방으로
  save.rockHalos[region] = haloList().filter(k => k !== s.x + ',' + s.y);
  save.inventory.halo = Math.min(FRUIT_MAX, count('halo') + 1); save.wardrobe.halo = true;
}
function takeHalo() {
  if (!canDecorate()) return;
  const s = nearestSeat(hasHalo); if (!s) return toast('가까이에 헤일로를 쓴 바위가 없어요');
  dropHalo(s); persist(); updateHud(); toggleInv(false); sfx(700, .15, 'triangle'); toast('😇 바위의 헤일로를 벗겼어요');
}
function drawRockHalo(k) {
  const im = IMAGES.outfit_halo; if (!im) return;
  const [x, y] = k.split(',').map(Number), w = 44, h = w * 38 / 140;      // 헤일로 그림에서 고리 부분만 잘라 씀
  ctx.drawImage(im, 58, 0, 140, 38, (x + .5) * TILE - w / 2, y * TILE - h + 2 + Math.sin(time * 2 + x) * 1.5, w, h);
}
function drawStone(s) {
  const x = (s.x + 0.5) * TILE, y = (s.y + 0.5) * TILE + 6, z = TILE * .4;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 3, 0, 0, 7); ctx.fill();
  ctx.drawImage(emojiSprite('🪨'), x - z / 2, y - z * .85, z, z);
  if (nearStone === s && !dialogOpen()) { ctx.font = `${TILE * .4}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('✋', x, y - TILE * .6 + Math.sin(time * 5) * 3); }
}
function sitRock(s) {
  tutEvent('sit');
  sit = { s, back: [player.x, player.y] }; player.dir = 'down'; player.x = (s.x + 0.5) * TILE; player.y = (s.y + 0.5) * TILE - 12;
  for (const k in keys) keys[k] = false; toast(`🪨 바위에 앉았어요. 쉬는 동안 시간이 빨리 흘러요 (${isTouch() ? '움직이면 일어나요' : '이동하거나 Space로 일어나기'})`); sfx(420, .12, 'sine'); updateNearNpc();
}
function standUp() { if (!sit) return; gaze = false; player.x = sit.back[0]; player.y = sit.back[1]; sit = null; updateNearNpc(); }
// ---------- 하늘 바라보기 ----------
function toggleGaze() {
  if (!sit) return; gaze = !gaze;
  if (gaze) { birds = Array.from({ length: map.def.ambient === 'rain' ? 4 : SKY_BIRD_COUNT }, (_, i) => newBird(true, i)); sfx(600, .15, 'sine'); }
  updateNearNpc();
}
function newBird(init, i) { const dir = Math.random() < .75 ? 1 : -1; return { x: init ? Math.random() : (dir > 0 ? -.1 : 1.1), y: .12 + Math.random() * .45, v: (.04 + Math.random() * .05) * dir, ph: Math.random() * 6, sz: .6 + Math.random() * .7, dy: (Math.random() - .5) * .01 }; }
function updateBirds(dt) {
  // 겨울 밤에 하늘을 바라보면 오리온자리를 본 것으로 기록 (세레네와의 대화에 반영)
  if (!save.events.orion && SEASONS[cal.season].id === 'winter' && nightAlpha(cal.minute / 60) / 0.45 > .4) { save.events.orion = true; persist(); toast('✨ 오리온자리를 보았어요!'); } for (const b of birds) { b.x += b.v * dt; b.y += Math.sin(time * .8 + b.ph) * b.dy * dt * 4; if (b.x < -.15 || b.x > 1.15) Object.assign(b, newBird(false)); } }
const mixC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const hexC = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16));
function drawSky() {
  const z = canvas.dpr, W = canvas.width, H = canvas.height, h = cal.minute / 60, n = Math.min(1, nightAlpha(h) / 0.45), rainy = map.def.ambient === 'rain';
  const tw = Math.max(0, 1 - Math.abs(h - 6) / 1.4, 1 - Math.abs(h - 19) / 1.4);
  let top = mixC(hexC(rainy ? '#6f808f' : '#4fa8ff'), hexC('#050a24'), n), bot = mixC(hexC(rainy ? '#aab6c0' : '#c6e9ff'), hexC('#1b2456'), n);
  top = mixC(top, hexC('#4a5a9a'), tw * .8); bot = mixC(bot, hexC('#ff9a6a'), tw * .85);
  const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgb(${top})`); gr.addColorStop(1, `rgb(${bot})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const day = n < .5;
  // 별 (밤·새벽·노을)
  if (n > .08) {
    const sr = mulberry32(777), night = (h >= 18 ? h - 18 : h + 6) / 12, ang = (night - .5) * .5, ca = Math.cos(ang), sa = Math.sin(ang), px = W / 2, py = H * .2, u = H * .34;
    const rot = (x, y) => [px + x * ca - y * sa, py + x * sa + y * ca];
    for (let i = 0; i < 240; i++) {
      const x = (sr() * 2 - 1) * W * .8, y = (sr() * 1.25 - .15) * H, r = sr() * 1.6 + .5, ph = sr() * 6, [sx, sy] = rot(x, y);
      if (sx < -10 || sx > W + 10 || sy > H + 10) continue;
      ctx.globalAlpha = Math.min(1, n * (.55 + .45 * Math.sin(time * 1.6 + ph))); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy, r * z, 0, 7); ctx.fill();
    }
    // 별자리
    if (n > .3) {
      const season = SEASONS[cal.season].id, list = [...CONSTELLATIONS.always, CONSTELLATIONS[season]];
      ctx.globalAlpha = Math.min(1, (n - .3) * 1.6);
      for (const c of list) {
        const P = c.pts.map(([x, y]) => rot(x * u, y * u));
        ctx.strokeStyle = 'rgba(150,190,255,.7)'; ctx.lineWidth = 2 * z; ctx.beginPath(); c.edges.forEach(([a, b]) => { ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); }); ctx.stroke();
        P.forEach(([x, y], i) => { ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(x, y, (4 + (i % 3)) * z, 0, 7); ctx.fill(); });
        const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = Math.max(...P.map(p => p[1])) + 22 * z;
        ctx.font = `700 ${15 * z}px "Noto Sans KR","Malgun Gothic",sans-serif`; ctx.fillStyle = 'rgba(200,225,255,.95)'; ctx.fillText(c.name, cx, cy);
      }
    }
    // 별똥별
    const cyc = (time % 9) / 9; if (cyc < .12) { const q = cyc / .12; ctx.globalAlpha = (1 - q) * n; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * z; ctx.beginPath(); const x0 = W * (.2 + .5 * ((Math.floor(time / 9) * .37) % 1)), y0 = H * .12; ctx.moveTo(x0 + q * W * .25, y0 + q * H * .25); ctx.lineTo(x0 + q * W * .25 - 70 * z, y0 + q * H * .25 - 40 * z); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // 달 / 해
  const arc = p => [W * (.1 + .8 * p), H * (.78 - .6 * Math.sin(Math.PI * p))];
  if (n > .3) {
    const q = Math.min(1, Math.max(0, (h >= 18 ? h - 18 : h + 6) / 12)), [mx, my] = arc(q), R = 38 * z, ph = ((cal.dayIndex % 30) / 30), f = (1 - Math.cos(ph * 6.283)) / 2;
    ctx.globalAlpha = Math.min(1, (n - .3) * 2); const mg = ctx.createRadialGradient(mx, my, R * .8, mx, my, R * 3); mg.addColorStop(0, 'rgba(255,245,200,.35)'); mg.addColorStop(1, 'rgba(255,245,200,0)'); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, R * 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(mx, my, R, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(8,14,44,.93)'; ctx.beginPath(); ctx.arc(mx + R * 2 * f * (ph < .5 ? -1 : 1), my, R, 0, 7); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
  }
  if (n < .75) {
    const p = Math.min(1, Math.max(0, (h - 6) / 12)), [sx, sy] = arc(p), R = 44 * z; ctx.globalAlpha = 1 - n / .75;
    const sg = ctx.createRadialGradient(sx, sy, R * .5, sx, sy, R * 3.5); sg.addColorStop(0, 'rgba(255,240,170,.65)'); sg.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, R * 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = tw > .3 ? '#ffb070' : '#fff3a0'; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  // 구름
  const cr = mulberry32(31);
  for (let i = 0; i < (rainy ? 9 : 6); i++) {
    const sp = .006 + cr() * .01, x = (((cr() + time * sp) % 1.4) - .2) * W, y = H * (.12 + cr() * .5), s = (.6 + cr()) * z * 45;
    ctx.globalAlpha = rainy ? .85 : (day ? .9 : .16); ctx.fillStyle = rainy ? '#7d8a96' : day ? '#ffffff' : '#9fb0d8';
    [[0, 0, 1], [-.9, .25, .75], [.9, .2, .8], [.3, -.35, .8], [-.4, -.2, .7]].forEach(([ox, oy, r]) => { ctx.beginPath(); ctx.arc(x + ox * s, y + oy * s, r * s * .75, 0, 7); ctx.fill(); });
  }
  ctx.globalAlpha = 1;
  // 새 (낮·노을)
  if (n < .6) for (const b of birds) {
    const x = b.x * W, y = b.y * H, s = 16 * z * b.sz, wing = Math.sin(time * 9 + b.ph) * s * .55, dirn = Math.sign(b.v) || 1;
    ctx.globalAlpha = 1 - n / .6; ctx.strokeStyle = tw > .3 ? '#3a2438' : '#2a3040'; ctx.lineWidth = 2.4 * z; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - s, y - wing * dirn * 0 + wing); ctx.quadraticCurveTo(x - s * .45, y - wing - s * .1, x, y); ctx.quadraticCurveTo(x + s * .45, y - wing - s * .1, x + s, y + wing); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 안내
  ctx.font = `700 ${16 * z}px "Noto Sans KR","Malgun Gothic",sans-serif`; ctx.lineWidth = 4 * z; ctx.strokeStyle = 'rgba(0,0,30,.55)';
  const msg = n > .5 ? `🌙 ${cal.month}월 ${cal.day}일 밤하늘 · 오늘의 달: ${['삭', '초승달', '상현달', '보름달 가까이', '보름달', '하현달 가까이', '하현달', '그믐달'][Math.floor(((cal.dayIndex % 30) / 30) * 8) % 8]}` : (rainy ? '☁️ 비구름 사이로 새들이 오가요' : '🐦 새들이 하늘을 날아다녀요');
  ctx.strokeText(msg, W / 2, 34 * z + 40 * z); ctx.fillStyle = '#fff'; ctx.fillText(msg, W / 2, 34 * z + 40 * z);
  ctx.restore();
}
function drawFlowerSpot(f, i) {
  const x = (f.x + 0.5) * TILE, y = (f.y + 0.5) * TILE + 8, ready = flowerReady(i);
  if (!ready) { ctx.globalAlpha = .7; ctx.drawImage(emojiSprite('🌱'), x - TILE * .22, y - TILE * .4, TILE * .44, TILE * .44); ctx.globalAlpha = 1; return; }
  const ic = FLOWERS[SEASONS[cal.season].id].icon, sw = Math.sin(time * 2 + f.x * 1.7) * .08;
  ctx.save(); ctx.translate(x, y); ctx.rotate(sw); ctx.drawImage(emojiSprite(ic), -TILE * .3, -TILE * .6, TILE * .6, TILE * .6); ctx.restore();
  if (nearFlower && nearFlower.i === i && !dialogOpen()) { ctx.font = `${TILE * .4}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('✋', x, y - TILE * .75 + Math.sin(time * 5) * 3); }
}
function drawRock(r) {
  const x = (r.x + 0.5) * TILE, y = (r.y + 0.5) * TILE + 6;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 20, 6, 0, 0, 7); ctx.fill();
  ctx.drawImage(emojiSprite('🪨'), x - TILE * .5, y - TILE * .8, TILE, TILE);
  if (nearRock && nearRock.x === r.x && nearRock.y === r.y && !sit && !dialogOpen()) { ctx.font = `${TILE * .4}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText('💺', x, y - TILE * 1.0 + Math.sin(time * 5) * 3); }
}

// ---------- 과일 채집 / 가방 / 버프 ----------
let nearFollower = null, nearFruit = null, nearPet = false, nearFlower = null, nearRock = null, nearStone = null, nearFish = null, nearCat = null, sit = null, gaze = false, birds = [];
const pet = { x: 0, y: 0, reg: null, flip: false, moving: false };
// ---------- 동행 NPC ----------
let followers = [], lastScene = {};
const isCompanion = id => save.companions.includes(id);
function applyCompanions() {      // 동행 중인 NPC는 마을에서 빠지고, 헤어지면 원래 자리로 돌아옴
  for (const m of Object.values(mapCache)) m.npcs = m.npcsAll.filter(n => !save.companions.includes(n.id));
  followers = save.companions.map(id => followers.find(f => f.id === id) || { id, x: player.x, y: player.y, reg: null, flip: false, moving: false });
  updateNearNpc();
}
function updateFollowers(dt) {
  followers.forEach((f, i) => {
    if (f.reg !== region) { f.reg = region; f.x = player.x - 26 * (i + 1); f.y = player.y + 10; }
    const lead = i === 0 ? player : followers[i - 1], d = Math.hypot(lead.x - f.x, lead.y - f.y), gap = i === 0 ? 52 : 46;
    f.moving = d > gap + 4;
    if (d > 520) { f.x = lead.x - 24; f.y = lead.y + 8; }
    else if (d > gap) { const sp = Math.min((d - gap) * 5, 240) * dt; f.x += (lead.x - f.x) / d * sp; f.y += (lead.y - f.y) / d * sp; if (Math.abs(lead.x - f.x) > 3) f.flip = lead.x < f.x; }
  });
}
function drawFollower(f) {
  const hop = f.moving ? Math.abs(Math.sin(time * 10 + f.x * .01)) * 4 : Math.sin(time * 2 + f.y) * 1.2;
  drawChar(f.id, f.x, f.y + 14, f.flip, hop, NPCS[f.id].name, '#c88');
  if (nearFollower === f && !dialogOpen()) { ctx.font = `${TILE * 0.5}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('💬', f.x + SPRITE * 0.4, f.y + 14 - SPRITE + 4 + Math.sin(time * 5) * 3); }
}
function joinCompanion(id) {
  const n = NPCS[id], L = COMPANION_LINES[id] || { join: '좋아, 같이 가자!', leave: '그럼 돌아갈게. 또 보자!' };
  if (save.companions.length >= MAX_COMPANIONS) return say(id, n.name, `(루리 곁에는 이미 ${MAX_COMPANIONS}명이 함께하고 있어. 누군가와 헤어진 뒤에 다시 말해 줘!)`, null, () => menu(false));
  save.companions.push(id); persist(); sfx(1000, .2, 'triangle'); toast(`🤝 ${n.name}와(과) 함께 다니기 시작했어요!`);
  say(id, n.name, L.join, null, () => { applyCompanions(); closeDialog(); });
}
function leaveCompanion(id) {
  const n = NPCS[id], L = COMPANION_LINES[id] || { leave: '그럼 돌아갈게. 또 보자!' };
  say(id, n.name, L.leave, null, () => { save.companions = save.companions.filter(c => c !== id); followers = followers.filter(f => f.id !== id); persist(); applyCompanions(); toast(`👋 ${n.name}은(는) 원래 자리로 돌아갔어요`); closeDialog(); });
}
// 마주침: 동행 NPC가 짝이 되는 NPC(마을에 서 있거나 동행 중) 가까이 가면 특별한 대화
function checkPairScenes() {
  if (!followers.length || dialogOpen() || sit) return;
  const targets = [...map.npcs.map(n => ({ id: n.id, x: (n.x + .5) * TILE, y: (n.y + .5) * TILE })), ...followers.filter(f => f.reg === region)];
  for (const f of followers) for (const t of targets) {
    if (t.id === f.id) continue;
    const key = [f.id, t.id].sort().join('|'); if (!PAIR_SCENES[key]) continue;
    if (Math.hypot(f.x - t.x, f.y - t.y) < TILE * 2.4 && Math.hypot(player.x - t.x, player.y - t.y) < 420 && time - (lastScene[key] || -999) > 150) return playPairScene(key, f.id, t.id);
  }
}
function playPairScene(key, a, b) {
  lastScene[key] = time; const sc = PAIR_SCENES[key], first = !save.events['pair:' + key];
  const lines = first ? sc.lines : sc.again[Math.floor(Math.random() * sc.again.length)];
  save.events['pair:' + key] = true; persist();
  dlg = { npcId: lines[0][0], last: null }; $('dialog').classList.remove('hidden'); $('interact-hint').classList.add('hidden'); for (const k in keys) keys[k] = false;
  const step = k => { if (k >= lines.length) { if (first) toast('✨ 특별한 대화를 들었어요!'); return closeDialog(); } const [spk, txt] = lines[k]; dlg.npcId = spk; gainText(0); say(spk, NPCS[spk].name, txt, null, () => step(k + 1)); };
  step(0);
}
function updatePet(dt) {
  if (hs && hs.phase === 'seek') return;
  if (pet.reg !== region) { pet.reg = region; pet.x = player.x; pet.y = player.y + 20; }
  const f = player.face || [0, 1], tx = player.x - f[0] * 34 + (f[0] ? 0 : 14), ty = player.y - f[1] * 30 + 16, d = Math.hypot(tx - pet.x, ty - pet.y);
  pet.moving = d > 6;
  if (d > 420) { pet.x = tx; pet.y = ty; }
  else if (d > 6) { const sp = Math.min(d * 5, 240) * dt; pet.x += (tx - pet.x) / d * sp; pet.y += (ty - pet.y) / d * sp; if (Math.abs(tx - pet.x) > 3) pet.flip = tx < pet.x; }
}
// ---------- 콩콩이와 숨바꼭질 ----------
// 루리가 셋을 세는 동안 콩콩이가 현재 지역의 나무·집 같은 장식 뒤에 숨음 → HIDE_SEC 안에 가까이 가서 Space/E 또는 클릭으로 찾기
let hs = null;            // { phase: 'count' | 'seek', t(남은 초), x, y(장식 타일), ic }
function hideSpot() {     // 걸어서 갈 수 있는 거리(칸)가 HIDE_MIN~HIDE_MAX 인 자리 옆의 장식
  const start = [Math.floor(player.x / TILE), Math.floor(player.y / TILE)], dist = new Map([[start.join(), 0]]), q = [start], near = [], far = [];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i], d = dist.get(x + ',' + y); if (d >= HIDE_MAX) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (dist.has(k)) continue;
      const g = map.gates.find(g => g.x === nx && g.y === ny); if (g) continue;      // 다른 지역으로 가는 문은 지나지 않음
      if (map.reachSet.has(k)) { dist.set(k, d + 1); q.push([nx, ny]); }
      else if (map.deco[ny] && map.deco[ny][nx]) { dist.set(k, d + 1); (d + 1 >= HIDE_MIN ? far : near).push({ x: nx, y: ny, ic: map.deco[ny][nx], d }); }
    }
  }
  const c = far.length ? far : near.sort((a, b) => b.d - a.d).slice(0, 5);
  return c[Math.floor(Math.random() * c.length)] || null;
}
const hideLeft = () => { const h = save.hide; return h && h.d === today() ? Math.max(0, HIDE_DAILY - h.n) : HIDE_DAILY; };
function hideAsk() {
  say('kongkong', NPCS.kongkong.name, `콩? 콩콩!! (숨바꼭질이라는 말에 눈을 반짝인다)\n${HIDE_SEC}초 안에 찾으면 호감도 +${HIDE_GAIN} (오늘 ${hideLeft()}번 남음 · 놀이는 계속 할 수 있어요)`, [
    { label: '🙈 시작!', fn: () => startHide() }, { label: '다음에', fn: () => menu(false), cls: 'next' },
  ]);
}
function startHide() {
  if (sit) standUp();
  const s = hideSpot();
  if (!s) return say('kongkong', NPCS.kongkong.name, '콩… (숨을 곳이 마땅치 않은가 보다. 다른 곳에서 해 보자)', null, () => menu(false));
  closeDialog(); for (const k in keys) keys[k] = false;
  hs = { phase: 'count', t: 3, ...s }; updateNearNpc(); sfx(520, .1, 'sine');
}
function endHide() { hs = null; $('hud-hide').classList.add('hidden'); }
function hideDist() { return Math.hypot((hs.x + .5) * TILE - player.x, (hs.y + .5) * TILE - player.y) / TILE; }
function updateHide(dt) {
  const t0 = Math.ceil(hs.t); hs.t -= dt;
  if (hs.phase === 'count') {
    if (hs.t > 0) { if (Math.ceil(hs.t) !== t0) sfx(520, .1, 'sine'); return; }
    hs.phase = 'seek'; hs.t = HIDE_SEC; pet.x = (hs.x + .5) * TILE; pet.y = (hs.y + .5) * TILE; pet.moving = false;
    showBanner('🙈 다 숨었니? 찾으러 간다!'); sfx(900, .2, 'triangle');
  }
  if (hs.t <= 0) {        // 시간 초과: 콩콩이가 스스로 나옴
    endHide(); updateNearNpc(); sfx(300, .25, 'sine'); return toast('🐾 콩콩! 시간이 다 됐어요. 콩콩이가 의기양양하게 튀어나왔어요');
  }
  const d = hideDist(), warm = d < 4 ? '🔥 바로 근처예요!' : d < 8 ? '☀️ 가까워요' : d < 14 ? '🍃 조금 멀어요' : '❄️ 아주 멀어요';
  const text = `🙈 ${Math.ceil(hs.t)}초 · ${warm} ✕`;
  if ($('hud-hide').textContent !== text) $('hud-hide').textContent = text;
  $('hud-hide').classList.remove('hidden');
}
$('hud-hide').onclick = () => { if (!hs || dialogOpen()) return; endHide(); updateNearNpc(); toast('🐾 숨바꼭질을 그만두었어요'); };
function foundPet() {
  const id = 'kongkong', n = NPCS[id], used = Math.max(1, Math.ceil(HIDE_SEC - hs.t)); lookAtTile(hs); endHide(); updateNearNpc();
  let gain = 0, lv = 0;
  if (hideLeft() > 0) { save.hide = save.hide && save.hide.d === today() ? { d: today(), n: save.hide.n + 1 } : { d: today(), n: 1 }; gain = HIDE_GAIN; lv = addAffection(id, gain); }
  persist(); sfx(1100, .25, 'triangle');
  dlg = { npcId: id, last: null }; $('dialog').classList.remove('hidden'); $('interact-hint').classList.add('hidden');
  gainText(gain);
  say(id, n.name, `${n.found[Math.floor(Math.random() * n.found.length)]}\n(${used}초 만에 찾았어요!${gain ? '' : ' 오늘은 호감도가 더 오르지 않아요'})`, null, () => {
    const again = () => { gainText(0); say('ruri', '루리', '콩콩이 찾았다! 한 번 더 할까?', [{ label: '🙈 한 번 더!', fn: () => startHide() }, { label: '그만하기', fn: () => closeDialog(), cls: 'next' }]); };
    lv ? levelUp(id, lv, again) : again();
  });
}
function drawHiddenPet() {     // 장식 뒤에서 가끔 빼꼼 내다보고, 그 위에 장식을 다시 그려 몸을 가림
  const x = (hs.x + .5) * TILE, cy = (hs.y + .5) * TILE - 6, im = IMAGES.kongkong, s = SPRITE * .76, c = time % 4;
  const peek = c < 1.5 ? Math.sin(c / 1.5 * Math.PI) * 24 : 0;      // 4초마다 한 번 위로 빼꼼
  if (im) ctx.drawImage(im, x - s / 2, cy - s * .8 - peek, s, s);   // 그림에서 몸의 중심이 위에서 약 80% 지점
  ctx.drawImage(emojiSprite(hs.ic), hs.x * TILE, hs.y * TILE, TILE, TILE);
  if (nearPet && !dialogOpen()) { ctx.font = `${TILE * .5}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('❗', x, hs.y * TILE - 34 + Math.sin(time * 5) * 3); }
}
function drawPet() {
  if (hs && hs.phase === 'seek') return drawHiddenPet();
  const im = IMAGES.kongkong, hop = pet.moving ? Math.abs(Math.sin(time * 12)) * 7 : Math.abs(Math.sin(time * 2.5)) * 1.5, s = SPRITE * 1.35;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(pet.x, pet.y + 14, 15 - hop * .4, 5, 0, 0, 7); ctx.fill();
  if (!im) { ctx.font = `${TILE * .6}px serif`; ctx.textAlign = 'center'; ctx.fillText('⭐', pet.x, pet.y - hop); return; }
  ctx.save(); ctx.translate(pet.x, 0); if (pet.flip) ctx.scale(-1, 1); ctx.drawImage(im, -s / 2, pet.y + 14 - s - hop + 2, s, s); ctx.restore();
  if (petHover && !dialogOpen()) { ctx.font = `${TILE * .5}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('💬', pet.x + s * .35, pet.y - s * .45 + Math.sin(time * 5) * 3); }
}
const buffs = {};                                   // 과일 id -> 끝나는 게임 시간(초)
const buffOn = id => (buffs[id] || 0) > time;
const fruitKey = i => `${region}:${i}`;
// 과일 재생도 게임 시간 기준 (save.gt, 분). 예전 저장(현실 ms 시각)은 바로 수확 가능으로 처리
const fruitRdy = k => { const v = save.fruitReady[k] || 0; return v > 1e9 ? 0 : v; };
const fruitReady = i => fruitRdy(fruitKey(i)) <= save.gt;
const count = f => save.inventory[f] || 0;
function gather(i) {
  const f = map.fruits[i], fr = FRUITS[f.fruit];
  if (!fruitReady(i)) {
    const left = Math.max(1, Math.ceil((fruitRdy(fruitKey(i)) - save.gt) / GAME_MIN_PER_REAL_SEC / 60));
    return toast(`🌱 열매가 아직 자라는 중이에요 (약 ${Math.max(1, left)}분 뒤)`);
  }
  const n = 1 + (Math.random() < 0.4 ? 1 : 0), got = Math.min(n, FRUIT_MAX - count(f.fruit));
  if (got <= 0) return toast(`${fr.icon} ${fr.name}을(를) 더 들 수 없어요 (최대 ${FRUIT_MAX}개)`);
  tutEvent('fruit'); save.inventory[f.fruit] = count(f.fruit) + got;
  save.fruitReady[fruitKey(i)] = save.gt + FRUIT_REGROW_SEC * GAME_MIN_PER_REAL_SEC;
  persist(); updateHud(); updateNearNpc(); sfx(740, .12, 'triangle');
  toast(`${fr.icon} ${fr.name} +${got}`);
}
function eatFruit(f) {
  if (count(f) <= 0) return;
  save.inventory[f] = count(f) - 1; buffs[f] = time + BUFF_SEC; persist(); updateHud();
  toast(`${FRUITS[f].icon} 냠냠! ${FRUITS[f].name}을(를) 먹었어요 — ${FRUITS[f].buff} (${BUFF_SEC}초)`); sfx(1040, .2, 'triangle');
}
function drinkJuice(k) {
  if (count(k) <= 0) return;
  const j = JUICES[k];
  save.inventory[k] = count(k) - 1; j.fruits.forEach(f => { buffs[f] = Math.max(buffs[f] || 0, time + JUICE_BUFF_SEC); });
  persist(); updateHud(); sfx(1040, .2, 'triangle');
  toast(`${j.icon} 꿀꺽꿀꺽! ${j.name}를 마셨어요 — ${j.fruits.map(f => FRUITS[f].buff).join(' + ')} (${JUICE_BUFF_SEC}초)`);
}
function tailPieceHtml() {      // 꼬리 조각 모으기 현황 (생선을 한 번이라도 준 뒤부터, 장식을 만들 때까지)
  if (save.wardrobe.cat_tail || !Object.values(save.cats).some(c => c.fed)) return '';
  const st = CAT_ORDER.map(id => { const c = save.cats[id]; return !c || !c.met ? '???' : `${CATS[id].name} ${c.piece ? '✔' : `${c.fed}/${FISH_PER_PIECE}`}`; }).join(' · ');
  return `<li><span class="ic">🐾</span><span class="nm">고양이 꼬리 조각 × ${count('tail_piece')}/${TAIL_PIECES}<small>${st}<br>다 모으면 리사의 작업대에서 장식을 만들 수 있어요</small></span><button disabled>재료</button></li>`;
}
function renderInv() {
  $('hud-fruit').textContent = FRUIT_ORDER.map(f => `${FRUITS[f].icon}${count(f)}`).join(' ');
  const nk = pendingKeys();
  $('inv-list').innerHTML = (nk > 0 ? `<li class="key"><span class="ic">🔑</span><span class="nm">열쇠 × ${nk}<small>잠긴 마을 하나를 골라 문을 열 수 있어요</small></span><button data-key>열쇠 사용</button></li>` : '') +
    FRUIT_ORDER.map(f => `<li><span class="ic">${FRUITS[f].icon}</span><span class="nm">${FRUITS[f].name} × ${count(f)}<small>먹으면: ${FRUITS[f].buff}</small></span><button data-eat="${f}" ${count(f) ? '' : 'disabled'}>먹기</button></li>`).join('') +
    FLOWER_ORDER.filter(s => count('flower_' + s) > 0).map(s => `<li><span class="ic">${FLOWERS[s].icon}</span><span class="nm">${FLOWERS[s].name} × ${count('flower_' + s)}<small>길에서 딴 꽃 · 선물하거나 팔 수 있어요</small></span><button disabled>선물/판매</button></li>`).join('') +
    CANDY_ORDER.filter(k => k === 'candy' || count(k) > 0).map(k => `<li><span class="ic">${CANDIES[k].icon}</span><span class="nm">${CANDIES[k].name} × ${count(k)}<small>${CANDIES[k].desc}</small></span><button disabled>선물용</button></li>`).join('') +
    (count('feather') ? `<li><span class="ic">🪶</span><span class="nm">퀸의 깃털 × ${count('feather')}<small>산 가격 🪙 ${featherInfo(cal.week).buy} · 토요일까지 촌장의 상점에서 팔 수 있어요 (시세는 오전·오후에 바뀌어요)</small></span><button disabled>판매용</button></li>` : '') +
    (count('feather_faded') ? `<li><span class="ic" style="filter:grayscale(1) opacity(.5)">🪶</span><span class="nm">빛바랜 깃털 × ${count('feather_faded')}<small>한 주가 지나 팔 수 없게 된 깃털 · 리사의 작업대에서 헤일로 재료로 쓸 수 있어요</small></span><button data-trash="feather_faded">버리기</button></li>` : '') +
    (count('stone') ? `<li><span class="ic">${STONE.icon}</span><span class="nm">${STONE.name} × ${count('stone')}<small>선물하거나 팔 수 있어요 · 리사의 작업대에서 ${STONES_PER_ROCK}개로 인공 바위 제작</small></span><button disabled>선물/판매</button></li>` : '') +
    (count('fish') ? `<li><span class="ic">${FISH.icon}</span><span class="nm">${FISH.name} × ${count('fish')}<small>고양이들의 마을에 사는 고양이들에게 줄 수 있어요</small></span><button disabled>고양이용</button></li>` : '') + tailPieceHtml() +
    (count('rock') || Object.values(save.placedRocks).some(l => l.length) ? `<li><span class="ic">${ROCK_ITEM.icon}</span><span class="nm">${ROCK_ITEM.name} × ${count('rock')}<small>이 지역에 설치 ${(save.placedRocks[region] || []).length}/${PLACED_ROCK_MAX} · 바라보는 쪽에 놓아요</small></span><button data-rock="place" ${count('rock') ? '' : 'disabled'}>설치</button><button data-rock="pickup" ${(save.placedRocks[region] || []).length ? '' : 'disabled'}>회수</button></li>` : '') +
    (count('halo') || Object.values(save.rockHalos).some(l => l.length) ? `<li><span class="ic">😇</span><span class="nm">헤일로 × ${count('halo')}<small>가까운 바위에 씌울 수 있어요 (이 지역 ${haloList().length}개) · 루리가 쓰려면 옷장에서</small></span><button data-halo="put" ${count('halo') ? '' : 'disabled'}>씌우기</button><button data-halo="take" ${haloList().length ? '' : 'disabled'}>벗기기</button></li>` : '') +
    EXTRACT_ORDER.filter(k => count(k) > 0).map(k => `<li><span class="ic">${EXTRACTS[k].icon}</span><span class="nm">${EXTRACTS[k].name} × ${count(k)}<small>리사의 작업대에서 과일즙 2개로 주스를 만들 수 있어요</small></span><button disabled>재료</button></li>`).join('') +
    JUICE_ORDER.filter(k => count(k) > 0).map(k => `<li><span class="ic">${JUICES[k].icon}</span><span class="nm">${JUICES[k].name} × ${count(k)}<small>마시면(${JUICE_BUFF_SEC}초): ${JUICES[k].fruits.map(f => FRUITS[f].buff).join(' + ')}</small></span><button data-drink="${k}">마시기</button></li>`).join('') +
    ITEM_ORDER.map(k => `<li><span class="ic">${ITEMS[k].icon}</span><span class="nm">${ITEMS[k].name} × ${count(k)}<small>${ITEMS[k].desc}</small></span><button data-use="${k}" ${count(k) ? '' : 'disabled'}>사용</button></li>`).join('') + wardrobeHtml();
}
// ---------- 옷장 (루리의 의상·장식) ----------
const previewHtml = o => {
  const base = '<img src="assets/characters/ruri.png" alt="">', ov = `<img src="assets/outfits/${o}.png" alt="">`;
  return `<span class="pv">${OUTFIT_VIEWS.front.under.includes(OUTFITS[o].slot) ? ov + base : base + ov}</span>`;   // 등 장식은 캐릭터 뒤에
};
function wardrobeHtml() {
  const owned = OUTFIT_ORDER.filter(o => save.wardrobe[o]);
  let h = '<li class="sec">👗 옷장</li>';
  if (!owned.length) return h + '<li><span class="nm"><small>아직 장식이 없어요. 촌장의 상점에서 살 수 있어요!</small></span></li>';
  return h + owned.map(o => {
    const on = save.equipped[OUTFITS[o].slot] === o;
    return `<li class="${on ? 'worn' : ''}">${previewHtml(o)}<span class="nm">${OUTFITS[o].name}${o === 'stone_candy' || o === 'halo' ? ` × ${count(o)}` : ''}<small>${OUTFIT_SLOTS[OUTFITS[o].slot]} · ${OUTFITS[o].desc}</small></span><button data-wear="${o}">${on ? '해제' : '착용'}</button></li>`;
  }).join('');
}
function toggleWear(o) {
  const slot = OUTFITS[o].slot;
  if (!save.wardrobe[o]) return;
  if (save.equipped[slot] === o) delete save.equipped[slot]; else save.equipped[slot] = o;
  persist(); renderInv(); sfx(900, .08, 'triangle');
}
function useItem(k) {
  if (count(k) <= 0) return;
  save.inventory[k] = count(k) - 1;
  if (k === 'tea') FRUIT_ORDER.forEach(f => { buffs[f] = time + BUFF_SEC; });
  if (k === 'map') buffs.peach = time + MAP_SEC;
  persist(); updateHud(); sfx(1040, .2, 'triangle');
  toast(`${ITEMS[k].icon} ${ITEMS[k].name}을(를) 사용했어요 — ${ITEMS[k].desc}`);
}
$('inv-list').addEventListener('click', e => {
  if (e.target.closest('[data-key]')) return openKeyModal();
  const b = e.target.closest('[data-eat]'), u = e.target.closest('[data-use]'), w = e.target.closest('[data-wear]'), dr = e.target.closest('[data-drink]'), rk = e.target.closest('[data-rock]'), tr = e.target.closest('[data-trash]'), ha = e.target.closest('[data-halo]');
  if (b) eatFruit(b.dataset.eat); else if (u) useItem(u.dataset.use); else if (w) toggleWear(w.dataset.wear); else if (dr) drinkJuice(dr.dataset.drink); else if (tr) { save.inventory[tr.dataset.trash] = 0; persist(); updateHud(); toast('🪶 빛바랜 깃털을 바람에 날려 보냈어요'); }
  else if (ha) ha.dataset.halo === 'put' ? putHalo() : takeHalo();
  else if (rk) rk.dataset.rock === 'place' ? placeRock() : pickupRock();
});
function toggleInv(force) {
  const open = force !== undefined ? force : $('inv').classList.contains('hidden');
  if (open) renderInv();   // 지역별 설치 수 갱신
  if (!open && !$('inv').classList.contains('hidden')) tutEvent('bag');
  $('inv').classList.toggle('hidden', !open); if (open) $('panel').classList.add('hidden');
}
$('btn-inv').onclick = () => toggleInv(); $('inv-close').onclick = () => toggleInv(false);
$('btn-panel').addEventListener('click', () => { if (!$('panel').classList.contains('hidden')) toggleInv(false); });
let buffHudKey = '';
function updateBuffHud() {
  const act = FRUIT_ORDER.filter(buffOn).map(f => `${FRUITS[f].icon} ${Math.ceil(buffs[f] - time)}초`);
  const k = act.join(' · ');
  if (k !== buffHudKey) { buffHudKey = k; $('hud-buff').textContent = k; $('hud-buff').classList.toggle('hidden', !k); }
}
function drawFruitSpot(f, i) {
  const x = (f.x + 0.5) * TILE, y = (f.y + 0.5) * TILE + 14, ready = fruitReady(i);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y, 18, 6, 0, 0, 7); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
  ctx.font = `${TILE * 1.0}px serif`; ctx.globalAlpha = ready ? 1 : .75; ctx.fillText('🌳', x, y - 20); ctx.globalAlpha = 1;
  if (ready) {
    ctx.font = `${TILE * 0.38}px serif`;
    [[-13, -28], [11, -22], [-2, -38]].forEach(([ox, oy], k) => ctx.fillText(FRUITS[f.fruit].icon, x + ox, y + oy + Math.sin(time * 2 + k + i) * 1.2));
  }
  if (nearFruit && nearFruit.i === i && !dialogOpen()) { ctx.font = `${TILE * 0.45}px serif`; ctx.fillText(ready ? '✋' : '🌱', x, y - TILE * 1.05 + Math.sin(time * 5) * 3); }
}
// ---------- 튜토리얼 진행 (단계 내용은 tutorial.js) ----------
let tutTalk = null, tutAcc = 0, tutDone = 0;      // tutAcc: 이번 단계에서 쌓인 양, tutDone: '잘했어요' 표시가 남은 시간
let tutBox = null, viewShift = 0;      // 안내 카드가 차지한 자리(화면 좌표)와, 루리가 거기에 가리지 않게 화면을 민 거리(px, + 면 루리가 아래로)
const tutStep = () => typeof save.tut === 'number' ? TUTORIAL[save.tut] : null;
const isTouch = () => matchMedia('(pointer: coarse)').matches;      // 방향 버튼이 나오는 기기인지 (style.css 와 같은 기준)
const tutModalOpen = () => !$('tut-modal').classList.contains('hidden');
function tutEvent(name, amount = 1) {
  const s = tutStep(); if (!s || tutDone > 0 || s.on !== name) return;
  if ((tutAcc += amount) >= (s.need || 1)) { tutDone = 1.1; sfx(1200, .15, 'triangle'); }
}
function updateTut(dt) {
  const s = tutStep(), el = $('tut'), show = !!s && !concert && !gaze && !tutModalOpen() && $('panel').classList.contains('hidden') && $('inv').classList.contains('hidden');
  el.classList.toggle('hidden', !show); if (!s) { if (tutBox) { tutBox = null; document.body.classList.remove('tut-on', 'tut-low'); } return; }
  if (tutDone > 0 && !dialogOpen() && (tutDone -= dt) <= 0) {
    tutDone = 0; tutAcc = 0;
    if (save.tut + 1 >= TUTORIAL.length) { save.tut = 'done'; persist(); return showTutModal('end'); }
    save.tut++; persist(); return;
  }
  // 할 수 있는 대상이 없는 단계(다시 보기에서 별을 다 모은 경우 등)는 건너뜀
  if (s.target && !tutTarget()) { if (tutDone <= 0) tutDone = .01; return; }
  const npc = s.target === 'npc' ? tutTarget() : null, touch = isTouch();
  const text = tutDone > 0 ? '✅ 잘했어요!' : ((touch && s.touch) || s.key).replace('{npc}', npc ? NPCS[npc.id].name : '');
  const low = touch && innerWidth >= 560 && innerHeight <= 440 && !dialogOpen();      // 가로로 든 휴대폰에서는 아래쪽 가운데
  const top = low ? 'auto' : Math.round($('hud').getBoundingClientRect().bottom + 8) + 'px';
  if ($('tut-text').textContent !== text) { $('tut-title').textContent = `${s.title} (${save.tut + 1}/${TUTORIAL.length})`; $('tut-text').textContent = text; }
  if (el.style.top !== top) el.style.top = top;
  el.classList.toggle('low', low); if (!show) return;
  document.body.classList.add('tut-on'); document.body.classList.toggle('tut-low', low);
  const r = el.getBoundingClientRect(), up = Math.round(innerHeight - r.top) + 'px', css = document.body.style;
  if (low && css.getPropertyValue('--tut-up') !== up) css.setProperty('--tut-up', up);
  el.classList.toggle('away', ['star-msg', 'banner'].some(id => { const q = $(id).getBoundingClientRect(); return $(id).classList.contains('show') && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }));
  if (tutDone <= 0 && !dialogOpen()) tutBox = { left: r.left, right: r.right, top: r.top, bottom: r.bottom, low };      // 대화 중이나 '잘했어요' 때 카드가 달라져도 화면이 들썩이지 않게 그대로 둠
}
function fitView(dt) {      // 안내 카드가 루리(이름, 옆의 노란 화살표까지)와 겹치면 화면을 위아래로 부드럽게 밀어서 카드 바깥에 보이게 함. 지도 끝에서도 마찬가지
  const x = player.x - camera.x, foot = player.y + 14 - camera.y0; let want = 0;
  if (tutBox && !concert && x + 34 > tutBox.left && x - 34 < tutBox.right) want = tutBox.low ? Math.min(0, Math.max(90, tutBox.top - 54) - foot) : Math.max(0, Math.min(innerHeight - 24, tutBox.bottom + 102) - foot);
  viewShift += Math.max(-360 * dt, Math.min(360 * dt, want - viewShift));
}
function tutTarget() {
  const s = tutStep(); if (!s || !s.target) return null;
  if (s.target === 'pet') return { x: pet.x / TILE - .5, y: pet.y / TILE - .5, up: .85 };
  if (s.target === 'npc') { const c = map.npcs.find(n => n.id === 'chief'); if (c) return c; }
  const got = save.collected[region] || [];
  const list = s.target === 'npc' ? map.npcs : s.target === 'star' ? map.stars.filter((_, i) => !got.includes(i)) : s.target === 'fruit' ? map.fruits.filter((_, i) => fruitReady(i)) : map.seats;
  let best = null, bd = Infinity;
  for (const o of list) { const d = Math.hypot((o.x + .5) * TILE - player.x, (o.y + .5) * TILE - player.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
function drawTutTarget() {      // 대상 위의 ▼ 표시 + 멀리 있으면 루리 옆에 방향 화살표
  if (tutDone > 0 || dialogOpen() || sit) return;
  const t = tutTarget(); if (!t) return;
  const tx = (t.x + .5) * TILE, ty = (t.y + .5) * TILE, tri = () => { ctx.fillStyle = 'rgba(255,214,90,.98)'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -11); ctx.lineTo(-4, 0); ctx.lineTo(-9, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  ctx.save(); ctx.translate(tx, ty - TILE * (t.up || 1.25) + Math.sin(time * 5) * 5); ctx.rotate(Math.PI / 2); tri(); ctx.restore();
  const sx = tx - camera.x, sy = ty - camera.y, covered = tutBox && sx > tutBox.left && sx < tutBox.right && sy > tutBox.top && sy < tutBox.bottom;
  if (Math.hypot(tx - player.x, ty - player.y) < TILE * 2.5 && !covered) return;      // 가까워도 카드 뒤에 있으면 방향을 계속 알려 줌
  const a = Math.atan2(ty - player.y, tx - player.x);
  ctx.save(); ctx.translate(player.x + Math.cos(a) * 62, player.y - 10 + Math.sin(a) * 62); ctx.rotate(a); tri(); ctx.restore();
}
function endTut() { save.tut = 'done'; tutAcc = tutDone = 0; persist(); $('tut-modal').classList.add('hidden'); $('tut').classList.add('hidden'); }
function skipTut() { endTut(); toast('📖 튜토리얼은 마을 목록에서 다시 볼 수 있어요'); }
function showTutModal(kind) {
  const w = kind === 'welcome', c = w ? TUTORIAL_WELCOME : TUTORIAL_END;
  for (const k in keys) keys[k] = false;
  $('tut-mtitle').textContent = c.title; $('tut-mbody').innerHTML = c.html;
  $('tut-ok').textContent = w ? '튜토리얼 시작' : '여행 떠나기'; $('tut-no').classList.toggle('hidden', !w);
  $('tut-ok').onclick = () => { if (!w) return endTut(); save.tut = 0; tutAcc = tutDone = 0; persist(); $('tut-modal').classList.add('hidden'); };
  $('tut-no').onclick = skipTut;
  $('tut-modal').classList.remove('hidden');
}
$('tut-skip').onclick = skipTut;
function drawRadar() {          // 복숭아 효과: 가장 가까운 남은 별 방향 화살표
  const got = save.collected[region] || []; let best = null, bd = 1e9;
  map.stars.forEach((s, i) => { if (got.includes(i)) return; const d = Math.hypot((s.x + .5) * TILE - player.x, (s.y + .5) * TILE - player.y); if (d < bd) { bd = d; best = s; } });
  if (!best || bd < TILE * 2) return;
  const a = Math.atan2((best.y + .5) * TILE - player.y, (best.x + .5) * TILE - player.x);
  ctx.save(); ctx.translate(player.x + Math.cos(a) * 62, player.y - 10 + Math.sin(a) * 62); ctx.rotate(a);
  ctx.fillStyle = 'rgba(255,214,90,.95)'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

// 호감도를 올리고, 단계가 오르면 단계 번호를 돌려줌
function addAffection(id, amount) {
  const before = save.affection[id] || 0, after = Math.min(AFFECTION_MAX, before + amount);
  save.affection[id] = after; persist(); updateHud();
  return affectionLevel(after) > affectionLevel(before) ? affectionLevel(after) : 0;
}
function dailyLeft(id) { const t = save.talks[id]; return !t || t.d !== today() ? DAILY_GAIN_LIMIT : Math.max(0, DAILY_GAIN_LIMIT - t.n); }
function useDaily(id) { const t = save.talks[id]; save.talks[id] = t && t.d === today() ? { d: t.d, n: t.n + 1 } : { d: today(), n: 1 }; }

// 대사 한 줄 표시. choices 없으면 '다음' 버튼 하나. 타자 효과.
function say(speakerId, name, text, choices, onNext) {
  const npcId = dlg.npcId;
  $('dlg-portrait').src = portraitFor(speakerId);
  $('dlg-name').textContent = name;
  if (CATS[npcId]) $('dlg-hearts').innerHTML = catFish(npcId); else $('dlg-hearts').textContent = hearts(save.affection[npcId] || 0);
  const box = $('dlg-choices'); box.innerHTML = '';
  const textEl = $('dlg-text'); textEl.textContent = '';
  const showChoices = () => {
    dlg.full = null; box.innerHTML = '';
    const list = choices && choices.length ? choices : [{ label: '▶ 다음', fn: onNext, cls: 'next' }];
    dlg.choices = list;
    list.forEach((c, i) => { const b = document.createElement('button'); b.textContent = (list.length > 1 ? `${i + 1}. ` : '') + c.label; if (c.cls) b.className = c.cls; b.onclick = () => dialogChoose(i); box.appendChild(b); });
  };
  dlg.choices = null; let i = 0; const chars = Array.from(text);      // 이모지가 반쪽으로 잘려 깨져 보이지 않게 글자 단위로 나눔
  dlg.full = () => { clearInterval(typeTimer); textEl.textContent = text; showChoices(); };
  clearInterval(typeTimer);
  typeTimer = setInterval(() => { textEl.textContent = chars.slice(0, ++i).join(''); if (i >= chars.length) dlg.full(); }, 28);
}
function dialogAdvance() { if (!dlg || shopOpen()) return; if (dlg.full) dlg.full(); else if (dlg.choices && dlg.choices.length === 1) dialogChoose(0); }
function dialogChoose(i) { if (dlg && !shopOpen() && dlg.choices && dlg.choices[i]) dlg.choices[i].fn(); }
function closeDialog() { clearInterval(typeTimer); dlg = null; if (tutTalk) { const t = tutTalk; tutTalk = null; tutEvent(t); } $('dialog').classList.add('hidden'); $('dlg-gain').textContent = ''; updateNearNpc(); }

function startTalk(id) {
  tutTalk = NPCS[id].pet ? 'pet' : 'talk';
  const n = NPCS[id]; dlg = { npcId: id, last: null }; $('dialog').classList.remove('hidden'); $('interact-hint').classList.add('hidden');
  const afterIntro = () => menu(true);
  if (!save.met[id]) {
    save.met[id] = true; persist();
    say(id, n.name, n.intro, null, () => {
      // 루리를 이미 아는 NPC(startAffection)는 첫 대화로 그 값까지 호감도가 오름
      const gain = n.startAffection ? Math.max(0, n.startAffection - (save.affection[id] || 0)) : GAIN_FIRST_MEET;
      const lv = addAffection(id, gain); gainText(gain);
      say('ruri', '루리', n.meetReply || `안녕, ${n.name}! 나는 루리야. 잘 부탁해!`, null, () => lv ? levelUp(id, lv, afterIntro) : afterIntro());
    });
  } else {
    const lv = affectionLevel(save.affection[id] || 0);
    // 인사 뒤에 한 번만 나오는 추가 대사: 이미 만난 다른 NPC 언급, 루리가 착용한 장식에 대한 반응
    const extra = [];
    const mk = Object.keys(n.mention || {}).find(o => save.met[o] && !save.events[`${id}:mention:${o}`]);
    if (mk) { save.events[`${id}:mention:${mk}`] = true; extra.push(n.mention[mk]); }
    for (const o of Object.values(save.equipped)) {
      const t = (n.outfitReact || {})[o];
      if (t && !save.events[`${id}:outfit:${o}`]) { save.events[`${id}:outfit:${o}`] = true; extra.push(t); }
    }
    for (const [ev, t] of Object.entries(n.eventReact || {})) if (save.events[ev] && !save.events[`${id}:ev:${ev}`]) { save.events[`${id}:ev:${ev}`] = true; extra.push(t); }
    if (extra.length) persist();
    const playExtra = k => k >= extra.length ? menu(false) : say(id, n.name, extra[k], null, () => playExtra(k + 1));
    say(id, n.name, n.greet[lv <= 1 ? 0 : lv <= 3 ? 1 : 2], null, () => playExtra(0));
  }
}
function gainText(v) { const g = $('dlg-gain'); g.textContent = v ? `❤ +${v}` : ''; }
function menu(first) {
  const id = dlg.npcId, n = NPCS[id];
  const left = dailyLeft(id), stories = listenPool(id);
  const text = first ? '무슨 이야기를 할까?' : (left > 0 ? '무슨 이야기를 할까?' : '(오늘은 이미 충분히 이야기했어. 그래도 수다는 언제나 환영!)');
  const choices = n.pet ? [
    { label: '🤚 쓰다듬기', fn: () => petPat() },
    { label: '🍥 간식 주기', fn: () => giftMenu() },
    { label: '🙈 숨바꼭질', fn: () => hideAsk() },
  ] : [
    { label: '💬 이야기하기', fn: () => topic() },
    ...(stories.length ? [{ label: `👂 이야기 들어주기${stories.some(s => !s.n) ? ' ✨' : ''}`, fn: () => listen() }] : []),
    { label: '🎁 선물하기', fn: () => giftMenu() },
  ];
  if (n.feather) choices.push({ label: `🪶 퀸의 깃털${cal.weekday === 0 ? '' : ' (일요일 판매)'}`, fn: () => featherMenu() });
  if (id === 'nakhwa') choices.push({ label: '🃏 쓰리 카드 몬테', fn: () => say(id, n.name, n.monte.ask, [{ label: '좋아요!', fn: () => openMonte() }, { label: '다음에', fn: () => menu(false), cls: 'next' }]) });
  if (!n.pet && affectionLevel(save.affection[id] || 0) >= 5) choices.push(isCompanion(id) ? { label: '👋 여기서 헤어지기', fn: () => leaveCompanion(id) } : { label: '🤝 같이 가자', fn: () => joinCompanion(id) });
  if (id === 'lisa') choices.push({ label: '🔧 리사의 작업대', fn: () => workbench() });
  if (n.pet) return say('ruri', '루리', '콩콩이와 뭘 할까?', [...choices, { label: '👋 다음에 또!', fn: () => say(id, n.name, n.ok, null, closeDialog) }]);

  if (id === 'chief') choices.push({ label: '🛒 상점', fn: () => say('chief', n.name, '……필요한 게 있으면 골라 봐. 과일은 비싸게 사고 싸게 파는 게 장사의 기본이니까, 이해해 줘.', null, openShop) });
  if (id === 'blue') choices.push({ label: '🎫 콘서트', fn: () => concertDesk() });
  if (id === 'yami' && isConcertDay() && isFreeConcert()) choices.push({ label: '🎫 콘서트 티켓', fn: () => yamiTicket() });
  if (n.goods) choices.push({ label: `🎤 ${OUTFITS[n.goods.item].name}`, fn: () => goodsMenu() });
  choices.push({ label: '👋 또 올게!', fn: () => say(id, n.name, '응, 또 와!', null, closeDialog) });
  say('ruri', '루리', text, choices);
}

// ---------- NPC 전용 장식 판매 (예: 퍼플의 팡파레 응원봉) ----------
function goodsMenu() {
  const id = dlg.npcId, n = NPCS[id], gd = n.goods, o = OUTFITS[gd.item];
  if (save.wardrobe[gd.item]) return say(id, n.name, gd.owned, null, () => menu(false));
  say(id, n.name, gd.ask.replace('{price}', o.price), [
    { label: `🪙 ${o.price} 사기`, fn: () => buyGoods() },
    { label: '다음에', fn: () => menu(false), cls: 'next' },
  ]);
}
function buyGoods() {
  const id = dlg.npcId, n = NPCS[id], gd = n.goods, o = OUTFITS[gd.item];
  if (save.coins < o.price) return say(id, n.name, gd.poor, null, () => menu(false));
  save.coins -= o.price; save.wardrobe[gd.item] = true; save.equipped[o.slot] = gd.item;
  persist(); updateHud(); sfx(1100, .15, 'triangle'); toast(`${o.name}을(를) 샀어요! 루리가 바로 착용했어요`);
  say(id, n.name, gd.thanks, null, () => menu(false));
}

// ---------- 퀸의 깃털 사기 ----------
function featherMenu() {
  const id = dlg.npcId, n = NPCS[id], f = n.feather, own = count('feather');
  if (cal.weekday !== 0) return say(id, n.name, own ? f.holding.replace('{n}', own) : f.closed, null, () => menu(false));
  const price = featherInfo(cal.week).buy, room = FRUIT_MAX - own, max = Math.min(room, Math.floor(save.coins / price));
  if (room <= 0) return say(id, n.name, f.full, null, () => menu(false));
  if (max <= 0) return say(id, n.name, f.sell.replace('{price}', price) + '\n' + f.poor, null, () => menu(false));
  say(id, n.name, f.sell.replace('{price}', price) + `\n(보유 깃털 ${own}장 · 🪙 ${save.coins})`, [
    ...[...new Set([1, 5, 10, max])].filter(k => k <= max).sort((a, b) => a - b).map(k => ({ label: `${k}장 (🪙 ${k * price})${k === max ? ' · 최대' : ''}`, fn: () => buyFeathers(k) })),
    { label: '그만두기', fn: () => menu(false), cls: 'next' },
  ]);
}
function buyFeathers(k) {
  const id = dlg.npcId, n = NPCS[id], cost = k * featherInfo(cal.week).buy;
  if (cal.weekday !== 0 || save.coins < cost || count('feather') + k > FRUIT_MAX) return menu(false);
  save.coins -= cost; save.inventory.feather = count('feather') + k; save.featherWeek = cal.week;
  persist(); updateHud(); sfx(1100, .15, 'triangle'); toast(`🪶 퀸의 깃털 +${k}`);
  say(id, n.name, n.feather.thanks.replace('{n}', k), null, () => featherMenu());
}
// ---------- 촌장의 상점 ----------
const shopOpen = () => !$('shop').classList.contains('hidden');
function openShop() { $('dialog').classList.add('hidden'); renderShop(); $('shop').classList.remove('hidden'); }
function closeShop() {
  $('shop').classList.add('hidden');
  if (dlg) { $('dialog').classList.remove('hidden'); say('chief', NPCS.chief.name, '……더 필요한 건 없어? 또 와.', null, () => menu(false)); }
}
function featherShopRow() {     // 깃털이 없어도 시세는 볼 수 있음
  const p = featherPrice(), own = count('feather'), w = featherInfo(cal.week), i = featherSlot(cal.weekday, cal.hour);
  let info = '일요일에는 시세가 쉬어요 (월~토 매입)';
  if (p !== null) {
    const d = i > 0 ? p - w.prices[i - 1] : 0;
    info = `${WEEKDAYS[cal.weekday]}요일 ${i % 2 ? '오후' : '오전'} 시세 🪙 ${p}${d > 0 ? ` ▲${d}` : d < 0 ? ` ▼${-d}` : ''}${own ? ` · 산 가격 ${w.buy}` : ''}`;
  }
  const off = own && p !== null ? '' : 'disabled';
  return `<li><span class="ic">🪶</span><span class="nm">퀸의 깃털 × ${own}<small>${info}</small></span><button data-sell="feather" ${off}>1개</button><button data-sellall="feather" ${off}>전부</button></li>`;
}
function renderShop() {
  $('shop-coins').textContent = save.coins; renderShopOutfits();
  const sellRow = (f, ic, nm) => `<li><span class="ic">${ic}</span><span class="nm">${nm} × ${count(f)}<small>개당 🪙 ${SELL_PRICE[f]}</small></span><button data-sell="${f}" ${count(f) ? '' : 'disabled'}>1개</button><button data-sellall="${f}" ${count(f) ? '' : 'disabled'}>전부</button></li>`;
  $('shop-sell').innerHTML = featherShopRow() + (count('stone') ? sellRow('stone', STONE.icon, STONE.name) : '') + Object.keys(FLOWER_ITEMS).filter(k => count(k) > 0).map(k => sellRow(k, FLOWER_ITEMS[k].icon, FLOWER_ITEMS[k].name)).join('') + FRUIT_ORDER.map(f => `<li><span class="ic">${FRUITS[f].icon}</span><span class="nm">${FRUITS[f].name} × ${count(f)}<small>개당 🪙 ${SELL_PRICE[f]}</small></span><button data-sell="${f}" ${count(f) ? '' : 'disabled'}>1개</button><button data-sellall="${f}" ${count(f) ? '' : 'disabled'}>전부</button></li>`).join('');
  const buyRow = (k, icon, name, desc, price, full) => `<li><span class="ic">${icon}</span><span class="nm">${name} (보유 ${count(k)})<small>${desc}</small></span><button data-buy="${k}" ${save.coins < price || full ? 'disabled' : ''}>🪙 ${price}</button></li>`;
  $('shop-buy').innerHTML = FRUIT_ORDER.map(f => buyRow(f, FRUITS[f].icon, FRUITS[f].name, '먹거나 선물할 수 있어요', BUY_PRICE[f], count(f) >= FRUIT_MAX)).join('') +
    ITEM_ORDER.map(k => buyRow(k, ITEMS[k].icon, ITEMS[k].name, ITEMS[k].desc, ITEMS[k].price, count(k) >= FRUIT_MAX)).join('') +
    buyRow('candy', CANDIES.candy.icon, CANDIES.candy.name, '선물용 · 리사의 작업대에서 맛을 입힐 수 있어요', CANDY_PRICE, count('candy') >= FRUIT_MAX);
}
function renderShopOutfits() {
  $('shop-outfit').innerHTML = OUTFIT_ORDER.filter(o => !OUTFITS[o].seller).map(o => {
    const d = OUTFITS[o], owned = save.wardrobe[o];
    return `<li>${previewHtml(o)}<span class="nm">${d.name}<small>${OUTFIT_SLOTS[d.slot]} · ${d.desc}</small></span><button data-outfit="${o}" ${owned || save.coins < d.price ? 'disabled' : ''}>${owned ? '보유 중' : '🪙 ' + d.price}</button></li>`;
  }).join('');
}
function buyOutfit(o) {
  const d = OUTFITS[o]; if (save.wardrobe[o] || save.coins < d.price) return;
  save.coins -= d.price; save.wardrobe[o] = true; save.equipped[d.slot] = o;   // 사면 바로 착용
  persist(); updateHud(); renderShop(); sfx(1100, .15, 'triangle'); toast(`${d.name}을(를) 샀어요! 루리가 바로 착용했어요`);
}
function sellFruit(f, all) {
  const n = all ? count(f) : Math.min(1, count(f)); if (n <= 0) return;
  const price = f === 'feather' ? featherPrice() : SELL_PRICE[f]; if (!price) return;
  save.inventory[f] = count(f) - n; save.coins += n * price;
  persist(); updateHud(); renderShop(); sfx(1320, .08, 'triangle');
}
function buyThing(k) {
  const price = FRUITS[k] ? BUY_PRICE[k] : CANDIES[k] ? CANDY_PRICE : ITEMS[k].price;
  if (save.coins < price || count(k) >= FRUIT_MAX) return;
  save.coins -= price; save.inventory[k] = count(k) + 1;
  persist(); updateHud(); renderShop(); sfx(880, .1, 'triangle');
}
$('shop').addEventListener('click', e => {
  const s = e.target.closest('[data-sell]'), sa = e.target.closest('[data-sellall]'), b = e.target.closest('[data-buy]'), of = e.target.closest('[data-outfit]');
  if (of) buyOutfit(of.dataset.outfit); else if (s) sellFruit(s.dataset.sell, false); else if (sa) sellFruit(sa.dataset.sellall, true); else if (b) buyThing(b.dataset.buy);
});
$('shop-close').onclick = closeShop;
function giftLeft(id) { const g = save.gifts[id]; return !g || g.d !== today() ? GIFT_DAILY_LIMIT : Math.max(0, GIFT_DAILY_LIMIT - g.n); }
function giftMenu() {
  const id = dlg.npcId, n = NPCS[id], isPet = !!n.pet;
  const snacks = [...FRUIT_ORDER.filter(f => count(f) > 0).map(f => [f, `${FRUITS[f].icon} ${FRUITS[f].name}`]), ...CANDY_ORDER.filter(k => count(k) > 0).map(k => [k, `${CANDIES[k].icon} ${CANDIES[k].name}`]), ...JUICE_ORDER.filter(k => count(k) > 0).map(k => [k, `${JUICES[k].icon} ${JUICES[k].name}`]), ...Object.keys(FLOWER_ITEMS).filter(k => count(k) > 0).map(k => [k, `${FLOWER_ITEMS[k].icon} ${FLOWER_ITEMS[k].name}`]), ...(!isPet && count('stone') ? [['stone', `${STONE.icon} ${STONE.name}`]] : []), ...(!isPet && count('stone_candy') ? [['stone_candy', '🍭 돌사탕']] : [])];   // 콩콩이는 돌멩이를 먹을 수 없음
  if (!snacks.length) return say('ruri', '루리', isPet ? '(콩콩이에게 줄 간식이 없네… 과일을 따거나 솜사탕을 사 와야겠다!)' : '(선물할 게 없네… 과일을 따거나 촌장 상점에서 솜사탕을 사 와야겠다!)', null, () => menu(false));
  say('ruri', '루리', isPet ? '콩콩이에게 뭘 줄까?' : '어떤 걸 선물할까?', [
    ...snacks.map(([k, label]) => ({ label: `${label} (${count(k)})`, fn: () => giveFruit(k) })),
    { label: '취소', fn: () => menu(false), cls: 'next' },
  ]);
}
// 과일·솜사탕 선물 (NPC: 과일 GIFT_LOVE/OK, 솜사탕 CANDY_LOVE/OK · 콩콩이: 과일 PET_FRUIT_GAIN, 솜사탕은 맛 무관 PET_CANDY_GAIN)
function giveFruit(k) {
  if (k === 'stone_candy') return giveStoneCandy();
  const id = dlg.npcId, n = NPCS[id], cd = CANDIES[k], fl = FLOWER_ITEMS[k], ju = JUICES[k], st = k === 'stone', it = cd || fl || ju || (st ? STONE : FRUITS[k]);
  if (st && n.pet) return menu(false);
  const fav = ju ? ju.fruits.find(f => f === FAVORITE_FRUIT[id]) : cd ? cd.flavor : fl || st ? null : k;
  if (giftLeft(id) <= 0)      // 한도 초과: 간식은 소모하지 않음
    return say(id, n.name, n.pet ? '콩… (배가 불러서 더 못 먹겠다는 듯 고개를 젓는다)' : `${it.icon} 마음은 정말 고마워. 그런데 오늘은 이미 충분히 받았어. 아껴 뒀다가 내일 줘!`, null, () => menu(false));
  save.inventory[k] = count(k) - 1;
  const g = save.gifts[id]; save.gifts[id] = g && g.d === today() ? { d: g.d, n: g.n + 1 } : { d: today(), n: 1 };
  const loved = !n.pet && !!fav && FAVORITE_FRUIT[id] === fav;
  const gain = n.pet ? (ju ? PET_JUICE_GAIN : cd ? PET_CANDY_GAIN : PET_FRUIT_GAIN) : fl ? FLOWER_GIFT : st ? STONE_GIFT : ju ? (loved ? JUICE_LOVE : JUICE_OK) : cd ? (loved ? CANDY_LOVE : CANDY_OK) : (loved ? GIFT_LOVE : GIFT_OK);
  if (loved) save.likesKnown[id] = fav;
  const lv = addAffection(id, gain); gainText(gain); sfx(loved || n.pet ? 1000 : 700, .2, 'triangle');
  const pre = n.pet ? `${it.icon} 냠냠…!\n` : loved ? `${it.icon} 어, 이거 내가 제일 좋아하는 ${ju ? `${FRUITS[fav].name}가 들어간 주스` : cd ? '과일 맛 솜사탕' : '과일'}${ju ? '잖아' : '이야'}!\n` : fl ? `${it.icon} 어머, 예쁜 ${it.name}이네! 고마워!\n` : st ? `${it.icon} 오, 동글동글한 돌멩이네! 고마워!\n` : `${it.icon} ${it.name}, 고마워!\n`;
  say(id, n.name, pre + (loved || n.pet ? n.love : n.ok), null, () => lv ? levelUp(id, lv, () => menu(false)) : menu(false));
}
function petPat() {
  const id = dlg.npcId, n = NPCS[id]; let gain = 0, lv = 0;
  if (dailyLeft(id) > 0) { gain = GAIN_OK; useDaily(id); lv = addAffection(id, gain); }
  gainText(gain); sfx(820, .12, 'triangle');
  say(id, n.name, n.pat[Math.floor(Math.random() * n.pat.length)] + (gain ? '' : '\n(오늘은 호감도가 더 오르지 않아요. 간식은 줄 수 있어요!)'), null, () => lv ? levelUp(id, lv, () => menu(false)) : menu(false));
}
// ---------- 리사의 작업대: 솜사탕 + 과일 → 과일 맛 솜사탕 / 과일 → 과일즙 / 과일즙 × 2 → 과일 주스 ----------
function workbench() {
  const id = dlg.npcId, n = NPCS[id];
  say(id, n.name, '제 작업대예요. 재료가 전혀 다른 것으로 바뀌는 순간… 신비롭지 않나요? 뭘 만들어 볼까요?', [
    { label: '🍥 과일 맛 솜사탕 (솜사탕 + 과일)', fn: () => candyMenu() },
    { label: '💧 과일즙 (과일 1개)', fn: () => extractMenu() },
    { label: '🧃 과일 주스 (과일즙 2개)', fn: () => juiceMenu() },
    { label: `🪨 인공 바위 (돌멩이 ${count('stone')}/${STONES_PER_ROCK}개)`, fn: () => craftRock() },
    { label: '🍭 돌사탕 (솜사탕 + 돌멩이 1개)', fn: () => craftStoneCandy() },
    { label: '😇 헤일로 (솜사탕 + 빛바랜 깃털 1장)', fn: () => craftHalo() },
    { label: `🐈 고양이 꼬리 장식 (${save.wardrobe.cat_tail ? '보유 중' : `꼬리 조각 ${count('tail_piece')}/${TAIL_PIECES}개`})`, fn: () => craftTail() },
    { label: '그만두기', fn: () => menu(false), cls: 'next' },
  ]);
}
function craftRock() {
  const id = dlg.npcId, n = NPCS[id], back = () => workbench();
  if (count('stone') < STONES_PER_ROCK) return say(id, n.name, `돌멩이가 ${STONES_PER_ROCK}개 필요해요. 지금은 ${count('stone')}개네요. 바위 근처를 살펴보면 떨어져 있을 거예요.`, null, back);
  if (count('rock') >= FRUIT_MAX) return say(id, n.name, '인공 바위는 더 들 수 없을 만큼 많은데요…', null, back);
  save.inventory.stone = count('stone') - STONES_PER_ROCK; save.inventory.rock = count('rock') + 1;
  persist(); updateHud(); sfx(500, .25, 'triangle'); toast('🪨 인공 바위가 완성됐어요! 가방에서 설치할 수 있어요');
  say(id, n.name, '……완성. 흩어진 조각들이 다시 하나의 바위가 됐어요. 마음에 드는 곳에 놓아 보세요.', null, back);
}
// 돌사탕: 손에 드는 장식. 개수는 inventory, 착용 가능 여부는 wardrobe 로 관리하고 NPC에게 선물할 수 있음
function craftStoneCandy() {
  const id = dlg.npcId, n = NPCS[id], back = () => workbench();
  if (count('stone_candy') >= FRUIT_MAX) return say(id, n.name, '돌사탕은 더 들 수 없을 만큼 많은데요…', null, back);
  if (count('candy') < 1) return say(id, n.name, '아무 맛도 입히지 않은 솜사탕이 하나 필요해요. 촌장님 상점에서 사 오세요.', null, back);
  if (count('stone') < 1) return say(id, n.name, '돌멩이가 하나 필요해요. 바위 근처를 살펴보면 떨어져 있을 거예요.', null, back);
  save.inventory.candy = count('candy') - 1; save.inventory.stone = count('stone') - 1; save.inventory.stone_candy = count('stone_candy') + 1; save.wardrobe.stone_candy = true;
  persist(); updateHud(); sfx(1200, .25, 'triangle'); toast('🍭 돌사탕이 완성됐어요! 옷장에 넣어 두었어요');
  say(id, n.name, '……완성. 돌사탕이에요. 먹으면 이가 상하니까, 손에 들고 다니는 장식으로 쓰세요. 누군가에게 선물해도 좋고요.', save.equipped.hand === 'stone_candy' ? null : [
    { label: '🍭 바로 손에 들기', fn: () => { if (save.equipped.hand !== 'stone_candy') toggleWear('stone_candy'); back(); } },
    { label: '나중에', fn: back, cls: 'next' },
  ], back);
}
function craftHalo() {        // 머리 장식. 개수는 inventory, 착용 가능 여부는 wardrobe 로 관리 (바위에도 씌울 수 있음)
  const id = dlg.npcId, n = NPCS[id], back = () => workbench();
  if (count('halo') >= FRUIT_MAX) return say(id, n.name, '헤일로는 더 들 수 없을 만큼 많은데요…', null, back);
  if (count('candy') < 1) return say(id, n.name, '아무 맛도 입히지 않은 솜사탕이 하나 필요해요. 촌장님 상점에서 사 오세요.', null, back);
  if (count('feather_faded') < 1) return say(id, n.name, '빛바랜 깃털이 한 장 필요해요. 퀸 씨의 깃털은 한 주가 지나면 빛이 바랜답니다.', null, back);
  save.inventory.candy = count('candy') - 1; save.inventory.feather_faded = count('feather_faded') - 1; save.inventory.halo = count('halo') + 1; save.wardrobe.halo = true;
  persist(); updateHud(); sfx(1300, .3, 'triangle'); toast('😇 헤일로가 완성됐어요! 옷장에 넣어 두었어요');
  say(id, n.name, '……완성. 헤일로예요. 빛을 잃은 깃털이 달콤함을 머금고 다시 빛나기 시작했어요. 바위에 씌워 줘도 잘 어울릴 거예요.', save.equipped.head === 'halo' ? null : [
    { label: '😇 바로 머리에 쓰기', fn: () => { if (save.equipped.head !== 'halo') toggleWear('halo'); back(); } },
    { label: '나중에', fn: back, cls: 'next' },
  ], back);
}
function craftTail() {        // 고양이 세 마리에게서 받은 꼬리 조각 → 꼬리 장식 (하나만 보관)
  const id = dlg.npcId, n = NPCS[id], back = () => workbench(), k = count('tail_piece');
  if (save.wardrobe.cat_tail) return say(id, n.name, '고양이 꼬리 장식은 이미 가지고 계시잖아요. 가방의 옷장을 살펴보세요.', null, back);
  if (k < TAIL_PIECES) return say(id, n.name, `꼬리 조각이 ${TAIL_PIECES}개 필요해요. ${k ? `지금은 ${k}개네요. ` : ''}고양이들의 마을에 사는 고양이들에게 생선을 나눠 주다 보면, 마음을 열고 하나씩 내어 줄지도 몰라요.`, null, back);
  save.inventory.tail_piece = k - TAIL_PIECES; save.wardrobe.cat_tail = true;
  persist(); updateHud(); sfx(1300, .3, 'triangle'); toast('🐈 고양이 꼬리 장식이 완성됐어요! 옷장에 넣어 두었어요');
  say(id, n.name, '……완성. 고양이 꼬리 장식이에요. 세 고양이의 마음이 하나의 꼬리로 이어졌어요. 신비롭죠?', [
    { label: '🐈 바로 달기', fn: () => { if (save.equipped.tail !== 'cat_tail') toggleWear('cat_tail'); back(); } },
    { label: '나중에', fn: back, cls: 'next' },
  ]);
}
function giveStoneCandy() {
  const id = dlg.npcId, n = NPCS[id];
  if (n.pet || count('stone_candy') < 1) return menu(false);
  if (save.holding[id]) return say(id, n.name, '(이미 받은 돌사탕을 손에 꼭 쥐고 있어요. 하나면 충분해 보여요.)', null, () => menu(false));
  if (giftLeft(id) <= 0) return say(id, n.name, '🍭 마음은 정말 고마워. 그런데 오늘은 이미 충분히 받았어. 아껴 뒀다가 내일 줘!', null, () => menu(false));
  save.inventory.stone_candy = count('stone_candy') - 1;
  if (!count('stone_candy')) { delete save.wardrobe.stone_candy; if (save.equipped.hand === 'stone_candy') delete save.equipped.hand; }   // 마지막 하나를 주면 루리 손에서도 사라짐
  const g = save.gifts[id]; save.gifts[id] = g && g.d === today() ? { d: g.d, n: g.n + 1 } : { d: today(), n: 1 };
  save.holding[id] = true;
  const lv = addAffection(id, STONE_CANDY_GIFT); persist(); updateHud(); gainText(STONE_CANDY_GIFT); sfx(1000, .2, 'triangle');
  say(id, n.name, `🍭 ${STONE_CANDY_REACT[id] || n.love}`, null, () => lv ? levelUp(id, lv, () => menu(false)) : menu(false));
}
function candyMenu() {
  const id = dlg.npcId, n = NPCS[id];
  say(id, n.name, `솜사탕(${count('candy')}개)에 과일을 섞으면 그 과일 맛이 나는 솜사탕이 돼요.`, [
    ...FRUIT_ORDER.map(f => ({ label: `${FRUITS[f].icon} ${FRUITS[f].name}맛 만들기 (🍥${count('candy')} + ${FRUITS[f].icon}${count(f)})`, fn: () => craftCandy(f) })),
    { label: '뒤로', fn: () => workbench(), cls: 'next' },
  ]);
}
function extractMenu() {
  const id = dlg.npcId, n = NPCS[id];
  say(id, n.name, '과일 하나에서 즙 하나. 과일 속에 숨은 본질을 꺼내는 거예요.', [
    ...FRUIT_ORDER.map(f => ({ label: `${FRUITS[f].icon} ${FRUITS[f].name}즙 짜기 (${FRUITS[f].icon}${count(f)} → 💧${count('ext_' + f)})`, fn: () => craftExtract(f) })),
    { label: '뒤로', fn: () => workbench(), cls: 'next' },
  ]);
}
function craftExtract(f) {
  const id = dlg.npcId, n = NPCS[id], k = 'ext_' + f, back = () => extractMenu();
  if (count(f) < 1) return say(id, n.name, `${FRUITS[f].name}가 없네요. 나무에서 따 오거나 촌장님 상점에서 사 오세요.`, null, back);
  if (count(k) >= FRUIT_MAX) return say(id, n.name, '이 즙은 더 들 수 없을 만큼 많은데요…', null, back);
  save.inventory[f] = count(f) - 1; save.inventory[k] = count(k) + 1;
  persist(); updateHud(); sfx(900, .2, 'triangle'); toast(`${EXTRACTS[k].icon} ${EXTRACTS[k].name} +1`);
  say(id, n.name, `……한 방울도 흘리지 않았어요. ${EXTRACTS[k].name}이에요. 즙 두 개를 섞으면 주스가 된답니다.`, null, back);
}
// 첫 번째 즙 → 두 번째 즙 순서로 고름 (같은 즙 2개도 가능). 고르는 동안에는 소모하지 않음
function juiceMenu(first) {
  const id = dlg.npcId, n = NPCS[id], left = f => count('ext_' + f) - (f === first ? 1 : 0);
  const have = FRUIT_ORDER.filter(f => left(f) > 0), total = FRUIT_ORDER.reduce((s, f) => s + count('ext_' + f), 0);
  if (total < 2) return say(id, n.name, `과일즙이 두 개는 있어야 해요. 지금은 ${total}개뿐이네요. 먼저 과일로 즙을 짜 볼까요?`, null, () => workbench());
  say(id, n.name, first ? `${FRUITS[first].name}즙이라… 좋아요. 여기에 무엇을 섞을까요?` : '과일즙 두 개를 조합하는 거예요. 첫 번째 즙을 골라 주세요.', [
    ...have.map(f => ({ label: `💧${FRUITS[f].icon} ${FRUITS[f].name}즙 (${left(f)})`, fn: () => first ? craftJuice(first, f) : juiceMenu(f) })),
    { label: '뒤로', fn: () => first ? juiceMenu() : workbench(), cls: 'next' },
  ]);
}
function craftJuice(a, b) {
  const id = dlg.npcId, n = NPCS[id], k = juiceKey(a, b);
  if (count(k) >= FRUIT_MAX) return say(id, n.name, '이 주스는 더 들 수 없을 만큼 많은데요…', null, () => workbench());
  // 재료 소모와 주스 완성은 퍼즐 전에 확정·저장 (새로고침으로 퍼즐을 다시 시도하는 것 방지). 퍼즐은 과일즙을 돌려받는 보너스
  for (const f of [a, b]) save.inventory['ext_' + f] = count('ext_' + f) - 1;
  save.inventory[k] = count(k) + 1;
  persist(); updateHud(); openPuzzle(a, b);
}
// ---------- 두뇌 퍼즐 (주스 제작 보너스) ----------
let pz = null;
const puzzleOpen = () => !!pz;
const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const shuffled = arr => { const r = [...arr]; for (let i = r.length - 1; i > 0; i--) { const j = rnd(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const numOpts = ans => { const s = new Set([ans]); while (s.size < 4) { const v = ans + rnd(1, 4) * (Math.random() < .5 ? -1 : 1); if (v > 0) s.add(v); } return shuffled([...s]); };
const PUZZLES = {
  calc() {          // 과일마다 숨은 숫자를 찾아 계산
    const [x, y] = shuffled(FRUIT_ORDER).map(f => FRUITS[f].icon), a = rnd(2, 9), b = rnd(1, 9), ans = a + b * 2;
    return { ask: '과일에 숨은 숫자를 찾아 계산해 보세요.', q: `${x} + ${x} = ${a * 2}\n${x} + ${y} = ${a + b}\n${x} + ${y} + ${y} = ?`, ans, opts: numOpts(ans) };
  },
  seq() {           // 숫자 규칙
    const s = rnd(1, 6), d = rnd(2, 6), v = [s], t = rnd(0, 2);
    for (let i = 1; i < 6; i++) v.push(t === 0 ? v[i - 1] + d : t === 1 ? v[i - 1] + i : i % 2 ? v[i - 1] + d + 1 : v[i - 1] - 1);
    return { ask: '규칙을 찾아 다음에 올 숫자를 골라 보세요.', q: v.slice(0, 5).join(', ') + ', ?', ans: v[5], opts: numOpts(v[5]) };
  },
  pattern() {       // 과일 순서 반복
    const ic = FRUIT_ORDER.map(f => FRUITS[f].icon), [a, b, c, d] = shuffled(ic), p = [[a, b, c], [a, a, b], [a, b, b, c], [a, b, c, d]][rnd(0, 3)], len = p.length * 2 + rnd(0, p.length - 1);
    return { ask: '순서를 잘 보고 다음에 올 과일을 골라 보세요.', q: Array.from({ length: len }, (_, i) => p[i % p.length]).join(' ') + ' ❓', ans: p[len % p.length], opts: shuffled(ic) };
  },
  count() {         // 개수 세기
    const [t, ...o] = shuffled(FRUIT_ORDER).map(f => FRUITS[f].icon), ans = rnd(5, 9), all = shuffled([...Array(ans).fill(t), ...Array.from({ length: 24 - ans }, () => o[rnd(0, 2)])]);
    return { ask: `${t}는 모두 몇 개일까요?`, q: [0, 8, 16].map(i => all.slice(i, i + 8).join(' ')).join('\n'), ans, opts: numOpts(ans) };
  },
};
function openPuzzle(a, b) {
  pz = { a, b, phase: 'ready', timer: 0, end: 0, won: false, back: null };
  $('dialog').classList.add('hidden'); $('puzzle').classList.remove('hidden');
  $('pz-say').textContent = `주스가 섞이는 동안 퍼즐 하나 어때요? ${PUZZLE_SEC}초 안에 맞히면 과일즙 하나를 돌려드릴게요.`;
  $('pz-q').textContent = '🧃'; $('pz-opts').innerHTML = ''; $('pz-bar').className = ''; $('pz-bar').firstElementChild.style.width = '100%';
  $('pz-go').textContent = '시작'; $('pz-go').classList.remove('hidden'); $('pz-skip').classList.remove('hidden');
}
function puzzleGo() {         // 시작 버튼 / 결과 확인 버튼
  if (!pz) return;
  if (pz.phase === 'result') return closePuzzle();
  if (pz.phase !== 'ready') return;
  const kinds = Object.keys(PUZZLES); Object.assign(pz, PUZZLES[kinds[rnd(0, kinds.length - 1)]](), { phase: 'play', end: performance.now() + PUZZLE_SEC * 1000 });
  $('pz-say').textContent = pz.ask; $('pz-q').textContent = pz.q; $('pz-go').classList.add('hidden'); $('pz-skip').classList.add('hidden');
  $('pz-opts').innerHTML = pz.opts.map((o, i) => `<button data-i="${i}"><small>${i + 1}</small>${o}</button>`).join('');
  pz.timer = setInterval(() => {
    const left = Math.max(0, pz.end - performance.now()) / 1000;
    $('pz-bar').firstElementChild.style.width = `${left / PUZZLE_SEC * 100}%`; $('pz-bar').classList.toggle('low', left < 5);
    if (left <= 0) puzzleAnswer(-1);
  }, 100);
}
function puzzleAnswer(i) {    // i = -1: 시간 초과
  if (!pz || pz.phase !== 'play' || i >= pz.opts.length) return;
  if (performance.now() >= pz.end) i = -1;      // 탭이 멈춰 있던 동안 시간이 지난 경우도 시간 초과
  clearInterval(pz.timer); pz.phase = 'result'; pz.won = i >= 0 && pz.opts[i] === pz.ans;
  [...$('pz-opts').children].forEach((el, k) => { el.disabled = true; if (pz.opts[k] === pz.ans) el.classList.add('right'); else if (k === i) el.classList.add('wrong'); });
  if (pz.won) {
    pz.back = Math.random() < .5 ? pz.a : pz.b; const k = 'ext_' + pz.back;
    save.inventory[k] = Math.min(FRUIT_MAX, count(k) + 1); persist(); updateHud(); sfx(1200, .25, 'triangle');
    $('pz-say').textContent = `정답이에요! ${EXTRACTS[k].icon} ${EXTRACTS[k].name} 1개를 돌려받았어요.`;
  } else { sfx(260, .25, 'sawtooth'); $('pz-say').textContent = `${i < 0 ? '시간이 다 됐어요…' : '아쉬워요…'} 정답은 ${pz.ans}! 그래도 주스는 완성됐어요.`; }
  $('pz-go').textContent = '확인'; $('pz-go').classList.remove('hidden');
}
function closePuzzle() {      // 풀이 중에는 닫을 수 없음
  if (!pz || pz.phase === 'play') return;
  const { a, b, won, phase } = pz, id = dlg.npcId, n = NPCS[id], j = JUICES[juiceKey(a, b)];
  pz = null; $('puzzle').classList.add('hidden'); $('dialog').classList.remove('hidden');
  sfx(1200, .25, 'triangle'); toast(`${j.icon} ${j.name}가 완성됐어요!`);
  const done = a === b ? `……완성. 진한 ${j.name}예요. 같은 것끼리 만나도 새로운 게 태어나죠.` : `……완성. ${j.name}예요. 두 본질이 하나가 됐어요. 신비롭죠?`;
  say(id, n.name, (won ? '훌륭해요, 수수께끼를 푸는 눈빛이 반짝였어요.\n' : phase === 'result' ? '괜찮아요. 풀리지 않는 수수께끼도 아름답거든요.\n' : '') + done, null, () => workbench());
}
$('pz-go').onclick = puzzleGo; $('pz-skip').onclick = closePuzzle;
$('pz-opts').addEventListener('click', e => { const x = e.target.closest('[data-i]'); if (x) puzzleAnswer(+x.dataset.i); });
function craftCandy(f) {
  const id = dlg.npcId, n = NPCS[id], k = 'candy_' + f, back = () => candyMenu();
  if (count('candy') < 1) return say(id, n.name, '솜사탕이 없네요. 촌장님 상점에서 사 오세요.', null, back);
  if (count(f) < 1) return say(id, n.name, `${FRUITS[f].name}가 없네요. 나무에서 따 오거나 촌장님 상점에서 사 오세요.`, null, back);
  if (count(k) >= FRUIT_MAX) return say(id, n.name, '이 맛은 더 들 수 없을 만큼 많은데요…', null, back);
  save.inventory.candy = count('candy') - 1; save.inventory[f] = count(f) - 1; save.inventory[k] = count(k) + 1;
  persist(); sfx(1200, .25, 'triangle'); toast(`${CANDIES[k].icon} ${CANDIES[k].name}이(가) 완성됐어요!`);
  say(id, n.name, `……완성. ${CANDIES[k].name}이에요. 어때요, 연금술 같죠?`, null, back);
}
function topic() {
  const id = dlg.npcId, n = NPCS[id];
  const pool = TOPICS.filter(t => t.id !== dlg.last), t = pool[Math.floor(Math.random() * pool.length)];
  dlg.last = t.id; gainText(0);
  say('ruri', '루리', t.ask, t.choices.map(c => ({ label: c.text, fn: () => react(t, c) })));
}
// 대화로 오르는 호감도: 마음에 드는 선택이면 +GAIN_LOVE, 아니면 +GAIN_OK. 이야기하기와 들어주기가 하루 한도(DAILY_GAIN_LIMIT)를 함께 씀
function talkGain(loved) {
  const id = dlg.npcId; let gain = 0, lv = 0;
  if (dailyLeft(id) > 0) { gain = loved ? GAIN_LOVE : GAIN_OK; useDaily(id); lv = addAffection(id, gain); }
  return { gain, lv, tail: gain ? '' : '\n(오늘은 호감도가 더 오르지 않아요. 내일 또 와 주세요!)' };
}
function react(t, c) {
  if (t.id === 'story') return tellStory(c.tag);
  const id = dlg.npcId, n = NPCS[id], loved = n.likes[t.id] === c.tag, { gain, lv, tail } = talkGain(loved);
  gainText(gain); sfx(loved ? 880 : 660, .15, 'triangle');
  say(id, n.name, (loved ? n.love : n.ok) + tail, null, () => lv ? levelUp(id, lv, () => menu(false)) : menu(false));
}
// 루리가 자기 이야기를 들려줌: 루리의 일화(2줄) → NPC 고유 반응 (좋아하는 이야기 종류면 호감도 +GAIN_LOVE, 아니면 +GAIN_OK, 하루 한도 공유)
function tellStory(tag) {
  const id = dlg.npcId, n = NPCS[id], pool = RURI_STORIES[tag], loved = n.likes.story === tag;
  const idx = (save.told[tag] || 0) % pool.length; save.told[tag] = (save.told[tag] || 0) + 1;
  const lines = pool[idx], react = ((STORY_SPECIAL[id] || {})[`${tag}:${idx}`]) || (STORY_REACT[id] || {})[tag] || (loved ? n.love : n.ok);
  const { gain, lv, tail } = talkGain(loved);
  persist(); gainText(0);
  say('ruri', '루리', lines[0], null, () => say('ruri', '루리', lines[1], null, () => {
    gainText(gain); sfx(loved ? 880 : 660, .15, 'triangle');
    say(id, n.name, react + tail, null, () => lv ? levelUp(id, lv, () => menu(false)) : menu(false));
  }));
}
// 이야기 들어주기: NPC의 이야기(listen.js) → 루리의 반응 고르기 → 어울리는 반응이면 전용 대답
const listenPool = id => (LISTEN_STORIES[id] || []).map((s, i) => ({ ...s, i, n: (save.heard[id] || [])[i] || 0 })).filter(s => affectionLevel(save.affection[id] || 0) >= s.lv);   // n: 마지막으로 들은 순번 (0 = 아직 안 들음)
function listen() {
  const id = dlg.npcId, n = NPCS[id], pool = listenPool(id), s = pool.reduce((a, b) => b.n < a.n ? b : a), back = () => menu(false);      // 안 들은 이야기 → 들은 지 가장 오래된 이야기 순
  if (s.n && pool.length < LISTEN_STORIES[id].length) toast('💭 더 친해지면 새로운 이야기를 들을 수 있을 것 같아요', 3500);
  const answer = key => {
    const best = key === s.best, more = !best && s.best === 'ask';      // more: 결말이 남은 이야기는 물어보지 않아도 이어서 들려줌
    const finish = () => {
      const { gain, lv, tail } = talkGain(best), h = save.heard[id] || (save.heard[id] = []);
      h[s.i] = Math.max(0, ...Array.from(h, v => v || 0)) + 1; persist(); renderPanel();
      gainText(gain); sfx(best ? 880 : 660, .15, 'triangle');
      say(id, n.name, (best || more ? s.love : pickOf(LISTEN_OK[id])) + tail, null, () => lv ? levelUp(id, lv, back) : back());
    };
    say('ruri', '루리', best ? s.reply : pickOf(LISTEN_REPLIES[key].lines), null, more ? () => say(id, n.name, LISTEN_MORE[id], null, finish) : finish);
  };
  const replies = Object.keys(LISTEN_REPLIES).map(key => ({ label: LISTEN_REPLIES[key].label, fn: () => answer(key) }));
  const step = k => k < s.lines.length - 1 ? say(id, n.name, s.lines[k], null, () => step(k + 1)) : say(id, n.name, s.lines[k], replies);
  gainText(0); say('ruri', '루리', pickOf(LISTEN_ASK), null, () => step(0));
}
function levelUp(id, lv, done) {
  const n = NPCS[id]; sfx(1200, .3, 'triangle');
  toast(`💖 ${n.name}와(과)의 관계가 '${LEVEL_NAMES[lv]}'이(가) 되었어요!`);
  const ev = n.pet ? null : NPC_EVENTS.find(e => e.level === lv);
  if (!ev || save.events[`${id}:${ev.id}`]) return done();
  save.events[`${id}:${ev.id}`] = true; persist();
  const lines = ev.lines(n.name), step = k => k >= lines.length ? done() : say(id, n.name, lines[k], null, () => step(k + 1));
  step(0);
}

// ---------- 낙화의 쓰리 카드 몬테 ----------
let monte = null;
const monteOpen = () => !$('monte').classList.contains('hidden');
const monteLeft = () => { const m = save.monte; return m && m.d === today() ? Math.max(0, MONTE_DAILY_REWARDS - m.n) : MONTE_DAILY_REWARDS; };
function monteSay(t) { $('monte-say').textContent = t; }
function monteLayout() { monte.pos.forEach((slot, i) => { monte.els[i].style.left = `${4 + slot * 32}%`; }); }
function monteToday() { $('monte-today').textContent = `오늘 받을 수 있는 별 코인: ${monteLeft()}/${MONTE_DAILY_REWARDS}번 남음 (게임은 계속 할 수 있어요)`; }
function openMonte() {
  const box = $('monte-cards'); box.innerHTML = '';
  monte = { pos: [0, 1, 2], win: 0, phase: 'ready', timers: [], streak: monte ? monte.streak : 0, els: [] };
  for (let i = 0; i < 3; i++) {
    const d = document.createElement('div'); d.className = 'mcard'; d.innerHTML = '<div class="mback">🃏</div><div class="mfront"></div>';
    d.onclick = () => montePick(monte.pos[i]); box.appendChild(d); monte.els.push(d);
  }
  monteLayout(); monteToday(); monteSay('「시작」을 누르면 별 카드를 보여 드리고 섞을게요.');
  $('monte-go').disabled = false; $('monte-go').textContent = '카드 섞기 시작'; $('monte').classList.remove('hidden');
}
function closeMonte() {
  if (monte) monte.timers.forEach(clearTimeout); monte = null; $('monte').classList.add('hidden');
  if (dlg) menu(false);
}
function monteStart() {
  const m = monte; if (!m || (m.phase !== 'ready' && m.phase !== 'result')) return;
  m.els.forEach(e => e.classList.remove('up', 'win')); m.pos = [0, 1, 2]; monteLayout();
  m.win = Math.floor(Math.random() * 3); m.els.forEach((e, i) => { e.querySelector('.mfront').textContent = i === m.win ? '⭐' : '💨'; });
  m.phase = 'show'; $('monte-go').disabled = true; monteSay('별 카드를 잘 보세요…');
  const at = (ms, fn) => m.timers.push(setTimeout(fn, ms));
  at(300, () => m.els[m.win].classList.add('up'));
  at(1700, () => { m.els[m.win].classList.remove('up'); monteSay('섞습니다!'); });
  const swaps = 8 + Math.min(m.streak, 6), step = Math.max(230, 440 - m.streak * 28);
  for (let k = 0; k < swaps; k++) at(2300 + k * step, () => {
    const a = Math.floor(Math.random() * 3); let b = Math.floor(Math.random() * 3); if (b === a) b = (a + 1) % 3;
    const ia = m.pos.indexOf(a), ib = m.pos.indexOf(b); m.pos[ia] = b; m.pos[ib] = a; monteLayout(); sfx(500 + k * 20, .05, 'triangle');
  });
  at(2300 + swaps * step + 300, () => { m.phase = 'pick'; monteSay('별 카드는 어디에 있을까요? 카드를 골라 주세요. (1·2·3 키도 돼요)'); });
}
function montePick(slot) {
  const m = monte; if (!m || m.phase !== 'pick') return;
  const i = m.pos.indexOf(slot), n = NPCS.nakhwa.monte, ok = i === m.win; m.phase = 'result';
  m.els.forEach((e, k) => e.classList.add('up')); m.els[m.win].classList.add('win');
  if (ok) {
    m.streak++; let d = save.monte; if (!d || d.d !== today()) d = { d: today(), n: 0 };
    if (d.n < MONTE_DAILY_REWARDS) { d.n++; save.coins += MONTE_REWARD; save.monte = d; persist(); updateHud(); sfx(1100, .2, 'triangle'); monteSay(`${n.win} 별 코인 +${MONTE_REWARD}! 🪙`); }
    else { save.monte = d; persist(); sfx(900, .15, 'triangle'); monteSay(n.winLimit); }
  } else { m.streak = 0; sfx(260, .25, 'sawtooth'); monteSay(n.lose); }
  monteToday(); $('monte-go').disabled = false; $('monte-go').textContent = '한 번 더!';
}
$('monte-go').onclick = monteStart; $('monte-close').onclick = closeMonte;

// ---------- 팡파레 콘서트 ----------
let concert = null;          // { phase: 'wait'|'show', t, swing, combo, best, good, waves, pops, sparks }
const isConcertDay = () => cal.day === CONCERT_DAY;
const isFreeConcert = () => CONCERT_FREE_MONTHS.includes(cal.month);
const dayKey = () => Math.floor(save.gt / 1440);
const hasStick = () => !!save.wardrobe.light_stick;
function nextConcertText() {
  const mi = cal.day < CONCERT_DAY ? cal.mi : (cal.mi + 1) % 12, m = MONTHS[mi][0];
  return `${m}월 ${CONCERT_DAY}일 오후 6시` + (CONCERT_FREE_MONTHS.includes(m) ? ' (이 달은 야미가 무료 티켓을 나눠 준대요!)' : ` (입장료 ${CONCERT_PRICE} 코인)`);
}
// 블루의 '콘서트' 메뉴 — 입장 접수
function concertDesk() {
  const id = dlg.npcId, n = NPCS[id], back = () => menu(false), k = dayKey();
  const talk = (t, ch) => say(id, n.name, t, ch, back);
  if (!isConcertDay()) return talk(`다음 「팡파레」 콘서트는 ${nextConcertText()}. 매달 12일에 열려요! 입장은 오후 5시부터 6시까지예요.`);
  if (save.concertsSeen[k]) return talk('오늘 공연 와 줘서 고마워! 다음 콘서트도 기대해 줘!');
  if (cal.minute < CONCERT_OPEN) return talk('오늘이 바로 콘서트 날이야! 입장은 오후 5시부터니까 조금만 기다려 줘!');
  if (cal.minute >= CONCERT_START) return talk('아… 공연은 이미 시작해서 입장할 수 없어. 다음 달에 꼭 보러 와 줘!');
  const enter = () => say(id, n.name, '어서 와! 무대 앞으로 안내해 줄게. 응원봉이 있으면 같이 흔들어 줘!', null, () => enterConcert());
  if (save.tickets[k]) return say(id, n.name, '티켓 확인했어! 입장해도 돼.', null, enter);
  if (isFreeConcert()) return talk('이번 달 콘서트는 무료 티켓이 필요해. 오늘 비 내리는 마을의 야미가 티켓을 나눠 주고 있어!');
  say(id, n.name, `입장료는 별 코인 ${CONCERT_PRICE}개야. 들어갈래?`, [
    { label: `🪙 ${CONCERT_PRICE} 내고 입장`, fn: () => { if (save.coins < CONCERT_PRICE) return talk('앗, 별 코인이 모자라네… 모아서 다시 와 줘!'); save.coins -= CONCERT_PRICE; persist(); updateHud(); enter(); } },
    { label: '다음에', fn: back, cls: 'next' },
  ]);
}
// 야미의 '콘서트 티켓' 메뉴 — 무료 티켓(7·8·12·1월 12일)
function yamiTicket() {
  const id = dlg.npcId, n = NPCS[id], back = () => menu(false), k = dayKey();
  if (save.tickets[k]) return say(id, n.name, '티켓은 이미 줬잖아! 잃어버리지 말고 5시부터 6시 사이에 축제 마을 블루한테 보여 주면 돼!', null, back);
  save.tickets[k] = true; persist(); sfx(1100, .15, 'triangle'); toast('🎫 팡파레 콘서트 무료 티켓을 받았어요!');
  say(id, n.name, '루리다! 오늘 「팡파레」 콘서트 날인 거 알지?! 내가 티켓 얻어 왔어, 너도 가야지! 5시부터 6시 사이에 축제 마을의 블루한테 보여 주면 돼!', null, () =>
    say('ruri', '루리', '와, 고마워 야미! 꼭 갈게!', null, back));
}
function enterConcert() {
  if (hs) endHide();
  closeDialog();
  startFade(() => {
    $('narration').classList.add('hidden');
    document.body.classList.add('concerting'); $('interact-hint').classList.add('hidden');
    concert = { phase: 'wait', t: 0, swing: 0, swingT: 0, combo: 0, best: 0, good: 0, waves: 0, pops: [], sparks: [] };
    sfx(300, .4, 'sine');
  });
}
function concertWave() {
  const c = concert; if (!c) return;
  if (c.phase === 'wait') { save.gt = Math.max(save.gt, dayKey() * 1440 + CONCERT_START); return startShow(); }
  if (!hasStick()) { if (!c.noStickMsg || time - c.noStickMsg > 3) { c.noStickMsg = time; c.pops.push({ txt: '응원봉이 있으면 흔들 수 있어요!', x: 0.5, y: 0.7, life: 2, col: '#ffe9ff' }); } return; }
  const beat = 60 / CONCERT_BPM, ph = c.t % beat, d = Math.min(ph, beat - ph), good = d < 0.15;
  c.swing = 1; c.swingT = 0; c.waves++;
  if (good) { c.good++; c.combo++; c.best = Math.max(c.best, c.combo); } else c.combo = 0;
  c.pops.push({ txt: good ? (c.combo >= 5 ? `PERFECT x${c.combo}` : 'GOOD!') : 'OK', x: 0.5 + (Math.random() - .5) * .2, y: 0.74, life: 0.9, col: good ? '#ffe36b' : '#ffffff' });
  for (let i = 0; i < (good ? 8 : 3); i++) c.sparks.push({ x: 0.5 + 0.1, y: 0.8, vx: (Math.random() - .3) * .25, vy: -Math.random() * .3 - .1, life: 1, col: Math.random() < .5 ? '#3a8dff' : '#b47cff' });
  sfx(good ? 880 : 520, .07, 'triangle');
}
function startShow() { concert.phase = 'show'; concert.t = 0; concert.swing = 0; sfx(700, .5, 'sawtooth'); }
const concertTotal = () => CONCERT_SONGS.length * CONCERT_SONG_SEC;
function updateConcert(dt) {
  const c = concert; c.swing = Math.max(0, c.swing - dt * 1.6); c.swingT += dt;
  c.pops.forEach(p => { p.life -= dt; p.y -= dt * .08; }); c.pops = c.pops.filter(p => p.life > 0);
  c.sparks.forEach(s => { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += .25 * dt; }); c.sparks = c.sparks.filter(s => s.life > 0);
  if (c.phase === 'end') return;
  if (c.phase === 'wait') { advanceTime(dt); if (save.gt >= dayKey() * 1440 + CONCERT_START) startShow(); return; }
  c.t += dt;
  if (c.t >= concertTotal()) finishConcert();
}
function leaveConcert(done) { startFade(() => { concert = null; document.body.classList.remove('concerting'); updateHud(); updateClock(); done && done(); }); }
function finishConcert() {
  const c = concert, k = dayKey(); concert.phase = 'end'; concert.t = concertTotal();
  save.concertsSeen[k] = true; save.gt = k * 1440 + 19 * 60 + 30; persist();
  const great = c.good >= 15, lvB = addAffection('blue', great ? 10 : 5), lvP = addAffection('purple', great ? 10 : 5);
  leaveConcert(() => {
    dlg = { npcId: 'blue', last: null }; $('dialog').classList.remove('hidden'); $('interact-hint').classList.add('hidden');
    const stick = hasStick(), end = () => closeDialog();
    const L = [
      ['blue', '블루', great ? '루리, 응원봉 타이밍 완벽했어! 객석에서 제일 반짝이는 별이 너였다니까!' : stick ? '응원봉 흔들어 줘서 고마워! 무대에서 다 보였어!' : '와 줘서 고마워! 다음엔 응원봉을 들고 같이 흔들어 보자!'],
      ['purple', '퍼플', great ? `오늘 ${c.best}번 연속으로 맞춰 주셨죠? 정말 힘이 났어요. 고마워요, 루리.` : '와 주셔서 감사해요. 여러분 덕분에 오늘 무대가 정말 즐거웠어요.'],
    ];
    const step = k => {
      if (k >= L.length) return end();
      const nid = L[k][0], lv = k === 0 ? lvB : lvP; dlg.npcId = nid;
      say(nid, L[k][1], L[k][2], null, () => lv ? levelUp(nid, lv, () => step(k + 1)) : step(k + 1));
    };
    toast(`🎤 콘서트 종료! 응원봉 GOOD ${c.good}회 · 최고 콤보 ${c.best}`); gainText(great ? 10 : 5); step(0);
  });
}
function drawConcert() {
  const c = concert, z = canvas.dpr, W = canvas.width / z, H = canvas.height / z, show = c.phase !== 'wait', beat = 60 / CONCERT_BPM;
  ctx.save(); ctx.scale(z, z);
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#120a2a'); bg.addColorStop(1, '#3a1458'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // 조명
  if (show) for (let i = 0; i < 6; i++) {
    const a = Math.sin(time * .9 + i * 1.3) * .5, x0 = W * (i + .5) / 6; ctx.fillStyle = i % 2 ? 'rgba(90,150,255,.13)' : 'rgba(190,120,255,.13)';
    ctx.beginPath(); ctx.moveTo(x0 - 6, 0); ctx.lineTo(x0 + 6, 0); ctx.lineTo(x0 + Math.tan(a) * H * .6 + 80, H * .62); ctx.lineTo(x0 + Math.tan(a) * H * .6 - 80, H * .62); ctx.closePath(); ctx.fill();
  }
  // 무대
  const sy = H * .5; ctx.fillStyle = '#2b1d4d'; ctx.fillRect(W * .15, H * .14, W * .7, sy - H * .14); ctx.fillStyle = '#4a3480'; ctx.fillRect(W * .13, sy - 6, W * .74, 14);
  if (show) {
    ctx.fillStyle = `rgba(255,255,255,${.05 + .07 * Math.max(0, Math.cos((c.t % beat) / beat * 6.283))})`; ctx.fillRect(W * .15, H * .14, W * .7, sy - H * .14);
    const s = SPRITE / 48 * 2.1, bob = Math.abs(Math.sin(c.t * Math.PI / beat)) * 12;
    [['blue', .38], ['purple', .62]].forEach(([id, fx]) => { ctx.save(); ctx.translate(W * fx, sy + 4); ctx.scale(s * .75, s * .75); drawChar(id, 0, 0, id === 'purple', bob, '', '#fff'); ctx.restore(); });
  } else { ctx.fillStyle = '#8a1f3a'; ctx.fillRect(W * .15, H * .14, W * .35, sy - H * .14); ctx.fillRect(W * .5, H * .14, W * .35, sy - H * .14); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(W * .495, H * .14, 3, sy - H * .14); }
  // 객석
  for (let r = 0; r < 3; r++) for (let i = 0; i < 14; i++) {
    const x = W * ((i + .5 + (r % 2) * .5) / 14), y = H * (.62 + r * .09), sw = show ? Math.sin(c.t * Math.PI / beat * .5 + i * .7) * 7 : 0;
    ctx.fillStyle = `rgba(8,4,22,${.75 + r * .08})`; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); ctx.fillRect(x - 15, y + 8, 30, 20);
    if (show) { ctx.strokeStyle = (i + r) % 2 ? '#4aa0ff' : '#b47cff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 12, y + 14); ctx.lineTo(x + 12 + sw, y - 14); ctx.stroke(); }
  }
  // 루리
  const S = SPRITE * 1.9, rx = W / 2, fy = H * .97, dy = fy - S, swing = Math.sin(c.swingT * 14) * c.swing * .95 + Math.sin(time * 3) * .1, im = IMAGES.ruri, L = equippedLayers();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(rx, fy, 28, 8, 0, 0, 7); ctx.fill();
  if (im) {
    L.back.forEach(i => ctx.drawImage(i, rx - S / 2, dy, S, S)); ctx.drawImage(im, rx - S / 2, dy, S, S);
    OUTFIT_VIEWS.front.over.filter(sl => sl !== 'hand').map(sl => save.equipped[sl]).filter(Boolean).forEach(o => IMAGES['outfit_' + o] && ctx.drawImage(IMAGES['outfit_' + o], rx - S / 2, dy, S, S));
    const st = IMAGES.outfit_light_stick;
    if (hasStick() && st) { const px = rx - S / 2 + .718 * S, py = dy + .781 * S; ctx.save(); ctx.translate(px, py); ctx.rotate(swing); ctx.drawImage(st, -.718 * S, -.781 * S, S, S); ctx.restore(); }
  }
  // 박자 링 (이 링이 가장 작아질 때 흔들기)
  if (show && hasStick()) { const u = (c.t % beat) / beat; ctx.strokeStyle = `rgba(255,255,255,${.35 + .4 * u})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W * .72, H * .86, 14 + 34 * (1 - u), 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,230,120,.9)'; ctx.beginPath(); ctx.arc(W * .72, H * .86, 14, 0, 7); ctx.stroke(); }
  c.sparks.forEach(s => { ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.col; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, 4, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
  // 텍스트
  const F = n => `700 ${n}px "Noto Sans KR","Malgun Gothic",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const txt = (t, x, y, size, col) => { ctx.font = F(size); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,0,30,.8)'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
  const p2 = n => String(n).padStart(2, '0');
  if (!show) {
    txt('🎤 팡파레 콘서트', W / 2, H * .08, 26, '#fff');
    const left = Math.max(0, CONCERT_START - (cal.minute));
    txt(`개연까지 ${Math.floor(left / 60)}시간 ${left % 60}분 (게임 시간)`, W / 2, H * .31, 18, '#ffe9ff');
    txt('Space / 탭 : 개연 시간까지 기다리기   ·   Esc : 나가기', W / 2, H * .94 - S * .0, 14, '#ffffff');
  } else {
    const si = Math.min(CONCERT_SONGS.length - 1, Math.floor(c.t / CONCERT_SONG_SEC)), song = CONCERT_SONGS[si], li = Math.min(3, Math.floor((c.t % CONCERT_SONG_SEC) / 7));
    txt(`♪ ${song.title}  (${si + 1}/${CONCERT_SONGS.length})`, W / 2, H * .07, 22, '#fff');
    txt(song.lines[li], W / 2, H * .555, 24, '#fff7b0');
    txt(hasStick() ? 'Space / 탭 : 응원봉 흔들기 (링이 가장 작을 때!)' : '🎵 응원봉이 있으면 같이 흔들 수 있어요', W / 2, H * .595, 14, '#ffe9ff');
    if (c.combo > 1) txt(`${c.combo} COMBO`, W * .2, H * .8, 24, '#ffe36b');
    txt(`GOOD ${c.good}`, W * .88, H * .07, 16, '#ffe9ff');
  }
  c.pops.forEach(p => { ctx.globalAlpha = Math.min(1, p.life * 1.5); txt(p.txt, p.x * W, p.y * H, 22, p.col); }); ctx.globalAlpha = 1;
  ctx.restore();
}

// 업데이트로 마을 배치가 바뀐 뒤(문 이동 등), 자리가 맞지 않게 된 인공 바위와 바위 헤일로를 가방으로 돌려줌
function reconcilePlaced() {
  let rocks = 0, halos = 0; const key = o => o.x + ',' + o.y, gd = (m, o) => Math.min(...m.gates.map(g => Math.abs(g.x - o.x) + Math.abs(g.y - o.y)));
  for (const id of REGION_ORDER) {
    const list = save.placedRocks[id] || [], worn = save.rockHalos[id] || []; if (!list.length && !worn.length) continue;
    const m = buildRegion(id), own = new Set(list), ownStone = new Set(list.map(r => r.stone));
    const used = new Set([...m.stars, ...m.npcsAll, ...m.fruits, ...m.flowers, ...m.fishes, ...m.seats.filter(s => !own.has(s)), ...m.stones.filter(s => !ownStone.has(s))].map(key));
    const fits = (o, d) => m.reachSet.has(key(o)) && !used.has(key(o)) && gd(m, o) >= d;
    const keep = list.filter(r => fits(r, 3)), seats = new Set([...m.seats.filter(s => !own.has(s)), ...keep].map(key)), stay = worn.filter(k => seats.has(k));
    let changed = keep.length < list.length || stay.length < worn.length;
    for (const r of list) if (r.stone && (!keep.includes(r) || !fits(r.stone, 2))) { delete save.fruitReady[`${id}:s${key(r.stone)}`]; r.stone = null; changed = true; }
    if (!changed) continue;
    rocks += list.length - keep.length; halos += worn.length - stay.length;
    save.placedRocks[id] = keep; save.rockHalos[id] = stay; delete mapCache[id];
  }
  if (!rocks && !halos) return;
  save.inventory.rock = Math.min(FRUIT_MAX, count('rock') + rocks); save.inventory.halo = Math.min(FRUIT_MAX, count('halo') + halos); if (halos) save.wardrobe.halo = true;
  persist(); setTimeout(() => toast(`🧳 마을 모습이 바뀌어서 ${[rocks && `인공 바위 ${rocks}개`, halos && `헤일로 ${halos}개`].filter(Boolean).join(', ')}를 가방으로 돌려받았어요`), 2600);
}

// ---------- 시작 ----------
resize();
reconcilePlaced();
let startId = REGIONS[save.region] && isOpen(save.region) ? save.region : 'rain';
updateClock();
enterRegion(startId, null, true);
applyCompanions();
if (save.tut === 'new') showTutModal('welcome');
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__game = { listenPool, menu, pendingKeys, openKeyModal, useKey, pet, camera, startCat, pickFish, fishReady, craftTail, petHit, gateHold: () => gateHold, tutTarget, tutStep, showTutModal, putHalo, takeHalo, hideState: () => hs, hideSpot, startHide, featherInfo, featherPrice, buildRegion, placeRock, pickupRock, gatherStone, stoneReady, puzzle: () => pz, PUZZLES, openPuzzle, joinCompanion, leaveCompanion, followers: () => followers, applyCompanions, playPairScene, companions: () => save.companions, toggleGaze, gazeState: () => gaze, sitRock, standUp, gatherFlower, sitState: () => sit, monteState: () => monte, montePick, monteStart, openMonte, monteLeft, startConcert: () => enterConcert(), concertState: () => concert, concertWave, tickets: () => save.tickets, setDlg: () => { dlg = { npcId: 'blue', last: null }; }, openSlip, slipTo, calOf: () => cal, setGt: v => { save.gt = v; updateClock(); }, buyOutfit, toggleWear, openShop, sellFruit, buyThing, get coins() { return save.coins; }, gather, eatFruit, get nearFruit() { return nearFruit; }, buffOn, startTalk, get nearNpc() { return nearNpc; }, addAffection, get dlg() { return dlg; }, get save() { return save; }, get map() { return map; }, get player() { return player; }, totalStars, collectAll(id) { const m = buildRegion(id), before = totalStars(); save.collected[id] = m.stars.map((_, i) => i); persist(); updateHud(); announceMilestones(before, totalStars()); }, enterRegion, isOpen };
})();
