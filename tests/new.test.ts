import { describe, expect, it } from 'vitest';
import { CFG, TS, canPlace, createGame, step, applyCmd, type GameState } from '../src/sim';

const run = (st: GameState, n: number) => { for (let i = 0; i < n; i++) step(st, st.pending ? [{ t: 'decide', i: 1 }] : []); };

describe('yeni özellikler', () => {
  it('boştaki işçi yakındaki bitmemiş binayı kendiliğinden yapar', () => {
    const st = createGame('ariburnu', 3); step(st, [{ t: 'start' }]);
    const H = st.blds[0], w = st.units.find(u => u.k === 'isci')!;
    let spot: [number, number] | null = null;
    for (let r = 3; r < 8 && !spot; r++) for (let dx = -r; dx <= r && !spot; dx++) if (canPlace(st, 'cadir', H.tx + dx, H.ty + r)) spot = [H.tx + dx, H.ty + r];
    applyCmd(st, { t: 'build', ids: [w.id], k: 'cadir', tx: spot![0], ty: spot![1] });
    const b = st.blds[st.blds.length - 1];
    applyCmd(st, { t: 'stop', ids: [w.id] });           // inşaatçıyı durdur
    const others = st.units.filter(u => u.k === 'isci' && u.id !== w.id);
    run(st, 30);
    expect(others.some(u => u.s === 'build' && u.bid === b.id) || w.s === 'build').toBe(true);
    run(st, 400);
    expect(b.done).toBe(true);
  });
  it('bina yıkılınca malzeme iade edilir, karargâh yıkılamaz', () => {
    const st = createGame('ariburnu', 3); step(st, [{ t: 'start' }]);
    const tent = st.blds.find(b => b.k === 'cadir')!, k0 = st.res.kereste;
    applyCmd(st, { t: 'demolish', bid: tent.id });
    expect(st.blds.includes(tent)).toBe(false);
    expect(st.res.kereste).toBe(k0 + 20);
    applyCmd(st, { t: 'demolish', bid: st.blds[0].id });
    expect(st.blds.some(b => b.k === 'karargah')).toBe(true);
  });
  it('sipahi ahırdan çıkar ve yakın dövüşte düşman öldürür', () => {
    const st = createGame('ariburnu', 4); step(st, [{ t: 'start' }]);
    st.res.kereste = 999; st.res.erzak = 999; st.res.cephane = 999;
    const H = st.blds[0];
    const ahir = { ...st.blds[0], id: st.nid++, k: 'ahir' as const, tx: H.tx - 6, ty: H.ty - 4, q: [], rally: null, done: true, hp: 600 };
    st.blds.push(ahir); st.dirty = true;
    applyCmd(st, { t: 'train', bid: ahir.id, k: 'sipahi' }); run(st, CFG.U.sipahi.time + 2);
    const s = st.units.find(u => u.k === 'sipahi'); expect(s).toBeTruthy();
    const kills0 = st.stats.kills;
    for (let i = 0; i < 3; i++) { const e = { ...s!, id: st.nid++, k: 'inf' as const, side: 1 as const, hp: 30, x: s!.x - 200 - i * 10, y: s!.y, s: 'idle' as const, path: [] }; st.units.push(e); st.uIdx.set(e.id, e); }
    run(st, 300);
    expect(st.stats.kills - kills0).toBeGreaterThan(0);
  });
  it('tahliyede düşman gemiye biner, koylarda ganimet çıkar', () => {
    const st = createGame('anafartalar', 5); step(st, [{ t: 'start' }]);
    st.day = 165; st.si = 0; while (st.si < 99 && st.status === 'play') { run(st, 50); if (st.flags.tahliye) break; }
    expect(st.flags.tahliye).toBe(true);
    expect(st.nodes.some(n => n.kind === 'ganimet')).toBe(true);
  });
  it('hücumla ilerleyen asker yolda düşmanla çatışır, sonra hedefe devam eder', () => {
    const setup = () => {
      const st = createGame('ariburnu', 7); step(st, [{ t: 'start' }]);
      st.spawns = []; st.nextRaid = 1e9; st.nextBomb = 1e9; // dış etkenleri kapat
      for (const u of st.units) if (u.side) u.hp = 0;
      const ps = st.units.filter(u => u.k === 'piyade').slice(0, 4);
      const H = st.blds[0], gx = H.tx * TS - 40, gy = (H.ty + 1) * TS;
      // birliği hedefin yanına getir, düşmanı tam yolun üstüne koy
      for (const [i, p] of ps.entries()) { p.x = gx - 260 + i * 6; p.y = gy; p.s = 'idle'; p.path = []; }
      const e = { ...ps[0], id: st.nid++, k: 'inf' as const, side: 1 as const, hp: 30, x: gx - 130, y: gy + 4, s: 'idle' as const, path: [], am: null };
      st.units.push(e); st.uIdx.set(e.id, e);
      return { st, ps, e, gx, gy };
    };
    // düz yürüyüş: asker emir aldığı sürece düşmanı görmezden gelir
    {
      const { st, ps, gx, gy } = setup();
      applyCmd(st, { t: 'move', ids: ps.map(p => p.id), x: gx, y: gy });
      step(st, []); for (let i = 0; i < 20; i++) step(st, []);
      expect(ps.some(p => p.s === 'attack')).toBe(false);
    }
    // hücumla ilerle: önce çatışır, düşman ölünce yoluna devam edip hedefe varır
    {
      const { st, ps, e, gx, gy } = setup();
      applyCmd(st, { t: 'amove', ids: ps.map(p => p.id), x: gx, y: gy });
      let fought = false;
      for (let i = 0; i < 600; i++) { step(st, []); if (ps.some(p => p.s === 'attack' && p.tgt === e.id)) fought = true; }
      expect(fought).toBe(true);
      expect(st.uIdx.has(e.id)).toBe(false);
      const alive = ps.filter(p => st.uIdx.has(p.id));
      expect(alive.length).toBeGreaterThan(0);
      expect(alive.every(p => Math.hypot(p.x - gx, p.y - gy) < 80 && p.s === 'idle' && !p.am)).toBe(true);
    }
  });
  it('sıhhiye çadırı yanındaki yaralıyı iyileştirir, uzaktakini değil', () => {
    const st = createGame('ariburnu', 8); step(st, [{ t: 'start' }]);
    st.spawns = []; st.nextRaid = 1e9; st.nextBomb = 1e9;
    const H = st.blds[0];
    let spot: [number, number] | null = null;
    for (let r = 4; r < 9 && !spot; r++) for (let dx = -r; dx <= r && !spot; dx++) if (canPlace(st, 'sihhiye', H.tx + dx, H.ty - r)) spot = [H.tx + dx, H.ty - r];
    st.res.kereste = 999; st.res.erzak = 999;
    const ws = st.units.filter(u => u.k === 'isci');
    applyCmd(st, { t: 'build', ids: ws.map(u => u.id), k: 'sihhiye', tx: spot![0], ty: spot![1] });
    const tent = st.blds[st.blds.length - 1];
    const [near, far] = st.units.filter(u => u.k === 'piyade');
    const put = () => { near.x = (tent.tx + 1) * TS; near.y = (tent.ty + 2) * TS + 20; near.s = 'idle'; near.path = []; far.x = H.tx * TS - 300; far.y = H.ty * TS; far.s = 'idle'; far.path = []; };
    near.hp = 10; far.hp = 10; put();
    run(st, 20);
    expect(tent.done).toBe(false);
    expect(near.hp).toBe(10); // bitmemiş çadır iyileştirmez
    run(st, 400); expect(tent.done).toBe(true);
    near.hp = 10; far.hp = 10; put();
    run(st, 60);
    expect(near.hp).toBeGreaterThan(20);
    expect(far.hp).toBe(10);
    run(st, 200);
    expect(near.hp).toBe(CFG.U.piyade.hp); // tam cana kadar, üstüne değil
  });
  it('takılan birim kurtulur', () => {
    const st = createGame('seddulbahir', 6); step(st, [{ t: 'start' }]);
    const u = st.units.find(u => u.k === 'piyade')!;
    const tree = st.nodes.find(n => n.kind === 'tree')!;
    u.x = (tree.tx + .5) * TS; u.y = (tree.ty + .5) * TS; // ağacın içine sıkıştır
    applyCmd(st, { t: 'move', ids: [u.id], x: st.blds[0].tx * TS - 40, y: (st.blds[0].ty + 1) * TS });
    run(st, 400);
    expect(Math.hypot(u.x - (st.blds[0].tx * TS - 40), u.y - (st.blds[0].ty + 1) * TS)).toBeLessThan(60);
  });
});
