import { dist } from './fmath';
import { CFG, TS, type OurUnitDef } from './config';
import { T_HILL } from './map';
import { fireTabya } from './naval';
import { heroArrived, inAura } from './hero';
import { approach, follow, moveToward, pathToPoint, pathToRect } from './path';
import { rnd } from './rng';
import { FRONTS } from './fronts';
import { addNode, bById, bOwn, bRect, bSide, byId, canPay, damaged, damageUnit, freeAround, hq, hungry, teamHq, isAI, logPM, mkUnit, msgTR, nById, nRect, pay, popCap, popUsed, rdist, repairFull, repairRate, resOf, uOwn, unitDef } from './world';
import type { Building, Cost, GameState, OurUnitKind, Pid, ResKind, ResNode, Unit } from './types';

/** İşçinin yükünü bırakacağı, sahibinin en yakın bitmiş depo ya da karargâhı (kuş uçuşu). */
export function nearestDrop(st: GameState, u: Unit) {
  let best: Building | null = null, bd = 1e9; const o = uOwn(u);
  for (const b of st.blds) { if (!b.done || !CFG.B[b.k].drop || bOwn(b) !== o) continue; const d = rdist(u.x, u.y, bRect(b)); if (d < bd) { bd = d; best = b; } }
  return best;
}
/** Kaynak bu oyuncunun toplayabileceği bir şey mi? Tarla, kuranın malıdır. */
export function nodeFor(st: GameState, n: ResNode, p: Pid) {
  if (!n.bid) return true;
  const b = bById(st, n.bid); return !b || bOwn(b) === p;
}
export function nearestNode(st: GameState, x: number, y: number, res: ResKind, max: number, p: Pid = 0) {
  let best: ResNode | null = null, bd = max;
  for (const n of st.nodes) { if (n.res !== res || !nodeFor(st, n, p)) continue; const d = rdist(x, y, nRect(n)); if (d < bd) { bd = d; best = n; } }
  return best;
}
function removeNode(st: GameState, n: ResNode) {
  st.nodes.splice(st.nodes.indexOf(n), 1);
  if (n.bid) { const b = bById(st, n.bid); if (b) st.blds.splice(st.blds.indexOf(b), 1); }
  st.dirty = true;
}

/** İşçi ve kağnı: toplar, taşır; işçi ayrıca bina kurar. Kağnı yalnızca cephane taşır, bir seferde daha çok. */
export function tickWorker(st: GameState, u: Unit) {
  const D: OurUnitDef = CFG.U[u.k as 'isci' | 'kagni'], spd = D.spd, cap = D.carry ?? CFG.CARRY, cart = u.k === 'kagni';
  if (u.s !== 'idle' && u.s !== 'gather') u.gt = 0;
  if (u.s === 'gather') {
    let n: ResNode | null | undefined = nById(st, u.node);
    if (!n) {
      n = nearestNode(st, u.x, u.y, (u.ck || 'kereste') as ResKind, 320, uOwn(u));
      if (!n) { u.s = u.carry ? 'return' : 'idle'; u.path = []; return; }
      u.node = n.id; u.path = []; u.re = 0;
    }
    if (u.carry >= cap || (u.carry && u.ck !== n.res)) { u.s = 'return'; u.path = []; u.re = 0; return; }
    const R = nRect(n);
    if (rdist(u.x, u.y, R) <= (n.block ? 26 : 2)) {
      u.path = []; u.face = (R.x0 + R.x1) / 2 > u.x ? 1 : -1;
      // hikâyede toplama daha yavaş: sayaç kesirli ilerler (1,25 çarpanı 2 ve 3 tick'i dönüşümlü verir)
      const slow = st.mode ? 1 : (n.kind === 'ikmal' ? CFG.ECO.ikmal : CFG.ECO.gather)[st.zor];
      if ((u.gt += 1 / slow) >= CFG.NODES[n.kind].rate - 1e-9) {
        const take = cart ? Math.min(2, n.amt) : 1; u.gt -= CFG.NODES[n.kind].rate; if (u.gt < 0 || u.gt > 1) u.gt = 0; u.carry += take; u.ck = n.res; u.act = 'gather'; u.actT = st.t;
        if (n.kind === 'ganimet' && !u.side) st.stats.loot += take;
        if (u.carry % 3 === 0) st.fx.push({ t: n.kind === 'tree' ? 'chop' : n.kind === 'koyun' ? 'baa' : 'pick', bx: u.x, by: u.y });
        if ((n.amt -= take) <= 0) removeNode(st, n);
      }
      return;
    }
    approach(st, u, R, spd, () => pathToRect(st, u, n!.tx, n!.ty, n!.w, n!.h, !n!.block));
  } else if (u.s === 'return') {
    const b = nearestDrop(st, u); if (!b) { u.s = 'idle'; return; }
    if (rdist(u.x, u.y, bRect(b)) <= 26) {
      if (u.ck) { resOf(st, uOwn(u))[u.ck] += u.carry; if (!u.side) st.stats.gathered[u.ck] += u.carry; if (st.pst) st.pst.gathered[uOwn(u)] += u.carry; }
      st.fx.push({ t: 'deposit', bx: u.x, by: u.y });
      u.carry = 0; u.path = []; u.re = 0; u.s = u.node ? 'gather' : 'idle'; return;
    }
    const B = CFG.B[b.k]; approach(st, u, bRect(b), spd, () => pathToRect(st, u, b.tx, b.ty, B.w, B.h));
  } else if (u.s === 'build') {
    const b = bById(st, u.bid);
    if (!b || b.done) {
      if (b && b.k === 'tarla') { const n = st.nodes.find(n => n.bid === b.id); if (n) { u.s = 'gather'; u.node = n.id; u.ck = 'erzak'; u.path = []; return; } }
      // yakında bitmemiş başka bina varsa ona geç; depo kurduysa yanındaki kaynağı toplamaya başla
      const next = nearestSite(st, u.x, u.y, 256, uOwn(u));
      if (next) { u.s = 'build'; u.bid = next.id; u.path = []; u.re = 0; return; }
      if (b && CFG.B[b.k].drop) {
        const R = bRect(b), cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2;
        let bn: ResNode | null = null, bd = 230;
        for (const n of st.nodes) { if (!nodeFor(st, n, uOwn(u))) continue; const d = rdist(cx, cy, nRect(n)); if (d < bd) { bd = d; bn = n; } }
        if (bn) { u.s = 'gather'; u.node = bn.id; u.ck = bn.res; u.path = []; u.re = 0; return; }
      }
      u.s = 'idle'; u.path = []; return;
    }
    const B = CFG.B[b.k], R = bRect(b);
    if (rdist(u.x, u.y, R) <= (B.walk ? 2 : 26)) {
      u.path = []; u.face = (R.x0 + R.x1) / 2 > u.x ? 1 : -1;
      b.prog++; b.hp = Math.min(B.hp, b.hp + B.hp * .8 / B.time);
      if (st.t % 9 === u.id % 9) { u.act = 'build'; u.actT = st.t; st.fx.push({ t: 'hammer', bx: u.x, by: u.y }); }
      if (b.prog >= B.time) {
        b.done = true; st.dirty = true;
        if (B.hp - b.hp < 1) b.hp = B.hp; // inşaatta biriken kayan nokta artığını sil (799.9999… değil 800)
        if (b.k === 'tarla') addNode(st, 'tarla', b.tx, b.ty, b.id);
        st.fx.push({ t: 'built', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2, side: u.side, k: b.k }); // k: bina türü (siperde tel örgü sesi) if (!u.side) st.stats.built++; if (st.pst) st.pst.built[uOwn(u)]++;
        logPM(st, uOwn(u), 'tamamlandi', { b: b.k }, 'good');
      }
      return;
    }
    approach(st, u, R, spd, () => pathToRect(st, u, b.tx, b.ty, B.w, B.h, !!B.walk));
  } else if (u.s === 'repair') {
    // tamir: binanın yanında durup her tick biraz can verir; harcanan can oranında malzeme gider. Bitince eski işine döner.
    const b = bById(st, u.bid);
    const back = () => { u.s = u.node && nById(st, u.node) ? 'gather' : u.carry ? 'return' : 'idle'; u.path = []; u.re = 0; };
    if (!b || !damaged(b)) { back(); return; }
    const B = CFG.B[b.k], R = bRect(b);
    if (rdist(u.x, u.y, R) <= (B.walk ? 2 : 26)) {
      u.path = []; u.face = (R.x0 + R.x1) / 2 > u.x ? 1 : -1;
      const add = Math.min(B.hp - b.hp, repairRate(b)), full = repairFull(b), c: Cost = {};
      for (const k in full) c[k as keyof Cost] = full[k as keyof Cost]! * add / B.hp;
      const o = uOwn(u);
      if (!canPay(st, c, o)) {
        const r = resOf(st, o), a = { b: b.k, r: (Object.keys(c) as ResKind[]).filter(k => r[k] < c[k]!).join(',') };
        if (st.log[st.log.length - 1]?.text !== msgTR('tamirDurdu', a)) logPM(st, o, 'tamirDurdu', a, 'warn');
        u.s = 'idle'; u.path = []; return;
      }
      pay(st, c, o); b.hp += add;
      if (st.t % 9 === u.id % 9) { u.act = 'build'; u.actT = st.t; st.fx.push({ t: 'hammer', bx: u.x, by: u.y }); }
      if (b.hp >= B.hp - 1e-6) {
        b.hp = B.hp; st.fx.push({ t: 'repaired', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
        logPM(st, uOwn(u), 'onarildi', { b: b.k }, 'good'); back();
      }
      return;
    }
    approach(st, u, R, spd, () => pathToRect(st, u, b.tx, b.ty, B.w, B.h, !!B.walk));
  } else if (u.s === 'move') { if (!follow(st, u, spd)) u.s = 'idle'; }
  else if (u.s === 'idle') {
    // 2 saniyedir boşta duran kağnı: en yakın cephane kaynağına gider (iskele ya da ganimet)
    if (cart) {
      if (++u.gt >= 20 && (st.t + u.id) % 10 === 0) {
        const n = nearestNode(st, u.x, u.y, 'cephane', 4000, uOwn(u));
        if (n) { u.s = 'gather'; u.node = n.id; u.ck = 'cephane'; u.path = []; u.re = 0; u.gt = 0; }
      }
      return;
    }
    // 2 saniyedir boşta duran işçi: yakında bitmemiş bina varsa kendiliğinden gidip yapar
    if (++u.gt >= 20 && (st.t + u.id) % 10 === 0) {
      const b = nearestSite(st, u.x, u.y, 256, uOwn(u));
      if (b) { u.s = 'build'; u.bid = b.id; u.path = []; u.re = 0; u.gt = 0; }
    }
  }
}
function nearestSite(st: GameState, x: number, y: number, max: number, p: Pid) {
  let best: Building | null = null, bd = max;
  for (const b of st.blds) { if (b.done || bOwn(b) !== p) continue; const d = rdist(x, y, bRect(b)); if (d < bd) { bd = d; best = b; } }
  return best;
}

export function nearestEnemy(st: GameState, u: Unit, max: number) {
  let best: Unit | null = null, bd = max;
  for (const e of st.units) { if (e.side === u.side) continue; const d = dist(e.x - u.x, e.y - u.y); if (d < bd) { bd = d; best = e; } }
  return best;
}
/** PvP: menzildeki en yakın düşman binası. Hikâyede düşmanın binası olmadığından hep null. */
function nearestFoeBld(st: GameState, u: Unit, max: number) {
  if (!st.mode) return null;
  let best: Building | null = null, bd = max;
  for (const b of st.blds) { if (bSide(b) === u.side) continue; const d = rdist(u.x, u.y, bRect(b)); if (d < bd) { bd = d; best = b; } }
  return best;
}
/** Kendiliğinden saldırılacak hedef: önce asker, yoksa (PvP’de) bina. 0: yok. */
function autoTarget(st: GameState, u: Unit, max: number) {
  const e = nearestEnemy(st, u, max); if (e) return e.id;
  const b = nearestFoeBld(st, u, max); return b ? -b.id : 0;
}
/** Çatışma bitti: hücumla ilerleyen asker yoluna devam eder, diğerleri olduğu yerde bekler. */
function resume(st: GameState, u: Unit) {
  u.tgt = 0; u.path = []; u.re = 0;
  if (u.am) { u.s = 'move'; u.auto = false; pathToPoint(st, u, u.am.x, u.am.y); } else u.s = 'idle';
}

/**
 * Atıcının o anki gücü.
 * - Tepe: tepe karesindeki atıcımız daha uzağa ve daha isabetli atar (sırtları tutan savunmanın üstünlüğü; tırmanan düşman mevzi kuramaz).
 * - Moral ve açlık: yalnızca bizim askerlerin hasarını etkiler (moral 70’te etkisiz).
 */
export function power(st: GameState, u: Unit, range: number, hit: number, dmg: number) {
  if (range > 40 && !isAI(u)) {
    const tx = Math.floor(u.x / TS), ty = Math.floor(u.y / TS);
    if (tx >= 0 && ty >= 0 && tx < st.map.w && ty < st.map.h && st.map.t[ty * st.map.w + tx] === T_HILL) { range *= CFG.HILL_RANGE; hit += CFG.HILL_HIT; }
  }
  if (!isAI(u)) dmg *= moraleFactor(u.mor) * (hungry(st, uOwn(u)) ? .8 : 1);
  if (!isAI(u) && inAura(st, u)) hit += CFG.HERO.auraHit;          // kahramanın yanında daha isabetli
  if (u.ins && u.ins > st.t) dmg *= CFG.HERO.insDmg;               // taarruz emri
  return { range, hit: Math.min(.97, hit), dmg };
}
export const moraleFactor = (m: number) => m >= 70 ? 1 + (m - 70) / 300 : .7 + .3 * m / 70;

export function tickSoldier(st: GameState, u: Unit) {
  const bay = u.k === 'piyade' && u.bay > st.t; // süngü hücumu sürüyor: piyade yakın dövüşe geçer
  const D: OurUnitDef = bay ? CFG.BAYONET : CFG.U[u.k as OurUnitKind], melee = u.k === 'sipahi' || bay, aggro = CFG.AGGRO * (melee ? 1.3 : 1);
  // moral çöktü: kendiliğinden girdiği çatışmayı bırakıp karargâha çekilir (doğrudan emre ve süngü hücumuna uyar)
  if (!bay && !(u.ins && u.ins > st.t) && u.mor < CFG.MOR_BREAK && u.auto && (u.s === 'attack' || u.s === 'idle')) {
    const H = hq(st, uOwn(u)) ?? teamHq(st, u.side);
    if (H && rdist(u.x, u.y, bRect(H)) > 96) { u.s = 'move'; u.tgt = 0; u.auto = false; u.am = null; pathToPoint(st, u, (H.tx + 1.5) * TS, (H.ty + 3.6) * TS); if ((st.t + u.id) % 40 === 0) st.fx.push({ t: 'rout', bx: u.x, by: u.y }); return; }
  }
  if (u.s === 'move') {
    // hücumla ilerleyen asker yolda düşman görürse çatışmaya girer
    if (u.am && (st.t + u.id) % 5 === 0) { const e = autoTarget(st, u, aggro); if (e) { u.s = 'attack'; u.tgt = e; u.auto = true; u.path = []; u.re = 0; } }
    if (u.s === 'move') { const x = u.x, y = u.y; if (!follow(st, u, D.spd)) { u.s = 'idle'; u.am = null; } if (melee) u.run += dist(u.x - x, u.y - y); return; }
  }
  // morali çok düşük asker kendiliğinden çatışmaya girmez (emirle girer)
  if (u.s === 'idle' && (st.t + u.id) % 5 === 0 && u.mor >= CFG.MOR_BREAK + 10) {
    const best = autoTarget(st, u, aggro);
    if (best) { u.s = 'attack'; u.tgt = best; u.auto = true; }
  }
  if (u.s === 'attack') {
    // hedef: asker (tgt > 0) ya da PvP’de düşman binası (tgt < 0; binanın en yakın kenarına nişan alınır)
    let t: Unit | undefined, tb: Building | undefined, tx: number, ty: number;
    if (u.tgt > 0) { t = byId(st, u.tgt); if (!t || t.hp <= 0) { resume(st, u); return; } tx = t.x; ty = t.y; }
    else {
      tb = bById(st, -u.tgt); if (!tb || tb.hp <= 0 || bSide(tb) === u.side) { resume(st, u); return; }
      const R = bRect(tb); tx = Math.max(R.x0, Math.min(u.x, R.x1)); ty = Math.max(R.y0, Math.min(u.y, R.y1));
    }
    const hurt = (dmg: number) => { if (t) damageUnit(st, t, dmg); else tb!.hp -= dmg * CFG.BLD_DMG; };
    const d = dist(tx - u.x, ty - u.y), P = power(st, u, D.range!, D.hit!, D.dmg!);
    if (d <= P.range) {
      u.path = []; u.face = tx > u.x ? 1 : -1;
      if (u.cd <= 0) {
        u.cd = D.cd!; u.act = 'fire'; u.actT = st.t;
        if (melee) {
          const charge = u.run > 110; // uzaktan koşarak gelen (sipahi ya da süngülü piyade) ilk darbeyi iki kat vurur
          st.fx.push({ t: charge ? 'charge' : 'slash', ax: u.x, ay: u.y, bx: tx, by: ty, k: u.k }); // k: sipahi hücumunda nal sesi
          if (rnd(st) < P.hit) hurt(P.dmg * (charge ? 2.2 : 1));
          u.run = 0;
        } else {
          if (D.splash) { // bombacı: el bombası hedefin yakınına düşer, çevresindeki herkese işler
            const ix = tx + (rnd(st) - .5) * 20, iy = ty + (rnd(st) - .5) * 20;
            st.fx.push({ t: 'grenade', ax: u.x, ay: u.y, bx: ix, by: iy, side: u.side });
            for (const e of st.units) if (e.side !== u.side && dist(e.x - ix, e.y - iy) < D.splash) damageUnit(st, e, P.dmg);
            if (tb) hurt(P.dmg);
          } else {
            st.fx.push({ t: u.k === 'mg' ? 'mg' : 'shot', ax: u.x, ay: u.y, bx: tx, by: ty, side: u.side, k: u.k });
            if (rnd(st) < P.hit) hurt(P.dmg);
          }
        }
      }
    } else if (u.auto && d > CFG.AGGRO * (melee ? 2.2 : 1.6)) resume(st, u);
    else {
      const x = u.x, y = u.y;
      if (melee && d < 90) moveToward(st, u, tx, ty, D.spd); // son metrelerde doğrudan dal
      else if (!follow(st, u, D.spd) || --u.re <= 0) { pathToPoint(st, u, tx, ty); u.re = melee ? 6 : 10; }
      if (melee) u.run += dist(u.x - x, u.y - y);
    }
  }
}

export function tickEnemy(st: GameState, u: Unit) {
  const D = CFG.E[u.k as 'inf' | 'elite'], { w, h } = st.map;
  if (u.retreat) { // tahliye: en yakın koya yürü ve gemiye bin
    const F = FRONTS[st.front];
    let bx = 0, by = 0, bd = 1e9, dir: [number, number] = [-1, 0];
    for (const b of F.beaches) { const x = (b.x0 + b.x1 + 1) / 2 * TS, y = (b.y0 + b.y1 + 1) / 2 * TS, d = dist(x - u.x, y - u.y); if (d < bd) { bd = d; bx = x; by = y; dir = b.dir; } }
    const tx = bx + dir[0] * 2 * TS, ty = by + dir[1] * 2 * TS;
    if (dist(tx - u.x, ty - u.y) < 60 || (bd < 110 && moveToward(st, u, tx, ty, D.spd * 1.1) === 0)) { u.hp = -999; st.stats.escaped++; st.fx.push({ t: 'embark', bx: u.x, by: u.y }); return; }
    if (bd >= 110) {
      if (!follow(st, u, D.spd * 1.1) && --u.re <= 0) { pathToPoint(st, u, bx, by); u.re = 15; }
    }
    return;
  }
  if (!u.tgt || (st.t + u.id) % 8 === 0) {
    let best = 0, bd = CFG.EAGGRO;
    for (const v of st.units) {
      if (v.side) continue; const d = dist(v.x - u.x, v.y - u.y);
      if (v.k === 'keskin' && st.t - v.actT > 30 && d > 60) continue; // gizlenen keskin nişancı: ateş edene kadar görülmez
      if (d < bd) { bd = d; best = v.id; }
    }
    const hunt = u.k === 'elite'; // hücum birlikleri önce topçuya ve gözcü kulesine yüklenir
    for (const b of st.blds) { const d = rdist(u.x, u.y, bRect(b)) * (hunt && (b.k === 'topcu' || b.k === 'kule') ? CFG.ELITE_HUNT : 1); if (d < bd) { bd = d; best = -b.id; } }
    u.tgt = best;
  }
  let tx = 0, ty = 0, d = 1e9;
  if (u.tgt > 0) { const v = byId(st, u.tgt); if (v && v.hp > 0) { tx = v.x; ty = v.y; d = dist(tx - u.x, ty - u.y); } else u.tgt = 0; }
  else if (u.tgt < 0) {
    const b = bById(st, -u.tgt);
    if (b) { const R = bRect(b); tx = Math.max(R.x0, Math.min(u.x, R.x1)); ty = Math.max(R.y0, Math.min(u.y, R.y1)); d = dist(tx - u.x, ty - u.y); } else u.tgt = 0;
  }
  const P = power(st, u, D.range, D.hit, D.dmg);
  if (u.tgt && d <= P.range) {
    u.face = tx > u.x ? 1 : -1;
    if (u.cd <= 0) {
      u.cd = D.cd; u.act = 'fire'; u.actT = st.t;
      st.fx.push({ t: 'eshot', ax: u.x, ay: u.y, bx: tx, by: ty, k: u.k });
      if (rnd(st) < P.hit) { if (u.tgt > 0) damageUnit(st, byId(st, u.tgt)!, P.dmg); else bById(st, -u.tgt)!.hp -= P.dmg * 1.5; }
    }
    return;
  }
  if (u.tgt && moveToward(st, u, tx, ty, D.spd) > 0) return;
  // akış alanı: karargâha en kısa yol; eşitlikte karargâha kuş uçuşu en yakın kareyi seç
  const cx = Math.floor(u.x / TS), cy = Math.floor(u.y / TS), F = st.flow, H = hq(st);
  const hx = H ? H.tx + 1.5 : w / 2, hy = H ? H.ty + 1.5 : h / 2;
  let bi = -1, bv = cx >= 0 && cy >= 0 && cx < w && cy < h ? F[cy * w + cx] : 1e9, bs = 1e9;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const j = ny * w + nx; if (F[j] >= 1e9) continue;
    const sc = F[j] * 10 + dist(nx + .5 - hx, ny + .5 - hy);
    if (F[j] <= bv && sc < bs) { bs = sc; bi = j; }
  }
  if (bi >= 0 && bi !== cy * w + cx) moveToward(st, u, (bi % w + .5) * TS, (((bi / w) | 0) + .5) * TS, D.spd);
  else moveToward(st, u, hx * TS, hy * TS, D.spd);
}

export function tickBuilding(st: GameState, b: Building) {
  const D = CFG.B[b.k], side = bSide(b), own = bOwn(b); if (!b.done) return;
  if (D.income) { resOf(st, own).erzak += D.income; if (!side) st.stats.gathered.erzak += D.income; }
  if (D.heal) {
    // sıhhiye: yakındaki yaralılar yavaşça iyileşir
    const R = bRect(b);
    for (const u of st.units) {
      if (u.side !== side || isAI(u)) continue; const max = unitDef(u.k).hp;
      if (u.hp >= max || rdist(u.x, u.y, R) > D.healR!) continue;
      u.hp = Math.min(max, u.hp + D.heal);
      if ((st.t + u.id) % 12 === 0) st.fx.push({ t: 'heal', bx: u.x, by: u.y });
    }
  }
  if (D.trains && b.q.length) {
    const it = b.q[0];
    if (popUsed(st, own) < popCap(st, own) || it.p > 0) {
      it.p++;
      if (it.p >= CFG.U[it.k].time) {
        b.q.shift(); const p = freeAround(st, b, st.t); const u = mkUnit(st, it.k, side, p.x, p.y, own); if (!side) st.stats.trained++; if (st.pst) st.pst.trained[own]++;
        st.fx.push({ t: 'trained', bx: p.x, by: p.y, k: it.k, side, o: own });
        if (it.k === 'komutan') heroArrived(st);
        if (b.rally) {
          const rn = b.rally.node ? nById(st, b.rally.node) : undefined;
          if (it.k === 'isci' && rn) { u.s = 'gather'; u.node = rn.id; u.ck = rn.res; }
          else { u.s = 'move'; pathToPoint(st, u, b.rally.x, b.rally.y); }
        }
      }
    }
  }
  if (D.range) {
    if (b.cd > 0) { b.cd--; return; }
    if (D.naval) { fireTabya(st, b); return; }
    const R = bRect(b), cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, gun = !!D.splash && !st.mode; // hikâyede topçu: cephane, en kısa menzil, dağılma
    let best: Unit | null = null, bd = D.range;
    for (const e of st.units) { if (e.side === side) continue; const d = dist(e.x - cx, e.y - cy); if (d < bd && !(gun && d < CFG.TOPCU_MIN)) { bd = d; best = e; } }
    if (best && gun) {
      const r = resOf(st, own);
      if (r.cephane < CFG.TOPCU_AMMO) { // cephanesiz top susar; günde bir kez haber verir
        if (!st.flags['tc' + st.day]) { st.flags['tc' + st.day] = true; logPM(st, own, 'topcuCephane', { b: b.k }, 'warn'); }
        b.cd = 10; return;
      }
      r.cephane -= CFG.TOPCU_AMMO; b.shot = st.t;
    }
    // PvP: menzilde asker yoksa top, düşman binasını döver
    if (!best && D.splash && st.mode) {
      let tb: Building | null = null, td = D.range;
      for (const o of st.blds) { if (bSide(o) === side) continue; const d = rdist(cx, cy, bRect(o)); if (d < td) { td = d; tb = o; } }
      if (tb) {
        const T = bRect(tb), x = (T.x0 + T.x1) / 2, y = (T.y0 + T.y1) / 2;
        b.cd = D.cd!; st.fx.push({ t: 'shell', ax: cx, ay: cy, bx: x, by: y }); tb.hp -= D.dmg! * CFG.BLD_DMG_TOP;
      }
    }
    if (best) {
      b.cd = D.cd!;
      if (D.splash) {
        const S = gun ? CFG.TOPCU_SCATTER : 0, ix = best.x + (rnd(st) - .5) * 2 * S, iy = best.y + (rnd(st) - .5) * 2 * S; // mermi hedefin çevresine düşer
        st.fx.push({ t: 'shell', ax: cx, ay: cy, bx: ix, by: iy });
        for (const e of st.units) if (e.side !== side && dist(e.x - ix, e.y - iy) < D.splash) damageUnit(st, e, D.dmg!);
      } else {
        st.fx.push({ t: 'shot', ax: cx, ay: cy - 10, bx: best.x, by: best.y, k: b.k }); // k: karargâhta subay tabancası
        if (rnd(st) < D.hit!) damageUnit(st, best, D.dmg!);
      }
    }
  }
}

/** Birimlerin üst üste binmesini önler. Çalışan işçiler AoE’deki gibi iç içe geçebilir. */
export function separate(st: GameState) {
  const U = st.units.filter(u => u.k !== 'nusret' && !((u.k === 'isci' || u.k === 'kagni') && u.s !== 'idle')), n = U.length;
  for (let i = 0; i < n; i++) {
    const a = U[i];
    for (let j = i + 1; j < n; j++) {
      const b = U[j], dx = b.x - a.x, dy = b.y - a.y;
      if (dx > 10 || dx < -10 || dy > 10 || dy < -10) continue;
      const d = dist(dx, dy) || .01;
      if (d < 10) {
        const p = (10 - d) / 4, ux = dx / d * p, uy = dy / d * p;
        if (passableXY(st, a.x - ux, a.y - uy)) { a.x -= ux; a.y -= uy; }
        if (passableXY(st, b.x + ux, b.y + uy)) { b.x += ux; b.y += uy; }
      }
    }
  }
}
function passableXY(st: GameState, x: number, y: number) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  return tx >= 0 && ty >= 0 && tx < st.map.w && ty < st.map.h && !st.block[ty * st.map.w + tx];
}
