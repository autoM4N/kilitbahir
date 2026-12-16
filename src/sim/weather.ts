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
import { CFG } from './config';
import { dayLen } from './daily';

/** Yağmur blokları: zaman BLOCK tick'lik dilimlere bölünür; bir dilimde en çok bir sağanak olur ve tam LEN tick (1 dk) sürer. */
const BLOCK = 1800, LEN = 600, EDGE = 40; // EDGE: başlarken ve biterken yumuşak geçiş (tick)
/** Dilimde yağmur olasılığı: ayın günlük olasılığından (eski sürümde yağmurlu zaman oranı aşağı yukarı korunur). */
const pBlock = (m: number) => Math.min(.9, P_MONTH[m] * 1.6);
/** b. dilimin sağanağı: başlangıç (tick) ve şiddet. Yoksa null. */
function spell(st: GameState, b: number): { a: number; k: number } | null {
  if (b < 0) return null;
  const t0 = b * BLOCK, m = dateOf(st.front, Math.floor(t0 / dayLen(st))).m;
  if (h(st.seed, st.front, b, 0) >= pBlock(m)) return null;
  return { a: t0 + Math.floor(h(st.seed, st.front, b, 1) * (BLOCK - LEN)), k: .4 + h(st.seed, st.front, b, 3) * .6 };
}
/** 26–28 Kasım 1915: tarihî büyük fırtına (bu günler boyunca sağanak). */
function storm(st: GameState, day: number) { const d = dateOf(st.front, day); return d.m === 11 && d.d >= 26 && d.d <= 28; }
/** Yağmur şiddeti: 0 (yok) … 1 (sağanak). t: oyun tick'i (çizimde kesirli olabilir). */
export function rainAt(st: GameState, t: number) {
  if (t < 0) return 0;
  if (storm(st, Math.floor(t / dayLen(st)))) return 1;
  const s = spell(st, Math.floor(t / BLOCK)); if (!s || t < s.a || t > s.a + LEN) return 0;
  return s.k * Math.min(1, (t - s.a) / EDGE, (s.a + LEN - t) / EDGE);
}
