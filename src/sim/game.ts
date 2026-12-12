import { CFG, TS } from './config';
import { DECISIONS } from './decisions';
import { STORIES } from './stories';
import { FRONTS } from './fronts';
import { buildMap, T_FAR, T_GRASS, T_HILL, T_SAND, T_SEA } from './map';
import { pathToPoint } from './path';
import { localRng, rnd } from './rng';
import { nearestEnemy, tickBuilding, tickEnemy, tickSoldier, tickWorker, separate } from './units';
import { addBld, addNode, bById, bRect, byId, canPay, canPlace, damaged, end, hq, log, reachable, mkUnit, nById, pay, queueWave, rdist, rebuild, refund, unstick } from './world';
import { fireTabya, layMine, spawnFleet, tickNusret, tickShips, upgradeTabya } from './naval';
import { BUILDABLE, BUILDABLE_NAVAL } from './config';
import { daily, isNight, moraleEvent, senderFor, tickLagim, tickMorale } from './daily';
import { tanri, tanriTick } from './tanri';
import type { Command, FrontId, GameState, Zorluk } from './types';

/** Bu cephede kurulabilecek binalar. */
export const buildableFor = (st: GameState) => FRONTS[st.front].naval ? BUILDABLE_NAVAL : BUILDABLE;
/** Bitmiş bir sığınağın koruma alanında mı? */
export function sheltered(st: GameState, x: number, y: number) {
  for (const b of st.blds) { const S = CFG.B[b.k].shelter; if (S && b.done && rdist(x, y, bRect(b)) < S) return true; }
  return false;
}

export function createGame(front: FrontId, seed: number, zor: Zorluk = 1): GameState {
  const F = FRONTS[front], map = buildMap(F), N = map.w * map.h;
  const st: GameState = {
    front, zor, map, seed: (seed >>> 0) || 1, t: 0, day: 0, status: 'intro',
    res: { erzak: 200, cephane: 150, kereste: 200 },
    units: [], blds: [], nodes: [], uIdx: new Map(), nid: 1,
    block: new Uint8Array(N), flow: new Int32Array(N), cover: new Uint8Array(N), dirty: true,
    si: 0, nextRaid: F.raidFrom, nextBomb: F.landingDay + 12, bomb: null, shells: [], spawns: [], quietUntil: -1,
    flags: {}, extra: [], lagim: [], nextLagim: F.landingDay + 25, ships: [], mines: [], passed: 0, pending: null, log: [], fx: [],
    stats: { kills: 0, lost: 0, built: 0, bldLost: 0, trained: 0, loot: 0, escaped: 0, gathered: { erzak: 0, kereste: 0, cephane: 0 } }, hist: [],
  };
  const [bx, by] = F.base, [cx, cy] = F.tents;
  // Boğaz kıyısındaki ikmal iskelesi: belirtilen satırda en doğudaki kara karesi
  let ix = 0; const iy = F.ikmal ? F.ikmal[1] : F.ikmalRow;
  if (F.ikmal) ix = F.ikmal[0]; else for (let x = map.w - 1; x >= 0; x--) { const v = map.t[F.ikmalRow * map.w + x]; if (v === T_GRASS || v === T_SAND || v === T_HILL) { ix = x - 1; break; } }
  const reserved = (x: number, y: number) =>
    (x >= bx - 3 && x <= bx + 5 && y >= by - 3 && y <= by + 5) || (x >= cx - 1 && x <= cx + 2 && y >= cy - 1 && y <= cy + 2) ||
    (x >= ix - 2 && x <= ix + 3 && y >= iy - 2 && y <= iy + 3) || F.food.some(([, qx, qy]) => Math.abs(qx - x) <= 1 && Math.abs(qy - y) <= 1);
  const lr = localRng(front.length * 7919 + 17);
  for (const [fx, fy, r] of F.forests)
    for (let y = Math.floor(fy - r); y <= fy + r; y++) for (let x = Math.floor(fx - r); x <= fx + r; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h || (x - fx) ** 2 + (y - fy) ** 2 > r * r || lr() < .25) continue;
      const v = map.t[y * map.w + x]; if ((v !== T_GRASS && v !== T_HILL) || reserved(x, y)) continue;
      addNode(st, 'tree', x, y);
    }
  for (const [k, x, y] of F.food) addNode(st, k, x, y);
  addNode(st, 'ikmal', ix, iy);
  addBld(st, 'karargah', bx, by, true); addBld(st, 'cadir', cx, cy, true);
  // ilk birlikler: karargâh ile çıkarma koyları arasında
  const bc = F.beaches.reduce((a, b) => ({ x: a.x + (b.x0 + b.x1) / 2 / F.beaches.length, y: a.y + (b.y0 + b.y1) / 2 / F.beaches.length }), { x: 0, y: 0 });
  const hx = bx + 1.5, hy = by + 1.5, dl = Math.hypot(bc.x - hx, bc.y - hy) || 1, ux = (bc.x - hx) / dl, uy = (bc.y - hy) / dl;
  for (let i = 0; i < 5; i++) mkUnit(st, 'isci', 0, (bx + 3.6 + (i % 3) * .5) * TS, (by + 1 + i * .5) * TS);
  if (F.naval) { // 18 Mart: hazır tabyalar (Anadolu yakasındakiler dahil) ve Nusret
    for (const [x, y] of F.naval.forts) addBld(st, 'tabya', x, y, true);
    mkUnit(st, 'nusret', 0, (F.naval.nusret[0] + .5) * TS, (F.naval.nusret[1] + .5) * TS);
  }
  for (let i = 0; i < F.army; i++) { const o = (i - F.army / 2) * .7; mkUnit(st, 'piyade', 0, (hx + ux * 5 - uy * o) * TS, (hy + uy * 5 + ux * o) * TS); }
  rebuild(st);
  return st;
}

function runScript(st: GameState) {
  const F = FRONTS[st.front];
  while (st.si < F.script.length && F.script[st.si].d <= st.day && !st.pending && st.status === 'play') {
    const ev = F.script[st.si++];
    if (ev.type === 'msg') log(st, ev.text, 'info', ev.from ?? senderFor(st, ev.text));
    else if (ev.type === 'fleet') { if (ev.msg) log(st, ev.msg, 'warn', 'Gözcü karakolu'); spawnFleet(st, Math.max(1, ev.n + CFG.ZOR.fleet[st.zor]), ev.k, !!ev.push); }
    else if (ev.type === 'letter') { log(st, ev.text, 'letter', ev.from); st.fx.push({ t: 'letter', bx: 0, by: 0 }); }
    else if (ev.type === 'wave') { if (ev.msg) log(st, ev.msg, 'warn'); queueWave(st, ev.b, ev.n, ev.e ?? 0); }
    else if (ev.type === 'decision') st.pending = ev.id;
    else if (ev.type === 'story') st.pending = 'story:' + ev.id; // hikâye penceresi: oyun durur, “Devam” ile sürer
    else if (ev.type === 'win') end(st, 'won', ev.text);
    else if (ev.type === 'tahliye') {
      // düşman çekiliyor: yeni çıkarma yok, herkes gemiye; koylarda ganimet kalıyor
      st.flags.tahliye = true; st.spawns = []; st.extra = []; st.bomb = null;
      for (const b of F.beaches) st.fx.push({ t: 'horn', bx: (b.x0 + b.x1) / 2 * TS, by: (b.y0 + b.y1) / 2 * TS }); // gemiler kıyıya çağırır
      for (const u of st.units) if (u.side) { u.retreat = true; u.tgt = 0; u.path = []; u.re = 0; }
      const { w, t } = st.map;
      F.beaches.forEach((b, i) => {
        let n = 0;
        for (let y = b.y0; y <= b.y1 && n < 3; y++) for (let x = b.x1; x >= b.x0 && n < 3; x--) {
          const v = t[y * w + x]; if (v === T_SEA || v === T_FAR || st.block[y * w + x] || (x + y + i) % 2) continue;
          addNode(st, 'ganimet', x, y); n++;
        }
      });
      rebuild(st);
      log(st, ev.text, 'good');
    }
  }
}

function newDay(st: GameState) {
  const F = FRONTS[st.front];
  let army = 0, workers = 0, enemy = 0;
  for (const u of st.units) { if (u.side) enemy++; else if (u.k === 'isci') workers++; else army++; }
  st.hist.push({ d: st.day, army, workers, enemy, res: Math.round(st.res.erzak + st.res.kereste + st.res.cephane) });
  daily(st);
  if (st.bomb && st.bomb.day <= st.day && isNight(st)) st.bomb.day = st.day + 1; // gece donanma ateş etmez: şafağı bekler
  if (st.bomb && st.bomb.day <= st.day) {
    if (st.day > st.quietUntil) {
      for (let i = 0; i < 8; i++) st.shells.push({ x: st.bomb.x + (rnd(st) - .5) * 150, y: st.bomb.y + (rnd(st) - .5) * 150, at: st.t + i * 3 });
      log(st, 'Donanma bombardımanı başladı!', 'bad');
    }
    st.bomb = null;
  }
  if (!st.bomb && st.day >= st.nextBomb && st.day < F.raidUntil && st.day > st.quietUntil && !st.flags.tahliye) {
    const H = hq(st), hx = H ? (H.tx + 1.5) * TS : 0, hy = H ? (H.ty + 1.5) * TS : 0;
    const pts = [...st.units.filter(u => !u.side), ...st.blds.map(b => { const R = bRect(b); return { x: (R.x0 + R.x1) / 2, y: (R.y0 + R.y1) / 2 }; })]
      .filter(p => Math.hypot(p.x - hx, p.y - hy) > 7 * TS);
    if (pts.length) {
      const p = pts[Math.floor(rnd(st) * pts.length)];
      st.bomb = { x: p.x, y: p.y, day: st.day + 1 };
      log(st, 'Gözcü: düşman zırhlıları menzile girdi. Yarın haritada işaretli bölge bombalanacak, birliklerini çek!', 'warn');
      st.fx.push({ t: 'alarm', bx: p.x, by: p.y });
    }
    st.nextBomb = st.day + 10 + Math.floor(rnd(st) * 8);
  }
  // gece düşman yeni baskın çıkarmaz (filikalar karanlıkta kıyıyı bulamaz); yarı açık kalan baskın şafakta gelir
  if (st.day >= st.nextRaid && !isNight(st) && st.day > st.quietUntil && st.day < F.raidUntil && !st.flags.tahliye) {
    const bs = F.raidBeaches(st.day), b = bs[Math.floor(rnd(st) * bs.length)], k = st.day - F.landingDay;
    queueWave(st, b, 2 + Math.floor(k / 32), Math.floor(k / 90));
    log(st, `${F.beaches[b].name}: düşman baskın birlikleri karaya çıkıyor.`, 'warn');
    st.nextRaid = st.day + CFG.ZOR.raidGap[st.zor] + Math.floor(rnd(st) * 5); // her gün şafakla başladığından baskınlar artık geceye takılıp ertelenmez
  }
  st.extra = st.extra.filter(x => { if (x.d <= st.day) { queueWave(st, x.beach, x.n, x.e); log(st, `${F.beaches[x.beach].name}: düşman yeniden yükleniyor!`, 'warn'); return false; } return true; });
  runScript(st);
}

export function applyCmd(st: GameState, c: Command) {
  if (c.t === 'start') { if (st.status === 'intro') { st.status = 'play'; runScript(st); } return; }
  if (c.t === 'decide') {
    if (st.pending?.startsWith('story:')) { // hikâye: hangi düğme olursa olsun kapanır, telgraflara başlığı düşer
      const S = STORIES[st.pending.slice(6)]; if (S) log(st, `${S.title} (${S.when})`, 'info', 'Cepheden hikâye');
      st.pending = null; runScript(st); return;
    }
    const D = st.pending ? DECISIONS[st.pending] : undefined; if (!D) return;
    const o = D.opts[c.i]; if (!o || !canPay(st, o.cost)) return;
    pay(st, o.cost); o.apply(st); D.after?.(st);
    log(st, `${D.title}: ${o.label}.`); st.pending = null; runScript(st); return;
  }
  if (st.status !== 'play' || st.pending) return;
  const own = ('ids' in c ? c.ids : []).map(id => byId(st, id)).filter((u): u is NonNullable<typeof u> => !!u && !u.side && u.hp > 0);
  for (const u of own) u.am = null; // her yeni emir önceki hücum hedefini iptal eder
  switch (c.t) {
    case 'move': case 'amove': {
      // birlik, hedef noktanın çevresine sarmal düzende dağılır
      own.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
      own.forEach((u, i) => {
        const r = i ? 14 * Math.sqrt(i) : 0, a = i * 2.4, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        u.s = 'move'; u.tgt = 0; u.auto = false;
        if (u.k === 'nusret') { u.path = [{ x, y }]; return; } // denizde düz çizgi
        pathToPoint(st, u, x, y);
        if (c.t === 'amove' && u.k !== 'isci') u.am = { x, y };
      });
      break;
    }
    case 'attack': { const t = byId(st, c.target); if (!t) break; for (const u of own) { if (u.k === 'isci') continue; u.s = 'attack'; u.tgt = t.id; u.auto = false; u.path = []; u.re = 0; } break; }
    case 'gather': {
      const n = nById(st, c.node); if (!n) break;
      for (const u of own) {
        if (u.k !== 'isci' && !(u.k === 'kagni' && n.res === 'cephane')) { u.s = 'move'; pathToPoint(st, u, (n.tx + n.w / 2) * TS, (n.ty + n.h + .5) * TS); continue; }
        u.s = 'gather'; u.node = n.id; u.path = []; u.re = 0;
        if (u.carry && u.ck !== n.res) u.s = 'return'; else if (!u.carry) u.ck = n.res;
      }
      break;
    }
    case 'build': {
      const D = CFG.B[c.k]; if (!D || !D.cost || !buildableFor(st).includes(c.k) || !canPlace(st, c.k, c.tx, c.ty) || !canPay(st, D.cost)) break;
      const ws = own.filter(u => u.k === 'isci'); if (!ws.length) break;
      pay(st, D.cost); const b = addBld(st, c.k, c.tx, c.ty, false); rebuild(st);
      for (const u of ws) { u.s = 'build'; u.bid = b.id; u.path = []; u.re = 0; }
      break;
    }
    case 'repair': {
      const b = bById(st, c.bid); if (!b || !damaged(b)) break;
      const ws = own.filter(u => u.k === 'isci'); if (!ws.length) break;
      if (st.dirty) rebuild(st);
      if (!reachable(st, b)) { log(st, `${CFG.B[b.k].name}: işçiler oraya ulaşamıyor.`, 'warn'); break; }
      for (const u of ws) { u.s = 'repair'; u.bid = b.id; u.path = []; u.re = 0; }
      break;
    }
    case 'help': { const b = bById(st, c.bid); if (!b || b.done) break; for (const u of own) if (u.k === 'isci') { u.s = 'build'; u.bid = b.id; u.path = []; u.re = 0; } break; }
    case 'dropoff': for (const u of own) if (u.k === 'isci' && u.carry) { u.s = 'return'; u.path = []; u.re = 0; } break;
    case 'train': {
      const b = bById(st, c.bid); if (!b || !b.done) break; const D = CFG.B[b.k];
      if (!D.trains?.includes(c.k) || b.q.length >= 5) break;
      const U = CFG.U[c.k]; if (!canPay(st, U.cost)) break; pay(st, U.cost); b.q.push({ k: c.k, p: 0 }); break;
    }
    case 'cancel': { const b = bById(st, c.bid); if (!b || !b.q.length) break; const it = b.q.pop()!; refund(st, CFG.U[it.k].cost); break; }
    case 'rally': { const b = bById(st, c.bid); if (b) b.rally = { x: c.x, y: c.y, node: c.node || 0 }; break; }
    case 'mine': { for (const u of own) if (u.k === 'nusret') layMine(st, u); break; }
    case 'bayonet': {
      // süngü tak: morali yeterli piyade en yakın düşmana koşarak saldırır; hücum bir süre sürer, moral harcar
      let n = 0;
      for (const u of own) {
        if (u.k !== 'piyade' || u.mor < CFG.BAYONET_MOR || u.bay > st.t) continue;
        const e = nearestEnemy(st, u, CFG.AGGRO * 1.6); if (!e) continue;
        u.bay = st.t + CFG.BAYONET_T; u.mor -= 12; u.run = 0; u.s = 'attack'; u.tgt = e.id; u.auto = false; u.path = []; u.re = 0; n++;
      }
      if (n) { const u = own[0]; st.fx.push({ t: 'bayonet', bx: u.x, by: u.y }); }
      break;
    }
    case 'stop': for (const u of own) { u.s = 'idle'; u.path = []; u.tgt = 0; } break;
    case 'upgrade': { const b = bById(st, c.bid); if (b) upgradeTabya(st, b); break; }
    case 'tanri': if (st.status === 'play') tanri(st, c.op); break;
    case 'demolish': {
      const b = bById(st, c.bid); if (!b || b.k === 'karargah') break;
      const D = CFG.B[b.k], back = b.done ? .5 : 1;
      for (const k in D.cost) st.res[k as keyof typeof st.res] += Math.floor(D.cost[k as keyof typeof D.cost]! * back);
      const R = bRect(b); st.fx.push({ t: 'demolish', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
      st.blds.splice(st.blds.indexOf(b), 1);
      const n = st.nodes.find(n => n.bid === b.id); if (n) st.nodes.splice(st.nodes.indexOf(n), 1);
      rebuild(st); log(st, `${D.name} yıkıldı (${b.done ? 'yarı malzeme' : 'tüm malzeme'} geri alındı).`); break;
    }
  }
}

/** Bir tick ilerlet. Komutlar tick başında uygulanır (online’da da aynı sıra korunur). */
export function step(st: GameState, cmds: Command[]) {
  st.fx.length = 0;
  for (const c of cmds) applyCmd(st, c);
  if (st.status !== 'play' || st.pending) return;
  if (st.dirty) rebuild(st);
  st.t++;
  if (st.t % CFG.DAY === 0) { st.day++; newDay(st); if (st.status !== 'play' || st.pending) return; }
  // ilk gece bir kez anlatılır: her günün sonu gecedir
  if (!st.flags.firstNight && isNight(st)) { st.flags.firstNight = true; log(st, 'Gece çöktü. Donanma ateşi kesti, görüş azaldı. Her günün sonu gecedir; şafakla yeni gün başlar.', 'info', 'Gözcü karakolu'); }
  st.spawns = st.spawns.filter(s => { if (s.at <= st.t) { mkUnit(st, s.k, 1, s.x, s.y); return false; } return true; });
  st.shells = st.shells.filter(s => {
    if (s.at > st.t) return true;
    st.fx.push({ t: 'bboom', bx: s.x, by: s.y });
    for (const u of st.units) if (Math.hypot(u.x - s.x, u.y - s.y) < 38 && !(u.side === 0 && sheltered(st, u.x, u.y))) u.hp -= 15;
    for (const b of st.blds) if (rdist(s.x, s.y, bRect(b)) < 28) b.hp -= 50;
    return false;
  });
  for (const u of st.units) { if (u.cd > 0) u.cd--; if (u.side) tickEnemy(st, u); else if (u.k === 'isci' || u.k === 'kagni') tickWorker(st, u); else if (u.k === 'nusret') tickNusret(st, u); else tickSoldier(st, u); }
  for (const b of st.blds) tickBuilding(st, b);
  if (st.lagim.length) tickLagim(st);
  if (st.ships.length) tickShips(st);
  if (st.t % 10 === 0) tickMorale(st);
  if (st.dirty) rebuild(st);
  separate(st);
  if (st.t % 10 === 0) detectStuck(st);
  if (st.flags.olumsuz || st.flags.hizli) tanriTick(st);
  for (let i = st.units.length - 1; i >= 0; i--) {
    const u = st.units[i]; if (u.hp > 0) continue;
    st.units.splice(i, 1); st.uIdx.delete(u.id);
    if (u.retreat && u.hp === -999) continue; // gemiye bindi
    if (u.side) st.stats.kills++; else st.stats.lost++;
    moraleEvent(st, u.x, u.y, !u.side);
    st.fx.push({ t: 'die', bx: u.x, by: u.y, side: u.side, k: u.k });
  }
  for (let i = st.blds.length - 1; i >= 0; i--) {
    const b = st.blds[i]; if (b.hp > 0) continue;
    const R = bRect(b); st.fx.push({ t: 'wreck', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
    st.blds.splice(i, 1); const n = st.nodes.find(n => n.bid === b.id); if (n) st.nodes.splice(st.nodes.indexOf(n), 1);
    st.dirty = true;
    if (b.k === 'karargah') end(st, 'lost', 'Karargâh düştü. Cephe komutası dağıldı ve düşman Boğaz’a doğru ilerliyor.');
    else { log(st, `${CFG.B[b.k].name} düşman ateşiyle yıkıldı!`, 'bad'); st.stats.bldLost++; }
  }
}

/**
 * Takılma tespiti: 10 tick’te bir, yürümeye çalıştığı halde yerinden oynamayan birimi bulur.
 * İlk seferde yolu yeniden hesaplatır, sürerse en yakın boş kareye kaydırır.
 */
function detectStuck(st: GameState) {
  for (const u of st.units) {
    if (u.k === 'nusret') continue; // denizde, karaya itilmesin
    const moved = Math.hypot(u.x - u.lx, u.y - u.ly);
    if (u.mv >= 6 && moved < 4) {
      u.stuck++;
      if (u.stuck === 1) { u.path = []; u.re = 0; }
      else if (u.stuck >= 3) {
        const last = u.path[u.path.length - 1], t = u.tgt > 0 ? byId(st, u.tgt) : undefined;
        unstick(st, u, last ?? (t ? { x: t.x, y: t.y } : undefined)); u.stuck = 0;
      }
    } else if (moved >= 4) u.stuck = 0;
    u.lx = u.x; u.ly = u.y; u.mv = 0;
  }
}

/** Oyunun özet parmak izi: determinizm testi ve ileride online senkron kontrolü için. */
export function checksum(st: GameState) {
  let h = st.t * 31 + st.units.length;
  for (const u of st.units) h = (Math.imul(h, 16777619) ^ (Math.round(u.x * 10) * 7 + Math.round(u.y * 10) * 13 + Math.round(u.hp))) >>> 0;
  return (h ^ Math.round(st.res.erzak + st.res.kereste * 3 + st.res.cephane * 7)) >>> 0;
}
