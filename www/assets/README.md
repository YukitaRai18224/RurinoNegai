# 에셋 폴더
## characters/
캐릭터 이미지 (1:1 정사각형 SD 캐릭터, 투명 PNG, 현재 256x256 **임시 이미지**).
같은 파일명으로 덮어쓰면 코드 수정 없이 교체됩니다. 발 끝이 이미지 아래쪽에 오도록 그려 주세요.

| 파일 | 캐릭터 | 마을 |
|---|---|---|
| ruri.png | 루리 (주인공) 정면: 아래로 걸을 때, 대화창, 옷장 | - |
| ruri_back.png | 루리 뒷모습: 위로 걸을 때 | - |
| ruri_side.png | 루리 옆모습(**오른쪽**을 보게 그리기): 오른쪽으로 걸을 때, 왼쪽은 게임에서 좌우로 뒤집어 씀 | - |
| chief / yoru / sora / yami / raika / lisa / queen .png | 촌장 / 요루 / 소라 / 야미 / 라이카 / 리사 / 퀸 | 비가 내리는 마을 |
| neko.png | 네코 | 고양이들의 마을 |
| mimi.png | 미미 | 놀이공원이 있는 마을 |
| blue / purple .png | 블루 / 퍼플 | 축제가 열리는 마을 |
| oz / serene .png | 오즈(신비주의자) / 세레네(달과 별자리를 좋아함) | 유령이 사는 마을 |
| cat_cheese / cat_bam / cat_cloud .png | 고양이 치즈 / 밤이 / 구름이 (네 발 고양이, 이름과 대사는 `js/cats.js`) | 고양이들의 마을 |
| bada / nakhwa .png | 바다 / 낙화(연갈색 머리의 남성 마술사, 유령이 사는 마을에도 등장) | 하늘의 성 |

루리의 그림을 바꿀 때는 세 장을 같은 크기·같은 발 위치로 함께 바꿔 주세요. 정면 그림만 있다면 `ruri_back.png`·`ruri_side.png`를 지우면 됩니다(모든 방향에 정면 그림을 쓰고, 왼쪽을 볼 때만 좌우로 뒤집음).

임시 이미지를 다시 만들려면: `python3 tools/gen_characters.py` (Pillow 필요)

## outfits/
루리 의상·장식 레이어 (`characters/ruri.png` 와 같은 256x256 투명 PNG, 같은 위치에 겹쳐 그려짐). 같은 파일명으로 덮어쓰면 교체됩니다.
straw_hat, flower_crown, cat_ears (머리) / round_glasses, sunglasses (얼굴) / red_scarf, bow_tie (목) / wings (등, 캐릭터 뒤에 그려짐) / cat_tail (꼬리, 캐릭터 뒤에 그려짐, 리사의 작업대에서 제작) / umbrella, light_stick (손, light_stick 은 퍼플에게서만 판매)
새 장식은 `js/outfits.js` 에 항목을 추가하고 png 를 넣으면 됩니다.

방향 전용 그림 (`characters/ruri_side.png` / `ruri_back.png` 위에 겹쳐 그려짐, 어떤 장식에 있는지는 `js/outfits.js` 의 `OUTFIT_VIEWS` 의 `own`):
- `<id>_side.png` (오른쪽을 볼 때): cat_ears, round_glasses, sunglasses, red_scarf, bow_tie, wings, umbrella, light_stick, stone_candy
- `<id>_back.png` (뒤를 볼 때): cat_ears, red_scarf, wings, cat_tail
- 전용 그림이 없으면 정면 그림을 쓰고, 뒷모습에서는 옆모습(없으면 정면) 그림을 좌우로 뒤집어 씁니다. 안경·선글라스·나비넥타이는 뒷모습에서 보이지 않습니다.

## 캐릭터 설정 메모 (현재 반영된 것)
- 촌장: 20대 후반, 검은 장발, 쿨하지만 속은 다정
- 요루: 10대 후반, 초록 단발, 차분하고 친절
- 소라: 10대 후반, 파란 파마머리, 하늘의 성 출신, 밝음
- 야미: 10대 초중반, 노란 양갈래, 사고뭉치·활발
- 라이카: 20대 초반, 주황 미디엄 헤어, 사슴 뿔, 소심하지만 좋아하는 것엔 정성을 다함
- 리사: 보랏빛 머리, 신비를 추구하는 소녀 (돋보기)
- 퀸: 20대 초반, 검은 단발, 차분하게 헛소리를 함, 하늘의 성 소속인데 비 내리는 마을에 놀러 옴
- 블루·퍼플: 아이돌 그룹 「팡파레」 멤버 (블루=활기참, 퍼플=차분·우아함은 임시 성격)
- 야미: 「팡파레」의 열렬한 팬 (블루·퍼플을 만났다면 대화 때 서로 한 번씩 언급)
(나머지 NPC는 임시 설정)
