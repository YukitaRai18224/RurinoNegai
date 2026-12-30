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
// 그리는 순서: back, tail 은 캐릭터 뒤, 나머지는 캐릭터 위
const OUTFIT_BACK = ['back', 'tail'], OUTFIT_FRONT = ['neck', 'face', 'head', 'hand'];
