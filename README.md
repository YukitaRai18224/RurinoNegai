# RurinoNegai (루리의 소원)
주인공 '루리' 와 '늘 비가 내리는 마을'의 주민들의 이야기를 담은 힐링 게임

## 구조
- `www/` : 게임 본체 (HTML5 Canvas, 2D 탑뷰). 브라우저에서 `npm run serve` 후 http://localhost:8000
  - `js/data.js` 마을 정의·해금 규칙 / `js/game.js` 맵·이동·별 수집·해금·렌더링
  - `assets/ruri.png` 를 넣으면 임시 도형 대신 루리 이미지를 사용
- `android/` : Capacitor 로 만든 안드로이드 프로젝트 (www/ 를 앱 안에 담음, 가로 고정·전체화면)

## 게임 규칙 (현재 프로토타입)
- 6개 마을, 별 총 100개 (비 내리는 마을 25 + 나머지 5곳 15씩)
- 별 5개 → 고양이들의 마을 / 별 20·40·60개 → 열쇠(축제·유령·놀이공원 중 선택) / 별 80개 → 하늘의 성
- 진행 상황은 localStorage 에 자동 저장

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
