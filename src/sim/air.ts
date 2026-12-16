import { dist } from './fmath';
// Gözcü uçağı (hikâye, kara cepheleri): 1915'ten itibaren İtilaf, donanma ateşini keşif uçaklarıyla yönetti.
// Uçak haritayı batıdan doğuya, karargâhın enleminden geçer. Altından geçtiği binalarımızı kaydeder;
// sağ çıkarsa bir sonraki donanma bombardımanı (ertesi gün) bu binalardan birine yönelir.
// Yalnızca makineli tüfek düşürebilir (dönemin uçaksavarı yoktu).
import { CFG, TS } from './config';
import { FRONTS } from './fronts';
import { rnd } from './rng';
import { bOwn, bRect, bSide, canPay, hq, logM, pay } from './world';
import { isNight } from './daily';
import type { GameState, Pid } from './types';

/** Her yeni gün: sırası geldiyse bir keşif uçağı gönder. */
export function schedulePlane(st: GameState) {
  const F = FRONTS[st.front]; if (st.mode || !F.beaches.length) return;
  st.nextPlane ??= F.landingDay + CFG.PLANE.first;
  if (st.day < st.nextPlane || st.day >= F.raidUntil || st.day <= st.quietUntil || st.flags.tahliye) return;
  const H = hq(st); if (!H) return;
  const y = (H.ty + 1.5 + (rnd(st) - .5) * 8) * TS;
  (st.planes ??= []).push({ id: st.nid++, x: -3 * TS, y, vx: CFG.PLANE.spd, hp: CFG.PLANE.hp, seen: [] });
  st.fx.push({ t: 'plane', bx: 0, by: y });
  logM(st, 'ucak', {}, 'warn');
  st.nextPlane = st.day + CFG.PLANE.every[st.zor] + Math.floor(rnd(st) * 4);
}

/** Her tick: uçaklar ilerler, altındaki binaları kaydeder; makineliler ateş eder. */
export function tickPlanes(st: GameState) {
  if (!st.planes?.length) return;
  const P = CFG.PLANE, W = st.map.w * TS;
  st.planes = st.planes.filter(p => {
    if (isNight(st)) p.x += p.vx * 1.6; else p.x += p.vx; // akşam olunca hızlanıp döner
    for (const b of st.blds) {
      if (bSide(b) || p.seen.includes(b.id)) continue;
      const R = bRect(b); if (dist((R.x0 + R.x1) / 2 - p.x, (R.y0 + R.y1) / 2 - p.y) < P.spot) p.seen.push(b.id);
    }
    // makineli tüfekler (bizim) menzildeyse uçağa ateş eder
    for (const u of st.units) {
      if (u.k !== 'mg' || u.side || (st.t + u.id) % 3 || dist(u.x - p.x, u.y - p.y) > P.aa) continue;
      st.fx.push({ t: 'mg', ax: u.x, ay: u.y, bx: p.x + (rnd(st) - .5) * 30, by: p.y - 40 + (rnd(st) - .5) * 20, side: 0 });
      if (rnd(st) < P.aaHit) p.hp -= P.aaDmg;
    }
    if (p.hp <= 0) { st.fx.push({ t: 'down', bx: p.x, by: p.y }); st.stats.kills++; logM(st, 'ucakDustu', {}, 'good'); return false; }
    if (p.x > W + 3 * TS) { // sağ çıktı: gördüğü bir bina (önce topçu ve kule) bombardıman hedefi olur
      const seen = st.blds.filter(b => p.seen.includes(b.id) && b.k !== 'karargah');
      const pref = seen.filter(b => b.k === 'topcu' || b.k === 'kule'), pool = pref.length ? pref : seen;
      if (pool.length) {
        const R = bRect(pool[Math.floor(rnd(st) * pool.length)]);
        st.spot = { x: (R.x0 + R.x1) / 2, y: (R.y0 + R.y1) / 2 }; st.nextBomb = Math.min(st.nextBomb, st.day + 1);
        logM(st, 'ucakKacti', {}, 'warn');
      }
      return false;
    }
    return true;
  });
}

// ── Bizim keşif uçuşumuz (tayyare meydanı) ──
// 1915'te Çanakkale'de Alman pilotlu birkaç Osmanlı tayyaresi keşif uçuşu yaptı. Bomba yok: yalnızca görür.
// Tayyare meydandan seçilen yere uçar ve döner. Geçtiği şerit bir süre sisten açık kalır (gemiler "son görülen yer" olarak kalır).
// Zırhlıların ya da düşman askerlerinin üstünden geçerken düşürülebilir; düşerse yenisi daha geç hazır olur.

/** Oyuncunun bitmiş tayyare meydanı. */
export const airfield = (st: GameState, p: Pid) => st.blds.find(b => b.k === 'tayyare' && b.done && bOwn(b) === p);
/** Uçuş kaç tick sonra hazır (0: hazır). */
export const reconWait = (st: GameState) => Math.max(0, (st.reconReady ?? 0) - st.t);

/** Taş pist: başında gözcü kulesi (soldaki 1,2 kare), pist doğuya uzanır. x0: kalkış başı, x1: pist sonu, y: orta çizgi. */
export function runway(b: { tx: number; ty: number }) {
  const D = CFG.B.tayyare; return { x0: (b.tx + 1.5) * TS, x1: (b.tx + D.w) * TS - 6, y: (b.ty + D.h / 2) * TS + 3 };
}

export function launchRecon(st: GameState, x: number, y: number, p: Pid) {
  const R = CFG.RECON, A = airfield(st, p);
  if (st.mode || !A || reconWait(st) > 0 || st.sorties?.length || !canPay(st, R.cost, p)) return false;
  pay(st, R.cost, p);
  const P = runway(A), W = st.map.w * TS, H = st.map.h * TS;
  const tx = Math.max(0, Math.min(W, x)), ty = Math.max(0, Math.min(H, y));
  // pistin başından doğuya kalkış koşusu; dönüşte pistin batısındaki yaklaşma noktasından doğuya doğru iner
  (st.sorties ??= []).push({ id: st.nid++, x: P.x0 + 10, y: P.y, tx, ty, hx: P.x0 - R.approach, hy: P.y, back: false, ph: 'roll', alt: 0, v: 0, bid: A.id });
  st.reconReady = st.t + R.cd * CFG.DAY;
  st.fx.push({ t: 'recon', bx: P.x0, by: P.y });
  return true;
}

export function tickSorties(st: GameState) {
  const R = CFG.RECON;
  if (st.reveals?.length) st.reveals = st.reveals.filter(r => r.until > st.t);
  if (!st.sorties?.length) return;
  st.sorties = st.sorties.filter(s => {
    const A = st.blds.find(b => b.id === s.bid), P = A ? runway(A) : { x0: s.hx + R.approach, x1: s.hx + R.approach + 120, y: s.hy };
    s.v ??= R.spd; s.alt ??= 1; s.ph ??= 'air';
    if (s.ph === 'roll') { // pistte hızlanır, pistin dörtte üçünde havalanır
      s.v = Math.min(R.spd, s.v + R.acc); s.x += s.v;
      if (s.x >= P.x0 + (P.x1 - P.x0) * .75) s.ph = 'air';
    } else if (s.ph === 'air') {
      s.alt = Math.min(1, s.alt + .02); // tırmanış
      const gx = s.back ? s.hx : s.tx, gy = s.back ? s.hy : s.ty, d = dist(gx - s.x, gy - s.y);
      if (d <= R.spd) { s.x = gx; s.y = gy; if (s.back) s.ph = 'land'; else s.back = true; } // hedefe vardı: dönüş; yaklaşma noktasına vardı: iniş
      else { s.x += (gx - s.x) / d * R.spd; s.y += (gy - s.y) / d * R.spd; }
    } else { // iniş: pistin başına doğru alçalır, tekerlekler değince yavaşlayarak durur
      s.y = P.y;
      if (s.x < P.x0) { s.x += R.spd * .8; s.alt = Math.max(0, (P.x0 - s.x) / R.approach); s.v = R.spd * .8; }
      else { s.alt = 0; s.v = Math.max(.6, s.v - .06); s.x += s.v; if (s.x >= P.x1 - 24 || !A) return false; }
    }
    if (st.t % 6 === 0) (st.reveals ??= []).push({ x: s.x, y: s.y, until: st.t + R.keep });
    if (st.t % 10 || s.alt < .5) return true;
    // düşman ateşi: zırhlıların topları ve tüfekleri
    let p = 0;
    for (const sh of st.ships) if (sh.k === 'zirhli' && dist(sh.x - s.x, sh.y - s.y) < R.shipAA) p += R.shipP;
    for (const u of st.units) if (u.side === 1 && dist(u.x - s.x, u.y - s.y) < R.infAA) p += R.infP;
    if (p > 0 && rnd(st) < Math.min(.25, p)) {
      st.fx.push({ t: 'down', bx: s.x, by: s.y, side: 0 });
      st.reconReady = Math.max(st.reconReady ?? 0, st.t + R.lostCd * CFG.DAY);
      logM(st, 'tayyareDustu', { n: R.lostCd }, 'bad');
      return false;
    }
    return true;
  });
}
