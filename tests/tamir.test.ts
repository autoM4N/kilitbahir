// Tamir: hasarlı binayı işçiler onarır, harcanan can oranında malzeme gider.
import { describe, expect, it } from 'vitest';
import { CFG, createGame, step, applyCmd, repairLeft, type GameState } from '../src/sim';

const run = (st: GameState, n: number) => { for (let i = 0; i < n; i++) step(st, st.pending ? [{ t: 'decide', i: 1 }] : []); };
function setup() {
  const st = createGame('ariburnu', 3); step(st, [{ t: 'start' }]);
  const tent = st.blds.find(b => b.k === 'cadir')!, ws = st.units.filter(u => u.k === 'isci');
  return { st, tent, ws, D: CFG.B.cadir };
}

describe('tamir', () => {
  it('işçi hasarlı binayı onarır, kereste harcar ve eski işine döner', () => {
    const { st, tent, ws, D } = setup(), w = ws[0];
    tent.hp = D.hp * .4; st.res.kereste = 500;
    const want = repairLeft(tent).kereste!; // 40 kereste × .5 × .6 = 12
    expect(want).toBe(Math.ceil(D.cost!.kereste! * CFG.REPAIR_COST * .6));
    const tree = st.nodes.find(n => n.kind === 'tree')!;
    applyCmd(st, { t: 'gather', ids: [w.id], node: tree.id });
    applyCmd(st, { t: 'repair', ids: [w.id], bid: tent.id });
    expect(w.s).toBe('repair');
    const k0 = st.res.kereste;
    for (let i = 0; i < 2000 && tent.hp < D.hp; i++) run(st, 1);
    expect(tent.hp).toBe(D.hp);
    // toplanan kereste de eklenmiş olabilir: harcamayı alt sınırdan değil, iki yönden kontrol et
    expect(st.stats.gathered.kereste).toBe(0); // tamir sürerken toplamadı
    expect(k0 - st.res.kereste).toBeCloseTo(want, 0);
    expect(w.s).toBe('gather'); // eski işine döndü
    expect(st.log.some(l => l.text === `${D.name} onarıldı.`)).toBe(true);
  });
  it('üç işçi tek işçiden hızlı onarır', () => {
    const time = (n: number) => {
      const { st, tent, ws, D } = setup(); tent.hp = D.hp * .2; st.res.kereste = 500;
      applyCmd(st, { t: 'repair', ids: ws.slice(0, n).map(u => u.id), bid: tent.id });
      let t = 0; while (tent.hp < D.hp && t < 3000) { run(st, 1); t++; }
      return t;
    };
    expect(time(3)).toBeLessThan(time(1) * .6);
  });
  it('malzeme yetmezse tamir durur ve uyarı düşer', () => {
    const { st, tent, ws, D } = setup(); tent.hp = D.hp * .5; st.res.kereste = 0;
    applyCmd(st, { t: 'repair', ids: [ws[0].id], bid: tent.id });
    run(st, 200);
    expect(tent.hp).toBe(D.hp * .5);
    expect(ws[0].s).not.toBe('repair');
    expect(st.log.filter(l => l.text.includes('tamiri durdu') && l.text.includes('kereste')).length).toBe(1); // tek uyarı, tekrar etmez
  });
  it('karargâh da onarılır (bedeli REPAIR_HQ üzerinden)', () => {
    const { st, ws } = setup(), H = st.blds.find(b => b.k === 'karargah')!, D = CFG.B.karargah;
    H.hp = D.hp / 2; st.res.kereste = 500;
    expect(repairLeft(H).kereste).toBe(Math.ceil(CFG.REPAIR_HQ.kereste! * CFG.REPAIR_COST / 2));
    applyCmd(st, { t: 'repair', ids: ws.map(u => u.id), bid: H.id });
    run(st, 600);
    expect(H.hp).toBe(D.hp);
  });
  it('sağlam ya da bitmemiş binaya tamir komutu işlemez', () => {
    const { st, tent, ws } = setup();
    applyCmd(st, { t: 'repair', ids: [ws[0].id], bid: tent.id });
    expect(ws[0].s).not.toBe('repair');
    tent.done = false; tent.hp = 10;
    applyCmd(st, { t: 'repair', ids: [ws[0].id], bid: tent.id });
    expect(ws[0].s).not.toBe('repair');
  });
  it('Boğaz: karşı yakadaki tabyaya işçi gönderilemez', () => {
    const st = createGame('bogaz', 4); step(st, [{ t: 'start' }]);
    const far = st.blds.filter(b => b.k === 'tabya').sort((a, b) => b.ty - a.ty)[0]; // en güneydeki: Anadolu yakası
    far.hp = 100; const w = st.units.find(u => u.k === 'isci')!;
    applyCmd(st, { t: 'repair', ids: [w.id], bid: far.id });
    expect(w.s).not.toBe('repair');
    expect(st.log.some(l => l.text.includes('ulaşamıyor'))).toBe(true);
  });
  it('kayıttan yüklenen oyunda tamir aynen sürer (belirlenimci)', async () => {
    const { saveGame, loadGame, checksum } = await import('../src/sim');
    const { st, tent, ws, D } = setup(); tent.hp = D.hp * .3; st.res.kereste = 500;
    applyCmd(st, { t: 'repair', ids: [ws[0].id, ws[1].id], bid: tent.id }); run(st, 40);
    const copy = loadGame(saveGame(st)); run(st, 300); run(copy, 300);
    expect(checksum(copy)).toBe(checksum(st));
  });
});

describe('tamir düğmesi', () => {
  it('yeni biten bina tam canla biter, hasarlı sayılmaz', async () => {
    const { canPlace, damaged } = await import('../src/sim');
    const st = createGame('ariburnu', 3); step(st, [{ t: 'start' }]); st.res.kereste = 2000;
    const H = st.blds[0], ws = st.units.filter(u => u.k === 'isci');
    for (const k of ['cadir', 'kisla', 'depo', 'kule', 'topcu'] as const) {
      st.res.cephane = 500;
      let spot: [number, number] | null = null;
      for (let r = 4; r < 16 && !spot; r++) for (let dx = -r; dx <= r && !spot; dx++) if (canPlace(st, k, H.tx + dx, H.ty + r)) spot = [H.tx + dx, H.ty + r];
      applyCmd(st, { t: 'build', ids: ws.map(u => u.id), k, tx: spot![0], ty: spot![1] });
      const b = st.blds[st.blds.length - 1];
      for (let i = 0; i < 4000 && !b.done; i++) step(st, []);
      expect(b.done).toBe(true);
      expect(b.hp, k).toBe(CFG.B[k].hp);
      expect(damaged(b), k).toBe(false);
    }
  });
  it('eski kayıttaki 799.99… canlı kışla hasarlı sayılmaz', async () => {
    const { damaged } = await import('../src/sim');
    const st = createGame('ariburnu', 3), tent = st.blds.find(b => b.k === 'cadir')!;
    tent.hp = CFG.B.cadir.hp - 1e-9; expect(damaged(tent)).toBe(false);
    tent.hp = CFG.B.cadir.hp - 1; expect(damaged(tent)).toBe(true);
  });
});
