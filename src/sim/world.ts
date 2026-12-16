import { dist } from './fmath';
import { CFG, RES_NAME, TS } from './config';
import { T_SEA, T_FAR, T_SAND, T_LAKE } from './map';
import { FRONTS } from './fronts';
import { rnd } from './rng';
import { M, type MsgArgs, type MsgId } from './msg';
import type { Building, BuildingKind, Cost, EnemyKind, GameState, LogEntry, NodeKind, OurUnitKind, Pid, Pt, Res, ResNode, Side, Unit, UnitKind } from './types';

export interface Rect { x0: number; y0: number; x1: number; y1: number }

export const ti = (st: GameState, x: number, y: number) => y * st.map.w + x;
export const bRect = (b: Building): Rect => { const D = CFG.B[b.k]; return { x0: b.tx * TS, y0: b.ty * TS, x1: (b.tx + D.w) * TS, y1: (b.ty + D.h) * TS }; };
export const nRect = (n: ResNode): Rect => ({ x0: n.tx * TS, y0: n.ty * TS, x1: (n.tx + n.w) * TS, y1: (n.ty + n.h) * TS });
export function rdist(x: number, y: number, R: Rect) { const dx = Math.max(R.x0 - x, 0, x - R.x1), dy = Math.max(R.y0 - y, 0, y - R.y1); return dist(dx, dy); }

// ---- sahiplik ----
// Hikâyede taraf 0 oyuncu, taraf 1 yapay zekâ (inf/elite birimleri, binası yok).
// PvP’de iki takım vardır (taraf 0 ve 1); her takımda 1–4 oyuncu. Düşmanlık tarafa göredir (takım arkadaşları birbirine ateş etmez),
// emir, kaynak, nüfus ve karargâh ise oyuncuya göre (own). Oyuncu numarası p’nin tarafı p % 2’dir; 1v1’de own her zaman side’dır.
/** Sunucunun komut damgası (SysCommand). */
export const SYS = -1;
/** Binanın tarafı. */
export const bSide = (b: Building): Side => b.side ?? 0;
/** Birimin sahibi oyuncu. */
export const uOwn = (u: Unit): Pid => u.own ?? u.side;
/** Binanın sahibi oyuncu. */
export const bOwn = (b: Building): Pid => b.own ?? bSide(b);
/** Oyuncunun tarafı (takımı). */
export const teamOf = (st: GameState, p: Pid): Side => st.pl?.[p]?.team ?? (p % 2 ? 1 : 0);
/** p’nin emir verdiği birliklerin sahibi: kendisi ya da (bağlantısı kopup döndüyse) birliklerini devralan takım arkadaşı. */
export const actor = (st: GameState, p: Pid): Pid => st.pl?.[p]?.as ?? p;
/** Yapay zekânın birimi mi (hikâyedeki çıkarma birlikleri)? */
export const isAI = (u: Unit) => u.k === 'inf' || u.k === 'elite' || u.k === 'oto';
/** p bu birime emir verebilir mi? */
export const mineU = (st: GameState, p: Pid, u: Unit) => !isAI(u) && uOwn(u) === actor(st, p);
/** p bu binaya emir verebilir mi? */
export const mineB = (st: GameState, p: Pid, b: Building) => bOwn(b) === actor(st, p);
/** Oyuncunun kaynakları. */
export const resOf = (st: GameState, p: Pid = 0): Res => st.pl ? st.pl[p].res : st.res;
/** Bu oyuncu aç mı (tayın dağıtılamadı)? */
export const hungry = (st: GameState, p: Pid = 0) => st.pl ? !!st.pl[p]?.hungry : !!st.flags.hungry;
/** Kaynak yöneten oyuncular: hikâyede yalnızca 0. */
export const players = (st: GameState): Pid[] => st.pl ? st.pl.map((_, i) => i) : [0];

export function canPay(st: GameState, c: Cost | undefined, p: Pid = 0) { if (!c) return true; const r = resOf(st, p); for (const k in c) if (r[k as keyof Cost]! < c[k as keyof Cost]!) return false; return true; }
export function pay(st: GameState, c: Cost | undefined, p: Pid = 0) { if (!c) return; const r = resOf(st, p); for (const k in c) r[k as keyof Cost] -= c[k as keyof Cost]!; }
export function refund(st: GameState, c: Cost | undefined, p: Pid = 0) { if (!c) return; const r = resOf(st, p); for (const k in c) r[k as keyof Cost] += c[k as keyof Cost]!; }
export function log(st: GameState, text: string, kind: LogEntry['kind'] = 'info', from?: string) { st.log.push(from ? { day: st.day, text, kind, from } : { day: st.day, text, kind }); if (st.log.length > 80) st.log.shift(); }
/** Bir oyuncuyu ilgilendiren mesaj. PvP’de yalnızca o oyuncunun telgraflarında görünür; hikâyede log ile aynı. */
export function logP(st: GameState, p: Pid, text: string, kind: LogEntry['kind'] = 'info') {
  if (!st.mode) { log(st, text, kind); return; }
  st.log.push({ day: st.day, text, kind, p }); if (st.log.length > 80) st.log.shift();
}
/** Kalıbın Türkçesi: b → bina adı, r → kaynak adları, öteki değişkenler olduğu gibi. */
export function msgTR(id: MsgId, a: MsgArgs = {}) {
  return M[id].replace(/\{(\w+)\}/g, (m, n: string) => {
    const v = a[n]; if (v === undefined) return m;
    if (n === 'b') return CFG.B[v as BuildingKind].name;
    if (n === 'r') return String(v).split(',').map(k => RES_NAME[k as keyof typeof RES_NAME]).join(' ve ');
    return String(v);
  });
}
/** msg.ts kalıbından telgraf (herkese). */
export function logM(st: GameState, id: MsgId, a: MsgArgs = {}, kind: LogEntry['kind'] = 'info', from?: MsgId) {
  const e: LogEntry = { day: st.day, text: msgTR(id, a), kind, m: id };
  if (Object.keys(a).length) e.a = a;
  if (from) e.from = M[from];
  st.log.push(e); if (st.log.length > 80) st.log.shift();
}
/** msg.ts kalıbından bir oyuncuya telgraf (PvP’de yalnızca ona). */
export function logPM(st: GameState, p: Pid, id: MsgId, a: MsgArgs = {}, kind: LogEntry['kind'] = 'info') {
  logM(st, id, a, kind);
  if (st.mode) st.log[st.log.length - 1].p = p;
}
/** text: senaryo metni ya da msgTR(...) ile kalıbın Türkçesi; istemci çevirir. */
export function end(st: GameState, r: 'won' | 'lost', text: string) { if (st.status !== 'play') return; st.status = r; st.endText = text; }

export function popUsed(st: GameState, p: Pid = 0) { let n = 0; for (const u of st.units) if (uOwn(u) === p && !isAI(u)) n++; return n; }
export function popCap(st: GameState, p: Pid = 0) { let n = 0; for (const b of st.blds) if (b.done && bOwn(b) === p) n += CFG.B[b.k].pop ?? 0; return Math.min(CFG.POP_MAX, n); }
export const byId = (st: GameState, id: number) => st.uIdx.get(id);
export const bById = (st: GameState, id: number) => st.blds.find(b => b.id === id);
export const nById = (st: GameState, id: number) => st.nodes.find(n => n.id === id);
/** Oyuncunun karargâhı. */
export const hq = (st: GameState, p: Pid = 0) => st.blds.find(b => b.k === 'karargah' && bOwn(b) === p);
/** Tarafın ayakta kalan bir karargâhı (takımın son karargâhı düşünce takım kaybeder). */
export const teamHq = (st: GameState, side: Side) => st.blds.find(b => b.k === 'karargah' && bSide(b) === side && b.hp > 0);

export function unitDef(k: UnitKind) { return (k === 'inf' || k === 'elite' || k === 'oto') ? CFG.E[k] : CFG.U[k]; }

/** own: sahibi oyuncu (PvP); taraftan farklıysa yazılır. */
export function mkUnit(st: GameState, k: UnitKind, side: Side, x: number, y: number, own: Pid = side): Unit {
  const u: Unit = { id: st.nid++, k, side, x, y, hp: unitDef(k).hp, cd: 0, s: 'idle', path: [], tgt: 0, node: 0, bid: 0, carry: 0, ck: '', gt: 0, re: 0, face: side ? -1 : 1, auto: false, act: '', actT: -99, lx: x, ly: y, stuck: 0, mv: 0, run: 0, mor: 80, bay: 0 };
  if (own !== side) u.own = own;
  st.units.push(u); st.uIdx.set(u.id, u); return u;
}
export function addNode(st: GameState, kind: NodeKind, tx: number, ty: number, bid = 0): ResNode {
  const D = CFG.NODES[kind];
  const n: ResNode = { id: st.nid++, kind, res: D.res, amt: D.amt, max: D.amt, tx, ty, w: D.w, h: D.h, block: D.block, bid };
  st.nodes.push(n); st.dirty = true; return n;
}
export function addBld(st: GameState, k: BuildingKind, tx: number, ty: number, done: boolean, side: Side = 0, own: Pid = side): Building {
  const D = CFG.B[k];
  const b: Building = { id: st.nid++, k, tx, ty, hp: done ? D.hp : D.hp * .2, done, prog: 0, q: [], cd: 0, rally: null };
  if (side) b.side = side; // taraf 0 yazılmaz: hikâye kayıtları değişmez
  if (own !== side) b.own = own;
  st.blds.push(b); st.dirty = true; return b;
}

/** Engel ızgarası, siper koruma ızgarası ve düşmanın karargâha akış alanı. */
export function rebuild(st: GameState) {
  const { w, h, t } = st.map, B = st.block, C = st.cover;
  for (let i = 0; i < w * h; i++) { B[i] = t[i] === T_SEA || t[i] === T_FAR ? 1 : 0; C[i] = 0; }
  for (const n of st.nodes) if (n.block) for (let y = n.ty; y < n.ty + n.h; y++) for (let x = n.tx; x < n.tx + n.w; x++) B[y * w + x] = 1;
  for (const b of st.blds) {
    const D = CFG.B[b.k];
    for (let y = b.ty; y < b.ty + D.h; y++) for (let x = b.tx; x < b.tx + D.w; x++) {
      if (!D.walk) B[y * w + x] = 1;
      // siper koruma ızgarası: sahibinin tarafı + 1 (0: siper yok)
      if (b.k === 'siper' && b.done) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < w) C[y * w + x + dx] = bSide(b) + 1;
    }
  }
  const F = st.flow; F.fill(1e9); const H = hq(st); if (!H) { st.dirty = false; return; }
  const q: number[] = [];
  for (let y = H.ty - 1; y <= H.ty + 3; y++) for (let x = H.tx - 1; x <= H.tx + 3; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h || B[y * w + x]) continue; F[y * w + x] = 0; q.push(y * w + x);
  }
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx; if (B[j] || F[j] <= F[i] + 1) continue;
      if (dx && dy && (B[y * w + x + dx] || B[(y + dy) * w + x])) continue;
      F[j] = F[i] + 1; q.push(j);
    }
  }
  st.dirty = false;
}
export function passable(st: GameState, x: number, y: number) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  return tx >= 0 && ty >= 0 && tx < st.map.w && ty < st.map.h && !st.block[ty * st.map.w + tx];
}
export function canPlace(st: GameState, k: BuildingKind, tx: number, ty: number) {
  const D = CFG.B[k], { w, h, t } = st.map;
  if (tx < 0 || ty < 0 || tx + D.w > w || ty + D.h > h) return false;
  for (let y = ty; y < ty + D.h; y++) for (let x = tx; x < tx + D.w; x++) {
    const i = y * w + x; if (st.block[i] || t[i] === T_SEA || t[i] === T_FAR) return false;
    for (const b of st.blds) { const E = CFG.B[b.k]; if (x >= b.tx && x < b.tx + E.w && y >= b.ty && y < b.ty + E.h) return false; }
    for (const n of st.nodes) if (x >= n.tx && x < n.tx + n.w && y >= n.ty && y < n.ty + n.h) return false;
  }
  if (D.coast) { // dalyan: en az bir kenarı denize değmeli
    let sea = false;
    for (let y = ty - 1; y <= ty + D.h && !sea; y++) for (let x = tx - 1; x <= tx + D.w; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      if (t[y * w + x] === T_SEA) { sea = true; break; }
    }
    if (!sea) return false;
  }
  return true;
}
/** Takılan birimi en yakın boş kareye (tercihen hedefine yakın olana) kaydırır. */
export function unstick(st: GameState, u: Unit, goal?: Pt) {
  const { w, h } = st.map, cx = Math.floor(u.x / TS), cy = Math.floor(u.y / TS);
  let best: Pt | null = null, bs = 1e9;
  for (let r = 1; r <= 3 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= w || y >= h || st.block[y * w + x]) continue;
    const p = { x: (x + .5) * TS, y: (y + .5) * TS }, sc = goal ? dist(p.x - goal.x, p.y - goal.y) : r;
    if (sc < bs) { bs = sc; best = p; }
  }
  if (best) { u.x = best.x + ((u.id * 7) % 9) - 4; u.y = best.y + ((u.id * 5) % 9) - 4; }
  u.path = []; u.re = 0;
}
export function freeAround(st: GameState, b: Building, i = 0): Pt {
  const D = CFG.B[b.k], cand: Pt[] = [], { w, h } = st.map;
  for (let y = b.ty - 1; y <= b.ty + D.h; y++) for (let x = b.tx - 1; x <= b.tx + D.w; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    if (x >= b.tx && x < b.tx + D.w && y >= b.ty && y < b.ty + D.h) continue;
    if (!st.block[y * w + x]) cand.push({ x: (x + .5) * TS, y: (y + .5) * TS });
  }
  // oyuncu 1’in binası için sıra ve kaydırma aynalanır: iki taraf birimlerini binanın aynı (aynalı) yanında çıkarır
  const m = b.side ? -1 : 1;
  cand.sort((a, c) => m * (a.x - c.x) || m * (a.y - c.y));
  const p = cand[i % Math.max(1, cand.length)] || { x: (b.tx - .5) * TS, y: (b.ty + .5) * TS };
  return { x: p.x + m * (((i * 7) % 11) - 5), y: p.y + m * (((i * 5) % 9) - 4) };
}
export function spawnOurs(st: GameState, k: OurUnitKind, n: number) {
  const H = hq(st); if (!H) return;
  for (let i = 0; i < n; i++) { const p = freeAround(st, H, i); mkUnit(st, k, 0, p.x, p.y); }
}
/** Bir koydan dalga halinde düşman çıkarır (kara karelerinden rastgele). */
/** cars: dalgaya katılan zırhlı otomobil sayısı (yalnızca büyük taarruzlar). */
/** Koydan kıyı boyunca `shift` kare kaymış bir kıyı parçasındaki çıkılabilir kara kareleri (denize komşu). Yetersizse boş döner. */
export function shiftedCoast(st: GameState, beach: number, shift: number): Pt[] {
  const B = FRONTS[st.front].beaches[beach], { w, h, t } = st.map, [dx, dy] = B.dir;
  const px = -dy * shift, py = dx * shift, ex = dx ? 4 : 0, ey = dy ? 4 : 0; // kıyıya dik yönde biraz geniş bak (kıyı kıvrılır)
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x] !== T_SEA && t[y * w + x] !== T_FAR && t[y * w + x] !== T_LAKE;
  const sea = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x] === T_SEA;
  const out: Pt[] = [];
  for (let y = Math.max(0, B.y0 + py - ey); y <= Math.min(h - 1, B.y1 + py + ey); y++)
    for (let x = Math.max(0, B.x0 + px - ex); x <= Math.min(w - 1, B.x1 + px + ex); x++)
      if (land(x, y) && (sea(x + 1, y) || sea(x - 1, y) || sea(x, y + 1) || sea(x, y - 1))) out.push({ x, y });
  return out.length >= 3 ? out : [];
}
/** Bir dalgayı kıyıya çıkarır. shift ≠ 0: bilinen koyun yerine kıyı boyunca kaymış, beklenmedik bir kıyıya. */
/** Dalganın koy numarası bu olursa düşman haritanın güney kenarından karadan gelir (FrontDef.south). */
export const SOUTH = -1;
export const beachName = (st: GameState, b: number) => { const F = FRONTS[st.front]; return b === SOUTH ? F.south!.name : F.beaches[b].name; };
export function queueWave(st: GameState, beach: number, n: number, e: number, cars = 0, shift = 0) {
  const F = FRONTS[st.front], B = beach === SOUTH ? F.south! : F.beaches[beach], { w, t } = st.map;
  if (beach === SOUTH) shift = 0;
  const cells: Pt[] = [];
  for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0; x <= B.x1; x++) { const v = t[y * w + x]; if (v !== T_SEA && v !== T_FAR && v !== T_LAKE) cells.push({ x, y }); }
  cells.sort((a, b) => (t[a.y * w + a.x] === T_SAND ? 0 : 1) - (t[b.y * w + b.x] === T_SAND ? 0 : 1));
  const sand = cells.filter(c => t[c.y * w + c.x] === T_SAND), alt = shift ? shiftedCoast(st, beach, shift) : [];
  const pool = alt.length ? alt : sand.length ? sand : cells;
  const Z = CFG.ZOR, m = Z.wave[st.zor ?? 1], ex = Math.floor(n * m * Z.elite[st.zor ?? 1]); // zorluk: dalgalar büyür, zorda bir kısmı hücum birliği olur
  n = Math.round(n * m) - ex; e = Math.round(e * m) + ex;
  const ks: EnemyKind[] = []; for (let i = 0; i < n; i++) ks.push('inf');
  for (let i = 0; i < e; i++) ks.splice(Math.floor(rnd(st) * (ks.length + 1)), 0, 'elite');
  if (cars > 0) { for (let i = 0; i < cars; i++) ks.push('oto'); logM(st, 'oto', { y: B.name }, 'warn'); }
  ks.forEach((k, i) => {
    const c = pool[Math.floor(rnd(st) * pool.length)];
    st.spawns.push({ k, beach, x: (c.x + .2 + rnd(st) * .6) * TS, y: (c.y + .2 + rnd(st) * .6) * TS, at: st.t + 20 + i * 4 });
  });
  const mid = pool[pool.length >> 1];
  st.fx.push({ t: 'landing', bx: alt.length ? (mid.x + .5) * TS : (B.x0 + B.x1) / 2 * TS, by: alt.length ? (mid.y + .5) * TS : (B.y0 + B.y1) / 2 * TS });
  return alt.length > 0; // gerçekten kaydı mı
}
export function damageUnit(st: GameState, v: Unit, d: number) {
  // siper yalnızca kendi sahibinin askerini korur (hikâyede bütün siperler bizim)
  if (!isAI(v) && st.cover[Math.floor(v.y / TS) * st.map.w + Math.floor(v.x / TS)] === v.side + 1) d *= .5;
  if (isAI(v)) d /= CFG.ZOR.tough[st.zor ?? 1]; // zorluk: düşman askeri daha dayanıklı
  if (v.k === 'oto' && d < CFG.ARMOR_MIN) d *= CFG.ARMOR_MUL; // zırh: tüfek ve makineli az işler
  if (v.guard && v.guard > st.t) d *= CFG.HERO.guardMul; // kahramanın savunma emri
  v.hp -= d;
}

// ---- tamir ----
/** Binanın onarılması gerekiyor mu (tamamlanmış ve canı eksik). Yarım candan küçük fark (kayan nokta artığı) hasar sayılmaz. */
export const damaged = (b: Building) => b.done && b.hp < CFG.B[b.k].hp - .5;
/** Binayı sıfırdan tam onarmanın bedeli (inşa maliyetinin REPAIR_COST kesri). */
export function repairFull(b: Building): Cost {
  const base = CFG.B[b.k].cost ?? CFG.REPAIR_HQ, c: Cost = {};
  for (const k in base) c[k as keyof Cost] = base[k as keyof Cost]! * CFG.REPAIR_COST;
  return c;
}
/** Eksik canı tamamlamanın bedeli (arayüzde gösterilir, yukarı yuvarlanmış). */
export function repairLeft(b: Building): Cost {
  const D = CFG.B[b.k], f = Math.max(0, D.hp - b.hp) / D.hp, full = repairFull(b), c: Cost = {};
  for (const k in full) c[k as keyof Cost] = Math.ceil(full[k as keyof Cost]! * f);
  return c;
}
/** Bir işçinin bir tick’te onardığı can. */
export const repairRate = (b: Building) => { const D = CFG.B[b.k]; return D.hp / (Math.max(D.time, CFG.REPAIR_MIN) * CFG.REPAIR_TIME); };
/** İşçiler binaya yürüyebilir mi: çevresindeki bir kare karargâhla bağlantılı olmalı (karşı yakadaki tabyalara gidilemez). Akış alanı güncel olmalı. */
export function reachable(st: GameState, b: Building) {
  const D = CFG.B[b.k], { w, h } = st.map;
  for (let y = b.ty - 1; y <= b.ty + D.h; y++) for (let x = b.tx - 1; x <= b.tx + D.w; x++)
    if (x >= 0 && y >= 0 && x < w && y < h && st.flow[y * w + x] < 1e9) return true;
  return false;
}
