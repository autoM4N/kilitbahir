import { dist } from './fmath';
// Gözcü uçağı (hikâye, kara cepheleri): 1915'ten itibaren İtilaf, donanma ateşini keşif uçaklarıyla yönetti.
// Uçak haritayı batıdan doğuya, karargâhın enleminden geçer. Altından geçtiği binalarımızı kaydeder;
// sağ çıkarsa bir sonraki donanma bombardımanı (ertesi gün) bu binalardan birine yönelir.
// Yalnızca makineli tüfek düşürebilir (dönemin uçaksavarı yoktu).
import { CFG, TS } from './config';
import { FRONTS } from './fronts';
import { rnd } from './rng';
import { bRect, bSide, hq, logM } from './world';
import { isNight } from './daily';
import type { GameState } from './types';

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
