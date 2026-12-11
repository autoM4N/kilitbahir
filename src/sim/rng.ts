import type { GameState } from './types';

/** mulberry32: tohumlu, deterministik rastgele sayı. Aynı tohum + aynı komutlar = aynı oyun (online için şart). */
export function rnd(st: { seed: number }): number {
  let t = st.seed = (st.seed + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Haritayı her oyunda aynı tutmak için ayrı, sabit tohumlu üreteç. */
export function localRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) & 0x7fffffff) / 0x7fffffff;
}

export type { GameState };
