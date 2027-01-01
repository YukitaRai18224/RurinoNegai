// 루리 의상/장식. 촌장의 상점에서 사서 🎒 가방 → 옷장에서 착용합니다. (슬롯마다 하나씩 착용)
// seller 가 있는 장식은 촌장 상점이 아니라 그 NPC와 대화해서 삽니다. (NPC 쪽 설정: npcs.js 의 goods)
// price 0 + seller 는 파는 물건이 아니라 작업대에서 만드는 장식 (돌사탕, 헤일로, 고양이 꼬리)
// 이미지: assets/outfits/<id>.png (assets/characters/ruri.png 와 같은 256x256 캔버스에 겹쳐 그리는 투명 레이어)
const OUTFIT_SLOTS = { head: '머리', face: '얼굴', neck: '목', back: '등', tail: '꼬리', hand: '손' };
const OUTFITS = {
  straw_hat:     { name: '밀짚모자',          slot: 'head', price: 150, desc: '햇살 가득한 여름 모자' },
  flower_crown:  { name: '꽃 화관',           slot: 'head', price: 120, desc: '꽃으로 엮은 머리 장식' },
  cat_ears:      { name: '고양이 귀 머리띠',  slot: 'head', price: 100, desc: '고양이들의 마을이 생각나요' },
  halo:          { name: '헤일로',            slot: 'head', price: 0, desc: '빛바랜 깃털과 솜사탕으로 되살린 빛의 고리 (리사의 작업대에서 제작)', seller: 'lisa' },
  round_glasses: { name: '동그란 안경',       slot: 'face', price: 80,  desc: '똑똑해 보이는 안경' },
  sunglasses:    { name: '선글라스',          slot: 'face', price: 90,  desc: '비 오는 날에도 멋지게' },
  red_scarf:     { name: '빨간 목도리',       slot: 'neck', price: 90,  desc: '따뜻하고 포근한 목도리' },
  bow_tie:       { name: '나비넥타이',        slot: 'neck', price: 70,  desc: '단정한 멋쟁이 차림' },
  wings:         { name: '작은 날개',         slot: 'back', price: 200, desc: '하늘의 성을 꿈꾸는 날개' },
  cat_tail:      { name: '고양이 꼬리',       slot: 'tail', price: 0, desc: '세 고양이가 나눠 준 조각을 이은 삼색 꼬리 (리사의 작업대에서 제작)', seller: 'lisa' },
  light_stick:   { name: '팡파레 응원봉',     slot: 'hand', price: 180, desc: '「팡파레」 공식 응원봉 (퍼플에게서만 살 수 있어요)', seller: 'purple' },
  stone_candy:   { name: '돌사탕',            slot: 'hand', price: 0, desc: '솜사탕과 돌멩이로 만든 신비한 사탕 (리사의 작업대에서 제작 · 선물 가능)', seller: 'lisa' },
  umbrella:      { name: '파란 우산',         slot: 'hand', price: 130, desc: '비 내리는 마을의 필수품' },
};
const OUTFIT_ORDER = Object.keys(OUTFITS);
// 루리가 바라보는 방향(front 정면 / side 옆 / back 뒤)마다 장식을 겹쳐 그리는 방법. 왼쪽을 볼 때는 옆모습 전체를 좌우로 뒤집음
// under: 루리 그림 뒤, over: 루리 그림 위에 그리는 슬롯(적힌 순서대로). 둘 다에 없는 슬롯(뒷모습의 얼굴)과 hide 의 장식은 그 방향에서 보이지 않음
// own: 그 방향 전용 그림 assets/outfits/<id>_<방향>.png 이 있는 장식. 없으면 정면 그림을 쓰고, 뒷모습은 옆모습(없으면 정면) 그림을 좌우로 뒤집어 씀
const OUTFIT_VIEWS = {
  front: { under: ['back', 'tail'], over: ['neck', 'face', 'head', 'hand'], own: [], hide: [] },
  side:  { under: ['tail'], over: ['back', 'neck', 'face', 'head', 'hand'], hide: [],
           own: ['cat_ears', 'round_glasses', 'sunglasses', 'red_scarf', 'bow_tie', 'wings', 'umbrella', 'light_stick', 'stone_candy'] },
  back:  { under: ['hand'], over: ['back', 'tail', 'neck', 'head'], hide: ['bow_tie'], own: ['cat_ears', 'red_scarf', 'wings', 'cat_tail'] },
};
