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
  chief: { name: '촌장', region: 'rain', zone: 'plaza', near: 'hub', profile: '20대 후반 · 검은 장발 · 쿨하지만 속은 다정',
    likes: { play: 'walk', snack: 'soup', weather: 'night', story: 'adventure' },
    intro: '……새로 온 아이구나. 나는 이 마을 촌장이야. 긴장할 거 없어, 편하게 지내.',
    greet: ['……왔어? 비 맞지 않게 조심해.', '네가 오면 마을이 조금 시끌벅적해져. ……나쁘지 않아.', '……너한테는 숨길 수가 없네. 네가 오면, 솔직히 기뻐.'],
    love: '……흥, 꽤 센스 있네. 마음에 들어.', ok: '……뭐, 나쁘지 않아.' },
  yoru: { name: '요루', region: 'rain', zone: 'plaza', profile: '10대 후반 · 초록 단발 · 차분하고 친절',
    likes: { play: 'music', snack: 'fruit', weather: 'rain', story: 'secret' },
    intro: '처음 뵙겠어요. 저는 요루예요. 이 마을은 조용하고 좋은 곳이에요. 천천히 둘러보세요.',
    greet: ['안녕하세요, 루리. 오늘도 빗소리가 잔잔하네요.', '차 한 잔 어때요? 따뜻해서 마음이 편해져요.', '루리와 있으면 마음이 편안해져요. 항상 고마워요.'],
    love: '어머, 정말 좋아요. 마음이 포근해지네요.', ok: '네, 그것도 좋아요. 고마워요.' },
  sora: { name: '소라', region: 'rain', zone: 'mountain', profile: '10대 후반 · 파란 파마머리 · 하늘의 성 출신, 밝은 성격',
    likes: { play: 'walk', snack: 'sweet', weather: 'sun', story: 'adventure' },
    intro: '안녕! 나는 소라야! 원래 하늘의 성에서 왔어! 구름 위는 정말 근사하다구!',
    greet: ['루리다! 안녕안녕!', '오늘 구름 모양 봤어? 고향 하늘이랑 똑같이 생겼어!', '루리랑 있으면 비 오는 날도 하늘의 성처럼 반짝여!'],
    love: '와아, 최고야! 하늘까지 날아오를 것 같아!', ok: '오, 그것도 재밌겠다!' },
  yami: { name: '야미', region: 'rain', zone: 'beach', shore: true, profile: '10대 초중반 · 노란 양갈래 · 사고뭉치, 활발 · 아이돌 그룹 「팡파레」의 열렬한 팬',
    likes: { play: 'music', snack: 'sweet', weather: 'rain', story: 'funny' },
    intro: '어? 처음 보는 얼굴이네! 나는 야미! 이 마을 최고의 사고뭉치이자, 「팡파레」 제일가는 팬이라고! 히히!',
    greet: ['루리다! 있잖아, 「팡파레」 새 노래 들어 봤어? 진짜 대박이야!', '블루랑 퍼플이 축제 마을에 있다던데… 보러 가고 싶다! 사인 받고 싶어!', '루리랑 있으면 「팡파레」 콘서트 앞줄에 선 것만큼 두근거려!'],
    love: '우와아! 「팡파레」 신곡 들을 때만큼 신나! 완전 좋아!', ok: '오, 그것도 괜찮네! 해 보자!',
    mention: {
      blue: '맞다, 블루 만났어?! 어땠어?! 실물이 더 반짝반짝해?! 부러워어어!',
      purple: '퍼플도 만났다고?! 우와… 나도 언젠가 꼭 만나서 팬이라고 말할 거야!',
    } ,
    outfitReact: { light_stick: '앗, 그거 「팡파레」 공식 응원봉이잖아?! 어디서 샀어?! 나도 갖고 싶어어어! …아, 사실 하나 있긴 한데 하나 더 있어도 되잖아!' } },
  raika: { name: '라이카', region: 'rain', zone: 'residential', profile: '20대 초반 · 주황 미디엄 헤어, 사슴 뿔 · 소심하지만 좋아하는 일엔 정성을 다함',
    likes: { play: 'walk', snack: 'fruit', weather: 'rain', story: 'secret' },
    intro: '아, 저, 저기… 안녕하세요. 라이카… 라고 해요. 죄송해요, 갑자기 말 걸어서…',
    greet: ['아, 루리 씨… 안, 안녕하세요.', '저, 오늘은 숲에서 예쁜 걸 발견했어요. 나중에 보여드려도 될까요?', '루리 씨랑 있으면 이제 떨리지 않아요. 정말이에요.'],
    love: '그, 그거 정말 좋아해요! 앗, 죄, 죄송해요, 너무 신나서…', ok: '아, 네… 그것도 좋은 것 같아요.' },
  lisa: { name: '리사', region: 'rain', zone: 'residential', profile: '보랏빛 머리 · 신비를 추구하는 소녀',
    likes: { play: 'nap', snack: 'sweet', weather: 'night', story: 'secret' },
    intro: '처음 뵙겠어요. 저는 리사. 이 세상의 신비를 찾아다니고 있어요. 당신에게서도… 수상한 기운이 느껴지네요.',
    greet: ['후후, 오늘도 빗속에 수수께끼가 숨어 있는 것 같아요.', '어젯밤에 이상한 꿈을 꿨어요. 별이 제게 말을 걸었거든요…', '루리와 함께라면 어떤 신비도 두렵지 않아요.'],
    love: '어머, 신비로운 선택이에요! 운명이 닿은 것 같아요…!', ok: '흠, 흥미로운 대답이네요. 수첩에 적어 둘게요.' },
  queen: { name: '퀸', region: 'rain', zone: 'mountain', profile: '20대 초반 · 검은 단발 · 차분하게 헛소리를 함 · 하늘의 성 소속, 비 내리는 마을에 놀러 옴',
    likes: { play: 'walk', snack: 'fruit', weather: 'rain', story: 'funny' },
    intro: '어서 오세요. 저는 퀸. 하늘의 성에서 왔어요. 정확히는 어제 도착했지만, 어쩌면 내일일지도 몰라요.',
    greet: ['안녕하세요. 오늘의 비는 어제의 구름이 쓴 편지예요.', '방금 우산에게 길을 물었는데 대답이 없었어요. 훌륭한 침묵이었죠.', '루리와 있으면 시간이 천천히 흐르는 것 같아요. 아니면 제가 빨리 걷는 걸지도요.'],
    love: '완벽해요. 마치 접시 위에 놓인 달 같아요.', ok: '네. 그것도 일종의 정답이겠죠. 아마도.' },
  neko: { name: '네코', region: 'cats', profile: '고양이들의 마을 주민 · 이사 가기 전의 루리를 기억하고 있음',
    startAffection: 20,   // 첫 대화 후 호감도가 이 값으로 시작 (루리를 이미 알고 있어서)
    likes: { play: 'nap', snack: 'soup', weather: 'sun', story: 'funny' },
    intro: '냐앙? ……루리냥? 정말 루리냥! 이사 간 뒤로 한참 못 봤다냥. 네코는 네 냄새, 아직 기억하고 있다냥.',
    meetReply: '네코! 나를 기억하고 있었구나… 오랜만이야! 보고 싶었어.',
    greet: ['냐… 루리냥. 돌아왔구나냥.', '오늘은 햇볕이 따뜻해서 기분이 좋다냥.', '루리 옆이 제일 포근해서 좋다냥…'],
    love: '냐앙~! 그거 최고다냥!', ok: '음… 뭐, 나쁘지 않다냥.' },
  blue: { name: '블루', region: 'festival', profile: '아이돌 그룹 「팡파레」 멤버 · 활기차고 축제를 좋아함',
    likes: { play: 'walk', snack: 'fruit', weather: 'night', story: 'funny' },
    intro: '어서 와! 나는 블루! 아이돌 그룹 「팡파레」의 멤버야! 축제는 즐겨야 제맛이지!',
    greet: ['루리, 안녕! 오늘 무대 보러 와 줄 거지?', '새 안무 연습하다 왔어! 퍼플은 완벽한데 나는 아직 헷갈려…', '루리가 객석에 있으면 무대가 열 배는 신나!'],
    love: '와, 그거 완전 좋아! 역시 루리야!', ok: '오, 그것도 재밌겠다!',
    mention: { yami: '그러고 보니 야미라는 아이가 우리 「팡파레」 팬이라고 들었어! 비 내리는 마을에서 응원해 준다니, 힘이 나는걸!' } ,
    outfitReact: { light_stick: '와, 우리 응원봉이다! 루리가 들고 있으니까 더 반짝여 보여!' } },
  purple: { name: '퍼플', region: 'festival', profile: '아이돌 그룹 「팡파레」 멤버 · 차분하고 우아함',
    likes: { play: 'music', snack: 'sweet', weather: 'night', story: 'secret' },
    intro: '어머, 처음 보는 손님이네요. 저는 퍼플. 「팡파레」라는 그룹으로 활동하고 있어요. 천천히 구경하세요.',
    greet: ['어서 와요, 루리. 오늘도 공연 준비 중이에요.', '블루가 또 안무를 틀렸어요. 후후, 그래도 무대 위에선 완벽하답니다.', '루리와 보는 등불은 어떤 조명보다 반짝여요.'],
    love: '어머, 그거 정말 마음에 들어요…', ok: '후후, 그것도 좋아요.',
    mention: { yami: '야미… 비 내리는 마을에서 저희를 응원해 주신다고 들었어요. 언젠가 꼭 직접 인사하고 싶어요.' } ,
    // goods: 이 NPC와 대화할 때 살 수 있는 장식 (outfits.js 의 항목 id)
    goods: { item: 'light_stick',
      ask: '저희 「팡파레」의 공식 응원봉이에요. 공연 때 함께 흔들어 주시면 정말 힘이 날 거예요. 별 코인 {price}개인데, 사시겠어요?',
      thanks: '고마워요, 루리! 이제 공연 때 객석에서 반짝이는 별이 하나 늘겠네요.',
      owned: '벌써 응원봉을 가지고 계시네요. 다음 공연 때 꼭 흔들어 주세요!',
      poor: '앗, 별 코인이 조금 모자라요. 모아서 다시 와 주세요.' },
    // outfitReact: 루리가 이 장식을 착용한 채 말을 걸면 한 번만 나오는 반응
    outfitReact: { light_stick: '어머, 응원봉을 들고 계시네요. 객석에서 보이면 더 힘이 날 것 같아요.' } },
  oz: { name: '오즈', region: 'ghost', profile: '신비주의자 · 안개 낀 징조와 우연을 믿고, 모든 일에 숨은 뜻이 있다고 말함',
    likes: { play: 'nap', snack: 'sweet', weather: 'night', story: 'secret' },
    intro: '……왔군요. 당신이 올 줄 알았어요. 안개가 그렇게 속삭였거든요. 저는 오즈. 우연 같은 건 없답니다, 모든 만남에는 이유가 있어요.',
    greet: ['어서 와요, 루리. 오늘 아침 찻잎이 당신의 이름을 그렸어요.', '모든 건 이어져 있어요. 바람도, 안개도… 당신이 여기 온 것도요.', '……당신 곁의 기운은 언제나 맑네요. 이건 비밀인데, 저는 그게 좋아요.'],
    love: '……과연. 이것도 정해진 인연이었군요. 고마워요.', ok: '흠, 흥미로운 징조네요.',
    mention: { serene: '세레네를 만났군요? 그 아이가 읽는 별의 이야기와 제가 읽는 안개의 이야기는, 사실 같은 책의 다른 쪽이랍니다.' } },
  serene: { name: '세레네', region: 'ghost', profile: '달과 별자리를 좋아하는 조용한 관측자 · 밤하늘의 이야기를 들려줌',
    likes: { play: 'walk', snack: 'soup', weather: 'night', story: 'secret' },
    intro: '……안녕하세요. 저는 세레네. 밤마다 달을 올려다보며 별자리를 그려요. 이 마을은 하늘이 맑아서 좋거든요.',
    greet: ['……어서 와요. 오늘 달은 반달이에요. 바라보면 마음이 고요해져요.', '저기 보이나요? 별 세 개가 나란히 있는 곳이 제가 제일 좋아하는 별자리예요.', '달이 차고 기우는 걸 지켜보면, 기다리는 시간도 쓸쓸하지 않아요. 루리가 와 줘서 더 그렇고요.'],
    love: '……정말 기뻐요. 달빛처럼 마음이 따뜻해졌어요.', ok: '……고마워요. 별에게도 이야기해 줄게요.',
    // eventReact: 해당 사건(save.events 키)이 일어난 뒤 처음 대화할 때 한 번 나오는 대사 — orion: 겨울 밤하늘에서 오리온자리를 본 뒤
    eventReact: { orion: '……루리, 오리온자리를 보았군요. 참 예쁘지 않나요? 허리에 별 세 개가 나란히 놓인 모습이, 제가 제일 좋아하는 풍경이에요.' },
    mention: { oz: '오즈를 만났군요. 그분은 안개에서 징조를 읽고, 저는 별에서 이야기를 읽어요. 하는 일은 달라도 둘 다 밤을 좋아하죠.' } },
  mimi: { name: '미미', region: 'amusement', clones: 7, profile: '놀이공원의 분신술사 · 활기차고 장난기 넘침 (놀이공원 곳곳에 있는 건 전부 진짜 미미)',
    likes: { play: 'walk', snack: 'sweet', weather: 'night', story: 'funny' },
    intro: '어서 와! 나는 미미! 여기는 언제나 신나는 놀이공원이야! 아, 곳곳에 내가 있어서 놀랐지? 분신술이 특기거든! 전부 진짜 나니까 아무한테나 말 걸어도 돼!',
    greet: ['와, 루리다! 오늘도 놀러 왔구나! (저쪽에 있는 나한테 들었어~)', '회전목마 타 봤어? 정말 재밌어! 분신들이랑 돌아가며 타면 일곱 배로 재밌지!', '루리랑 타면 뭐든 두 배로 신나! 분신 포함 여덟 배!'],
    love: '꺄악, 그거 최고야! 풍선처럼 붕 떠오르는 기분이야!', ok: '오, 그것도 재밌겠다!' },
  bada: { name: '바다', region: 'sky',
    likes: { play: 'walk', snack: 'fruit', weather: 'sun', story: 'adventure' },
    intro: '하늘의 성에 온 걸 환영해! 나는 바다야. 바다는 못 봤지만 이름은 바다지!',
    greet: ['루리, 어서 와!', '오늘 구름 위로 바람이 정말 시원해!', '루리랑 있으면 끝없는 하늘도 바다 같아!'],
    love: '와, 최고야! 파도처럼 신이 나!', ok: '그것도 좋은걸!' },
  nakhwa: { name: '낙화', region: 'sky', alsoIn: ['ghost'],   // alsoIn: 다른 마을에서도 만날 수 있음 (같은 호감도·대화)
    profile: '연갈색 머리의 남성 마술사 · 하늘의 성과 유령이 사는 마을을 오가며 마술을 보여 줌',
    likes: { play: 'music', snack: 'sweet', weather: 'sun', story: 'secret' },
    intro: '꽃잎이 이끌었나 봐요. 저는 낙화예요. 마술사랍니다 — 하늘의 성에서도, 유령 마을에서도 무대에 서지요. 반가워요.',
    greet: ['어서 와요, 루리. 오늘의 마술은 어떤가요?', '오늘도 꽃잎이 바람을 타고 흘러가요. 소매 속에서도 한 장 떨어지네요, 후후.', '루리와의 시간은 떨어지는 꽃잎처럼 아름다워요. 이건 마술이 아니라 진심이에요.'],
    love: '……참 곱네요. 오래 기억할게요.', ok: '후후, 그것도 좋아요.',
    // 쓰리 카드 몬테: 별 카드를 맞히면 별 코인 (게임 속 하루 최대 MONTE_DAILY_REWARDS 번)
    monte: { ask: '쓰리 카드 몬테를 해 볼까요? 별 카드가 어디로 가는지 잘 보세요. 맞히면 별 코인 5개를 드릴게요. (코인은 하루에 두 번까지예요)',
      win: '어머, 정확해요! 눈이 아주 좋으시네요.', lose: '후후, 아쉬워요. 별은 이쪽이었답니다.',
      winLimit: '정답이에요! 다만 오늘 드릴 별 코인은 이미 다 드렸네요. 솜씨 자랑은 계속 받아 줄게요.' } },
  // 펫: 맵에 배치되지 않고 루리를 따라다님. 간식(과일·솜사탕)을 주거나 쓰다듬으면 호감도가 오릅니다.
  kongkong: { name: '콩콩이', region: 'rain', pet: true, profile: '루리와 늘 함께하는 펫 · 별 모양 눈이 반짝반짝',
    likes: {}, intro: '콩콩! (별 모양 눈을 반짝이며 루리를 올려다본다)', meetReply: '콩콩이, 오늘도 잘 부탁해!',
    greet: ['콩콩!', '콩콩콩~♪', '콩… 콩콩! (루리 곁에 폭 붙어 떨어지지 않는다)'],
    love: '콩콩콩콩!! (신나서 팔짝팔짝 뛴다)', ok: '콩콩♪',
    pat: ['콩콩~ (기분 좋게 눈을 감는다)', '콩콩콩! (꼬리가 있다면 흔들었을 것 같다)', '콩… (별 눈이 더 반짝인다)'] },
};
const NPC_ORDER = Object.keys(NPCS);

// 호감도 단계 이벤트 (스토리 자리). 단계에 처음 도달한 뒤 처음 대화할 때 1회 재생됩니다.
const NPC_EVENTS = [
  { level: 2, id: 'friend', lines: n => [`(여기에 ${n}와(과) 친구가 되는 이야기가 들어갈 예정이에요.)`] },
  { level: 4, id: 'bond',   lines: n => [`(여기에 ${n}의 마음속 이야기가 들어갈 예정이에요.)`] },
];

function affectionLevel(points) { return Math.min(5, Math.floor(points / AFFECTION_PER_LEVEL)); }

// mention: { 다른NPC id: 대사 } — 그 NPC를 이미 만났다면, 이 NPC와 대화할 때 인사 뒤에 한 번만 나오는 언급 대사
// 선물 반응: js/fruits.js 의 FAVORITE_FRUIT 와 NPC 의 love / ok 대사를 재사용합니다.
