// ---------- 퀸의 깃털 (주간 시세) ----------
// 일요일: 퀸이 깃털을 팜(그 주의 매입가). 월요일 오전 ~ 토요일 오후: 촌장의 상점 시세가 하루 두 번(0시, 12시) 바뀜 = 12칸.
// 다음 일요일이 되면 지난주에 산 깃털은 모두 빛바랜 깃털이 되어 팔 수 없음. (한 주 = 일요일 0시 ~ 토요일 24시)
const FEATHER_BUY_MIN = 20, FEATHER_BUY_MAX = 30;    // 일요일 매입가 범위
const FEATHER_SLOTS = 12;
// 주마다 무작위로 정해지는 시세 흐름 [이름, 확률 가중치]
const FEATHER_PATTERNS = [['wave', 35], ['small', 28], ['big', 20], ['fall', 17]];
// 한 주의 { buy, pattern, prices[12] } — 같은 rng(시드)면 항상 같은 결과 (다시 접속해도 시세가 그대로)
function featherWeek(rng) {
  const r = (lo, hi) => lo + rng() * (hi - lo), buy = Math.round(r(FEATHER_BUY_MIN, FEATHER_BUY_MAX));
  let t = rng() * FEATHER_PATTERNS.reduce((s, p) => s + p[1], 0), pattern = FEATHER_PATTERNS[0][0];
  for (const [name, w] of FEATHER_PATTERNS) { if ((t -= w) < 0) { pattern = name; break; } }
  let m = [];                                        // 매입가 대비 배율
  if (pattern === 'wave') m = Array.from({ length: FEATHER_SLOTS }, () => r(.7, 1.35));                       // 오르락내리락
  else {
    let v = r(.8, .95); for (let i = 0; i < FEATHER_SLOTS; i++) { m.push(v); v = Math.max(.3, v - r(.03, .07)); }  // 계속 하락 (fall)
    const at = 2 + Math.floor(rng() * 6);            // 급등이 시작되는 칸 (화요일 오전 ~ 목요일 오후)
    const bump = pattern === 'big' ? [r(.95, 1.3), r(1.5, 2), r(2.5, 3.5), r(1.5, 2), r(.95, 1.3)] : pattern === 'small' ? [r(.95, 1.2), r(1.2, 1.5), r(1.5, 1.9), r(1.2, 1.5)] : [];
    bump.forEach((b, i) => { m[at + i] = b; });
  }
  return { buy, pattern, prices: m.map(x => Math.max(1, Math.round(buy * x))) };
}
// 요일과 시각 → 시세 칸 (일요일은 -1)
const featherSlot = (weekday, hour) => weekday === 0 ? -1 : (weekday - 1) * 2 + (hour >= 12 ? 1 : 0);
