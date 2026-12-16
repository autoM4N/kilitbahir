import { dist } from './fmath';
// 18 Mart 1915 Boğaz savunması: düşman gemileri, mayınlar, Nusret ve kıyı tabyaları.
// Harita yataydır: gemiler batıdan (Adalar Denizi) girer, kanalın içinde bir şeritte doğuya (Marmara’ya) ilerler.
// “Şerit” (lane) kanalın enine konumudur: −1 kuzey (Gelibolu) kıyısı, +1 güney (Anadolu) kıyısı.
// - Bombardıman gemileri ateş hattında birkaç gün durur, sonra döner. Dönerken Erenköy Koyu’na sapar
//   (tarihte Bouvet, Irresistible ve Ocean buradaki mayınlara çarptı).
// - Taraklar (mayın tarama gemileri) kanalın ortasını tarar; ışıldakla aydınlatılınca tarayamaz.
// - Taarruz gemileri (18 Mart) dar boğazı geçmeye çalışır; yeterince geçerse cephe düşer.
// - Gece zırhlılar demirler (ilerlemez, ateş etmez); taraklar ise geceleri çalışır.
import { CFG, TS } from './config';
import { FRONTS } from './fronts';
import { T_HILL, T_SEA } from './map';
import { rnd } from './rng';
import { isNight } from './daily';
import { bOwn, bRect, bSide, canPay, end, logM, pay, rdist } from './world';
import { M, type MsgArgs, type MsgId } from './msg';
import type { Building, GameState, Ship, Unit } from './types';

const NAMES = ['Queen Elizabeth', 'Agamemnon', 'Lord Nelson', 'Inflexible', 'Irresistible', 'Ocean', 'Bouvet', 'Suffren', 'Gaulois', 'Charlemagne',
  'Majestic', 'Triumph', 'Albion', 'Swiftsure', 'Vengeance', 'Prince George', 'Cornwallis', 'Canopus'];
const FIRE_COL = 22;  // bombardıman gemilerinin demirlediği sütun (gemiye göre +0/2/4)
const SWEEP_COL = 46; // taraklar dar boğaza girmez, burada döner

/** Bir sütundaki deniz aralığı (kare, y0–y1). Kanal her sütunda tek parça. */
export function seaSpan(st: GameState, col: number): [number, number] {
  const { w, h, t } = st.map, c = Math.max(0, Math.min(w - 1, col));
  let y0 = -1, y1 = -1;
  for (let y = 0; y < h; y++) if (t[y * w + c] === T_SEA) { if (y0 < 0) y0 = y; y1 = y; }
  return y0 < 0 ? [h / 2, h / 2] : [y0, y1];
}
/** Kanalın bir sütundaki ortası ve şeridin kullanabileceği yarı genişlik (piksel). */
export function channel(st: GameState, col: number, marg = 24) {
  const [a, b] = seaSpan(st, col); return { c: (a + b + 1) / 2 * TS, half: Math.max(0, (b - a + 1) / 2 * TS - marg) };
}
const isSea = (st: GameState, x: number, y: number) => {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  if (ty < 0 || ty >= st.map.h) return false;
  if (tx < 0 || tx >= st.map.w) return true; // harita dışı (batı ve doğu ucu): açık deniz
  return st.map.t[ty * st.map.w + tx] === T_SEA;
};

export function spawnFleet(st: GameState, n: number, k: Ship['k'], push: boolean) {
  for (let i = 0; i < n; i++) {
    const lane = (rnd(st) - .5) * (k === 'tarak' ? .3 : push ? .7 : .6), C = channel(st, 0);
    let ni = (st.nid * 7 + i * 3) % NAMES.length; for (let j = 0; j < NAMES.length && st.ships.some(o => o.name === NAMES[ni]); j++) ni = (ni + 1) % NAMES.length; // aynı adlı iki gemi olmasın
    const s: Ship = { id: st.nid++, k, name: k === 'tarak' ? M.tarak : NAMES[ni], x: ((push ? 16 : -1.5) - i * 2.6) * TS, y: C.c + lane * C.half, // 18 Mart taarruz filosu sabah girişi geçmiş, Kumkale açığından başlar
      hp: CFG.SHIP[k].hp, cd: 20 + i * 7, lane, push, stay: 0, back: false };
    st.ships.push(s);
  }
  if (k === 'zirhli') { const C = channel(st, 2); st.fx.push({ t: 'horn', bx: 2 * TS, by: C.c }); } // zırhlılar girişte düdük çalar
}

/** Gece bu gemi bir ışıldağın ışığında mı? */
export function lit(st: GameState, x: number, y: number) {
  for (const b of st.blds) { const B = CFG.B[b.k].beam; if (B && b.done && rdist(x, y, bRect(b)) < B) return true; }
  return false;
}
/** Tabya bu gemiyi şu an görebilir mi? (Gündüz her zaman; gece yalnızca aydınlatılmışsa.) */
export const targetable = (st: GameState, s: Ship) => !isNight(st) || lit(st, s.x, s.y);

export function tickShips(st: GameState) {
  const F = FRONTS[st.front], night = isNight(st);
  for (const s of st.ships) {
    const D = CFG.SHIP[s.k], col = Math.floor(s.x / TS);
    // gövde payı: gemi kıyıya taşmasın diye kanal kenarından bu kadar içeride kalır
    const marg = s.k === 'zirhli' ? 30 : 20;
    // ağır hasar alan taarruz gemisi geri döner
    if (s.push && !s.back && s.hp < D.hp * .35) { s.back = true; logM(st, 'geriDonuyor', { s: s.name }, 'good'); }
    if (s.back) s.lane = Math.min(.8, s.lane + .04); // dönerken sancağa, Erenköy Koyu’na (güneye) sapar
    // rota: gidilecek yöndeki sütunların kanal ortasına göre (kanal daralıp kaydığında gemi önceden döner)
    const ahead = s.back ? col - 2 : col + 2, L = channel(st, ahead, marg), ty = L.c + s.lane * L.half, spd = D.spd * (s.push ? 1.15 : 1);
    const fits = (x: number, y: number) => isSea(st, x, y) && (channel(st, Math.floor(x / TS), marg).half <= 0 || (isSea(st, x, y - marg * .8) && isSea(st, x, y + marg * .8)));
    const x0 = s.x;
    if (s.k === 'zirhli' && night && !s.back) { /* gece zırhlılar demirler, şafakta devam eder */ }
    else if (s.back) s.x -= spd;
    // bombardıman zırhlıları üst üste binmesin diye farklı sütunlarda demirler
    else if (s.k === 'zirhli' && !s.push && col >= FIRE_COL + (s.id % 3) * 2) { if (!s.stay) s.stay = st.t + CFG.STAY_DAYS * CFG.DAY; else if (st.t >= s.stay) s.back = true; }
    else if (s.k === 'tarak' && col >= SWEEP_COL) s.back = true;
    else s.x += spd;
    const side = Math.max(s.back ? 3 : 1.4, spd * 1.2), ny = s.y + Math.max(-side, Math.min(side, ty - s.y));
    if (isSea(st, x0, ny)) s.y = ny;
    if (s.x !== x0 && !fits(s.x, s.y) && fits(x0, s.y)) { s.x = x0; s.lane *= .85; } // önü kara: kanal ortasına doğru yana kayar, sonra ilerler
    // mayın taraması: aydınlatılmamış tarak geçtiği yerdeki mayını söker
    if (s.k === 'tarak' && !(night && lit(st, s.x, s.y)) && !(st.t % 4)) {
      st.mines = st.mines.filter(m => { if (dist(m.x - s.x, m.y - s.y) < 40) { st.fx.push({ t: 'splash', bx: m.x, by: m.y }); s.hp -= 30; return false; } return true; });
    }
    // mayına çarpma
    st.mines = st.mines.filter(m => {
      if (dist(m.x - s.x, m.y - s.y) >= CFG.MINE_R) return true;
      s.hp -= s.k === 'tarak' ? 999 : CFG.MINE_DMG; s.hitBy = 0; st.fx.push({ t: 'mine', bx: m.x, by: m.y }); // mayının batırdığı tabyaya yazılmaz
      if (s.k === 'zirhli') logM(st, 'mayinaCarpti', { s: s.name }, 'good');
      return false;
    });
    // ateş: gündüz en yakın tabya ya da binaya, menzildeyse Nusret’e
    if (D.range && --s.cd <= 0 && !night && !s.back) {
      s.cd = D.cd;
      let best: { x: number; y: number } | null = null, bd = D.range;
      for (const b of st.blds) { const R = bRect(b), d = rdist(s.x, s.y, R) * (CFG.B[b.k].naval ? .7 : 1); if (d < bd) { bd = d; best = { x: (R.x0 + R.x1) / 2, y: (R.y0 + R.y1) / 2 }; } }
      for (const u of st.units) if (u.k === 'nusret' && dist(u.x - s.x, u.y - s.y) < bd * .8) { bd = dist(u.x - s.x, u.y - s.y); best = { x: u.x, y: u.y }; }
      if (best) {
        st.fx.push({ t: 'shell', ax: s.x, ay: s.y - 10, bx: best.x, by: best.y });
        for (let i = 0; i < 2; i++) st.shells.push({ x: best.x + (rnd(st) - .5) * 70, y: best.y + (rnd(st) - .5) * 70, at: st.t + 6 + i * 3 });
      }
    }
  }
  // batan, geçen ve dönüp çıkan gemiler
  st.ships = st.ships.filter(s => {
    if (s.hp <= 0) { st.stats.kills++; credit(st, s); st.fx.push({ t: 'sink', bx: s.x, by: s.y, k: s.k }); if (s.k === 'zirhli') logM(st, 'batti', { s: s.name }, 'good'); return false; }
    if (s.x > CFG.PASS_COL * TS) {
      st.passed++; st.stats.escaped++; st.fx.push({ t: 'pass', bx: s.x, by: s.y });
      logM(st, 'gecti', { s: s.name }, 'bad');
      if (st.passed >= F.naval!.passLimit) end(st, 'lost', M.bogazGecildi);
      return false;
    }
    if (s.back && s.x < -3 * TS) return false;
    return true;
  });
}

/** Tabya: menzildeki (ve görülebilen) en yakın gemiye ateş eder. */
/** Tabya seviyesi ve o seviyedeki menzil/hasar. */
export const tabyaLv = (b: Building) => b.lv ?? 1;
export const tabyaRange = (b: Building) => CFG.TABYA_LV.range[tabyaLv(b) - 1];
export const tabyaDmg = (b: Building) => CFG.TABYA_LV.dmg[tabyaLv(b) - 1];
/** Bir sonraki seviyenin bedeli (son seviyedeyse null). */
export const tabyaNext = (b: Building) => tabyaLv(b) < CFG.TABYA_LV.range.length ? CFG.TABYA_LV.cost[tabyaLv(b)] : null;

/** Batan gemiyi son vuran tabyaya yaz; yeterince gemi batıran tabya kendiliğinden seviye atlar. */
function credit(st: GameState, s: Ship) {
  const b = s.hitBy ? st.blds.find(x => x.id === s.hitBy && x.k === 'tabya') : undefined; if (!b) return;
  b.xp = (b.xp ?? 0) + 1;
  const L = CFG.TABYA_LV;
  if (tabyaLv(b) < L.range.length && b.xp >= L.xp[tabyaLv(b)]) {
    b.lv = tabyaLv(b) + 1;
    const R = bRect(b); st.fx.push({ t: 'built', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
    logM(st, 'tabyaTecrube', { xp: b.xp, lv: b.lv, n: Math.round(tabyaRange(b) / TS) }, 'good');
  }
}

/** Tabyayı kaynakla bir seviye yükselt. */
export function upgradeTabya(st: GameState, b: Building) {
  const c = b.k === 'tabya' && b.done ? tabyaNext(b) : null; if (!c || !canPay(st, c)) return false;
  pay(st, c); b.lv = tabyaLv(b) + 1; b.hp = Math.min(CFG.B.tabya.hp, b.hp + 300);
  const R = bRect(b); st.fx.push({ t: 'built', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
  logM(st, 'tabyaYukseldi', { lv: b.lv, n: Math.round(tabyaRange(b) / TS) }, 'good');
  return true;
}

/** Gözcü kulesi seviyesi ve o seviyedeki görüş (kare, tepe payı hariç). */
export const kuleLv = (b: Building) => b.lv ?? 1;
export const kuleSight = (b: Building) => CFG.KULE_LV.sight[kuleLv(b) - 1];
/** Bir sonraki kule seviyesinin bedeli (son seviyedeyse null). */
export const kuleNext = (b: Building) => kuleLv(b) < CFG.KULE_LV.sight.length ? CFG.KULE_LV.cost[kuleLv(b)] : null;
const HILL_SIGHT = 3; // tepedeki kule bu kadar kare daha uzağı görür (sis de aynı payı verir)

/** Bu noktayı gören en yüksek seviyeli gözcü kulesi (o tarafın; yoksa 0). Gece görüş biraz kısalır, sisle aynı. */
export function watchLv(st: GameState, side: number, x: number, y: number) {
  let best = 0; const night = isNight(st);
  for (const b of st.blds) {
    if (b.k !== 'kule' || !b.done || bSide(b) !== side || kuleLv(b) <= best) continue;
    const hill = st.map.t[b.ty * st.map.w + b.tx] === T_HILL, r = (kuleSight(b) * (night ? .9 : 1) + (hill ? HILL_SIGHT : 0)) * TS;
    if (dist(x - (b.tx + .5) * TS, y - (b.ty + .5) * TS) < r) best = kuleLv(b);
  }
  return best;
}

/** Gözcü kulesini kaynakla bir seviye yükselt. */
export function upgradeKule(st: GameState, b: Building) {
  const c = b.k === 'kule' && b.done ? kuleNext(b) : null, p = bOwn(b); if (!c || !canPay(st, c, p)) return false;
  pay(st, c, p); b.lv = kuleLv(b) + 1; b.hp = Math.min(CFG.B.kule.hp, b.hp + 80);
  const R = bRect(b); st.fx.push({ t: 'built', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
  return true;
}

export function fireTabya(st: GameState, b: Building) {
  const D = CFG.B[b.k], R = bRect(b), cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, side = bSide(b);
  let best: Ship | null = null, bd = Infinity, bw = 0;
  for (const s of st.ships) {
    if (!targetable(st, s)) continue;
    const d = dist(s.x - cx, s.y - cy), w = watchLv(st, side, s.x, s.y); // telgraflı kulenin gördüğü gemiye menzil artar
    if (d < bd && d < tabyaRange(b) * CFG.KULE_LV.range[Math.max(0, w - 1)]) { bd = d; best = s; bw = w; }
  }
  if (!best) return false;
  b.cd = st.tabyaRush && st.tabyaRush > st.t ? Math.ceil(D.cd! / 2) : D.cd!; // Cevat Paşa'nın emri: seri ateş
  st.fx.push({ t: 'shell', ax: cx, ay: cy - 8, bx: best.x, by: best.y - 6 });
  // rasat istasyonunun gördüğü gemi daha kolay vurulur
  if (rnd(st) < D.hit! + (bw ? CFG.KULE_LV.hit[bw - 1] : 0)) { best.hp -= tabyaDmg(b); best.hitBy = b.id; st.fx.push({ t: 'shiphit', bx: best.x, by: best.y }); }
  else st.fx.push({ t: 'splash', bx: best.x + (rnd(st) - .5) * 50, by: best.y + (rnd(st) - .5) * 30 });
  return true;
}

/** Nusret: yalnızca denizde, düz çizgide yüzer. */
export function tickNusret(st: GameState, u: Unit) {
  if (u.s !== 'move' || !u.path.length) { u.s = 'idle'; u.path = []; return; }
  const p = u.path[0], dx = p.x - u.x, dy = p.y - u.y, d = dist(dx, dy), spd = CFG.U.nusret.spd;
  if (d < 4) { u.s = 'idle'; u.path = []; return; }
  const nx = u.x + dx / d * Math.min(spd, d), ny = u.y + dy / d * Math.min(spd, d);
  if (!isSea(st, nx, ny) || nx < 0 || nx > st.map.w * TS) { u.s = 'idle'; u.path = []; return; }
  u.face = dx > 0 ? 1 : -1; u.x = nx; u.y = ny; u.mv++;
}

/** Mayın dök: gece, denizde, yakında başka mayın yokken; mayın başına cephane. */
export function layMine(st: GameState, u: Unit) {
  // neden dökülemediğini söyle (günde bir kez, telgraf kalabalığı olmasın)
  const no = (why: MsgId, a: MsgArgs = {}) => { if (!st.flags['mw' + st.day]) logM(st, why, a, 'warn'); st.flags['mw' + st.day] = true; return false; };
  if (!isNight(st)) return no('mayinGunduz');
  if (!isSea(st, u.x, u.y)) return no('mayinKara');
  if (st.mines.length >= CFG.MINE_MAX) return no('mayinStok', { n: CFG.MINE_MAX });
  if (st.res.cephane < CFG.MINE_COST) return no('mayinCephane', { n: CFG.MINE_COST });
  if (st.mines.some(m => dist(m.x - u.x, m.y - u.y) < 40)) return no('mayinVar');
  st.res.cephane -= CFG.MINE_COST;
  st.mines.push({ id: st.nid++, x: u.x, y: u.y + 6 });
  st.fx.push({ t: 'splash', bx: u.x, by: u.y + 6 });
  return true;
}

/** Hazır mayın hattı (karar sonucu): verilen sütun aralığında, kanalın belirli bir yanına (lane: −1 kuzey … +1 güney). */
export function mineLine(st: GameState, n: number, colA: number, colB: number, lane: number) {
  for (let i = 0; i < n; i++) {
    const col = colA + (colB - colA) * i / Math.max(1, n - 1), C = channel(st, Math.round(col)), y = C.c + lane * C.half + (i % 2 ? 14 : -14);
    if (st.mines.length < CFG.MINE_MAX + 12 && isSea(st, col * TS, y)) st.mines.push({ id: st.nid++, x: col * TS + 16, y });
  }
}
