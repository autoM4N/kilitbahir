import { dist } from './fmath';
// Kahraman: cephenin tarihî komutanı. Karargâhta çok pahalıya eğitilir; aynı anda bir tane olur (yalnızca hikâye modunda).
// - Aura: yakındaki askerlerimiz daha isabetli vurur, morali yüksek kalır (units.ts power, daily.ts tickMorale).
// - Emir (yetenek): kahramana göre değişir, birkaç günde bir kullanılır.
// - Düşerse: bütün askerlerin morali sarsılır; birkaç gün sonra daha pahalıya yeniden eğitilebilir.
import { CFG } from './config';
import { FRONTS } from './fronts';
import { M } from './msg';
import { logM } from './world';
import { SOLDIER } from './daily';
import type { Cost, GameState, HeroId, OurUnitKind, Unit } from './types';

/** Bu oyunda eğitilebilecek kahraman (PvP'de ve kahramanı olmayan cephede yok). */
export const heroOf = (st: GameState): HeroId | undefined => st.mode ? undefined : FRONTS[st.front].hero;
/** Sahadaki kahraman. */
export const heroUnit = (st: GameState) => st.units.find(u => u.k === 'komutan' && u.hp > 0);
const H = (st: GameState) => (st.hero ??= { lost: 0, deadDay: -99, ready: 0 });
/** Kahramanın adı (telgraflar için; çeviri simülasyon paketinde). */
export const heroTitle = (h: HeroId) => ({ kemal: M.kemal, cevat: M.cevat, yahya: M.yahya })[h];

/**
 * Kahraman şu an eğitilebilir mi? null: evet. Değilse nedeni:
 * 'none' bu cephede yok · 'busy' sahada ya da eğitimde · 'wait' düştü, bekleme sürüyor (gün sayısı da döner).
 */
export function heroBlock(st: GameState): null | { why: 'none' | 'busy' | 'wait'; days?: number } {
  if (!heroOf(st)) return { why: 'none' };
  if (heroUnit(st) || st.blds.some(b => b.q.some(q => q.k === 'komutan'))) return { why: 'busy' };
  const left = H(st).deadDay + CFG.HERO.again - st.day;
  return left > 0 ? { why: 'wait', days: left } : null;
}

/** Birimin bedeli: kahraman her düşüşte daha pahalıya gelir. */
export function unitCost(st: GameState, k: OurUnitKind): Cost {
  if (k !== 'komutan') return CFG.U[k].cost;
  const h = heroOf(st), c: Cost = h ? CFG.HERO.cost[h] : CFG.U.komutan.cost; // kahramana göre: Mustafa Kemal daha pahalı
  const m = 1 + CFG.HERO.costUp * (st.hero?.lost ?? 0), out: Cost = {};
  for (const r in c) out[r as keyof Cost] = Math.round(c[r as keyof Cost]! * m);
  return out;
}

/** Bu asker kahramanımızın aurasında mı? */
export function inAura(st: GameState, u: Unit) {
  if (u.k === 'komutan' || !heroOf(st)) return false;
  const h = heroUnit(st); return !!h && h.side === u.side && dist(h.x - u.x, h.y - u.y) < CFG.HERO.aura;
}

/** Emir kaç tick sonra hazır (0: hazır). */
export const abilityWait = (st: GameState) => Math.max(0, (st.hero?.ready ?? 0) - st.t);

/** Kahramanın emri. Kemal: taarruz (geri çekilmez, sert vurur) · Yahya: mevzi savunması (yarı hasar) · Cevat: tabyalar seri ateş. */
export function useAbility(st: GameState) {
  const id = heroOf(st), h = heroUnit(st); if (!id || !h || abilityWait(st) > 0) return false;
  const C = CFG.HERO, until = st.t + C.dur, R = C.aura * 1.2;
  for (const u of st.units) {
    if (u.side !== h.side || u.k === 'isci' || u.k === 'kagni' || u.k === 'nusret' || dist(u.x - h.x, u.y - h.y) > R) continue;
    if (id === 'kemal') { u.ins = until; u.mor = 100; }
    else if (id === 'yahya') { u.guard = until; u.mor = Math.max(u.mor, 85); }
  }
  if (id === 'cevat') st.tabyaRush = until;
  H(st).ready = st.t + C.cd * CFG.DAY;
  st.fx.push({ t: 'hero', bx: h.x, by: h.y, k: id });
  logM(st, id === 'kemal' ? 'emirTaarruz' : id === 'yahya' ? 'emirSavunma' : 'emirTabya', { s: heroTitle(id) }, 'good');
  return true;
}

/** Kahraman eğitildi. */
export function heroArrived(st: GameState) {
  const id = heroOf(st); if (!id) return;
  H(st).ready = Math.min(H(st).ready, st.t); // gelir gelmez emir verebilir
  // moral: Mustafa Kemal gelince bütün askerlerin morali tam (100); öbür komutanlarda %25 artar
  for (const u of st.units) if (!u.side && SOLDIER(u)) u.mor = id === 'kemal' ? 100 : Math.min(100, u.mor * (1 + CFG.HERO.arriveMor));
  logM(st, id === 'kemal' ? 'komutanGeldiTam' : 'komutanGeldi', { s: heroTitle(id) }, 'good');
}

/** Kahraman düştü: bütün askerlerin morali sarsılır, bekleme başlar. */
export function heroFell(st: GameState, u: Unit) {
  const id = heroOf(st); if (!id) return;
  H(st).lost++; H(st).deadDay = st.day;
  for (const v of st.units) if (v.side === u.side && v.mor !== undefined) v.mor = Math.max(0, v.mor - CFG.HERO.lostMor);
  logM(st, 'komutanDustu', { s: heroTitle(id), n: CFG.HERO.again }, 'bad');
}
