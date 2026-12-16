import { dcos, dist, dsin } from './fmath';
import { CFG, TS } from './config';
import { DECISIONS } from './decisions';
import { STORIES } from './stories';
import { FRONTS } from './fronts';
import { buildMap, T_FAR, T_GRASS, T_HILL, T_SAND, T_SEA } from './map';
import { pathToPoint } from './path';
import { localRng, rnd } from './rng';
import { nearestEnemy, tickBuilding, tickEnemy, tickSoldier, tickWorker, separate } from './units';
import { SYS, actor, addBld, addNode, bById, bOwn, bRect, bSide, byId, canPay, canPlace, damaged, end, hq, isAI, log, logM, logPM, mineB, mineU, reachable, mkUnit, nById, pay, queueWave, SOUTH, beachName, rdist, rebuild, refund, resOf, teamHq, teamOf, uOwn, unstick } from './world';
import { nodeFor } from './units';
import { fireTabya, layMine, spawnFleet, tickNusret, tickShips, upgradeKule, upgradeTabya } from './naval';
import { BUILDABLE, BUILDABLE_NAVAL } from './config';
import { M } from './msg';
import { heroBlock, heroFell, unitCost, useAbility } from './hero';
import { launchRecon, schedulePlane, tickPlanes, tickSorties } from './air';
import { tickHills } from './hills';
import { daily, dayLen, isNight, moraleEvent, senderFor, tickLagim, tickMorale } from './daily';
import { tanri, tanriTick } from './tanri';
import type { BuildingKind, Command, FrontId, GameState, Pid, Side, SysCommand, Zorluk } from './types';

/** Bu cephede kurulabilecek binalar. */
/** Tayyare meydanı yalnızca hikâyede (PvP'de sis açıcı uçak dengeyi bozar). */
/** Hikâyede bina sınırına ulaşıldı mı (CFG.LIMIT: topçu bataryası, tayyare meydanı; yıkılan sayılmaz). */
export const atLimit = (st: GameState, k: BuildingKind) => { const n = CFG.LIMIT[k]; return !st.mode && n !== undefined && st.blds.filter(b => b.k === k && !bSide(b)).length >= n; };
/** Baskın koyu: düşman son geldiği koya çoğunlukla (%80) yeniden gelmez. Güney yolu olan cephede beşte bir karadan, güneyden gelir. */
function pickBeach(st: GameState, bs: number[]) {
  if (FRONTS[st.front].south && st.lastBeach !== SOUTH && rnd(st) < .2) { st.lastBeach = SOUTH; return SOUTH; }
  let b = bs[Math.floor(rnd(st) * bs.length)];
  if (bs.length > 1 && b === st.lastBeach && rnd(st) < .8) { const o = bs.filter(x => x !== b); b = o[Math.floor(rnd(st) * o.length)]; }
  st.lastBeach = b; return b;
}
/** Dörtte bir dalga bilinen koy yerine kıyı boyunca 6–12 kare kaymış, beklenmedik bir yere çıkar (0: koyun kendisi). */
function surprise(st: GameState) { if (rnd(st) >= .25) return 0; const d = 6 + Math.floor(rnd(st) * 7); return rnd(st) < .5 ? -d : d; }
export const buildableFor = (st: GameState) => (FRONTS[st.front].naval ? BUILDABLE_NAVAL : BUILDABLE).filter(k => k !== 'tayyare' || !st.mode);
/** Bitmiş bir sığınağın koruma alanında mı? */
export function sheltered(st: GameState, x: number, y: number) {
  for (const b of st.blds) { const S = CFG.B[b.k].shelter; if (S && b.done && rdist(x, y, bRect(b)) < S) return true; }
  return false;
}

/** players: PvP’de oyuncu sayısı (2, 4, 6, 8); hikâyede kullanılmaz. */
export function createGame(front: FrontId, seed: number, zor: Zorluk = 1, players = 2): GameState {
  const F = FRONTS[front], map = buildMap(F), N = map.w * map.h;
  if (F.pvp) return createDuel(front, seed, players);
  const st: GameState = {
    front, zor, map, seed: (seed >>> 0) || 1, t: 0, day: 0, status: 'intro',
    res: { erzak: 200, cephane: 150, kereste: 200 },
    units: [], blds: [], nodes: [], uIdx: new Map(), nid: 1,
    block: new Uint8Array(N), flow: new Int32Array(N), cover: new Uint8Array(N), dirty: true,
    si: 0, nextRaid: F.raidFrom, nextBomb: F.landingDay + 12, nextAssault: F.raidFrom + 12, bomb: null, shells: [], spawns: [], quietUntil: -1,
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
      if (x < 0 || y < 0 || x >= map.w || y >= map.h || (x - fx) * (x - fx) + (y - fy) * (y - fy) > r * r || lr() < .25) continue;
      const v = map.t[y * map.w + x]; if ((v !== T_GRASS && v !== T_HILL) || reserved(x, y)) continue;
      addNode(st, 'tree', x, y);
    }
  for (const [k, x, y] of F.food) addNode(st, k, x, y);
  addNode(st, 'ikmal', ix, iy);
  addBld(st, 'karargah', bx, by, true); addBld(st, 'cadir', cx, cy, true);
  // ilk birlikler: karargâh ile çıkarma koyları arasında
  const bc = F.beaches.reduce((a, b) => ({ x: a.x + (b.x0 + b.x1) / 2 / F.beaches.length, y: a.y + (b.y0 + b.y1) / 2 / F.beaches.length }), { x: 0, y: 0 });
  const hx = bx + 1.5, hy = by + 1.5, dl = dist(bc.x - hx, bc.y - hy) || 1, ux = (bc.x - hx) / dl, uy = (bc.y - hy) / dl;
  for (let i = 0; i < 5; i++) mkUnit(st, 'isci', 0, (bx + 3.6 + (i % 3) * .5) * TS, (by + 1 + i * .5) * TS);
  if (F.naval) { // 18 Mart: hazır tabyalar (Anadolu yakasındakiler dahil) ve Nusret
    for (const [x, y] of F.naval.forts) addBld(st, 'tabya', x, y, true);
    mkUnit(st, 'nusret', 0, (F.naval.nusret[0] + .5) * TS, (F.naval.nusret[1] + .5) * TS);
  }
  for (let i = 0; i < F.army; i++) { const o = (i - F.army / 2) * .7; mkUnit(st, 'piyade', 0, (hx + ux * 5 - uy * o) * TS, (hy + uy * 5 + ux * o) * TS); }
  rebuild(st);
  return st;
}

/**
 * PvP maçı: harita 180° döndürmeye göre simetriktir. Taraf 0 batıda, taraf 1 doğuda başlar.
 * n oyuncu (2, 4, 6 ya da 8): çift numaralılar taraf 0, tek numaralılar taraf 1. Takımın i’nci oyuncusu (p >> 1) cephenin
 * sets[n/2][i] numaralı yerleşim yerine kurulur; taraf 1’inkiler aynalanır. Orman ve erzak da aynalanır.
 */
function createDuel(front: FrontId, seed: number, n: number): GameState {
  const F = FRONTS[front], map = buildMap(F), { w, h } = map, N = w * h;
  const slots = F.slots ?? [{ base: F.base, tents: F.tents, ikmal: F.ikmal! }], k = Math.max(1, Math.min(4, n >> 1));
  const set = F.sets?.[k] ?? F.sets?.[1] ?? [0];
  n = set.length * 2;
  const zero = () => Array.from({ length: n }, () => 0);
  const st: GameState = {
    front, mode: 'pvp', zor: 1, map, seed: (seed >>> 0) || 1, t: 0, day: 0, status: 'play',
    res: { erzak: 0, kereste: 0, cephane: 0 },
    pl: Array.from({ length: n }, (_, p) => ({ team: (p % 2) as Side, res: { ...CFG.PVP_RES }, as: p })),
    pst: { lost: zero(), trained: zero(), bldLost: zero(), built: zero(), gathered: zero() },
    units: [], blds: [], nodes: [], uIdx: new Map(), nid: 1,
    block: new Uint8Array(N), flow: new Int32Array(N), cover: new Uint8Array(N), dirty: true,
    si: 0, nextRaid: 1e9, nextBomb: 1e9, bomb: null, shells: [], spawns: [], quietUntil: -1,
    flags: {}, extra: [], lagim: [], nextLagim: 1e9, ships: [], mines: [], passed: 0, pending: null, log: [], fx: [],
    stats: { kills: 0, lost: 0, built: 0, bldLost: 0, trained: 0, loot: 0, escaped: 0, gathered: { erzak: 0, kereste: 0, cephane: 0 } }, hist: [],
  };
  /** sol üst köşesi (tx, ty), boyu sw×sh olan nesnenin aynası */
  const M = (tx: number, ty: number, sw = 1, sh = 1): [number, number] => [w - tx - sw, h - ty - sh];
  // bütün yerleşim yerlerinin çevresi boş kalır (kullanılmayanlar da: harita oyuncu sayısından bağımsız aynı olsun)
  const res0 = (x: number, y: number) => slots.some(({ base: [bx, by], tents: [cx, cy], ikmal: [ix, iy] }) =>
    (x >= bx - 3 && x <= bx + 5 && y >= by - 3 && y <= by + 5) || (x >= cx - 1 && x <= cx + 2 && y >= cy - 1 && y <= cy + 2) ||
    (x >= ix - 2 && x <= ix + 3 && y >= iy - 2 && y <= iy + 3)) || F.food.some(([, qx, qy]) => Math.abs(qx - x) <= 1 && Math.abs(qy - y) <= 1);
  const reserved = (x: number, y: number) => res0(x, y) || res0(...M(x, y));
  const used = new Set<number>();
  const put = (kind: Parameters<typeof addNode>[1], x: number, y: number, sw = 1, sh = 1) => {
    for (const [px, py] of [[x, y], M(x, y, sw, sh)]) { if (used.has(py * w + px)) continue; used.add(py * w + px); addNode(st, kind, px, py); }
  };
  const lr = localRng(front.length * 7919 + 17);
  for (const [fx, fy, r] of F.forests)
    for (let y = Math.floor(fy - r); y <= fy + r; y++) for (let x = Math.floor(fx - r); x <= fx + r; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h || (x - fx) * (x - fx) + (y - fy) * (y - fy) > r * r || lr() < .25) continue;
      const v = map.t[y * w + x]; if ((v !== T_GRASS && v !== T_HILL) || reserved(x, y)) continue;
      put('tree', x, y);
    }
  for (const [kind, x, y] of F.food) put(kind, x, y);
  for (const { ikmal: [ix, iy] } of slots) put('ikmal', ix, iy, 2, 2);
  for (let p = 0; p < n; p++) {
    const side = (p % 2) as Side, S = slots[set[p >> 1]], [bx, by] = S.base, [cx, cy] = S.tents;
    const B = side ? M(bx, by, 3, 3) : [bx, by], C = side ? M(cx, cy, 2, 2) : [cx, cy];
    addBld(st, 'karargah', B[0], B[1], true, side, p); addBld(st, 'cadir', C[0], C[1], true, side, p);
    // ilk birlikler: işçiler karargâhın yanında, piyade haritanın ortasına dönük
    const hx = B[0] + 1.5, hy = B[1] + 1.5, dx = w / 2 - hx, dy = h / 2 - hy, dl = dist(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
    for (let i = 0; i < 5; i++) { const ox = side ? -1 : 1; mkUnit(st, 'isci', side, (hx + ox * (2.1 + (i % 3) * .5)) * TS, (hy - .5 + ox * (i - 2) * .5) * TS, p); }
    for (let i = 0; i < F.army; i++) { const o = (i - F.army / 2) * .7; mkUnit(st, 'piyade', side, (hx + ux * 5 - uy * o) * TS, (hy + uy * 5 + ux * o) * TS, p); }
  }
  rebuild(st);
  return st;
}

function runScript(st: GameState) {
  const F = FRONTS[st.front];
  while (st.si < F.script.length && F.script[st.si].d <= st.day && !st.pending && st.status === 'play') {
    const ev = F.script[st.si++];
    if (ev.type === 'msg') log(st, ev.text, 'info', ev.from ?? senderFor(st, ev.text));
    else if (ev.type === 'fleet') { if (ev.msg) log(st, ev.msg, 'warn', M.gozcu); spawnFleet(st, Math.max(1, ev.n + CFG.ZOR.fleet[st.zor]), ev.k, !!ev.push); }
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
  if (st.mode) return; // PvP: bombardıman, baskın ve senaryo yok
  if (st.bomb && st.bomb.day <= st.day && isNight(st)) st.bomb.day = st.day + 1; // gece donanma ateş etmez: şafağı bekler
  if (st.bomb && st.bomb.day <= st.day) {
    if (st.day > st.quietUntil) {
      const cb = !!st.bomb.cb, n = cb ? 10 : 8, spread = cb ? 90 : 150; // karşı batarya: bataryanın üstüne toplu ateş
      for (let i = 0; i < n; i++) st.shells.push({ x: st.bomb.x + (rnd(st) - .5) * spread, y: st.bomb.y + (rnd(st) - .5) * spread, at: st.t + i * 3 });
      logM(st, 'bombardiman', {}, 'bad'); st.fx.push({ t: 'incoming', bx: st.bomb.x, by: st.bomb.y }); // gelen merminin ıslığı
    }
    st.bomb = null;
  }
  if (!st.bomb && st.day >= st.nextBomb && st.day < F.raidUntil && st.day > st.quietUntil && !st.flags.tahliye) {
    const H = hq(st), hx = H ? (H.tx + 1.5) * TS : 0, hy = H ? (H.ty + 1.5) * TS : 0;
    const pts = [...st.units.filter(u => !u.side), ...st.blds.map(b => { const R = bRect(b); return { x: (R.x0 + R.x1) / 2, y: (R.y0 + R.y1) / 2 }; })]
      .filter(p => dist(p.x - hx, p.y - hy) > 7 * TS);
    // keşif uçağının tespit ettiği yer önce gelir; sonra karşı batarya: son iki günde ateş etmiş topçumuz varsa donanma çoğunlukla onu arar
    const hot = st.blds.filter(b => b.k === 'topcu' && !bSide(b) && b.shot !== undefined && st.t - b.shot < 2 * CFG.DAY);
    if (st.spot) {
      st.bomb = { x: st.spot.x, y: st.spot.y, day: st.day + 1, cb: true }; st.spot = null;
      logM(st, 'bombaUyari', {}, 'warn'); st.fx.push({ t: 'alarm', bx: st.bomb.x, by: st.bomb.y });
    } else if (hot.length && rnd(st) < CFG.COUNTER_P) {
      const R = bRect(hot[Math.floor(rnd(st) * hot.length)]), x = (R.x0 + R.x1) / 2, y = (R.y0 + R.y1) / 2;
      st.bomb = { x, y, day: st.day + 1, cb: true };
      logM(st, 'karsiBatarya', {}, 'warn');
      st.fx.push({ t: 'alarm', bx: x, by: y });
    } else if (pts.length) {
      const p = pts[Math.floor(rnd(st) * pts.length)];
      st.bomb = { x: p.x, y: p.y, day: st.day + 1 };
      logM(st, 'bombaUyari', {}, 'warn');
      st.fx.push({ t: 'alarm', bx: p.x, by: p.y });
    }
    st.nextBomb = st.day + 10 + Math.floor(rnd(st) * 8);
  }
  // gece düşman yeni baskın çıkarmaz (filikalar karanlıkta kıyıyı bulamaz); yarı açık kalan baskın şafakta gelir
  if (st.day >= st.nextRaid && !isNight(st) && st.day > st.quietUntil && st.day < F.raidUntil && !st.flags.tahliye) {
    const bs = F.raidBeaches(st.day), b = pickBeach(st, bs), k = st.day - F.landingDay;
    const R = CFG.ZOR.raid, moved = queueWave(st, b, Math.round((2 + Math.floor(k / 32)) * R), Math.round(Math.floor(k / 90) * R), 0, surprise(st));
    logM(st, b === SOUTH ? 'baskinGuney' : moved ? 'baskinYakin' : 'baskin', { y: beachName(st, b) }, 'warn');
    st.nextRaid = st.day + CFG.ZOR.raidGap[st.zor] + Math.floor(rnd(st) * 5); // gece başlayan günde baskın ertesi gündüze kalır
  }
  // büyük taarruz: küçük baskınlar seyrek, arada iki koydan birden gelen, hücum birlikli büyük dalgalar.
  // Senaryodaki bir çıkarmaya yakınsa birkaç gün ertelenir (üst üste binmesin).
  schedulePlane(st);
  st.nextAssault ??= st.day + 10;
  if (st.day >= st.nextAssault && !isNight(st) && st.day > st.quietUntil && st.day < F.raidUntil && !st.flags.tahliye) {
    if (F.script.some(ev => ev.type === 'wave' && Math.abs(ev.d - st.day) <= 6)) st.nextAssault = st.day + 4;
    else {
      const bs = F.raidBeaches(st.day), k = st.day - F.landingDay, a = pickBeach(st, bs);
      // zırhlı otomobil (Seddülbahir, Haziran'dan): büyük taarruzların yarısına bir tane, en çok CARS_MAX kez
      const cars = F.carsFrom !== undefined && st.day >= F.carsFrom && (st.carsSent ?? 0) < CFG.CARS_MAX && rnd(st) < .5 ? 1 : 0; st.carsSent = (st.carsSent ?? 0) + cars;
      const R = CFG.ZOR.raid, moved = queueWave(st, a, Math.round((5 + Math.floor(k / 25)) * R), Math.round((1 + Math.floor(k / 60)) * R), cars, surprise(st));
      const o = bs.filter(x => x !== a && x !== SOUTH); if (o.length) queueWave(st, o[Math.floor(rnd(st) * o.length)], Math.round((3 + Math.floor(k / 40)) * R), Math.round(R), 0, surprise(st));
      logM(st, a === SOUTH ? 'taarruzGuney' : moved ? 'taarruzYakin' : 'taarruz', { y: beachName(st, a) }, 'warn');
      st.nextAssault = st.day + CFG.ZOR.assaultGap[st.zor] + Math.floor(rnd(st) * 6);
    }
  }
  st.extra = st.extra.filter(x => { if (x.d <= st.day) { queueWave(st, x.beach, x.n, x.e); logM(st, 'yeniden', { y: F.beaches[x.beach].name }, 'warn'); return false; } return true; });
  runScript(st);
}

/** Sunucunun komutları (bağlantı kopması, takımın maçı bırakması). Belirlenimci: her istemci aynı karede aynı şeyi yapar. */
function applySys(st: GameState, c: SysCommand) {
  const pl = st.pl; if (!pl || st.status !== 'play') return;
  if (c.t === 'gg') {
    const win: Side = c.team ? 0 : 1; if (c.team !== 0 && c.team !== 1) return;
    end(st, win ? 'lost' : 'won', M[win ? 'dogu' : 'bati']); st.winner = win; return;
  }
  // ctl: of’un birlikleri, binaları ve kaynakları to’ya geçer. of’u (ya da of’un yönettiklerini) yöneten herkes artık to’yu yönetir.
  const { of, to } = c;
  if (!pl[of] || !pl[to] || of === to || pl[of].team !== pl[to].team) return;
  for (const u of st.units) if (!isAI(u) && uOwn(u) === of) { if (to === u.side) delete u.own; else u.own = to; }
  for (const b of st.blds) if (bOwn(b) === of) { if (to === bSide(b)) delete b.own; else b.own = to; }
  const r = pl[of].res, R = pl[to].res; R.erzak += r.erzak; R.kereste += r.kereste; R.cephane += r.cephane; r.erzak = r.kereste = r.cephane = 0;
  for (const P of pl) if (P.as === of) P.as = to;
  pl[to].as = to; pl[of].as = to;
  st.dirty = true;
}

export function applyCmd(st: GameState, c: Command) {
  if (c.p === SYS) { if (c.t === 'ctl' || c.t === 'gg') applySys(st, c); return; }
  if (c.t === 'ctl' || c.t === 'gg') return; // yalnızca sunucu
  const me: Pid = c.p ?? 0, pvp = !!st.mode, A = actor(st, me), team = teamOf(st, me);
  if (c.t === 'start') { if (st.status === 'intro') { st.status = 'play'; runScript(st); } return; }
  if (pvp && (c.t === 'decide' || c.t === 'tanri')) return; // düelloda karar penceresi ve hile yok
  if (c.t === 'decide') {
    if (st.pending?.startsWith('story:')) { // hikâye: hangi düğme olursa olsun kapanır, telgraflara başlığı düşer
      const S = STORIES[st.pending.slice(6)]; if (S) logM(st, 'hikayeBasligi', { t: S.title, w: S.when }, 'info', 'hikaye');
      st.pending = null; runScript(st); return;
    }
    const D = st.pending ? DECISIONS[st.pending] : undefined; if (!D) return;
    const o = D.opts[c.i]; if (!o || !canPay(st, o.cost)) return;
    pay(st, o.cost); o.apply(st); D.after?.(st);
    logM(st, 'karar', { t: D.title, o: o.label }); st.pending = null; runScript(st); return;
  }
  if (st.status !== 'play' || st.pending) return;
  // sahiplik: oyuncu yalnızca kendi birimine ve binasına emir verebilir
  const own = ('ids' in c ? c.ids : []).map(id => byId(st, id)).filter((u): u is NonNullable<typeof u> => !!u && mineU(st, me, u) && u.hp > 0);
  const myB = (id: number) => { const b = bById(st, id); return b && mineB(st, me, b) ? b : undefined; };
  for (const u of own) u.am = null; // her yeni emir önceki hücum hedefini iptal eder
  switch (c.t) {
    case 'move': case 'amove': {
      // birlik, hedef noktanın çevresine sarmal düzende dağılır. Sarmal yürüyüş yönüne göre döner:
      // böylece karşıdan gelen iki ordu birbirinin tam aynası olur (düelloda hiçbir taraf dizilişten avantaj almaz).
      own.sort((a, b) => dist(a.x - c.x, a.y - c.y) - dist(b.x - c.x, b.y - c.y));
      let gx = 0, gy = 0; for (const u of own) { gx += u.x / own.length; gy += u.y / own.length; }
      const gl = dist(c.x - gx, c.y - gy), ux = gl > 1 ? (c.x - gx) / gl : 1, uy = gl > 1 ? (c.y - gy) / gl : 0;
      own.forEach((u, i) => {
        const r = i ? 14 * Math.sqrt(i) : 0, a = i * 2.4, ca = dcos(a), sa = dsin(a);
        const x = c.x + (ca * ux - sa * uy) * r, y = c.y + (sa * ux + ca * uy) * r;
        u.s = 'move'; u.tgt = 0; u.auto = false;
        if (u.k === 'nusret') { u.path = [{ x, y }]; return; } // denizde düz çizgi
        pathToPoint(st, u, x, y);
        if (c.t === 'amove' && u.k !== 'isci') u.am = { x, y };
      });
      break;
    }
    case 'attack': {
      // hedef düşman askeri ya da (PvP’de) düşman binası olmalı
      const t = c.target > 0 ? byId(st, c.target) : pvp ? bById(st, -c.target) : undefined;
      if (!t || (t.side ?? 0) === team) break; // takım arkadaşına da saldırılmaz
      for (const u of own) { if (u.k === 'isci') continue; u.s = 'attack'; u.tgt = c.target; u.auto = false; u.path = []; u.re = 0; } break;
    }
    case 'gather': {
      const n = nById(st, c.node); if (!n || !nodeFor(st, n, A)) break;
      for (const u of own) {
        if (u.k !== 'isci' && !(u.k === 'kagni' && n.res === 'cephane')) { u.s = 'move'; pathToPoint(st, u, (n.tx + n.w / 2) * TS, (n.ty + n.h + .5) * TS); continue; }
        u.s = 'gather'; u.node = n.id; u.path = []; u.re = 0;
        if (u.carry && u.ck !== n.res) u.s = 'return'; else if (!u.carry) u.ck = n.res;
      }
      break;
    }
    case 'build': {
      const D = CFG.B[c.k]; if (!D || !D.cost || !buildableFor(st).includes(c.k) || !canPlace(st, c.k, c.tx, c.ty) || !canPay(st, D.cost, A)) break;
      if (atLimit(st, c.k)) break; // hikâye: topçu ve tayyare meydanı sınırı
      const ws = own.filter(u => u.k === 'isci'); if (!ws.length) break;
      pay(st, D.cost, A); const b = addBld(st, c.k, c.tx, c.ty, false, team, A); rebuild(st);
      for (const u of ws) { u.s = 'build'; u.bid = b.id; u.path = []; u.re = 0; }
      break;
    }
    case 'repair': {
      const b = myB(c.bid); if (!b || !damaged(b)) break;
      const ws = own.filter(u => u.k === 'isci'); if (!ws.length) break;
      if (st.dirty) rebuild(st);
      if (!reachable(st, b)) { logPM(st, A, 'ulasamiyor', { b: b.k }, 'warn'); break; }
      for (const u of ws) { u.s = 'repair'; u.bid = b.id; u.path = []; u.re = 0; }
      break;
    }
    case 'help': { const b = myB(c.bid); if (!b || b.done) break; for (const u of own) if (u.k === 'isci') { u.s = 'build'; u.bid = b.id; u.path = []; u.re = 0; } break; }
    case 'dropoff': for (const u of own) if (u.k === 'isci' && u.carry) { u.s = 'return'; u.path = []; u.re = 0; } break;
    case 'train': {
      const b = myB(c.bid); if (!b || !b.done) break; const D = CFG.B[b.k];
      if (!D.trains?.includes(c.k) || b.q.length >= 5) break;
      if (c.k === 'komutan' && heroBlock(st)) break; // kahraman: cephede ya da eğitimde biri varsa, ya da düştükten sonraki bekleme
      const cost = unitCost(st, c.k); if (!canPay(st, cost, A)) break; pay(st, cost, A); b.q.push({ k: c.k, p: 0 }); break;
    }
    case 'cancel': { const b = myB(c.bid); if (!b || !b.q.length) break; const it = b.q.pop()!; refund(st, unitCost(st, it.k), A); break; }
    case 'ability': useAbility(st); break;
    case 'recon': launchRecon(st, c.x, c.y, A); break;
    case 'rally': { const b = myB(c.bid); if (b) b.rally = { x: c.x, y: c.y, node: c.node || 0 }; break; }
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
    case 'upgrade': { const b = myB(c.bid); if (b?.k === 'kule') upgradeKule(st, b); else if (b) upgradeTabya(st, b); break; }
    case 'tanri': if (st.status === 'play') tanri(st, c.op); break;
    case 'demolish': {
      const b = myB(c.bid); if (!b || b.k === 'karargah') break;
      const D = CFG.B[b.k], back = b.done ? .5 : 1, r = resOf(st, A);
      for (const k in D.cost) r[k as keyof typeof r] += Math.floor(D.cost[k as keyof typeof D.cost]! * back);
      const R = bRect(b); st.fx.push({ t: 'demolish', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
      st.blds.splice(st.blds.indexOf(b), 1);
      const n = st.nodes.find(n => n.bid === b.id); if (n) st.nodes.splice(st.nodes.indexOf(n), 1);
      rebuild(st); logPM(st, A, b.done ? 'yikildiYari' : 'yikildiTum', { b: b.k }); break;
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
  if (st.t % dayLen(st) === 0) { st.day++; newDay(st); if (st.status !== 'play' || st.pending) return; }
  // ilk gece bir kez anlatılır
  if (!st.flags.firstNight && isNight(st)) { st.flags.firstNight = true; logM(st, 'gece', {}, 'info', 'gozcu'); }
  st.spawns = st.spawns.filter(s => { if (s.at <= st.t) { mkUnit(st, s.k, 1, s.x, s.y); if (s.k === 'oto') st.fx.push({ t: 'car', bx: s.x, by: s.y }); return false; } return true; });
  st.shells = st.shells.filter(s => {
    if (s.at > st.t) return true;
    st.fx.push({ t: 'bboom', bx: s.x, by: s.y });
    for (const u of st.units) if (dist(u.x - s.x, u.y - s.y) < 38 && !(u.side === 0 && sheltered(st, u.x, u.y))) u.hp -= 15;
    for (const b of st.blds) if (rdist(s.x, s.y, bRect(b)) < 28) b.hp -= 50;
    return false;
  });
  for (const u of st.units) { if (u.cd > 0) u.cd--; if (isAI(u)) tickEnemy(st, u); else if (u.k === 'isci' || u.k === 'kagni') tickWorker(st, u); else if (u.k === 'nusret') tickNusret(st, u); else tickSoldier(st, u); }
  for (const b of st.blds) tickBuilding(st, b);
  if (st.lagim.length) tickLagim(st);
  if (st.ships.length) tickShips(st);
  tickPlanes(st); tickSorties(st); tickHills(st);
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
    if (st.pst) st.pst.lost[uOwn(u)]++;
    moraleEvent(st, u.x, u.y, u.side);
    if (u.k === 'komutan') heroFell(st, u);
    st.fx.push({ t: 'die', bx: u.x, by: u.y, side: u.side, o: uOwn(u), k: u.k });
  }
  for (let i = st.blds.length - 1; i >= 0; i--) {
    const b = st.blds[i]; if (b.hp > 0) continue;
    const R = bRect(b); st.fx.push({ t: 'wreck', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
    st.blds.splice(i, 1); const n = st.nodes.find(n => n.bid === b.id); if (n) st.nodes.splice(st.nodes.indexOf(n), 1);
    st.dirty = true;
    const side = bSide(b), own = bOwn(b);
    if (st.pst) st.pst.bldLost[own]++;
    if (b.k === 'karargah' && st.mode) {
      // PvP: takımın son karargâhı düşünce takım kaybeder (status taraf 0’ın gözünden)
      if (teamHq(st, side)) { logPM(st, own, 'ateslaYikildi', { b: b.k }, 'bad'); continue; }
      const win: Side = side ? 0 : 1;
      end(st, win ? 'lost' : 'won', M[win ? 'dogu' : 'bati']); st.winner = win;
    } else if (b.k === 'karargah') end(st, 'lost', M.karargahDustu);
    else { logPM(st, own, 'ateslaYikildi', { b: b.k }, 'bad'); if (!side) st.stats.bldLost++; }
  }
}

/**
 * Takılma tespiti: 10 tick’te bir, yürümeye çalıştığı halde yerinden oynamayan birimi bulur.
 * İlk seferde yolu yeniden hesaplatır, sürerse en yakın boş kareye kaydırır.
 */
function detectStuck(st: GameState) {
  for (const u of st.units) {
    if (u.k === 'nusret') continue; // denizde, karaya itilmesin
    const moved = dist(u.x - u.lx, u.y - u.ly);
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
  // FNV-1a benzeri karıştırma. Sayılar kayan noktanın tam bitleriyle karışır: son basamaktaki fark bile yakalanır.
  const f = new Float64Array(1), b = new Uint32Array(f.buffer);
  let h = 2166136261;
  const mix = (v: number) => { f[0] = v; h = Math.imul(h ^ b[0], 16777619) >>> 0; h = Math.imul(h ^ b[1], 16777619) >>> 0; };
  mix(st.t); mix(st.seed); mix(st.nid); mix(st.units.length); mix(st.blds.length); mix(st.nodes.length);
  for (const u of st.units) { mix(u.id); mix(u.x); mix(u.y); mix(u.hp); mix(u.mor); mix(u.carry); }
  for (const o of st.blds) { mix(o.id); mix(o.hp); mix(o.prog); mix(o.q.length); }
  for (const n of st.nodes) { mix(n.id); mix(n.amt); }
  for (const r of st.pl ? st.pl.map(p => p.res) : [st.res]) { mix(r.erzak); mix(r.kereste); mix(r.cephane); }
  if (st.pl) { for (const u of st.units) mix(uOwn(u)); for (const b of st.blds) mix(bOwn(b)); for (const p of st.pl) mix(p.as); }
  return h;
}
