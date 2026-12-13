// Gerçek sunucuya (wrangler dev ya da yayındaki Worker) karşı uçtan uca düello testi.
// Yalnızca ONLINE_URL verilirse koşar:  npm run dev:worker  ve başka uçbirimde  ONLINE_URL=ws://127.0.0.1:8787 npx vitest run tests/online.int.test.ts
import { describe, expect, it } from 'vitest';
import { checksum, createGame, loadGame, saveGame, step, type GameState, type Side } from '../src/sim';
import { LockstepClient } from '../src/net/lockstep';
import { CODE_ABC, CODE_LEN, PROTO_V, type Frame, type ServerMsg } from '../src/net/protocol';
import { pvpBot } from './pvpbot';

const URL0 = process.env.ONLINE_URL;
const code = () => Array.from({ length: CODE_LEN }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Odaya bağlanır; gelen mesajları biriktirir. */
function connect(c: string, v = PROTO_V, tok = '', nat = '') {
  const ws = new WebSocket(`${URL0}/api/oda/${c}?v=${v}${tok ? '&tok=' + tok : ''}${nat ? '&nat=' + nat : ''}`), inbox: ServerMsg[] = [];
  const on: { msg?: (m: ServerMsg) => void } = {};
  ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)) as ServerMsg; inbox.push(m); on.msg?.(m); });
  const open = new Promise<void>((ok, no) => { ws.addEventListener('open', () => ok()); ws.addEventListener('error', () => no(new Error('bağlanamadı'))); });
  const until = async (f: (m: ServerMsg) => boolean, ms = 5000) => { const t0 = Date.now(); for (;;) { const m = inbox.find(f); if (m) return m; if (Date.now() - t0 > ms) throw new Error('mesaj gelmedi'); await wait(20); } };
  return { ws, inbox, on, open, until };
}

describe.skipIf(!URL0)('online düello (gerçek sunucu)', () => {
  it('iki oyuncu bağlanır, aynı tohumla başlar, botlar ağ üzerinden oynar ve durumlar aynı kalır', async () => {
    const c = code(), A = connect(c, PROTO_V, '', 'tr'); await A.open;
    expect(await A.until(m => m.t === 'hello')).toMatchObject({ p: 0, code: c });
    const B = connect(c); await B.open;
    expect(await B.until(m => m.t === 'hello')).toMatchObject({ p: 1, foe: 'tr' }); // rakip Osmanlı: ülkesini seçmeli
    B.ws.send(JSON.stringify({ t: 'nat', nat: 'tr' })); // aynı cephe: yok sayılır
    await wait(300); expect(B.inbox.some(m => m.t === 'start')).toBe(false);
    B.ws.send(JSON.stringify({ t: 'nat', nat: 'au' }));
    const sa = await A.until(m => m.t === 'start') as Extract<ServerMsg, { t: 'start' }>, sb = await B.until(m => m.t === 'start') as typeof sa;
    expect(sb.seed).toBe(sa.seed);
    expect(sa.nat).toEqual(['tr', 'au']); expect(sb.nat).toEqual(['tr', 'au']);

    // üçüncü kişi giremez
    const C = connect(c); await C.open;
    expect(await C.until(m => m.t === 'error')).toMatchObject({ msg: expect.stringContaining('oyun sürüyor') });

    const clients = ([A, B] as const).map((X, p) => {
      const lc = new LockstepClient(createGame(sa.front, sa.seed), p as Side, m => X.ws.send(JSON.stringify(m)));
      X.on.msg = m => lc.receive(m);
      for (const m of X.inbox) lc.receive(m); // başlangıçtan önce gelen kareler
      return lc;
    });
    // bozuk ve kötü niyetli mesajlar: sunucu yok saymalı, oyun sürmeli
    A.ws.send('bozuk'); A.ws.send(JSON.stringify({ t: 'cmd', cmd: { t: 'move', ids: 'x', x: 1, y: 1 } }));
    A.ws.send(JSON.stringify({ t: 'cmd', cmd: { t: 'tanri', op: 'kaynak' } }));
    A.ws.send(JSON.stringify({ t: 'cmd', cmd: { t: 'stop', ids: [1], p: 1 } })); // p sahteciliği: sunucu 0 yazar

    const play = async (ms: number) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        for (const lc of clients) {
          const before = lc.n; lc.advance(1 + Math.max(0, lc.ready - 2));
          if (lc.n > before && lc.st.t % 10 === 0) for (const cmd of pvpBot(lc.st, lc.me)) lc.issue(cmd);
        }
        await wait(25);
      }
    };
    /** İki istemciyi aynı kareye getirip karşılaştırır: geride olanın elinde gelmiş ama uygulanmamış kare olabilir. */
    const same = (Xs: { inbox: ServerMsg[] }[]) => {
      const [a, b] = clients, frames = new Map<number, Frame>();
      for (const X of Xs) for (const m of X.inbox) if (m.t === 'frame') frames.set(m.f.n, m.f);
      const to = Math.max(a.n, b.n), fin = (lc: LockstepClient) => { const x: GameState = loadGame(saveGame(lc.st)); for (let i = lc.n; i < to; i++) step(x, frames.get(i)!.cmds); return checksum(x); };
      expect(fin(a)).toBe(fin(b));
      return frames;
    };
    await play(12000);
    expect(clients[0].n).toBeGreaterThan(100); // 12 sn ≈ 120 kare
    const frames = same([A, B]);
    expect(A.inbox.concat(B.inbox).some(m => m.t === 'desync')).toBe(false);
    const all = [...frames.values()].flatMap(f => f.cmds);
    expect(all.some(x => x.t === 'tanri' as string)).toBe(false);
    expect(all.find(x => x.t === 'stop')?.p).toBe(0);
    expect(new Set(all.map(x => x.p))).toEqual(new Set([0, 1]));

    // B’nin bağlantısı kopar: A’ya haber gider, kareler durur
    const tok = (B.inbox.find(m => m.t === 'hello') as Extract<ServerMsg, { t: 'hello' }>).tok;
    expect(tok).toMatch(/^[0-9a-f]{32}$/);
    B.ws.close();
    expect(await A.until(m => m.t === 'wait')).toMatchObject({ p: 1 });
    await wait(300); const paused = A.inbox.filter(m => m.t === 'frame').length; await wait(500);
    expect(A.inbox.filter(m => m.t === 'frame').length, 'oyun durdu').toBe(paused);
    // yanlış anahtarla dönülemez
    const X = connect(c, PROTO_V, 'f'.repeat(32)); await X.open;
    expect(await X.until(m => m.t === 'error')).toMatchObject({ msg: expect.stringContaining('oyun sürüyor') });
    // B sayfayı yeniledi: anahtarıyla döner, boş oyun kurar, durumu A’dan gelir
    const B2 = connect(c, PROTO_V, tok); await B2.open;
    expect(await B2.until(m => m.t === 'hello')).toMatchObject({ p: 1, re: true });
    expect(await B2.until(m => m.t === 'start')).toMatchObject({ seed: sa.seed, nat: ['tr', 'au'], re: true });
    expect(await A.until(m => m.t === 'back')).toMatchObject({ p: 1 });
    clients[1] = new LockstepClient(createGame(sa.front, sa.seed), 1, m => B2.ws.send(JSON.stringify(m)));
    B2.on.msg = m => clients[1].receive(m);
    for (const m of B2.inbox) clients[1].receive(m);
    await B2.until(m => m.t === 'snap');
    await play(4000);
    expect(clients[1].n, 'dönen oyuncu yetişti').toBeGreaterThan(frames.size);
    same([A, B2]);
    expect(A.inbox.concat(B2.inbox).some(m => m.t === 'desync')).toBe(false);

    // bilerek çıkış: rakibe hemen haber gider
    B2.ws.send(JSON.stringify({ t: 'bye' }));
    expect(await A.until(m => m.t === 'left')).toMatchObject({ p: 1 });
  }, 40000);

  it('kurucu İtilaf’tan seçerse katılan kendiliğinden Osmanlı olur', async () => {
    const c = code(), A = connect(c, PROTO_V, '', 'fr'); await A.open; await A.until(m => m.t === 'hello');
    const B = connect(c); await B.open;
    expect(await B.until(m => m.t === 'hello')).toMatchObject({ p: 1, foe: 'fr' });
    expect(await B.until(m => m.t === 'start')).toMatchObject({ nat: ['fr', 'tr'] });
    A.ws.send(JSON.stringify({ t: 'bye' })); B.ws.close();
  });

  it('sürümü farklı istemci reddedilir', async () => {
    const X = connect(code(), PROTO_V + 99); await X.open;
    expect(await X.until(m => m.t === 'error')).toMatchObject({ msg: expect.stringContaining('sürüm') });
  });
});
