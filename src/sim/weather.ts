// Hava: ara ara yağmur. Durum tutmaz, rnd(st)’yi de kullanmaz: tohum, cephe ve günden hesaplanan saf bir fonksiyondur.
// Böylece simülasyonun rastgele dizisi (ve denge) değişmez, kayda bir şey eklenmez; aynı oyunda yağmur hep aynı saatte yağar.
// Şimdilik yalnızca görsel ve ses: oynanışa etkisi yok.
import { FRONTS } from './fronts';
import type { GameState } from './types';

/** Ay ay (1–12) bir günde yağmur başlama olasılığı: Çanakkale’de kış yağışlı, yaz kurak. */
const P_MONTH = [0, .38, .32, .28, .2, .12, .06, .03, .03, .08, .2, .32, .38];

/** 0..1 arası belirlenimci sözde rastgele sayı (tohum, cephe, gün ve kanal). */
function h(seed: number, front: string, day: number, k: number) {
  let x = (seed ^ Math.imul(day + 1013, 2654435761) ^ Math.imul(k + 7, 40503) ^ front.length * 97 ^ front.charCodeAt(0) * 131) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 2246822507) >>> 0; x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
/** Cephenin d. gününün tarihi (ay 1–12, ayın günü). */
function dateOf(front: GameState['front'], d: number) {
  const [y, m, day] = FRONTS[front].start, x = new Date(Date.UTC(y, m - 1, day + d));
  return { m: x.getUTCMonth() + 1, d: x.getUTCDate() };
}
/** Bir günün yağmuru: başlangıç (gün kesri), süre (gün; 1’i aşarsa ertesi güne taşar) ve şiddet. Yağmur yoksa null. */
function spell(st: GameState, day: number): { a: number; len: number; k: number } | null {
  if (day < 0) return null;
  const dt = dateOf(st.front, day);
  if (dt.m === 11 && dt.d >= 26 && dt.d <= 28) return { a: 0, len: 1.02, k: 1 }; // 26–28 Kasım 1915: tarihî büyük fırtına
  if (h(st.seed, st.front, day, 0) >= P_MONTH[dt.m]) return null;
  return { a: h(st.seed, st.front, day, 1) * .8, len: .15 + h(st.seed, st.front, day, 2) * .75, k: .35 + h(st.seed, st.front, day, 3) * .65 };
}
const EDGE = .04; // başlarken ve biterken yumuşak geçiş (gün kesri)
function level(s: { a: number; len: number; k: number } | null, f: number) {
  if (!s || f < s.a || f > s.a + s.len) return 0;
  return s.k * Math.min(1, (f - s.a) / EDGE, (s.a + s.len - f) / EDGE);
}
/** Yağmur şiddeti: 0 (yok) … 1 (sağanak). frac: günün kesri (0 şafak … 1). Önceki günden taşan yağmuru da sayar. */
export function rainAt(st: GameState, day: number, frac: number) {
  return Math.max(level(spell(st, day), frac), level(spell(st, day - 1), frac + 1));
}
