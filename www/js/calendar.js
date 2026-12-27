// 게임 달력/시계. 현실 90분 = 게임 1일 (게임 1시간 = 현실 3분 45초), 1년 365일, 4계절.
// 해는 3월 1일(봄의 시작)부터. 게임 시간은 save.gt (게임 내 총 '분')로 저장합니다.
const REAL_SEC_PER_GAME_DAY = 90 * 60;
const GAME_MIN_PER_REAL_SEC = 1440 / REAL_SEC_PER_GAME_DAY;     // ≈ 0.2667
const DAYS_PER_YEAR = 365;
const START_GT = 8 * 60;                                        // 새 게임은 1년차 3월 1일 오전 8시
// [월 이름, 일수] — 3월부터 시작
const MONTHS = [[3, 31], [4, 30], [5, 31], [6, 30], [7, 31], [8, 31], [9, 30], [10, 31], [11, 30], [12, 31], [1, 31], [2, 28]];
const SEASONS = [
  { id: 'spring', name: '봄',   icon: '🌸', tint: [255, 185, 215, 0.07] },
  { id: 'summer', name: '여름', icon: '☀️', tint: [255, 225, 110, 0.09] },
  { id: 'autumn', name: '가을', icon: '🍂', tint: [255, 135, 40, 0.12] },
  { id: 'winter', name: '겨울', icon: '❄️', tint: [190, 220, 255, 0.16] },
];
function calOf(gt) {
  const dayIndex = Math.floor(gt / 1440), minute = Math.floor(gt - dayIndex * 1440);
  const year = Math.floor(dayIndex / DAYS_PER_YEAR) + 1; let doy = dayIndex % DAYS_PER_YEAR, mi = 0;
  while (doy >= MONTHS[mi][1]) { doy -= MONTHS[mi][1]; mi++; }
  return { dayIndex, minute, hour: Math.floor(minute / 60), min: minute % 60, year, month: MONTHS[mi][0], mi, day: doy + 1, season: Math.floor(mi / 3) };
}
// 해당 달·일(월 이름 기준)이 처음 오는 시점(분) — from 이후(오전 6시)
function gtOfDate(fromGt, month, day) {
  const mi = MONTHS.findIndex(m => m[0] === month); let doy = day - 1;
  for (let i = 0; i < mi; i++) doy += MONTHS[i][1];
  const fromDay = Math.floor(fromGt / 1440), y = Math.floor(fromDay / DAYS_PER_YEAR);
  let target = (y * DAYS_PER_YEAR + doy) * 1440 + 6 * 60;
  if (target <= fromGt) target += DAYS_PER_YEAR * 1440;
  return target;
}
// 해가 지고 뜨는 밝기: 0(낮) ~ 0.45(한밤)
function nightAlpha(hourFloat) {
  const h = hourFloat, N = 0.45;
  if (h >= 21 || h < 5) return N;
  if (h < 7) return N * (7 - h) / 2;
  if (h < 18) return 0;
  return N * Math.min(1, (h - 18) / 3);
}
