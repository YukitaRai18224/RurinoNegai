# RurinoNegai (루리의 바람)
주인공 '루리' 와 '늘 비가 내리는 마을'의 주민들의 이야기를 담은 힐링 게임

## 구조
- `www/` : 게임 본체 (HTML5 Canvas, 2D 탑뷰). 브라우저에서 `npm run serve` 후 http://localhost:8000
  - `js/data.js` 마을 정의·해금 규칙 / `js/npcs.js` NPC·대사·호감도 설정 / `js/game.js` 맵·이동·별 수집·대화·렌더링
  - `assets/characters/<id>.png` : 루리·NPC 이미지 (현재 임시, 같은 이름으로 덮어쓰면 교체. `assets/README.md` 참고)
- `android/` : Capacitor 로 만든 안드로이드 프로젝트 (www/ 를 앱 안에 담음, 가로 고정·전체화면)

## 게임 규칙 (현재 프로토타입)
- 6개 마을, 별 총 100개 (비 내리는 마을 25 + 나머지 5곳 15씩)
- 별 5개 → 고양이들의 마을 / 별 20·40·60개 → 열쇠(축제·유령·놀이공원 중 선택) / 별 80개 → 하늘의 성
- 진행 상황은 localStorage 에 자동 저장

## NPC와 호감도
- NPC 15명: 비가 내리는 마을(촌장·요루·소라·야미·라이카·리사·퀸), 고양이들의 마을(네코), 축제(블루·퍼플), 유령(오즈·세레네), 놀이공원(미미), 하늘의 성(바다·낙화)
- 가까이 가서 Space/E(모바일은 💬 버튼)로 대화. 처음 만나면 소개 후 호감도 +5
- 루리가 건네는 주제(놀이/간식/날씨/이야기)에서 선택지를 고르면, NPC가 좋아하는 선택지는 +5, 나머지는 +2
- 호감도 0~100, 20마다 하트 1칸(총 5칸). 하루(실제 날짜)에 NPC당 3회까지만 호감도가 오름
- 하트 2칸·4칸 도달 시 이벤트(스토리 자리) 1회 재생. 📖 메뉴 '친구들'에서 확인
- 대사·취향·이벤트는 모두 임시이며 `js/npcs.js`에서 수정 (수치는 파일 상단 상수)

## APK / AAB 빌드
필요: JDK 17+, Node 18+, Android SDK (platform 35, build-tools). `android/local.properties` 에 `sdk.dir=<SDK 경로>` 설정.

```bash
npm install
npm run build:debug     # → android/app/build/outputs/apk/debug/app-debug.apk (바로 설치해 테스트)
```

### 구글 플레이 출시용
Play 스토어는 신규 앱을 **AAB(.aab)** 로만 받습니다. APK 는 직접 배포·테스트용이에요.

1. 업로드 키 생성 (분실 금지, git 에 올리지 말 것)
   ```bash
   keytool -genkeypair -v -keystore rurinonegai.jks -alias rurinonegai -keyalg RSA -keysize 2048 -validity 10000
   ```
2. `android/keystore.properties` 작성 (이미 .gitignore 처리됨)
   ```
   storeFile=../rurinonegai.jks
   storePassword=...
   keyAlias=rurinonegai
   keyPassword=...
   ```
3. 빌드
   ```bash
   npm run build:aab       # → android/app/build/outputs/bundle/release/app-release.aab (Play 업로드용)
   npm run build:release   # → 서명된 릴리스 APK
   ```
4. 출시 전: `android/app/build.gradle` 의 `versionCode` 는 업로드할 때마다 올리고, `appId`(`com.rurinonegai.game`)는 출시 후 변경 불가이니 지금 확정하세요.

## 별 코인과 촌장의 상점
- 별을 주우면 🪙 별 코인 +5 (화면 위쪽에 표시). 예전 저장 데이터는 이미 모은 별만큼 코인이 지급됩니다.
- 촌장과 대화 → 🛒 상점: 과일 팔기(개당 8~12코인) / 과일 사기(16~24코인) / 도구 사기 — ☕따뜻한 차(60, 네 가지 과일 효과 동시 60초), 🗺️별 지도(40, 별 방향 화살표 3분). 도구는 🎒 가방에서 '사용'.
- 상점의 '루리의 의상·장식'(9종): 머리(밀짚모자·꽃 화관·고양이 귀 머리띠), 얼굴(동그란 안경·선글라스), 목(빨간 목도리·나비넥타이), 등(작은 날개), 손(파란 우산). 사면 바로 착용되고, 🎒 가방의 '옷장'에서 착용/해제·교체(슬롯마다 1개). 대화창의 루리 얼굴에도 반영됩니다.
- 🐱 **네코**는 이사 오기 전의 루리를 기억하고 있어서, 첫 대화 때 호감도가 바로 20(1하트)이 됩니다. (`js/npcs.js` 의 `startAffection` — 다른 NPC에도 쓸 수 있어요)
- 🎤 **팡파레 응원봉**(손, 180코인)은 촌장 상점이 아니라 **퍼플과 대화 → 🎤 팡파레 응원봉**에서 살 수 있어요. 착용한 채로 블루·퍼플·야미와 대화하면 반응 대사가 한 번씩 나옵니다. (`js/outfits.js` 의 `seller`, `js/npcs.js` 의 `goods`/`outfitReact`)
- 장식 이미지는 `www/assets/outfits/<id>.png` (루리 이미지와 같은 256×256 투명 레이어, 임시 이미지는 `python3 tools/gen_outfits.py`), 종류·가격은 `js/outfits.js`
- 가격과 보상 수치는 `js/fruits.js` 맨 아래에서 수정

## 비 내리는 마을 구역
비 내리는 마을(80×120 타일)은 40×40 구역 4개로 이뤄져 있어요. 구역 밖은 갈 수 없는 빈 공간이고, 구역에 들어가면 이름이 뜹니다.
- 중앙 광장(시작 지점, 별 5개): 촌장·요루 / 고양이 마을·축제 마을 문
- 북쪽 산(별 7개): 퀸·소라 / 하늘의 성·유령 마을 문
- 동남쪽 주거 지역(별 6개): 리사·라이카 / 놀이공원 마을 문
- 서남쪽 해변가(별 7개, 서쪽은 바다): 야미
- 구역 정의는 `js/data.js`의 `rain.zones`, NPC가 있을 구역은 `js/npcs.js`의 `zone`

## 마을 첫 입장 안내문
`js/data.js`의 `REGION_INTRO`에 마을 id별 문구를 넣으면, 그 마을에 처음 들어갈 때 한 번만 나레이션이 뜹니다. (현재: 고양이들의 마을)

## 과일 (채집 · 먹기 · 선물)
- 과일 4종: 🍎사과 🍌바나나 🍊오렌지 🍑복숭아. 마을마다 과일 나무가 있고(비 내리는 마을 14그루, 나머지 9그루), 가까이 가서 Space/E(모바일은 💬 버튼)로 채집합니다. 딴 나무는 3분 뒤 다시 열려요.
- 🎒 가방(또는 `I` 키)에서 먹으면 60초 효과: 🍎 이동 속도↑ / 🍌 별 줍는 범위↑ / 🍊 대화·채집 거리↑ / 🍑 가장 가까운 별 방향 화살표
- NPC 대화 메뉴의 🎁 선물하기: 가장 좋아하는 과일은 호감도 +8, 그 외 +3. NPC당 하루 2회까지 호감도가 오르고, 좋아하는 과일을 알아내면 📖 '친구들' 목록에 표시됩니다.
- 수치·NPC별 좋아하는 과일은 `js/fruits.js` 맨 위에서 수정
