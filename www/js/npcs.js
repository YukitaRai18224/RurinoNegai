// NPC 데이터. 대사/성격은 모두 임시(placeholder)이며 스토리가 정해지면 이 파일만 고치면 됩니다.
// 이미지: assets/characters/<id>.png (1:1 SD 캐릭터). 같은 이름으로 덮어쓰면 교체됩니다.

const AFFECTION_MAX = 100;       // 호감도 최대치
const AFFECTION_PER_LEVEL = 20;  // 하트 1칸당 호감도
const DAILY_GAIN_LIMIT = 3;      // NPC 한 명당 하루(실제 날짜 기준)에 호감도가 오르는 대화 횟수
const GAIN_LOVE = 5, GAIN_OK = 2, GAIN_FIRST_MEET = 5;
const LEVEL_NAMES = ['낯선 사이', '얼굴을 아는 사이', '친구', '친한 친구', '소중한 사이', '둘도 없는 사이'];

// 루리가 건네는 이야기 주제. NPC마다 주제별로 '가장 좋아하는 선택지(tag)'가 하나씩 있음.
const TOPICS = [
  { id: 'play', ask: '오늘은 뭘 하고 놀까?', choices: [
    { tag: 'walk', text: '같이 산책하자!' }, { tag: 'music', text: '노래 부르자!' }, { tag: 'nap', text: '낮잠 잘까?' } ] },
  { id: 'snack', ask: '간식 먹을래? 뭐가 좋아?', choices: [
    { tag: 'sweet', text: '달콤한 사탕!' }, { tag: 'soup', text: '따뜻한 수프!' }, { tag: 'fruit', text: '상큼한 과일!' } ] },
  { id: 'weather', ask: '어떤 날씨를 좋아해?', choices: [
    { tag: 'rain', text: '비 오는 날' }, { tag: 'sun', text: '맑은 날' }, { tag: 'night', text: '별이 가득한 밤' } ] },
  { id: 'story', ask: '무슨 이야기를 해 줄까?', choices: [
    { tag: 'adventure', text: '신나는 모험 이야기' }, { tag: 'funny', text: '웃긴 이야기' }, { tag: 'secret', text: '조용한 비밀 이야기' } ] },
];

// greet: [호감도 0~1칸, 2~3칸, 4~5칸] 인사말 / love: 좋아하는 선택지 반응 / ok: 보통 반응
const NPCS = {
  chief: { name: '촌장', region: 'rain', near: 'hub',
    likes: { play: 'walk', snack: 'soup', weather: 'rain', story: 'adventure' },
    intro: '허허, 네가 루리구나. 이 비 내리는 마을에 온 걸 환영한단다.',
    greet: ['허허, 오늘도 비가 포근하게 내리는구나.', '루리 왔니? 마을 사람들이 네 이야기를 자주 한단다.', '우리 루리가 오면 마을이 환해지는구나. 허허.'],
    love: '허허, 그거 아주 좋구나! 오랜만에 마음이 따뜻해졌단다.', ok: '허허, 그것도 좋지. 고맙구나.' },
  yoru: { name: '요루', region: 'rain',
    likes: { play: 'music', snack: 'sweet', weather: 'night', story: 'secret' },
    intro: '……처음 보는 얼굴이네. 나는 요루. 밤이 좋아.',
    greet: ['……왔어?', '오늘은 달이 예쁠 것 같아. 같이 볼래?', '네가 오면 조용한 밤도 외롭지 않아.'],
    love: '……그거, 좋아. 정말로.', ok: '……나쁘지 않네.' },
  sora: { name: '소라', region: 'rain',
    likes: { play: 'walk', snack: 'fruit', weather: 'sun', story: 'funny' },
    intro: '안녕! 나는 소라야! 비가 그치면 하늘이 엄청 예쁘대!',
    greet: ['루리다! 안녕안녕!', '있잖아, 오늘은 구름이 솜사탕 같아!', '루리랑 있으면 비 오는 날도 맑은 날 같아!'],
    love: '우와, 최고야! 완전 내 취향이야!', ok: '오, 그것도 재밌겠다!' },
  yami: { name: '야미', region: 'rain',
    likes: { play: 'nap', snack: 'sweet', weather: 'rain', story: 'funny' },
    intro: '냠… 어, 처음 보는 아이네? 나는 야미! 맛있는 건 다 좋아해!',
    greet: ['배고프다… 아, 루리 안녕!', '오늘 새 간식 만들어 봤는데, 나중에 맛 좀 봐 줄래?', '루리랑 먹으면 뭐든 두 배로 맛있어!'],
    love: '냠냠! 그거 진짜 맛있겠다! 아니, 진짜 좋아!', ok: '음, 그것도 괜찮지! 먹을 수 있다면!' },
  raika: { name: '라이카', region: 'rain',
    likes: { play: 'walk', snack: 'fruit', weather: 'sun', story: 'adventure' },
    intro: '어이, 처음 보는 얼굴! 나는 라이카! 달리기는 자신 있어!',
    greet: ['좋았어, 루리! 오늘도 달려 볼까?', '요즘 몸이 근질근질해! 같이 뛰자!', '루리가 있으면 번개처럼 힘이 나!'],
    love: '바로 그거야! 가슴이 두근두근해!', ok: '오, 나쁘지 않은데?' },
  lisa: { name: '리사', region: 'rain',
    likes: { play: 'music', snack: 'soup', weather: 'rain', story: 'secret' },
    intro: '처음 뵙겠어요. 저는 리사예요. 책 읽는 걸 좋아해요.',
    greet: ['어서 와요, 루리.', '오늘 읽은 책 이야기를 해도 될까요?', '루리와 이야기하는 시간이 하루 중 제일 좋아요.'],
    love: '어머, 그거 정말 좋아해요! 어떻게 알았어요?', ok: '후후, 그것도 좋네요.' },
  neko: { name: '네코', region: 'cats',
    likes: { play: 'nap', snack: 'soup', weather: 'sun', story: 'funny' },
    intro: '냐앙? 못 보던 애네. 나는 네코. 여긴 고양이들의 마을이다냥.',
    greet: ['냐… 루리냥.', '오늘은 햇볕이 따뜻해서 기분이 좋다냥.', '루리 옆이 제일 포근해서 좋다냥…'],
    love: '냐앙~! 그거 최고다냥!', ok: '음… 뭐, 나쁘지 않다냥.' },
  blue: { name: '블루', region: 'festival',
    likes: { play: 'walk', snack: 'fruit', weather: 'night', story: 'funny' },
    intro: '어서 와! 나는 블루! 축제는 즐겨야 제맛이지!',
    greet: ['루리, 안녕! 오늘도 신나게 놀자!', '저쪽 노점 구경했어? 꽤 재밌더라!', '루리랑 함께하는 축제가 제일 신나!'],
    love: '와, 그거 완전 좋아! 역시 루리야!', ok: '오, 그것도 재밌겠다!' },
  purple: { name: '퍼플', region: 'festival',
    likes: { play: 'music', snack: 'sweet', weather: 'night', story: 'secret' },
    intro: '어머, 처음 보는 손님이네요. 저는 퍼플이에요. 천천히 구경하세요.',
    greet: ['어서 와요, 루리.', '오늘 밤 등불이 정말 예쁠 거예요.', '루리와 보는 등불은 특별히 더 반짝여요.'],
    love: '어머, 그거 정말 마음에 들어요…', ok: '후후, 그것도 좋아요.' },
  oz: { name: '오즈', region: 'ghost',
    likes: { play: 'nap', snack: 'sweet', weather: 'night', story: 'funny' },
    intro: '히히, 사람이 오다니! 나는 오즈. 겁먹지 마, 안 물어!',
    greet: ['어, 루리다! 히히.', '오늘은 장난 칠 거 없나… 아, 아냐, 아무것도!', '루리는 하나도 안 무섭고 오히려 든든해!'],
    love: '히히히, 그거 완전 내 취향이야!', ok: '오, 그것도 해 볼 만하네!' },
  serene: { name: '세레네', region: 'ghost',
    likes: { play: 'music', snack: 'soup', weather: 'rain', story: 'secret' },
    intro: '……안녕하세요. 저는 세레네. 이곳에서 조용히 지내고 있어요.',
    greet: ['……어서 와요.', '오늘은 바람이 잔잔해서 좋은 밤이에요.', '루리가 오면 이 마을도 쓸쓸하지 않아요.'],
    love: '……정말 기뻐요. 마음이 따뜻해졌어요.', ok: '……고마워요.' },
  mimi: { name: '미미', region: 'amusement',
    likes: { play: 'walk', snack: 'sweet', weather: 'night', story: 'funny' },
    intro: '어서 와! 나는 미미! 여기는 언제나 신나는 놀이공원이야!',
    greet: ['와, 루리다! 오늘도 놀러 왔구나!', '회전목마 타 봤어? 정말 재밌어!', '루리랑 타면 뭐든 두 배로 신나!'],
    love: '꺄악, 그거 최고야! 풍선처럼 붕 떠오르는 기분이야!', ok: '오, 그것도 재밌겠다!' },
  bada: { name: '바다', region: 'sky',
    likes: { play: 'walk', snack: 'fruit', weather: 'sun', story: 'adventure' },
    intro: '하늘의 성에 온 걸 환영해! 나는 바다야. 바다는 못 봤지만 이름은 바다지!',
    greet: ['루리, 어서 와!', '오늘 구름 위로 바람이 정말 시원해!', '루리랑 있으면 끝없는 하늘도 바다 같아!'],
    love: '와, 최고야! 파도처럼 신이 나!', ok: '그것도 좋은걸!' },
  nakhwa: { name: '낙화', region: 'sky',
    likes: { play: 'music', snack: 'sweet', weather: 'sun', story: 'secret' },
    intro: '꽃잎이 이끌었나 봐요. 저는 낙화예요. 반가워요.',
    greet: ['어서 와요, 루리.', '오늘도 꽃잎이 바람을 타고 흘러가요.', '루리와의 시간은 떨어지는 꽃잎처럼 아름다워요.'],
    love: '……참 곱네요. 오래 기억할게요.', ok: '후후, 그것도 좋아요.' },
};
const NPC_ORDER = Object.keys(NPCS);

// 호감도 단계 이벤트 (스토리 자리). 단계에 처음 도달한 뒤 처음 대화할 때 1회 재생됩니다.
const NPC_EVENTS = [
  { level: 2, id: 'friend', lines: n => [`(여기에 ${n}와(과) 친구가 되는 이야기가 들어갈 예정이에요.)`] },
  { level: 4, id: 'bond',   lines: n => [`(여기에 ${n}의 마음속 이야기가 들어갈 예정이에요.)`] },
];

function affectionLevel(points) { return Math.min(5, Math.floor(points / AFFECTION_PER_LEVEL)); }
