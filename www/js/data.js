// 게임 데이터: 마을 정의와 해금 규칙. 별/문 위치는 마을 id를 시드로 고정 생성됩니다.
const TILE = 48;

// 별 개수 -> 보상
const CAT_UNLOCK_STARS = 5;           // 고양이들의 마을
const KEY_THRESHOLDS = [20, 40, 60];  // 열쇠 (축제/유령/놀이공원 중 선택)
const SKY_UNLOCK_STARS = 80;          // 하늘의 성
const KEY_TOWNS = ['festival', 'ghost', 'amusement'];

// gates: 문 위치(x,y 타일), dir: 문에서 나올 때 서는 방향
const REGIONS = {
  rain: {
    name: '비가 내리는 마을', icon: '☔', w: 80, h: 120, stars: 25,
    // 구역 4개(각 40x40). 중앙 광장 위에 북쪽 산, 아래쪽에 서남쪽 해변가·동남쪽 주거 지역. 구역 밖은 갈 수 없는 빈 공간.
    zones: [
      { id: 'plaza',       name: '중앙 광장',        x: 20, y: 40,  w: 40, h: 40, ground: ['#8d9fae', '#899bab'], path: '#b4c2cc', decor: ['🌳', '🏮', '🌷', '🪨'], density: 0.04, border: '🌲', stars: 5 },
      { id: 'mountain',    name: '북쪽 산',          x: 20, y: 0,   w: 40, h: 40, ground: ['#7c8f7a', '#778a75'], path: '#a3b39f', decor: ['⛰️', '🌲', '🪨', '🌲'], density: 0.17, border: '⛰️', stars: 7 },
      { id: 'residential', name: '동남쪽 주거 지역', x: 40, y: 80,  w: 40, h: 40, ground: ['#7fa08c', '#7a9b87'], path: '#a9c3b3', decor: ['🏠', '🏡', '🌷', '🌳'], density: 0.10, border: '🌳', stars: 6 },
      { id: 'beach',       name: '서남쪽 해변가',    x: 0,  y: 80,  w: 40, h: 40, ground: ['#d9c9a2', '#d4c49d'], path: '#ecdfbf', decor: ['🌴', '🐚', '⛱️', '🪨'], density: 0.06, border: '🌴', water: 9, stars: 7 },
    ],
    ambient: 'rain', start: [40, 60],
    gates: [
      { to: 'cats',      x: 22, y: 60,  dir: [1, 0] },    // 중앙 광장 서쪽
      { to: 'festival',  x: 57, y: 60,  dir: [-1, 0] },   // 중앙 광장 동쪽
      { to: 'ghost',     x: 22, y: 25,  dir: [1, 0] },    // 북쪽 산 서쪽
      { to: 'sky',       x: 40, y: 3,   dir: [0, 1] },    // 북쪽 산 꼭대기
      { to: 'amusement', x: 77, y: 100, dir: [-1, 0] },   // 주거 지역 동쪽 끝
    ],
  },
  cats: {
    name: '고양이들의 마을', icon: '🐱', w: 48, h: 32, stars: 15,
    ground: ['#e0bf8a', '#dbb985'], path: '#efd7ad', decor: ['🏡', '🌳', '📦', '🪴', '🐟'], density: 0.09,
    ambient: 'paws',
    gates: [{ to: 'rain', x: 45, y: 16, dir: [-1, 0] }],   // 비 마을 광장의 서쪽 문에서 오므로 동쪽(오른쪽) 끝에 도착
    npcSpots: { neko: [37, 18] },                            // NPC를 세울 자리(가장 가까운 빈 칸). 없으면 무작위
  },
  festival: {
    name: '축제가 열리는 마을', icon: '🏮', w: 48, h: 32, stars: 15,
    ground: ['#d89b6a', '#d39565'], path: '#ecc08f', decor: ['🏮', '🎪', '🎋', '🍡', '🎏'], density: 0.10,
    ambient: 'confetti',
    gates: [{ to: 'rain', x: 24, y: 29, dir: [0, -1] }],
  },
  ghost: {
    name: '유령이 사는 마을', icon: '👻', w: 48, h: 32, stars: 15,
    ground: ['#56507a', '#514b75'], path: '#7a73a3', decor: ['🪦', '🌲', '🕯️', '🏚️', '🦇'], density: 0.11,
    ambient: 'ghosts',
    gates: [{ to: 'rain', x: 24, y: 2, dir: [0, 1] }],
  },
  amusement: {
    name: '놀이공원이 있는 마을', icon: '🎡', w: 48, h: 32, stars: 15,
    ground: ['#86c276', '#7fbb70'], path: '#e8dcae', decor: ['🎡', '🎠', '🎪', '🎈', '🌳'], density: 0.09,
    ambient: 'balloons',
    gates: [{ to: 'rain', x: 45, y: 16, dir: [-1, 0] }],
  },
  sky: {
    name: '하늘의 성', icon: '🏰', w: 48, h: 32, stars: 15,
    ground: ['#cde9ff', '#c4e2fb'], path: '#ffffff', decor: ['☁️', '🏰', '⛲', '🪽', '🌈'], density: 0.09,
    ambient: 'sparkle',
    gates: [{ to: 'rain', x: 24, y: 2, dir: [0, 1] }],
  },
};
const REGION_ORDER = ['rain', 'cats', 'festival', 'ghost', 'amusement', 'sky'];

// 해금 조건 설명 (UI용)
function unlockText(id) {
  if (id === 'cats') return `별 ${CAT_UNLOCK_STARS}개`;
  if (id === 'sky') return `별 ${SKY_UNLOCK_STARS}개`;
  if (KEY_TOWNS.includes(id)) return `열쇠 (별 ${KEY_THRESHOLDS.join('/')}개)`;
  return '';
}

// 마을에 처음 들어갔을 때 한 번만 표시되는 안내문 (나레이션)
const REGION_INTRO = {
  cats: '과거의 흔적이 아직 그곳에 남아 있기에 쉽게 길을 밝힐 수 있었습니다',
};
