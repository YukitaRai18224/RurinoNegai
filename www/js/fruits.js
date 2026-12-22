// 과일 데이터. 채집 -> 인벤토리 -> 먹기(임시 버프) / NPC에게 선물(호감도).
const FRUITS = {
  apple:  { name: '사과',   icon: '🍎', buff: '이동 속도 증가' },
  banana: { name: '바나나', icon: '🍌', buff: '별 줍는 범위 증가' },
  orange: { name: '오렌지', icon: '🍊', buff: '대화/채집 거리 증가' },
  peach:  { name: '복숭아', icon: '🍑', buff: '가장 가까운 별 방향 표시' },
};
const FRUIT_ORDER = Object.keys(FRUITS);
const FRUIT_SPOTS = { rain: 14, cats: 9, festival: 9, ghost: 9, amusement: 9, sky: 9 };  // 마을별 과일 나무 수
const FRUIT_REGROW_SEC = 180;   // 딴 나무에 열매가 다시 열리는 시간(초, 실제 시간 기준)
const FRUIT_MAX = 99;           // 종류별 최대 보유 수
const BUFF_SEC = 60;            // 먹었을 때 효과 지속 시간(초)
const GIFT_DAILY_LIMIT = 2;     // NPC 한 명당 하루에 호감도가 오르는 선물 횟수
const GIFT_LOVE = 8, GIFT_OK = 3;

// NPC가 가장 좋아하는 과일 (선물하면 호감도 +GIFT_LOVE). 임시 설정 — 필요하면 여기서 수정
const FAVORITE_FRUIT = {
  chief: 'orange', yoru: 'apple', sora: 'peach', yami: 'banana', raika: 'apple', lisa: 'orange', queen: 'banana',
  neko: 'peach', blue: 'banana', purple: 'apple', oz: 'orange', serene: 'peach', mimi: 'banana', bada: 'orange', nakhwa: 'peach',
};
