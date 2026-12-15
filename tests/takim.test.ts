// Takım maçları (2v2–4v4): harita simetrisi, sahiplik, devir (ctl), takımın maçı bırakması (gg),
// takımın son karargâhı düşünce yenilgi ve N oyunculu kilitli adım (çoğunluk checksum’ı, dönüş, sonuç oylaması).
import { describe, expect, it } from 'vitest';
import { CFG, SYS, T_FAR, T_SEA, actor, bOwn, bSide, checksum, createGame, hq, loadGame, resOf, saveGame, step, teamHq, uOwn, type Command, type GameState, type Pid, type Side } from '../src/sim';
import { LockstepClient } from '../src/net/lockstep';
import { Room } from '../src/net/room';
import type { ClientMsg, ServerMsg } from '../src/net/protocol';
import { pvpBot } from './pvpbot';

const play = (st: GameState, ticks: number) => {
  const n = st.pl!.length;
  for (let i = 0; i < ticks && st.status === 'play'; i++) {
    const c: Command[] = [];
    if (st.t % 10 === 0) for (let p = 0; p < n; p++) for (const x of pvpBot(st, p)) c.push({ ...x, p });
    step(st, c);
  }
  return st;
};

describe('meydan haritası', () => {
  for (const n of [4, 6, 8]) it(`${n} oyuncu: 180° simetrik, her oyuncunun karargâhı ve birlikleri var`, () => {
    const st = createGame('meydan', 1, 1, n), { w, h, t } = st.map;
    expect(st.pl).toHaveLength(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(t[y * w + x]).toBe(t[(h - 1 - y) * w + (w - 1 - x)]);
    const key = (k: string, tx: number, ty: number, sw: number, sh: number, m: boolean) => m ? `${k}@${w - tx - sw},${h - ty - sh}` : `${k}@${tx},${ty}`;
    const nodes = (m: boolean) => new Set(st.nodes.map(x => key(x.kind, x.tx, x.ty, x.w, x.h, m)));
    expect(nodes(true)).toEqual(nodes(false));
    for (let p = 0; p < n; p++) {
      const H = hq(st, p)!; expect(H, `oyuncu ${p} karargâhı`).toBeDefined();
      expect(bSide(H)).toBe(p % 2);
      // aynı sıradaki rakibin karargâhı aynada
      if (p % 2 === 0) { const O = hq(st, p + 1)!; expect([O.tx, O.ty]).toEqual([w - H.tx - 3, h - H.ty - 3]); }
      expect(st.units.filter(u => uOwn(u) === p && u.k === 'isci')).toHaveLength(5);
      expect(st.units.filter(u => uOwn(u) === p).every(u => u.side === p % 2)).toBe(true);
      for (const b of st.blds.filter(b => bOwn(b) === p)) { const D = CFG.B[b.k]; for (let y = b.ty; y < b.ty + D.h; y++) for (let x = b.tx; x < b.tx + D.w; x++) expect([T_SEA, T_FAR]).not.toContain(t[y * w + x]); }
    }
    // karargâhlar birbirine değmez
    const H = st.blds.filter(b => b.k === 'karargah');
    for (const a of H) for (const b of H) if (a !== b) expect(Math.abs(a.tx - b.tx) >= 6 || Math.abs(a.ty - b.ty) >= 6).toBe(true);
  });
  it('harita oyuncu sayısından bağımsız aynı (kaynaklar dahil)', () => {
    const a = createGame('meydan', 1, 1, 4), b = createGame('meydan', 1, 1, 8);
    expect(a.nodes.map(n => `${n.kind}${n.tx},${n.ty}`)).toEqual(b.nodes.map(n => `${n.kind}${n.tx},${n.ty}`));
  });
});

describe('takım sahipliği', () => {
  it('takım arkadaşının birimine emir verilemez, kendi kaynağı harcanır, takım arkadaşına saldırılmaz', () => {
    const st = createGame('meydan', 3, 1, 4); // 0,2: Osmanlı · 1,3: İtilaf
    const w2 = st.units.find(u => uOwn(u) === 2 && u.k === 'isci')!, H2 = hq(st, 2)!, H0 = hq(st, 0)!;
    step(st, [{ t: 'move', ids: [w2.id], x: 400, y: 400, p: 0 }, { t: 'train', bid: H2.id, k: 'isci', p: 0 }]);
    expect(w2.s).toBe('idle'); expect(H2.q).toHaveLength(0);
    step(st, [{ t: 'train', bid: H2.id, k: 'isci', p: 2 }]);
    expect(H2.q).toHaveLength(1);
    expect(resOf(st, 2).erzak).toBe(CFG.PVP_RES.erzak - 50); expect(resOf(st, 0).erzak).toBe(CFG.PVP_RES.erzak);
    const s0 = st.units.find(u => uOwn(u) === 0 && u.k === 'piyade')!;
    step(st, [{ t: 'attack', ids: [s0.id], target: -H2.id, p: 0 }]); expect(s0.tgt).not.toBe(-H2.id);
    step(st, [{ t: 'attack', ids: [s0.id], target: -hq(st, 1)!.id, p: 0 }]); expect(s0.tgt).toBe(-hq(st, 1)!.id);
    void H0;
  });
  it('istemci sistem komutu yollayamaz; sunucunun ctl’i birlikleri, binaları ve kaynakları devreder', () => {
    const st = createGame('meydan', 4, 1, 4), n0 = st.units.filter(u => uOwn(u) === 0).length;
    step(st, [{ t: 'ctl', of: 0, to: 2, p: 0 }, { t: 'ctl', of: 0, to: 1, p: SYS }]); // biri istemciden, öteki karşı takıma: ikisi de yok
    expect(st.units.filter(u => uOwn(u) === 0)).toHaveLength(n0);
    step(st, [{ t: 'ctl', of: 0, to: 2, p: SYS }]);
    expect(st.units.filter(u => uOwn(u) === 0)).toHaveLength(0);
    expect(st.blds.filter(b => bOwn(b) === 0)).toHaveLength(0);
    expect(resOf(st, 2).erzak).toBe(CFG.PVP_RES.erzak * 2); expect(resOf(st, 0).erzak).toBe(0);
    // dönen oyuncu 0 artık oyuncu 2 ile birlikte yönetir
    expect(actor(st, 0)).toBe(2);
    const w = st.units.find(u => uOwn(u) === 2 && u.k === 'isci')!;
    step(st, [{ t: 'move', ids: [w.id], x: 500, y: 500, p: 0 }]); expect(w.s).toBe('move');
    // 2 de koparsa hepsi 0’a geçer, 0 yine kendisini yönetir
    step(st, [{ t: 'ctl', of: 2, to: 0, p: SYS }]);
    expect(actor(st, 0)).toBe(0); expect(st.units.filter(u => u.side === 0 && uOwn(u) !== 0)).toHaveLength(0);
    // kaydedilip yüklenince aynı
    expect(checksum(loadGame(saveGame(st)))).toBe(checksum(st));
  });
  it('gg: takım maçı bırakınca öteki takım kazanır', () => {
    const st = createGame('meydan', 5, 1, 4);
    step(st, [{ t: 'gg', team: 0, p: SYS }]);
    expect(st.winner).toBe(1); expect(st.status).toBe('lost');
  });
  it('bir karargâh düşünce oyun sürer; takımın son karargâhı düşünce takım kaybeder', () => {
    const st = createGame('meydan', 6, 1, 4);
    hq(st, 1)!.hp = 0; step(st, []);
    expect(st.status).toBe('play'); expect(teamHq(st, 1)).toBeDefined();
    hq(st, 3)!.hp = 0; step(st, []);
    expect(st.status).toBe('won'); expect(st.winner).toBe(0);
  });
});

describe('takım maçı (botlar)', () => {
  it('2v2: botlar ekonomi kurar, savaşır, maç bir takımın galibiyetiyle biter', () => {
    const st = play(createGame('meydan', 7, 1, 4), 1500);
    for (let p = 0; p < 4; p++) expect(st.units.filter(u => uOwn(u) === p && u.k === 'isci').length, `oyuncu ${p} işçi yetiştirdi`).toBeGreaterThan(5);
    play(st, 40000);
    expect(st.status).not.toBe('play');
    expect(teamHq(st, st.winner === 0 ? 1 : 0)).toBeUndefined();
  });
});

/** N oyunculu sahte ağ (pvp.test.ts’tekinin genellemesi). */
function network(n: number, seed: number, frames: number, opts: { tamper?: { at: number; p: Pid }; drop?: { at: number; p: Pid }; gone?: { at: number; p: Pid } } = {}) {
  let s = seed, now = 0;
  const rand = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) & 0x7fffffff) / 0x7fffffff;
  const pipes: { at: number; go: () => void }[] = [], last: Record<string, number> = {};
  const post = (lane: string, go: () => void) => { const at = Math.max(now + 1 + Math.floor(rand() * 6), last[lane] ?? 0); last[lane] = at; pipes.push({ at, go }); };
  const clients: (LockstepClient | null)[] = [];
  const room = new Room(n, (to, m: ServerMsg) => {
    for (const p of to === 'all' ? clients.map((_, i) => i) : [to]) { const j = JSON.stringify(m); post(`s${p}`, () => clients[p]?.receive(JSON.parse(j))); }
  });
  const join = (p: Pid) => new LockstepClient(createGame('meydan', seed, 1, n), p, (m: ClientMsg) => { const j = JSON.stringify(m); post(`c${p}`, () => room.receive(p, JSON.parse(j))); });
  for (let p = 0; p < n; p++) clients[p] = join(p);
  const log: Command[][] = [];
  for (now = 0; now < frames; now++) {
    if (now === opts.drop?.at) { clients[opts.drop.p] = join(opts.drop.p); room.refresh(opts.drop.p); }
    if (now === opts.gone?.at) { const p = opts.gone.p; clients[p] = null; room.setAlive(p, false); room.sys({ t: 'ctl', of: p, to: p ^ 2 }); }
    log.push(room.tick().cmds);
    const due = pipes.filter(x => x.at <= now).sort((a, b) => a.at - b.at);
    for (const x of due) { pipes.splice(pipes.indexOf(x), 1); x.go(); }
    for (const c of clients) {
      if (!c) continue;
      const before = c.n;
      c.advance(1 + Math.max(0, c.ready - 2));
      if (opts.tamper && c.me === opts.tamper.p && before < opts.tamper.at && c.n >= opts.tamper.at) c.st.units.find(u => uOwn(u) === c.me)!.hp -= 1;
      if (c.n > before && c.st.t % 10 === 0 && c.st.status === 'play') for (const cmd of pvpBot(c.st, c.me)) c.issue(cmd);
    }
  }
  const finish = (c: LockstepClient) => { const x = loadGame(saveGame(c.st)); for (let i = c.n; i < frames; i++) step(x, log[i]); return checksum(x); };
  const ref = () => { const x = createGame('meydan', seed, 1, n); for (let i = 0; i < frames; i++) step(x, log[i]); return checksum(x); };
  return { room, clients, log, finish, ref };
}

describe('N oyunculu kilitli adım (sahte ağ)', () => {
  it('4 istemci aynı oyunu oynar', () => {
    const { room, clients, finish, ref } = network(4, 21, 1200);
    expect(room.desyncs).toBe(0);
    const r = ref(); for (const c of clients) expect(finish(c!)).toBe(r);
  });
  it('çoğunluktan ayrışan oyuncu düzeltilir; çoğunluk bozulmaz', () => {
    const { room, clients, finish, ref } = network(4, 22, 1200, { tamper: { at: 420, p: 3 } });
    expect(room.desyncs).toBe(1); expect(room.epoch).toBe(1);
    const r = ref(); for (const c of clients) expect(finish(c!)).toBe(r);
  });
  it('sayfası yenilenen oyuncu oyun durmadan döner', () => {
    const { room, clients, finish, ref } = network(4, 23, 1200, { drop: { at: 500, p: 2 } });
    expect(room.desyncs).toBe(0); expect(clients[2]!.n).toBeGreaterThan(1180);
    const r = ref(); for (const c of clients) expect(finish(c!)).toBe(r);
  });
  it('kopan oyuncunun birlikleri takım arkadaşına geçer, kalanlar aynı oyunu oynar', () => {
    const { room, clients, finish, ref } = network(4, 24, 1200, { gone: { at: 400, p: 1 } });
    expect(room.desyncs).toBe(0);
    const r = ref(); for (const c of clients) if (c) expect(finish(c)).toBe(r);
    const st = clients[3]!.st; expect(st.units.filter(u => uOwn(u) === 1)).toHaveLength(0);
  });
});

describe('sonuç oylaması', () => {
  const mk = (n: number) => new Room(n, () => {});
  it('bağlı herkes bildirince çoğunluk kazanır; bölünmüşse sonuç yok', () => {
    const r = mk(4);
    r.receive(0, { t: 'end', n: 10, win: 1 }); expect(r.verdict()).toBeUndefined();
    r.receive(1, { t: 'end', n: 10, win: 1 }); r.receive(2, { t: 'end', n: 10, win: 1 }); r.receive(3, { t: 'end', n: 10, win: 0 });
    expect(r.verdict()).toBe(1);
    const q = mk(2); q.receive(0, { t: 'end', n: 5, win: 0 }); q.receive(1, { t: 'end', n: 5, win: 1 });
    expect(q.verdict()).toBeNull(); // 1v1’de anlaşmazlık: dereceye işlenmez
  });
  it('kopuk oyuncu beklenmez; süre dolunca eldeki oylarla karar verilir', () => {
    const r = mk(4); r.setAlive(3, false);
    r.receive(0, { t: 'end', n: 1, win: 0 }); r.receive(1, { t: 'end', n: 1, win: 0 });
    expect(r.verdict()).toBeUndefined(); expect(r.verdict(true)).toBe(0);
    r.receive(2, { t: 'end', n: 1, win: 0 }); expect(r.verdict()).toBe(0);
  });
});

void (0 as unknown as Side);
