// Cloudflare Worker: statik oyunu sunar; hesap, sıralama ve maç odaları için /api uçlarını karşılar.
// - Hesaplar ve sıralama D1’de (migrations/). Giriş Google ile (auth.ts).
// - Her oda bir Durable Object’tir (DuelRoom): aynı koddaki oyuncular dünyanın neresinde olursa olsun aynı nesneye bağlanır.
//   Oda önce lobidir (takım seçimi, ülke), sonra maç: simülasyon koşturmaz, komutları 100 ms’lik karelere toplayıp
//   herkese yayınlar (src/net/room.ts). Maç bitince sonucu oylatır ve dereceli maçsa puanları D1’e yazar.
import { DurableObject } from 'cloudflare:workers';
import { MAX_TEAM, PROTO_V, allied, isCode, parseClientMsg, teamNat, type ErrCode, type PlayerInfo, type RankDelta, type Seat, type ServerMsg } from '../src/net/protocol';
import { Room } from '../src/net/room';
import { points, validName } from '../src/net/rank';
import { CFG } from '../src/sim/config';
import { pvpFront } from '../src/sim/fronts';
import type { Pid, Side } from '../src/sim/types';
import { auth, currentUser, sameOrigin } from './auth';
import { rerate } from './rate';

export interface Env {
  ROOMS: DurableObjectNamespace<DuelRoom>;
  ASSETS: Fetcher;
  DB: D1Database;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DEV_LOGIN?: string;
}

/** Lobide maç başlamazsa oda bu kadar sonra kapanır (ms). */
const WAIT_MS = 15 * 60_000;
/** Bağlantısı kopan oyuncunun birlikleri bu kadar sonra takım arkadaşına geçer (ms). */
const HANDOVER_MS = 20_000;
/** Bu kadar dönmeyen oyuncu maçı bırakmış sayılır: takımı kazansa da kaybetmiş gibi puanlanır (ms). */
const LEFT_MS = 3 * 60_000;
/** Takımında bağlı kimse kalmayınca oyun durur; bu kadar beklenir, sonra takım maçı kaybeder (ms). */
const BACK_MS = 90_000;
/** İlk sonuç bildiriminden sonra öteki oyuncuların bildirimi en çok bu kadar beklenir (ms). */
const VOTE_MS = 20_000;
/** Bir maçın en uzun süresi (ms): unutulmuş sekmeler odayı sonsuza dek açık tutmasın. */
const MAX_GAME_MS = 3 * 3600_000;

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

interface Conn { uid: number; name: string; pts: number; games: number; mu: number; sigma: number; team: Side; nat: Seat['nat']; ws: WebSocket | null }
/** Maçtaki oyuncunun bağlantı durumu. on: bağlı · gone: koptu, devir bekleniyor · away: birlikleri devredildi · left: maçı bıraktı */
type PState = 'on' | 'gone' | 'away' | 'left';

export class DuelRoom extends DurableObject<Env> {
  private code = '';
  private size = 1;
  private ranked = true;
  private host = 0;
  /** Lobi koltukları (maç başlayınca oyuncu numarası sırasına dizilir: players). */
  private seats: Conn[] = [];
  private players: Conn[] = [];
  private pst: PState[] = [];
  private room: Room | null = null;
  private seed = 0;
  private started = 0;
  private done = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private guard: ReturnType<typeof setTimeout> | null = null;
  private vote: ReturnType<typeof setTimeout> | null = null;
  private pt = new Map<string, ReturnType<typeof setTimeout>>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket bekleniyor', { status: 426 });
    const url = new URL(req.url), H = req.headers;
    this.code = url.pathname.split('/').pop() ?? '';
    const me: Conn = {
      uid: Number(H.get('X-Kb-Uid')), name: decodeURIComponent(H.get('X-Kb-Name') ?? '?'), pts: 0, games: Number(H.get('X-Kb-Games')) || 0,
      mu: Number(H.get('X-Kb-Mu')), sigma: Number(H.get('X-Kb-Sigma')), team: 0, nat: 'tr', ws: null,
    };
    me.pts = points(me.mu, me.sigma);
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const reply = () => new Response(null, { status: 101, webSocket: client });
    const refuse = (msg: string, code: ErrCode) => { this.post(ws, { t: 'error', msg, code }); ws.close(4000, 'reddedildi'); return reply(); };
    if (Number(url.searchParams.get('v')) !== PROTO_V) return refuse('Oyunun sürümü odadakilerden farklı. Sayfayı yenileyin.', 'version');

    // süren maça dönüş
    if (this.room) {
      const p = this.players.findIndex(c => c.uid === me.uid);
      if (p < 0) return refuse('Bu odada maç sürüyor. Yeni bir oda kurun.', 'running');
      this.rejoin(p, ws); return reply();
    }
    // lobi: aynı hesap yeniden bağlandıysa (sayfa yenilendi) koltuğu korunur
    const old = this.seats.find(c => c.uid === me.uid);
    if (old) { const o = old.ws; old.ws = ws; try { o?.close(4002, 'yeni bağlantı'); } catch { /* kapalı */ } this.listen(old, ws); this.post(ws, { t: 'hello', code: this.code, uid: me.uid }); this.lobby(); return reply(); }
    if (!this.seats.length) { // odayı kuran: takım büyüklüğü ve dereceli mi
      const s = Number(url.searchParams.get('size'));
      this.size = Number.isInteger(s) && s >= 1 && s <= MAX_TEAM ? s : 1;
      this.ranked = url.searchParams.get('ranked') !== '0';
      this.host = me.uid; this.done = false;
      this.clear('guard'); this.guard = setTimeout(() => this.reset('Maç başlamadı, oda kapandı.', 'noFoe'), WAIT_MS);
    }
    if (this.seats.length >= this.size * 2) return refuse('Oda dolu.', 'full');
    const n0 = this.seats.filter(c => c.team === 0).length, n1 = this.seats.length - n0;
    me.team = n1 < n0 ? 1 : 0; me.nat = teamNat(me.team); me.ws = ws;
    this.seats.push(me); this.listen(me, ws);
    this.post(ws, { t: 'hello', code: this.code, uid: me.uid });
    this.lobby();
    return reply();
  }

  /** Bağlantının mesajlarını dinler. Maç sürerken oyuncu numarası her mesajda yeniden bulunur. */
  private listen(c: Conn, ws: WebSocket) {
    ws.addEventListener('message', e => {
      if (c.ws !== ws || typeof e.data !== 'string') return;
      const m = parseClientMsg(e.data); if (!m) return;
      if (this.room) {
        const p = this.players.indexOf(c); if (p < 0) return;
        if (m.t === 'bye') { this.quit(p); return; }
        if (m.t === 'team' || m.t === 'nat' || m.t === 'go' || m.t === 'kick') return;
        this.room.receive(p, m);
        if (m.t === 'end') this.tally();
        return;
      }
      if (m.t === 'bye') { this.drop(c); try { ws.close(1000, 'çıktı'); } catch { /* kapalı */ } }
      else if (m.t === 'team') { if (c.team !== m.team && this.seats.filter(x => x.team === m.team).length < this.size) { c.team = m.team; c.nat = teamNat(m.team, c.nat); this.lobby(); } }
      else if (m.t === 'nat') { if (c.team === 1 && allied(m.nat)) { c.nat = m.nat; this.lobby(); } }
      else if (m.t === 'kick') { const k = this.seats.find(x => x.uid === m.uid); if (c.uid === this.host && k && k !== c) { if (k.ws) { this.post(k.ws, { t: 'error', msg: 'Kurucu sizi odadan çıkardı.', code: 'kicked' }); try { k.ws.close(4003, 'çıkarıldı'); } catch { /* kapalı */ } } this.drop(k); } }
      else if (m.t === 'go') { if (c.uid === this.host && this.full()) this.begin(); }
    });
    const gone = () => { if (c.ws !== ws) return; c.ws = null; if (this.room) { const p = this.players.indexOf(c); if (p >= 0) this.lost(p); } else this.drop(c); };
    ws.addEventListener('close', gone); ws.addEventListener('error', gone);
  }

  private full() { return [0, 1].every(t => this.seats.filter(c => c.team === t && c.ws).length === this.size); }

  /** Lobiden çıkış (maç başlamadan). Kurucu çıkarsa sıradaki kurucu olur. */
  private drop(c: Conn) {
    this.seats = this.seats.filter(x => x !== c);
    if (!this.seats.length) { this.reset(); return; }
    if (c.uid === this.host) this.host = this.seats[0].uid;
    this.lobby();
  }

  private lobby() {
    const m: ServerMsg = { t: 'lobby', code: this.code, size: this.size, ranked: this.ranked, host: this.host,
      seats: this.seats.map(c => ({ uid: c.uid, name: c.name, team: c.team, nat: c.nat, pts: c.pts, games: c.games, on: !!c.ws })) };
    for (const c of this.seats) if (c.ws) this.post(c.ws, m);
  }

  private info(): PlayerInfo[] { return this.players.map(c => ({ uid: c.uid, name: c.name, team: c.team, nat: c.nat, pts: c.pts, games: c.games })); }

  /** Maçı başlat: oyuncu numaraları dağıtılır (taraf 0 çift, taraf 1 tek numaralar), tohum seçilir, kareler başlar. */
  private begin() {
    const t0 = this.seats.filter(c => c.team === 0), t1 = this.seats.filter(c => c.team === 1);
    this.players = t0.flatMap((c, i) => [c, t1[i]]);
    this.pst = this.players.map(() => 'on');
    this.seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1 || 1;
    this.started = Date.now();
    this.room = new Room(this.players.length, (to, m) => {
      const s = JSON.stringify(m);
      for (const p of to === 'all' ? this.players.map((_, i) => i) : [to]) { try { this.players[p]?.ws?.send(s); } catch { /* kapanmış */ } }
    });
    const front = pvpFront(this.size), pl = this.info();
    this.players.forEach((c, p) => { if (c.ws) this.post(c.ws, { t: 'start', front, seed: this.seed, me: p, pl, ranked: this.ranked }); });
    this.run();
    this.clear('guard'); this.guard = setTimeout(() => this.finish(null, 'Maç süresi doldu.'), MAX_GAME_MS);
  }

  private run() { if (this.timer === null && this.room) this.timer = setInterval(() => this.room?.tick(), CFG.TICK_MS); }
  private pause() { if (this.timer !== null) { clearInterval(this.timer); this.timer = null; } }

  private later(key: string, ms: number, f: () => void) { this.unlater(key); this.pt.set(key, setTimeout(() => { this.pt.delete(key); f(); }, ms)); }
  private unlater(key: string) { const id = this.pt.get(key); if (id !== undefined) { clearTimeout(id); this.pt.delete(key); } }
  private bcast(m: ServerMsg, but = -1) { this.players.forEach((c, p) => { if (p !== but && c.ws) this.post(c.ws, m); }); }
  private teamOn(team: Side) { return this.players.map((c, p) => c.team === team && c.ws ? p : -1).filter(p => p >= 0); }

  /** Maça geri dönüş (sayfa yenilendi ya da ağ koptu). Durumu bağlı bir oyuncudan alınır (Room.refresh). */
  private rejoin(p: Pid, ws: WebSocket) {
    const c = this.players[p], old = c.ws; c.ws = null; try { old?.close(4002, 'yeni bağlantı'); } catch { /* kapalı */ }
    c.ws = ws; this.listen(c, ws);
    this.post(ws, { t: 'hello', code: this.code, uid: c.uid, re: true });
    this.post(ws, { t: 'start', front: pvpFront(this.size), seed: this.seed, me: p, pl: this.info(), ranked: this.ranked, re: true });
    if (this.done) return;
    this.unlater('hand' + p); this.unlater('back' + c.team);
    if (this.pst[p] === 'gone') this.pst[p] = 'on'; else if (this.pst[p] === 'away') this.pst[p] = 'on';
    // 'left' kalır: maçı bırakmış sayılır, yine de takımına yardım edebilir
    this.room!.setAlive(p, true); this.room!.refresh(p);
    this.bcast({ t: 'back', p }, p);
    this.run();
  }

  /** Maç sırasında bağlantı koptu. */
  private lost(p: Pid) {
    if (!this.room || this.done) return;
    this.room.setAlive(p, false);
    if (this.players.every(c => !c.ws)) { this.finish(null); return; } // herkes gitti
    if (this.pst[p] !== 'left') { this.pst[p] = 'gone'; this.later('left' + p, LEFT_MS, () => { if (!this.players[p].ws) { this.pst[p] = 'left'; this.bcast({ t: 'left', p }); } }); }
    this.watch(p);
  }

  /** p koptu ya da çıktı: takımında bağlı biri varsa birlikleri ona geçer (biraz bekleyerek); yoksa oyun durur. */
  private watch(p: Pid) {
    const team = this.players[p].team, mates = this.teamOn(team);
    if (mates.length) {
      const ms = this.pst[p] === 'left' ? 0 : HANDOVER_MS;
      if (ms) this.bcast({ t: 'gone', p, ms }, p);
      this.later('hand' + p, ms, () => {
        const to = this.teamOn(team)[0]; if (to === undefined || this.players[p].ws) return;
        this.room?.sys({ t: 'ctl', of: p, to }); if (this.pst[p] === 'gone') this.pst[p] = 'away';
      });
      return;
    }
    // takımda bağlı kimse yok: herkes bekler; dönülmezse takım kaybeder
    this.pause();
    this.bcast({ t: 'wait', p, ms: BACK_MS });
    this.later('back' + team, BACK_MS, () => {
      if (this.teamOn(team).length || !this.room) return;
      this.players.forEach((c, q) => { if (c.team === team) this.pst[q] = 'left'; });
      this.room.sys({ t: 'gg', team }); this.run();
      this.finish(team ? 0 : 1);
    });
  }

  /** p bilerek çıktı: maçı bırakmış sayılır. */
  private quit(p: Pid) {
    const c = this.players[p], ws = c.ws; c.ws = null; try { ws?.close(1000, 'çıktı'); } catch { /* kapalı */ }
    if (!this.room || this.done) return;
    this.room.setAlive(p, false); this.unlater('left' + p);
    this.pst[p] = 'left'; this.bcast({ t: 'left', p });
    if (this.players.every(x => !x.ws)) { this.finish(null); return; }
    this.watch(p);
    this.tally();
  }

  /** Sonuç bildirimleri: bağlı herkes bildirdiyse karar; ilk bildirimden VOTE_MS sonra eldekiyle karar. */
  private tally() {
    if (!this.room || this.done) return;
    const v = this.room.verdict();
    if (v !== undefined) { this.finish(v); return; }
    if (this.room.votes.size && this.vote === null) this.vote = setTimeout(() => { this.vote = null; const w = this.room?.verdict(true); if (w !== undefined) this.finish(w); }, VOTE_MS);
  }

  /** Maç bitti (win: kazanan takım; null: sonuç yok). Dereceliyse puanları güncelle, herkese bildir; oda bir süre sonra kapanır. */
  private finish(win: Side | null, why?: string) {
    if (this.done || !this.room) return;
    this.done = true; this.clear('vote');
    const ranked = this.ranked && win !== null;
    this.save(win, ranked).then(deltas => {
      this.bcast({ t: 'result', win, ranked, deltas });
      if (why) this.bcast({ t: 'error', msg: why, code: 'timeUp' });
    }).catch(e => { console.error('sonuç kaydedilemedi', e); this.bcast({ t: 'result', win, ranked: false, deltas: [] }); })
      .finally(() => { setTimeout(() => this.reset(), 30_000); });
  }

  /** Maçı ve (dereceliyse) yeni beceri değerlerini D1’e yazar; puan değişimlerini döner. */
  private async save(win: Side | null, ranked: boolean): Promise<RankDelta[]> {
    const db = this.env.DB, ps = this.players, left = (p: number) => this.pst[p] === 'left';
    // güncel değerler: lobiye girdikten sonra başka bir maç bitmiş olabilir
    const rows = await db.prepare(`SELECT id, mu, sigma, games FROM users WHERE id IN (${ps.map(() => '?').join(',')})`).bind(...ps.map(c => c.uid)).all<{ id: number; mu: number; sigma: number; games: number }>();
    const cur = new Map(rows.results.map(r => [r.id, r]));
    const base = ps.map((c, p) => ({ uid: c.uid, team: c.team, mu: cur.get(c.uid)?.mu ?? c.mu, sigma: cur.get(c.uid)?.sigma ?? c.sigma, left: left(p) }));
    const out = ranked ? rerate(base, win!) : base.map(b => ({ ...b, mu2: b.mu, sigma2: b.sigma, won: win !== null && b.team === win && !b.left }));
    const now = Math.floor(Date.now() / 1000);
    const m = await db.prepare('INSERT INTO matches (code, size, ranked, winner, started, ended) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(this.code, this.size, ranked ? 1 : 0, win, Math.floor(this.started / 1000), now).first<{ id: number }>();
    const st: D1PreparedStatement[] = [];
    const deltas = out.map((o, p) => {
      const games = (cur.get(o.uid)?.games ?? ps[p].games) + (ranked ? 1 : 0);
      const d: RankDelta = { uid: o.uid, name: ps[p].name, before: points(o.mu, o.sigma), after: points(o.mu2, o.sigma2), games, left: o.left, won: o.won };
      st.push(db.prepare('INSERT INTO match_players (match_id, user_id, team, nat, won, left_game, pts_before, pts_after) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(m!.id, o.uid, o.team, ps[p].nat, o.won ? 1 : 0, o.left ? 1 : 0, d.before, d.after));
      if (ranked) st.push(db.prepare('UPDATE users SET mu = ?, sigma = ?, games = games + 1, wins = wins + ? WHERE id = ?').bind(o.mu2, o.sigma2, o.won ? 1 : 0, o.uid));
      return d;
    });
    await db.batch(st);
    return deltas;
  }

  private clear(k: 'guard' | 'vote') {
    const id = this[k]; if (id === null) return;
    clearTimeout(id); this[k] = null;
  }

  /** Odayı kapatır: kalan bağlantılara (varsa) sebebi yazar, durumu temizler. Aynı kod sonra yeniden kullanılabilir. */
  private reset(msg?: string, code?: ErrCode) {
    this.pause(); this.clear('guard'); this.clear('vote');
    for (const id of this.pt.values()) clearTimeout(id); this.pt.clear();
    const conns = [...this.seats, ...this.players];
    this.seats = []; this.players = []; this.pst = []; this.room = null; this.done = false;
    for (const c of conns) { const ws = c.ws; c.ws = null; if (ws) { if (msg) this.post(ws, { t: 'error', msg, code }); try { ws.close(4001, 'kapandı'); } catch { /* kapalı */ } } }
  }

  private post(ws: WebSocket, m: ServerMsg) { try { ws.send(JSON.stringify(m)); } catch { /* kapanmış */ } }
}

/** Oyuncunun herkese açık özeti. */
const pub = (u: { name: string | null; mu: number; sigma: number; games: number; wins: number }) => ({ name: u.name, pts: points(u.mu, u.sigma), games: u.games, wins: u.wins });

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const p = url.pathname;
  const a = await auth(req, env, url); if (a) return a;
  if (p === '/api/me') {
    const u = await currentUser(req, env);
    return u ? json({ id: u.id, ...pub(u) }) : json({ error: 'giriş yok' }, 401);
  }
  if (p === '/api/me/name' && req.method === 'POST') {
    if (!sameOrigin(req, url)) return json({ error: 'yasak' }, 403);
    const u = await currentUser(req, env); if (!u) return json({ error: 'giriş yok' }, 401);
    const { name } = await req.json<{ name?: unknown }>().catch(() => ({ name: undefined }));
    if (!validName(name)) return json({ error: 'bad' }, 400);
    try { await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, u.id).run(); }
    catch { return json({ error: 'taken' }, 409); } // UNIQUE: ad alınmış
    return json({ name });
  }
  if (p === '/api/siralama') {
    const r = await env.DB.prepare('SELECT name, mu, sigma, games, wins FROM users WHERE name IS NOT NULL AND games > 0 ORDER BY mu - 3 * sigma DESC LIMIT 100')
      .all<{ name: string; mu: number; sigma: number; games: number; wins: number }>();
    return json(r.results.map(pub));
  }
  const pm = p.match(/^\/api\/oyuncu\/([^/]+)$/);
  if (pm) {
    let name: string; try { name = decodeURIComponent(pm[1]); } catch { return json({ error: 'yok' }, 404); }
    if (!validName(name)) return json({ error: 'yok' }, 404);
    const u = await env.DB.prepare('SELECT id, name, mu, sigma, games, wins, created FROM users WHERE name = ?').bind(name)
      .first<{ id: number; name: string; mu: number; sigma: number; games: number; wins: number; created: number }>();
    if (!u) return json({ error: 'yok' }, 404);
    const ms = await env.DB.prepare(`SELECT m.id, m.size, m.ranked, m.winner, m.ended, mp.team, mp.nat, mp.won, mp.left_game AS left, mp.pts_before AS before, mp.pts_after AS after
      FROM match_players mp JOIN matches m ON m.id = mp.match_id WHERE mp.user_id = ? ORDER BY m.id DESC LIMIT 20`).bind(u.id)
      .all<{ id: number; size: number; ranked: number; winner: number | null; ended: number; team: number; nat: string; won: number; left: number; before: number; after: number }>();
    // aynı maçlardaki öteki oyuncular (takım arkadaşları ve rakipler); adını henüz seçmemiş hesap olmaz, yine de boş geçilir
    const ids = ms.results.map(r => r.id), others = new Map<number, { name: string; team: number; left: boolean }[]>();
    if (ids.length) {
      const os = await env.DB.prepare(`SELECT mp.match_id AS mid, u.name, mp.team, mp.left_game AS left FROM match_players mp JOIN users u ON u.id = mp.user_id
        WHERE mp.match_id IN (${ids.map(() => '?').join(',')}) AND mp.user_id != ? AND u.name IS NOT NULL`).bind(...ids, u.id)
        .all<{ mid: number; name: string; team: number; left: number }>();
      for (const o of os.results) { const a = others.get(o.mid) ?? []; a.push({ name: o.name, team: o.team, left: !!o.left }); others.set(o.mid, a); }
    }
    return json({
      ...pub(u), since: u.created,
      matches: ms.results.map(({ id, ...r }) => ({ ...r, ranked: !!r.ranked, won: !!r.won, left: !!r.left, others: others.get(id) ?? [] })),
    });
  }
  const m = p.match(/^\/api\/oda\/([A-Z0-9]+)$/);
  if (m) {
    if (!isCode(m[1])) return new Response('Geçersiz oda kodu', { status: 400 });
    if (!sameOrigin(req, url)) return new Response('Yasak', { status: 403 });
    const u = await currentUser(req, env);
    if (!u || !u.name) return new Response('Giriş gerekli', { status: 401 });
    // kimlik odaya Worker’dan geçer; istemcinin yolladığı X-Kb-* başlıkları üzerine yazılır
    const h = new Headers(req.headers);
    h.set('X-Kb-Uid', String(u.id)); h.set('X-Kb-Name', encodeURIComponent(u.name)); // başlık yalnızca Latin-1 taşır: ad kodlanır
    h.set('X-Kb-Mu', String(u.mu)); h.set('X-Kb-Sigma', String(u.sigma)); h.set('X-Kb-Games', String(u.games));
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(new Request(req, { headers: h }));
  }
  return new Response('Bulunamadı', { status: 404 });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return api(req, env, url);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
