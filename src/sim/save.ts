// Oyun kaydı: GameState’in düz JSON’a çevrilmesi ve geri yüklenmesi.
// Harita, engel ızgarası, akış alanı ve birim dizini kaydedilmez; cepheden ve birimlerden yeniden üretilir.
import { FRONTS } from './fronts';
import { buildMap } from './map';
import type { GameState } from './types';
import { rebuild } from './world';

export const SAVE_VERSION = 7; // 2: Boğaz haritası yataylaştı; 3-4: her günün kendi gecesi var, gün uzunluğu değişti; 5: üzüm bağı yerine böğürtlenlik; 6: kara haritaları 64×44’ten 88×60’a büyüdü, Boğaz’a kuzeyden 10 satır kara eklendi; 7: senaryoya hikâyeler eklendi (st.si olay sırası kaydı)
const SKIP = new Set(['map', 'uIdx', 'block', 'flow', 'cover', 'fx', 'dirty']);

/** Durumu JSON metnine çevirir. Simülasyonun tamamı belirlenimci olduğundan yüklenen oyun aynen devam eder. */
export function saveGame(st: GameState): string {
  const o: Record<string, unknown> = { v: SAVE_VERSION };
  for (const [k, v] of Object.entries(st)) if (!SKIP.has(k)) o[k] = v;
  return JSON.stringify(o);
}

/** Kayıttan oyunu kurar. Bozuk ya da uyumsuz kayıtta hata fırlatır. */
export function loadGame(s: string): GameState {
  const o = JSON.parse(s) as Record<string, unknown> & Partial<GameState> & { v?: number };
  if (o.v !== SAVE_VERSION || !o.front || !FRONTS[o.front] || !Array.isArray(o.units)) throw new Error('Kayıt uyumsuz');
  const map = buildMap(FRONTS[o.front]), N = map.w * map.h;
  delete o.v;
  if (o.zor === undefined) o.zor = 0; // zorluk gelmeden önceki kayıtlar bugünkü “kolay” dengesiyle oynanıyordu
  const st = { ...o, map, uIdx: new Map(), block: new Uint8Array(N), flow: new Int32Array(N), cover: new Uint8Array(N), fx: [], dirty: true } as GameState;
  for (const u of st.units) st.uIdx.set(u.id, u);
  rebuild(st);
  return st;
}
