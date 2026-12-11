// Günlük ritim: tayın, moral, gece/gündüz, siper mektupları, telgraf göndericileri ve düşman lağımları.
// Hepsi deterministik; rastgelelik yalnızca rnd(st) ile.
import { CFG, TS } from './config';
import { FRONTS } from './fronts';
import { LETTERS } from './letters';
import { rnd } from './rng';
import { bRect, hq, log, rdist } from './world';
import type { GameState, Unit } from './types';

const SOLDIER = (u: Unit) => !u.side && (u.k === 'piyade' || u.k === 'mg' || u.k === 'sipahi');

/** Günün ne kadarı geçti: 0 (şafak) … 1 (gece yarısı sonu). */
export const dayFrac = (st: GameState) => (st.t % CFG.DAY) / CFG.DAY;
/** Gece mi? Her gün şafakla başlar; NIGHT_FROM kesrinden sonrası gecedir. */
export const isNight = (st: GameState) => dayFrac(st) >= CFG.NIGHT_FROM;
/** 0 (öğle) … 1 (gece yarısı): çizim için yumuşak geçiş. Simülasyon yalnızca isNight kullanır. */
export function nightLevel(_day: number, frac: number) {
  const N = CFG.NIGHT_FROM, T = .07; // T: alacakaranlık ve şafak süresi (gün kesri)
  if (frac < T) return 1 - frac / T; // şafak: geceden çıkış
  if (frac < N - T) return 0;
  if (frac < N) return (frac - (N - T)) / T; // akşam karanlığı
  return 1;
}

/** Mesajın kimden geldiği: telgraf başlığı gibi görünür. */
export function senderFor(st: GameState, text = '') {
  if (/casus|istihbarat/i.test(text)) return 'İstihbarat Şubesi';
  if (/gözcü/i.test(text)) return 'Gözcü karakolu';
  return ({ anafartalar: 'Anafartalar Grubu Kumandanlığı', ariburnu: '19. Fırka Karargâhı', seddulbahir: '9. Fırka Karargâhı', bogaz: 'Müstahkem Mevki Kumandanlığı' } as Record<string, string>)[st.front] ?? 'Karargâh';
}

/** Her yeni günün başında: tayın dağıt, mektup getir, lağım kazdır. */
export function daily(st: GameState) {
  // tayın: asker başına günlük erzak; yetmezse askerler aç kalır (hasar ve moral düşer)
  let eaters = 0; for (const u of st.units) if (SOLDIER(u)) eaters++;
  const need = Math.ceil(eaters * CFG.RATION);
  if (need) {
    if (st.res.erzak >= need) { st.res.erzak -= need; if (st.flags.hungry) log(st, 'Tayın yeniden dağıtılabiliyor; askerler doydu.', 'good'); st.flags.hungry = false; }
    else { st.res.erzak = 0; if (!st.flags.hungry) log(st, `Erzak tükendi: ${need} tayın gerekiyordu. Aç askerler daha zayıf vuruşur ve morali düşer!`, 'bad'); st.flags.hungry = true; }
  }
  // siper mektupları: belli aralıkla, sırayla
  if (st.day >= 8 && st.day % CFG.LETTER_EVERY === 4) {
    const L = LETTERS[Math.floor(st.day / CFG.LETTER_EVERY) % LETTERS.length];
    log(st, L.text, 'letter', L.from); st.fx.push({ t: 'letter', bx: 0, by: 0 });
  }
  // lağım: düşman istihkâmcıları bir mevzinin altına tünel kazar
  const F = FRONTS[st.front];
  if (st.day >= st.nextLagim && st.day < F.raidUntil && !st.flags.tahliye && st.day > st.quietUntil) {
    // tünel ancak düşman siperlerinin yakınındaki bir mevziye kazılabilir
    const near = (b: typeof st.blds[number]) => { const R = bRect(b); return st.units.some(e => e.side && !e.retreat && rdist(e.x, e.y, R) < CFG.LAGIM_REACH); };
    const targets = st.blds.filter(b => b.done && b.k !== 'karargah' && near(b));
    const pref = targets.filter(b => b.k === 'siper' || b.k === 'topcu' || b.k === 'kule');
    const pool = pref.length ? pref : targets;
    if (pool.length) {
      const b = pool[Math.floor(rnd(st) * pool.length)], R = bRect(b);
      const x = (R.x0 + R.x1) / 2 + (rnd(st) - .5) * TS, y = R.y1 + TS * .4;
      st.lagim.push({ id: st.nid++, x, y, at: st.t + CFG.LAGIM_DAYS * CFG.DAY, prog: 0 });
      log(st, `İstihkâm: ${CFG.B[b.k].name} altında kazma sesleri! Düşman lağım kazıyor. Bir işçiyi işaretli yere gönder, ${CFG.LAGIM_DAYS} gün içinde söndürsün.`, 'warn', 'İstihkâm bölüğü');
      st.fx.push({ t: 'alarm', bx: x, by: y });
    }
    st.nextLagim = pool.length ? st.day + CFG.LAGIM_EVERY + Math.floor(rnd(st) * 8) : st.day + 1;
  }
}

/** Her tick: lağımlar ilerler ya da söner. */
export function tickLagim(st: GameState) {
  st.lagim = st.lagim.filter(l => {
    let w = 0; for (const u of st.units) if (!u.side && u.k === 'isci' && Math.hypot(u.x - l.x, u.y - l.y) < CFG.LAGIM_R) w++;
    if (w) { l.prog += w; if (st.t % 6 === 0) st.fx.push({ t: 'pick', bx: l.x, by: l.y }); }
    if (l.prog >= CFG.LAGIM_WORK) { st.fx.push({ t: 'defuse', bx: l.x, by: l.y }); log(st, 'Lağım bulundu ve karşı lağımla söndürüldü.', 'good', 'İstihkâm bölüğü'); return false; }
    if (st.t < l.at) return true;
    st.fx.push({ t: 'lagim', bx: l.x, by: l.y });
    for (const b of st.blds) if (rdist(l.x, l.y, bRect(b)) < 48) b.hp -= 320;
    for (const u of st.units) if (Math.hypot(u.x - l.x, u.y - l.y) < 64) u.hp -= 22;
    log(st, 'Düşman lağımı patladı!', 'bad');
    return false;
  });
}

/** Her 10 tick: askerlerin morali yavaşça hedef değere yaklaşır. */
export function tickMorale(st: GameState) {
  const H = hq(st), HR = H ? bRect(H) : null;
  const heal = st.blds.filter(b => b.done && CFG.B[b.k].heal).map(bRect);
  for (const u of st.units) {
    if (!SOLDIER(u)) continue;
    let target = 72, near = 0;
    for (const v of st.units) if (v !== u && SOLDIER(v) && Math.abs(v.x - u.x) < 110 && Math.abs(v.y - u.y) < 110) near++;
    target += Math.min(12, near * 3);                    // yanında arkadaşı olan daha dirençli
    if (near === 0) target -= 12;                        // yalnız kalan asker tedirgin
    if (HR && rdist(u.x, u.y, HR) < 160) target += 15;   // karargâh yakını
    if (heal.some(R => rdist(u.x, u.y, R) < 120)) target += 10;
    if (st.flags.hungry) target -= 30;
    if (st.cover[Math.floor(u.y / TS) * st.map.w + Math.floor(u.x / TS)]) target += 8; // siperde
    target = Math.max(5, Math.min(100, target));
    u.mor += (target - u.mor) * .06;
  }
}

/** Bir asker düştü ya da düşman öldü: yakındakilerin morali etkilenir. */
export function moraleEvent(st: GameState, x: number, y: number, ours: boolean) {
  for (const u of st.units) if (SOLDIER(u) && Math.hypot(u.x - x, u.y - y) < 140) u.mor = Math.max(0, Math.min(100, u.mor + (ours ? -CFG.MOR_LOSS : CFG.MOR_KILL)));
}
