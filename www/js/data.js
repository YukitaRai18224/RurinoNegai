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
    name: '비가 내리는 마을', icon: '☔', w: 40, h: 28, stars: 25,
    ground: ['#6f8fa3', '#6a8a9e'], path: '#8aa6b6', decor: ['🌳', '🌲', '🏠', '🪨', '🌷'], density: 0.10,
    ambient: 'rain', start: [20, 14],
    gates: [
      { to: 'cats',      x: 3,  y: 13, dir: [1, 0] },
      { to: 'festival',  x: 12, y: 2,  dir: [0, 1] },
      { to: 'ghost',     x: 27, y: 2,  dir: [0, 1] },
      { to: 'amusement', x: 36, y: 13, dir: [-1, 0] },
      { to: 'sky',       x: 20, y: 25, dir: [0, -1] },
    ],
  },
  cats: {
    name: '고양이들의 마을', icon: '🐱', w: 32, h: 22, stars: 15,
    ground: ['#e0bf8a', '#dbb985'], path: '#efd7ad', decor: ['🏡', '🌳', '📦', '🪴', '🐟'], density: 0.09,
    ambient: 'paws',
    gates: [{ to: 'rain', x: 2, y: 11, dir: [1, 0] }],
  },
  festival: {
    name: '축제가 열리는 마을', icon: '🏮', w: 32, h: 22, stars: 15,
    ground: ['#d89b6a', '#d39565'], path: '#ecc08f', decor: ['🏮', '🎪', '🎋', '🍡', '🎏'], density: 0.10,
    ambient: 'confetti',
    gates: [{ to: 'rain', x: 16, y: 19, dir: [0, -1] }],
  },
  ghost: {
    name: '유령이 사는 마을', icon: '👻', w: 32, h: 22, stars: 15,
    ground: ['#56507a', '#514b75'], path: '#7a73a3', decor: ['🪦', '🌲', '🕯️', '🏚️', '🦇'], density: 0.11,
    ambient: 'ghosts',
    gates: [{ to: 'rain', x: 16, y: 2, dir: [0, 1] }],
  },
  amusement: {
    name: '놀이공원이 있는 마을', icon: '🎡', w: 32, h: 22, stars: 15,
    ground: ['#86c276', '#7fbb70'], path: '#e8dcae', decor: ['🎡', '🎠', '🎪', '🎈', '🌳'], density: 0.09,
    ambient: 'balloons',
    gates: [{ to: 'rain', x: 29, y: 11, dir: [-1, 0] }],
  },
  sky: {
    name: '하늘의 성', icon: '🏰', w: 32, h: 22, stars: 15,
    ground: ['#cde9ff', '#c4e2fb'], path: '#ffffff', decor: ['☁️', '🏰', '⛲', '🪽', '🌈'], density: 0.09,
    ambient: 'sparkle',
    gates: [{ to: 'rain', x: 16, y: 2, dir: [0, 1] }],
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
