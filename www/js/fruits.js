// 과일 데이터. 채집 -> 인벤토리 -> 먹기(임시 버프) / NPC에게 선물(호감도).
const FRUITS = {
  apple:  { name: '사과',   icon: '🍎', buff: '이동 속도 증가' },
  banana: { name: '바나나', icon: '🍌', buff: '별 줍는 범위 증가' },
  orange: { name: '오렌지', icon: '🍊', buff: '대화/채집 거리 증가' },
  peach:  { name: '복숭아', icon: '🍑', buff: '가장 가까운 별 방향 표시' },
};
const FRUIT_ORDER = Object.keys(FRUITS);
const FRUIT_SPOTS = { rain: 16, cats: 9, festival: 9, ghost: 9, amusement: 9, sky: 9 };  // 마을별 과일 나무 수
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

// ---- 별 코인 / 촌장의 상점 ----
const COIN_PER_STAR = 5;                                                    // 별 1개를 주울 때 얻는 별 코인
const SELL_PRICE = { apple: 8, banana: 8, orange: 10, peach: 12 };          // 촌장에게 과일을 팔 때 (개당)
const BUY_PRICE  = { apple: 16, banana: 16, orange: 20, peach: 24 };        // 촌장에게 과일을 살 때 (개당)
// 상점에서 파는 도구 (가방에서 '사용')
const ITEMS = {
  tea: { name: '따뜻한 차', icon: '☕', desc: '네 가지 과일 효과를 한꺼번에 (60초)', price: 60 },
  map: { name: '별 지도',   icon: '🗺️', desc: '가장 가까운 별 방향을 3분 동안 표시', price: 40 },
};
const ITEM_ORDER = Object.keys(ITEMS);
const MAP_SEC = 180;

// ---------- 솜사탕 (간식 · 선물 전용) ----------
// 기본 솜사탕은 촌장 상점에서 사고, 리사의 작업대에서 '솜사탕 + 과일'로 맛을 입힙니다.
// NPC: 기본 맛/비선호 과일 맛 CANDY_OK, 선호 과일 맛 CANDY_LOVE.  콩콩이: 맛에 상관없이 PET_CANDY_GAIN (과일은 PET_FRUIT_GAIN)
const CANDY_PRICE = 25, CANDY_LOVE = 12, CANDY_OK = 8, PET_CANDY_GAIN = 8, PET_FRUIT_GAIN = 5;
const CANDIES = { candy: { name: '솜사탕', icon: '🍥', flavor: null, desc: '폭신달콤한 솜사탕. 리사의 작업대에서 과일 맛을 입힐 수 있어요' } };
for (const f of FRUIT_ORDER) CANDIES['candy_' + f] = { name: `${FRUITS[f].name}맛 솜사탕`, icon: '🍥' + FRUITS[f].icon, flavor: f, desc: `${FRUITS[f].name} 향이 나는 솜사탕 (선물용)` };
const CANDY_ORDER = Object.keys(CANDIES);

// ---------- 콩콩이와 숨바꼭질 ----------
const HIDE_SEC = 60, HIDE_GAIN = 5, HIDE_DAILY = 2;   // 제한 시간(초), 찾았을 때 호감도, 게임 속 하루에 호감도가 오르는 횟수 (놀이 자체는 무제한)
const HIDE_MIN = 10, HIDE_MAX = 26;                    // 숨는 곳까지 걸어가는 거리(칸)

// ---------- 낙화의 쓰리 카드 몬테 ----------
const MONTE_REWARD = 5, MONTE_DAILY_REWARDS = 2;   // 정답 보상(별 코인)과 게임 속 하루 보상 횟수 (게임 자체는 무제한)

// ---------- 길거리 꽃 채집 / 바위에 앉기 ----------
// 꽃은 계절마다 종류가 달라지고(채집 시점의 계절), 팔거나(상점) 선물할 수 있어요. 한 번 딴 자리는 게임 시간으로 다시 자랍니다.
const FLOWERS = { spring: { name: '벚꽃', icon: '🌸' }, summer: { name: '해바라기', icon: '🌻' }, autumn: { name: '들국화', icon: '🌼' }, winter: { name: '눈꽃', icon: '💮' } };
const FLOWER_ORDER = ['spring', 'summer', 'autumn', 'winter'];
const FLOWER_ITEMS = {};                       // 인벤토리 키 'flower_<계절>'
for (const s of FLOWER_ORDER) { FLOWER_ITEMS['flower_' + s] = { name: FLOWERS[s].name, icon: FLOWERS[s].icon }; SELL_PRICE['flower_' + s] = 6; }
const FLOWER_SPOTS = { rain: 28 }, FLOWER_SPOTS_DEFAULT = 12;   // 지역별 꽃 자리 수
const FLOWER_REGROW_SEC = 240, FLOWER_GIFT = 5;                  // 다시 자라는 시간(현실 초 기준), NPC 선물 호감도 (콩콩이는 PET_FRUIT_GAIN)
const ROCK_SPOTS = { rain: 10 }, ROCK_SPOTS_DEFAULT = 4;         // 앉을 수 있는 바위(기본 지형의 🪨 바위 외에 추가되는 수)
const SIT_TIME_MUL = 4;                                          // 바위에 앉아 쉬는 동안 시간이 흐르는 속도 (추가 배수)

// ---------- 과일즙 · 과일 주스 (리사의 작업대) ----------
// 과일 1개 → 그 과일의 즙 1개(재료).  과일즙 2개(같은 과일끼리도 가능) → 과일 주스 1잔.
// 주스는 마시면 들어간 과일의 효과가 JUICE_BUFF_SEC 동안, 선물하면 선호 과일이 들어간 경우 JUICE_LOVE / 아니면 JUICE_OK (콩콩이는 PET_JUICE_GAIN)
const JUICE_BUFF_SEC = 80, JUICE_LOVE = 12, JUICE_OK = 8, PET_JUICE_GAIN = 8;
const PUZZLE_SEC = 15;                           // 주스를 만들 때 나오는 두뇌 퍼즐의 제한 시간(초). 성공하면 사용한 과일즙 2개 중 1개(무작위)를 돌려받음
const EXTRACTS = {}, JUICES = {};                // 인벤토리 키: 'ext_<과일>', 'juice_<과일>_<과일>' (FRUIT_ORDER 순)
for (const a of FRUIT_ORDER) EXTRACTS['ext_' + a] = { name: `${FRUITS[a].name}즙`, icon: '💧' + FRUITS[a].icon, fruit: a };
FRUIT_ORDER.forEach((a, i) => FRUIT_ORDER.slice(i).forEach(b => {
  JUICES[`juice_${a}_${b}`] = { name: a === b ? `${FRUITS[a].name} 주스` : `${FRUITS[a].name}·${FRUITS[b].name} 주스`, icon: '🧃', fruits: a === b ? [a] : [a, b] };
}));
const EXTRACT_ORDER = Object.keys(EXTRACTS), JUICE_ORDER = Object.keys(JUICES);
const juiceKey = (a, b) => JUICES[`juice_${a}_${b}`] ? `juice_${a}_${b}` : `juice_${b}_${a}`;

// ---------- 돌멩이 · 인공 바위 ----------
// 바위(지형/추가/인공 모두) 근처에 돌멩이가 하나씩 떨어져 있음. 줍기 → 선물 / 상점 판매 / 리사의 작업대에서 STONES_PER_ROCK개로 인공 바위 1개.
// 인공 바위는 가방에서 설치·회수하며, 설치하면 기존 바위와 완전히 같은 목록에 들어가 기능이 동일함(앉기, 하늘 바라보기, 근처에 돌멩이 생성)
const STONE = { name: '돌멩이', icon: '🪨' }, ROCK_ITEM = { name: '인공 바위', icon: '🪨' };   // 인벤토리 키: 'stone', 'rock'
const STONE_REGROW_SEC = 240, STONE_GIFT = 3, STONES_PER_ROCK = 4, PLACED_ROCK_MAX = 10;         // 다시 생기는 시간(현실 초 기준), 선물 호감도, 제작 재료 수, 지역별 설치 한도
SELL_PRICE.stone = 3;

// ---------- 돌사탕 선물 ----------
// 돌사탕은 개수(inventory.stone_candy)로 보관하고, 하나라도 있으면 옷장에서 손에 들 수 있음. NPC는 한 명당 하나만 받고, 받은 뒤로는 계속 들고 다님(save.holding)
const STONE_CANDY_GIFT = 12;                                    // 선물 호감도
const HOLD_LEFT = ['lisa', 'mimi', 'nakhwa'];                   // 오른손에 이미 돋보기/풍선/지팡이가 있어 반대 손에 드는 NPC
