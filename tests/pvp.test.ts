import { describe, expect, it } from 'vitest';
import { CFG, TS, T_FAR, T_SEA, bSide, checksum, createGame, dcos, dist, dsin, hq, loadGame, resOf, saveGame, step, type Command, type GameState, type Side } from '../src/sim';
import { LockstepClient } from '../src/net/lockstep';
import { Room } from '../src/net/room';
import type { ClientMsg, ServerMsg } from '../src/net/protocol';
import { mkUnit } from '../src/sim/world';
import { pvpBot } from './pvpbot';

/** İki botu yerelde, ağsız oynatır: her 10 tickte iki tarafın komutları (p damgalı) aynı step’e girer. */
function duel(st: GameState, ticks: number) {
  for (let i = 0; i < ticks && st.status === 'play'; i++) {
    const c: Command[] = st.t % 10 === 0 ? [...pvpBot(st, 0).map(x => ({ ...x, p: 0 as Side })), ...pvpBot(st, 1).map(x => ({ ...x, p: 1 as Side }))] : [];
    step(st, c);
  }
  return st;
}

describe('belirlenimci matematik', () => {
  it('dsin/dcos Math.sin/cos ile 1e-10 içinde uyuşur', () => {
    for (let x = -50; x <= 50; x += .0137) {
      expect(Math.abs(dsin(x) - Math.sin(x))).toBeLessThan(1e-10);
      expect(Math.abs(dcos(x) - Math.cos(x))).toBeLessThan(1e-10);
    }
  });
  it('dist yalnızca temel işlemlerle hesaplanır', () => {
    expect(dist(3, 4)).toBe(5);
    expect(dist(-1e-3, 2.5)).toBe(Math.sqrt(1e-6 + 6.25));
  });
});

describe('düello haritası', () => {
  const st = createGame('duello', 1), { w, h, t } = st.map;
  it('180° döndürmeye göre simetrik: arazi, kaynaklar, binalar, birlikler', () => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(t[y * w + x], `kare ${x},${y}`).toBe(t[(h - 1 - y) * w + (w - 1 - x)]);
    const key = (k: string, tx: number, ty: number, sw: number, sh: number, mirror: boolean) => mirror ? `${k}@${w - tx - sw},${h - ty - sh}` : `${k}@${tx},${ty}`;
    const nodes = (m: boolean) => new Set(st.nodes.map(n => key(n.kind, n.tx, n.ty, n.w, n.h, m)));
    expect(nodes(true)).toEqual(nodes(false));
    for (const b of st.blds.filter(b => bSide(b) === 0)) {
      const D = CFG.B[b.k], o = st.blds.find(x => bSide(x) === 1 && x.k === b.k)!;
      expect([o.tx, o.ty]).toEqual([w - b.tx - D.w, h - b.ty - D.h]);
    }
    const count = (s: Side, k: string) => st.units.filter(u => u.side === s && u.k === k).length;
    for (const k of ['isci', 'piyade']) expect(count(1, k)).toBe(count(0, k));
    expect(resOf(st, 1)).toEqual(resOf(st, 0));
  });
  it('iki karargâh da karada ve birbirine yürünebilir', () => {
    for (const b of st.blds) { const D = CFG.B[b.k]; for (let y = b.ty; y < b.ty + D.h; y++) for (let x = b.tx; x < b.tx + D.w; x++) expect([T_SEA, T_FAR]).not.toContain(t[y * w + x]); }
    const E = hq(st, 1)!; let reach = false; // akış alanı oyuncu 0’ın karargâhından yayılır
    for (let y = E.ty - 1; y <= E.ty + 3; y++) for (let x = E.tx - 1; x <= E.tx + 3; x++) if (st.flow[y * w + x] < 1e9) reach = true;
    expect(reach).toBe(true);
  });
});

describe('sahiplik', () => {
  it('oyuncu yalnızca kendi birimine ve binasına emir verir, kendi kaynağını harcar', () => {
    const st = createGame('duello', 3), H0 = hq(st, 0)!, H1 = hq(st, 1)!;
    const w0 = st.units.find(u => u.side === 0 && u.k === 'isci')!, w1 = st.units.find(u => u.side === 1 && u.k === 'isci')!;
    step(st, [{ t: 'move', ids: [w0.id], x: 400, y: 400, p: 1 }, { t: 'train', bid: H0.id, k: 'isci', p: 1 }]);
    expect(w0.s).toBe('idle'); expect(H0.q).toHaveLength(0); // başkasının birimi ve binası: yok sayılır
    step(st, [{ t: 'move', ids: [w1.id], x: 400, y: 400, p: 1 }, { t: 'train', bid: H1.id, k: 'isci', p: 1 }]);
    expect(w1.s).toBe('move'); expect(H1.q).toHaveLength(1);
    expect(resOf(st, 1).erzak).toBe(CFG.PVP_RES.erzak - 50);
    expect(resOf(st, 0).erzak).toBe(CFG.PVP_RES.erzak);
    // kendi binasına saldırı emri reddedilir; düşman binasına kabul edilir
    const s1 = st.units.find(u => u.side === 1 && u.k === 'piyade')!;
    step(st, [{ t: 'attack', ids: [s1.id], target: -H1.id, p: 1 }]); expect(s1.tgt).not.toBe(-H1.id);
    step(st, [{ t: 'attack', ids: [s1.id], target: -H0.id, p: 1 }]); expect(s1.tgt).toBe(-H0.id);
    // düelloda hile ve karar komutu yok
    const before = resOf(st, 0).erzak; step(st, [{ t: 'tanri', op: 'kaynak', p: 0 }]); expect(resOf(st, 0).erzak).toBeLessThanOrEqual(before);
  });
});

describe('taraf eşitliği', () => {
  /** Aynalı konumdaki eşit iki ordu aynı anda birbirine hücum eder. Simülasyon tarafsızsa sonucu yalnızca zar belirler. */
  function mirrorFight(seed: number) {
    const st = createGame('duello', seed), W = st.map.w * TS, H = st.map.h * TS;
    st.units = st.units.filter(u => u.k === 'isci'); st.uIdx = new Map(st.units.map(u => [u.id, u]));
    for (let i = 0; i < 15; i++) for (const s of [0, 1] as Side[]) { const x = 30 * TS + (i % 5) * 14, y = 26 * TS + Math.floor(i / 5) * 14; mkUnit(st, 'piyade', s, s ? W - x : x, s ? H - y : y); }
    const ids = (s: Side) => st.units.filter(u => u.side === s && u.k === 'piyade').map(u => u.id);
    step(st, [{ t: 'amove', ids: ids(0), x: 1348, y: 960, p: 0 }, { t: 'amove', ids: ids(1), x: W - 1348, y: H - 960, p: 1 }]);
    for (let i = 0; i < 900; i++) step(st, []);
    return ids(0).length - ids(1).length;
  }
  it('aynalı muharebede iki taraf da kazanabilir (taraf avantajı yok)', () => {
    const r = Array.from({ length: 20 }, (_, i) => mirrorFight(i + 1));
    expect(r.filter(d => d > 0).length, 'oyuncu 0 galibiyeti').toBeGreaterThanOrEqual(6);
    expect(r.filter(d => d < 0).length, 'oyuncu 1 galibiyeti').toBeGreaterThanOrEqual(6);
  });
});

describe('düello oyunu', () => {
  it('iki bot da ekonomi kurar, savaşır; karargâhı düşen kaybeder', () => {
    const st = createGame('duello', 5);
    duel(st, 1500);
    for (const s of [0, 1] as Side[]) {
      expect(st.units.filter(u => u.side === s && u.k === 'isci').length, `oyuncu ${s} işçi yetiştirdi`).toBeGreaterThan(5);
      expect(st.blds.some(b => bSide(b) === s && b.k === 'kisla'), `oyuncu ${s} kışla kurdu`).toBe(true);
    }
    duel(st, 30000);
    expect(st.status).not.toBe('play');
    expect(st.winner).toBeDefined();
    expect(hq(st, st.winner === 0 ? 1 : 0)).toBeUndefined();
    expect(st.status).toBe(st.winner === 0 ? 'won' : 'lost');
  });
  it('kaydedilip yüklenen düello aynen devam eder', () => {
    const a = duel(createGame('duello', 8), 1200), b = loadGame(saveGame(a));
    duel(a, 800); duel(b, 800);
    expect(checksum(b)).toBe(checksum(a));
    expect(saveGame(b)).toBe(saveGame(a));
  });
});

/**
 * Sahte ağ: her mesaj tohumlu rastgele bir gecikmeyle (1–6 sunucu tick’i) yerine ulaşır, sırası korunur (WebSocket gibi).
 * Sunucu 100 ms’de bir kare yayınlar; istemciler kare geldikçe ilerler ve botları komutlarını sunucuya yollar.
 */
function network(seed: number, frames: number, opts: { tamperAt?: number; dropAt?: number } = {}) {
  let s = seed, now = 0;
  const rand = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) & 0x7fffffff) / 0x7fffffff;
  const pipes: { at: number; go: () => void }[] = [];
  const last: Record<string, number> = {};
  const post = (lane: string, go: () => void) => {
    const at = Math.max(now + 1 + Math.floor(rand() * 6), last[lane] ?? 0); // aynı hatta sıra bozulmaz
    last[lane] = at; pipes.push({ at, go });
  };
  const clients: LockstepClient[] = [];
  const room = new Room((to, m: ServerMsg) => {
    for (const p of to === 'all' ? [0, 1] as Side[] : [to]) { const j = JSON.stringify(m); post(`s${p}`, () => clients[p].receive(JSON.parse(j))); }
  });
  const join = (p: Side) => new LockstepClient(createGame('duello', seed), p, (m: ClientMsg) => { const j = JSON.stringify(m); post(`c${p}`, () => room.receive(p, JSON.parse(j))); });
  for (const p of [0, 1] as Side[]) clients[p] = join(p);
  const log: Command[][] = []; // sunucunun yayınladığı kareler: başvuru oyunu için
  for (now = 0; now < frames; now++) {
    if (now === opts.dropAt) { clients[1] = join(1); room.refresh(1); } // oyuncu 1 sayfayı yeniledi: boş oyunla döner, durumu rakipten alır
    log.push(room.tick().cmds);
    const due = pipes.filter(x => x.at <= now).sort((a, b) => a.at - b.at);
    for (const x of due) { pipes.splice(pipes.indexOf(x), 1); x.go(); }
    for (const c of clients) {
      const before = c.n;
      c.advance(1 + Math.max(0, c.ready - 2)); // geride kaldıysa yetiş
      if (opts.tamperAt !== undefined && c.me === 1 && before < opts.tamperAt && c.n >= opts.tamperAt) c.st.units.find(u => u.side === 1)!.hp -= 1; // bilerek boz
      if (c.n > before && c.st.t % 10 === 0 && c.st.status === 'play') for (const cmd of pvpBot(c.st, c.me)) c.issue(cmd);
    }
  }
  /** İstemciyi kalan sunucu kareleriyle sona kadar ilerletir (istemcinin kendi durumundan, kopyası üzerinde). */
  const finish = (c: LockstepClient) => { const x = loadGame(saveGame(c.st)); for (let i = c.n; i < frames; i++) step(x, log[i]); return checksum(x); };
  /** Yalnızca sunucu karelerinden, ağsız kurulan başvuru oyunu. */
  const ref = () => { const x = createGame('duello', seed); for (let i = 0; i < frames; i++) step(x, log[i]); return checksum(x); };
  return { room, clients, log, finish, ref };
}

describe('kilitli adım (sahte ağ)', () => {
  it('gecikmeli ağda iki istemci aynı oyunu oynar ve sunucu karelerinden kurulan oyunla aynıdır', () => {
    const { room, clients, log, finish, ref } = network(11, 2500);
    for (const c of clients) expect(c.n, 'istemci kareleri izledi').toBeGreaterThan(2480);
    expect(room.desyncs).toBe(0);
    const r = ref();
    for (const c of clients) expect(finish(c)).toBe(r);
    expect(log.flat().length, 'botlar ağ üzerinden komut verdi').toBeGreaterThan(100);
    expect(new Set(log.flat().map(c => c.p))).toEqual(new Set([0, 1]));
  });
  it('ayrışma yakalanır; oyuncu 0’ın durumu gönderilir ve oyun yeniden aynı yürür', () => {
    const { room, clients, finish, ref } = network(12, 1500, { tamperAt: 520 });
    expect(room.desyncs).toBe(1);   // bozulma bir kez yakalandı, sonra yanlış alarm yok
    expect(room.epoch).toBe(1);
    const r = ref();
    for (const c of clients) expect(finish(c)).toBe(r);
    expect(clients.every(c => c.desync === -1)).toBe(true);
  });
  it('sayfası yenilenen oyuncu maça döner: durum rakipten gelir, oyun aynı yürür', () => {
    const { room, clients, finish, ref } = network(13, 1500, { dropAt: 700 });
    expect(room.desyncs).toBe(0);
    expect(room.epoch).toBe(1);
    expect(clients[1].n, 'dönen oyuncu yetişti').toBeGreaterThan(1480);
    const r = ref();
    for (const c of clients) expect(finish(c)).toBe(r);
  });
});
