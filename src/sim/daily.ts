import { dist } from './fmath';
// Günlük ritim: tayın, moral, gece/gündüz, siper mektupları, telgraf göndericileri ve düşman lağımları.
// Hepsi deterministik; rastgelelik yalnızca rnd(st) ile.
import { CFG, TS } from './config';
import { FRONTS } from './fronts';
import { LETTERS } from './letters';
import { rnd } from './rng';
import { bRect, hq, hungry, log, logM, logPM, players, rdist, resOf, teamHq, uOwn } from './world';
import { M } from './msg';
import { inAura } from './hero';
import type { Building, GameState, Pid, Side, Unit } from './types';

/** Oyuncu askeri (yapay zekânın inf/elite birimleri sayılmaz). Tarafı u.side. */
export const SOLDIER = (u: Unit) => u.k === 'piyade' || u.k === 'mg' || u.k === 'sipahi' || u.k === 'bombaci' || u.k === 'keskin' || u.k === 'komutan';

/** Günün ne kadarı geçti: 0 (şafak) … 1 (gece yarısı sonu). */
/** Bir takvim günü kaç tick: hikâyenin kara bölümlerinde kısa (bölüm yarı sürede biter), Boğaz ve PvP'de CFG.DAY. */
export const dayLen = (st: GameState) => st.mode || FRONTS[st.front].naval ? CFG.DAY : CFG.DAY_LAND;
export const dayFrac = (st: GameState) => (st.t % dayLen(st)) / dayLen(st);
/** Gece-gündüz döngüsünün kesri (0 şafak … 1). Takvim gününden bağımsızdır: bir gece birkaç takvim gününe yayılır. */
export const cycleFrac = (t: number) => (t % CFG.CYCLE) / CFG.CYCLE;
/** Gece mi? Döngü şafakla başlar; NIGHT_FROM kesrinden sonrası gecedir. */
export const isNight = (st: GameState) => cycleFrac(st.t) >= CFG.NIGHT_FROM;
/** 0 (öğle) … 1 (gece yarısı): çizim için yumuşak geçiş. t: tick (kesirli olabilir). Simülasyon yalnızca isNight kullanır. */
export function nightLevel(t: number) {
  const frac = cycleFrac(t), N = CFG.NIGHT_FROM, T = .05; // T: alacakaranlık ve şafak süresi (döngü kesri, ~4,5 sn)
  if (frac < T) return 1 - frac / T; // şafak: geceden çıkış
  if (frac < N - T) return 0;
  if (frac < N) return (frac - (N - T)) / T; // akşam karanlığı
  return 1;
}

/** Mesajın kimden geldiği: telgraf başlığı gibi görünür. */
export function senderFor(st: GameState, text = '') {
  if (/casus|istihbarat/i.test(text)) return M.istihbarat;
  if (/gözcü/i.test(text)) return M.gozcu;
  return ({ anafartalar: M.anafartaK, ariburnu: M.firka19, seddulbahir: M.firka9, bogaz: M.mustahkem } as Record<string, string>)[st.front] ?? M.karargah;
}

/** Her yeni günün başında: tayın dağıt, mektup getir, lağım kazdır. */
export function daily(st: GameState) {
  // tayın: asker başına günlük erzak; yetmezse askerler aç kalır (hasar ve moral düşer)
  for (const p of players(st)) {
    let eaters = 0; for (const u of st.units) if (SOLDIER(u) && uOwn(u) === p) eaters++;
    const need = Math.ceil(eaters * (st.mode ? CFG.RATION : CFG.RATION_STORY[st.zor])), r = resOf(st, p), was = hungry(st, p);
    const set = (v: boolean) => { if (st.pl) st.pl[p].hungry = v || undefined; else st.flags.hungry = v; };
    if (!need) continue;
    if (r.erzak >= need) { r.erzak -= need; if (was) logPM(st, p, 'doydu', {}, 'good'); set(false); }
    else { r.erzak = 0; if (!was) logPM(st, p, 'ac', { n: need }, 'bad'); set(true); }
  }
  if (st.mode) return; // PvP: mektup ve düşman lağımı yok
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
      logM(st, 'lagim', { b: b.k, n: CFG.LAGIM_DAYS }, 'warn', 'istihkam');
      st.fx.push({ t: 'alarm', bx: x, by: y });
    }
    st.nextLagim = pool.length ? st.day + CFG.LAGIM_EVERY + Math.floor(rnd(st) * 8) : st.day + 1;
  }
}

/** Her tick: lağımlar ilerler ya da söner. */
export function tickLagim(st: GameState) {
  st.lagim = st.lagim.filter(l => {
    let w = 0; for (const u of st.units) if (u.side === 0 && u.k === 'isci' && dist(u.x - l.x, u.y - l.y) < CFG.LAGIM_R) w++;
    if (w) { l.prog += w; if (st.t % 6 === 0) st.fx.push({ t: 'pick', bx: l.x, by: l.y }); }
    if (l.prog >= CFG.LAGIM_WORK) { st.fx.push({ t: 'defuse', bx: l.x, by: l.y }); logM(st, 'lagimSondu', {}, 'good', 'istihkam'); return false; }
    if (st.t < l.at) return true;
    st.fx.push({ t: 'lagim', bx: l.x, by: l.y });
    for (const b of st.blds) if (rdist(l.x, l.y, bRect(b)) < 48) b.hp -= 320;
    for (const u of st.units) if (dist(u.x - l.x, u.y - l.y) < 64) u.hp -= 22;
    logM(st, 'lagimPatladi', {}, 'bad');
    return false;
  });
}

/** Her 10 tick: askerlerin morali yavaşça hedef değere yaklaşır. */
export function tickMorale(st: GameState) {
  // moral karargâhı: askerin sahibinin karargâhı; düştüyse takımın ayakta kalan bir karargâhı
  const HR = new Map<Pid, ReturnType<typeof bRect> | null>();
  const hqR = (u: Unit) => { const o = uOwn(u); if (!HR.has(o)) { const H: Building | undefined = hq(st, o) ?? (st.mode ? teamHq(st, u.side) : undefined); HR.set(o, H ? bRect(H) : null); } return HR.get(o)!; };
  const heal = st.blds.filter(b => b.done && CFG.B[b.k].heal);
  for (const u of st.units) {
    if (!SOLDIER(u)) continue;
    let target = 72, near = 0; const H = hqR(u);
    for (const v of st.units) if (v !== u && SOLDIER(v) && v.side === u.side && Math.abs(v.x - u.x) < 110 && Math.abs(v.y - u.y) < 110) near++;
    target += Math.min(12, near * 3);                    // yanında arkadaşı olan daha dirençli
    if (near === 0) target -= 12;                        // yalnız kalan asker tedirgin
    if (H && rdist(u.x, u.y, H) < 160) target += 15;     // karargâh yakını
    if (heal.some(b => (b.side ?? 0) === u.side && rdist(u.x, u.y, bRect(b)) < 120)) target += 10;
    if (hungry(st, uOwn(u))) target -= 30;
    if (inAura(st, u)) target += CFG.HERO.auraMor;      // kahramanın yanında
    if (st.cover[Math.floor(u.y / TS) * st.map.w + Math.floor(u.x / TS)] === u.side + 1) target += 8; // kendi siperinde
    target = Math.max(5, Math.min(100, target));
    u.mor += (target - u.mor) * .06;
  }
}

/** Bir birim öldü: yakındaki arkadaşlarının morali düşer, düşmanlarınınki yükselir. dead: ölenin tarafı. */
export function moraleEvent(st: GameState, x: number, y: number, dead: Side) {
  for (const u of st.units) if (SOLDIER(u) && dist(u.x - x, u.y - y) < 140) u.mor = Math.max(0, Math.min(100, u.mor + (u.side === dead ? -CFG.MOR_LOSS : CFG.MOR_KILL)));
}
