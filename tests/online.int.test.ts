// Gerçek sunucuya (wrangler dev) karşı uçtan uca test: hesap, 2v2 lobi, maç, sonuç oylaması ve D1’deki puanlar.
// Yalnızca ONLINE_URL verilirse koşar. Yerelde .dev.vars’ta DEV_LOGIN=1 olmalı (Google olmadan giriş):
//   npm run db:migrate:local && npm run dev:worker    ve başka uçbirimde    ONLINE_URL=http://127.0.0.1:8787 npx vitest run tests/online.int.test.ts
import { describe, expect, it } from 'vitest';
import { checksum, createGame } from '../src/sim';
import { LockstepClient } from '../src/net/lockstep';
import { CODE_ABC, CODE_LEN, PROTO_V, type ServerMsg } from '../src/net/protocol';
import { pvpBot } from './pvpbot';

const BASE = process.env.ONLINE_URL, WS = BASE?.replace(/^http/, 'ws');
const code = () => Array.from({ length: CODE_LEN }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const tag = Math.random().toString(36).slice(2, 7);

/** Geliştirme girişiyle oturum açar, adını koyar; çerezi döner. */
async function login(who: string) {
  const r = await fetch(`${BASE}/api/auth/dev?as=${who}-${tag}`, { redirect: 'manual' });
  const ck = (r.headers.get('set-cookie') ?? '').match(/kb_sid=[^;]+/)?.[0];
  if (!ck) throw new Error('giriş olmadı (DEV_LOGIN=1 mi?)');
  const n = await fetch(`${BASE}/api/me/name`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ name: `${who}_${tag}` }) });
  expect(n.status).toBe(200);
  return ck;
}

/** Odaya bağlanır; gelen mesajları biriktirir. */
function connect(ck: string, c: string, q = '') {
  const ws = new WebSocket(`${WS}/api/oda/${c}?v=${PROTO_V}${q}`, { headers: { cookie: ck } } as unknown as string[]), inbox: ServerMsg[] = [];
  const on: { msg?: (m: ServerMsg) => void } = {};
  ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)) as ServerMsg; inbox.push(m); on.msg?.(m); });
  const open = new Promise<void>((ok, no) => { ws.addEventListener('open', () => ok()); ws.addEventListener('error', () => no(new Error('bağlanamadı'))); });
  const until = async (f: (m: ServerMsg) => boolean, ms = 5000) => { const t0 = Date.now(); for (;;) { const m = inbox.find(f); if (m) return m; if (Date.now() - t0 > ms) throw new Error('mesaj gelmedi'); await wait(20); } };
  const last = <T extends ServerMsg['t']>(t: T) => [...inbox].reverse().find(m => m.t === t) as Extract<ServerMsg, { t: T }> | undefined;
  return { ws, inbox, on, open, until, last, send: (m: object) => ws.send(JSON.stringify(m)) };
}

describe.skipIf(!BASE)('çevrimiçi (gerçek sunucu)', () => {
  it('girişsiz odaya bağlanılamaz, hesap bilgisi okunamaz', async () => {
    expect((await fetch(`${BASE}/api/me`)).status).toBe(401);
    const X = connect('', code()); await expect(X.open).rejects.toThrow();
  });

  it('2v2: lobi, takım değiştirme, başlatma, aynı oyun, sonuç oylaması ve puanlar', async () => {
    const cks = await Promise.all(['a', 'b', 'c', 'd'].map(login));
    const c = code(), A = connect(cks[0], c, '&size=2&ranked=1'); await A.open;
    const others = cks.slice(1).map(ck => connect(ck, c)); for (const X of others) await X.open;
    const all = [A, ...others];
    await A.until(m => m.t === 'lobby' && m.seats.length === 4);
    const L = A.last('lobby')!;
    expect(L.size).toBe(2); expect(L.seats.filter(s => s.team === 0)).toHaveLength(2);
    expect(L.seats.every(s => s.pts === 1000 && s.games === 0)).toBe(true); // kimlik başlıkları odaya ulaştı
    // dolu takıma geçilemez; kurucu olmayan başlatamaz
    others[0].send({ t: 'go' }); await wait(300); expect(A.inbox.some(m => m.t === 'start')).toBe(false);
    // ülke: İtilaf takımındaki oyuncu seçer, Osmanlı’dakininki değişmez
    const itilaf = all.find(X => X.last('lobby')!.seats.find(s => s.team === 1 && s.name === X.last('lobby')!.seats.find(z => z.uid === (X.inbox.find(m => m.t === 'hello') as Extract<ServerMsg, { t: 'hello' }>).uid)?.name))!;
    itilaf.send({ t: 'nat', nat: 'au' }); await wait(300);
    expect(A.last('lobby')!.seats.some(s => s.nat === 'au')).toBe(true);
    A.send({ t: 'go' });
    const starts = await Promise.all(all.map(X => X.until(m => m.t === 'start'))) as Extract<ServerMsg, { t: 'start' }>[];
    expect(new Set(starts.map(s => s.seed)).size).toBe(1);
    expect(starts.map(s => s.me).sort()).toEqual([0, 1, 2, 3]);
    expect(starts[0].front).toBe('meydan');

    const lcs = all.map((X, i) => {
      const s = starts[i], st = createGame(s.front, s.seed, 1, s.pl.length); st.nat = s.pl.map(p => p.nat);
      const lc = new LockstepClient(st, s.me, m => X.ws.send(JSON.stringify(m)));
      X.on.msg = m => lc.receive(m); for (const m of X.inbox) lc.receive(m);
      return lc;
    });
    // kötü niyetli mesajlar yok sayılır
    A.ws.send('bozuk'); A.send({ t: 'cmd', cmd: { t: 'ctl', of: 1, to: 3 } }); A.send({ t: 'cmd', cmd: { t: 'tanri', op: 'kaynak' } });
    const t0 = Date.now();
    while (Date.now() - t0 < 4000) {
      for (const lc of lcs) { const b = lc.n; lc.advance(1 + Math.max(0, lc.ready - 2)); if (lc.n > b && lc.st.t % 10 === 0) for (const cmd of pvpBot(lc.st, lc.me)) lc.issue(cmd); }
      await wait(25);
    }
    const n = Math.min(...lcs.map(l => l.n)); expect(n).toBeGreaterThan(20);
    expect(all.some(X => X.inbox.some(m => m.t === 'desync'))).toBe(false);
    // herkes aynı kareye kadar ilerlesin, durumlar aynı olsun
    for (const lc of lcs) while (lc.n > n) break;
    const hs = new Set(lcs.filter(l => l.n === n).map(l => checksum(l.st))); expect(hs.size).toBe(1);

    // sonuç: herkes taraf 0’ın kazandığını bildirir → dereceli puanlar yazılır
    for (const X of all) X.send({ t: 'end', n, win: 0 });
    const res = await A.until(m => m.t === 'result', 8000) as Extract<ServerMsg, { t: 'result' }>;
    expect(res.win).toBe(0); expect(res.ranked).toBe(true); expect(res.deltas).toHaveLength(4);
    for (const d of res.deltas) expect(d.won ? d.after > d.before : d.after < d.before).toBe(true);
    const board = await (await fetch(`${BASE}/api/siralama`)).json() as { name: string; games: number }[];
    expect(board.filter(b => b.name.endsWith(tag))).toHaveLength(4);
    const prof = await (await fetch(`${BASE}/api/oyuncu/a_${tag}`)).json() as { games: number; since: number; matches: { team: number; won: boolean; others: { name: string; team: number }[] }[] };
    expect(prof.games).toBe(1); expect(prof.matches).toHaveLength(1); expect(prof.since).toBeGreaterThan(0);
    const pm = prof.matches[0];
    expect(pm.others).toHaveLength(3); expect(pm.others.filter(o => o.team === pm.team)).toHaveLength(1);
    expect((await fetch(`${BASE}/api/oyuncu/${encodeURIComponent('yok yok')}`)).status).toBe(404);
    for (const X of all) X.ws.close();
  }, 30000);
});
