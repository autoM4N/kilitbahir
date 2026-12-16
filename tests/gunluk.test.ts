// "Hemen" grubu: tepe, kağnı, sığınak, tayın, lağım, mektup, gece, moral ve süngü.
import { describe, expect, it } from 'vitest';
import { CFG, TS, T_HILL, T_GRASS, canPlace, createGame, step, applyCmd, LETTERS, isNight, type GameState } from '../src/sim';
import { FRONTS } from '../src/sim/fronts';
import { addBld, mkUnit } from '../src/sim/world';
import { power } from '../src/sim/units';
import { rumiOf } from '../src/client/state';

const run = (st: GameState, n: number) => { for (let i = 0; i < n; i++) step(st, st.pending ? [{ t: 'decide', i: 1 }] : []); };
/** Sessiz bir oyun: baskın, bombardıman, çıkarma ve lağım yok. */
function calm(front: 'ariburnu' | 'anafartalar' | 'seddulbahir' = 'ariburnu', seed = 5) {
  const st = createGame(front, seed); step(st, [{ t: 'start' }]);
  st.spawns = []; st.nextRaid = 1e9; st.nextBomb = 1e9; st.nextLagim = 1e9; st.si = 1e9;
  return st;
}
function tileOf(st: GameState, v: number) {
  for (let y = 2; y < st.map.h - 2; y++) for (let x = 2; x < st.map.w - 2; x++) if (st.map.t[y * st.map.w + x] === v && !st.block[y * st.map.w + x]) return { x: (x + .5) * TS, y: (y + .5) * TS };
  throw new Error('kare yok');
}
function spot(st: GameState, k: Parameters<typeof canPlace>[1]) {
  const H = st.blds[0];
  for (let r = 4; r < 12; r++) for (let dx = -r; dx <= r; dx++) for (const dy of [r, -r]) if (canPlace(st, k, H.tx + dx, H.ty + dy)) return [H.tx + dx, H.ty + dy] as const;
  throw new Error('yer yok');
}

describe('tepe üstünlüğü', () => {
  const top = (st: ReturnType<typeof calm>, i = 0) => { const [cx, cy] = FRONTS[st.front].hills[i]; return { x: cx * TS, y: cy * TS }; };
  it('tutulmayan tepede bonus yok; tepeyi tutan tarafın askeri daha uzağa ve isabetli atar (düşman da)', () => {
    const st = calm(), p = top(st), flat = tileOf(st, T_GRASS), D = CFG.U.piyade;
    const a = mkUnit(st, 'piyade', 0, p.x, p.y), b = mkUnit(st, 'piyade', 0, flat.x, flat.y);
    expect(power(st, a, D.range, D.hit, D.dmg).range).toBe(D.range); // henüz kimse tutmuyor
    st.hills = FRONTS[st.front].hills.map(() => ({ own: -1, by: -1, prog: 0 })); st.hills[0].own = 0;
    expect(power(st, a, D.range, D.hit, D.dmg).range).toBeCloseTo(D.range * CFG.HILL_RANGE);
    expect(power(st, a, D.range, D.hit, D.dmg).hit).toBeCloseTo(D.hit + CFG.HILL_HIT);
    expect(power(st, b, D.range, D.hit, D.dmg).range).toBe(D.range); // düzlükte bonus yok
    const e = mkUnit(st, 'inf', 1, p.x, p.y), E = CFG.E.inf;
    expect(power(st, e, E.range, E.hit, E.dmg).range).toBe(E.range); // bizim tepemizde düşmana bonus yok
    st.hills[0].own = 1; expect(power(st, e, E.range, E.hit, E.dmg).range).toBeCloseTo(E.range * CFG.HILL_RANGE);
  });
  it('zirvede tek başına 5 sn duran taraf tepeyi alır; iki taraf da varsa alınamaz', () => {
    const st = calm(), p = top(st);
    const a = mkUnit(st, 'piyade', 0, p.x, p.y);
    run(st, CFG.HILL_CAP + 20); expect(st.hills![0].own).toBe(0);
    expect(st.log.some(l => l.m === 'tepeAldik' || l.m === 'tepeAldikA')).toBe(true);
    const e = mkUnit(st, 'inf', 1, p.x + 4, p.y); e.cd = 1e6; a.cd = 1e6; // çekişme: kimse ateş etmesin
    run(st, CFG.HILL_CAP + 20); expect(st.hills![0].own).toBe(0); // ikisi de zirvede: el değiştirmez
  });
});

describe('kağnı', () => {
  it('iskeleden bir seferde 30 cephane taşır, kereste toplamaz', () => {
    const st = calm(), ik = st.nodes.find(n => n.kind === 'ikmal')!, H = st.blds[0];
    const k = mkUnit(st, 'kagni', 0, (H.tx + 1.5) * TS, (H.ty + 4) * TS);
    applyCmd(st, { t: 'gather', ids: [k.id], node: ik.id });
    expect(k.s).toBe('gather');
    let maxCarry = 0, c0 = st.res.cephane, delivered = 0;
    for (let i = 0; i < 2500 && !delivered; i++) { run(st, 1); maxCarry = Math.max(maxCarry, k.carry); if (st.res.cephane - c0 >= 30) delivered = st.res.cephane - c0; }
    expect(maxCarry).toBe(30);
    expect(delivered).toBeGreaterThanOrEqual(30);
    const tree = st.nodes.find(n => n.kind === 'tree')!;
    applyCmd(st, { t: 'gather', ids: [k.id], node: tree.id });
    expect(k.s).toBe('move'); // keresteye yalnızca yürür
  });
  it('karargâhta eğitilir', () => {
    const st = calm(); st.res.erzak = 500; st.res.kereste = 500;
    applyCmd(st, { t: 'train', bid: st.blds[0].id, k: 'kagni' });
    run(st, CFG.U.kagni.time + 5);
    expect(st.units.some(u => u.k === 'kagni')).toBe(true);
  });
});

describe('sığınak', () => {
  it('bitmiş sığınağın yanındaki asker donanma mermisinden etkilenmez', () => {
    const st = calm(), [tx, ty] = spot(st, 'siginak');
    const s = addBld(st, 'siginak', tx, ty, true); run(st, 1);
    const safe = mkUnit(st, 'piyade', 0, (tx + 1) * TS, (ty + 2) * TS + 12), open = mkUnit(st, 'piyade', 0, (tx + 1) * TS + 400, (ty + 2) * TS + 12);
    st.shells.push({ x: safe.x, y: safe.y, at: st.t + 1 }, { x: open.x, y: open.y, at: st.t + 1 });
    run(st, 2);
    expect(safe.hp).toBe(CFG.U.piyade.hp);
    expect(open.hp).toBeLessThan(CFG.U.piyade.hp);
    expect(s.hp).toBeGreaterThan(0);
  });
});

describe('tayın', () => {
  it('askerler her gün erzak yer; erzak bitince aç kalır ve zayıflar', () => {
    const st = calm(), n = st.units.filter(u => u.k === 'piyade').length;
    st.res.erzak = 100;
    while (st.t % CFG.DAY_LAND !== CFG.DAY_LAND - 1) run(st, 1);
    run(st, 1);
    expect(st.res.erzak).toBe(100 - Math.ceil(n * CFG.RATION_STORY[st.zor]));
    st.res.erzak = 0; run(st, CFG.DAY_LAND);
    expect(st.flags.hungry).toBe(true);
    const u = st.units.find(x => x.k === 'piyade')!, D = CFG.U.piyade;
    u.mor = 70; expect(power(st, u, D.range, D.hit, D.dmg).dmg).toBeCloseTo(D.dmg * .8);
    expect(st.log.some(l => /Erzak tükendi/.test(l.text))).toBe(true);
    st.res.erzak = 500; run(st, CFG.DAY_LAND);
    expect(st.flags.hungry).toBe(false);
  });
});

describe('lağım', () => {
  it('yanında işçi durursa söner, yoksa patlar', () => {
    const st = calm(), [tx, ty] = spot(st, 'siper');
    const sp = addBld(st, 'siper', tx, ty, true); run(st, 1);
    const x = (tx + .5) * TS, y = (ty + 3.4) * TS;
    st.lagim.push({ id: 999, x, y, at: st.t + 400, prog: 0 });
    const w = st.units.find(u => u.k === 'isci')!; w.x = x; w.y = y; w.s = 'idle'; w.path = []; w.gt = -1e9;
    run(st, CFG.LAGIM_WORK + 5);
    expect(st.lagim.length).toBe(0);
    expect(sp.hp).toBe(CFG.B.siper.hp);
    // ikinci lağım: kimse yok, patlar
    w.x = x + 600; w.s = 'idle'; w.path = [];
    const hp0 = sp.hp; st.lagim.push({ id: 1000, x, y, at: st.t + 3, prog: 0 });
    run(st, 5);
    expect(st.lagim.length).toBe(0);
    expect(sp.hp).toBeLessThan(hp0);
  });
  it('düşman yalnızca kendi askerinin yakınındaki mevziye lağım kazar', () => {
    const st = calm(); st.nextLagim = 0; st.day = 60;
    const [tx, ty] = spot(st, 'siper'); addBld(st, 'siper', tx, ty, true); run(st, 1);
    while (st.t % CFG.DAY_LAND !== CFG.DAY_LAND - 1) run(st, 1);
    run(st, 1);
    expect(st.lagim.length).toBe(0); // düşman yok
    mkUnit(st, 'inf', 1, (tx + 4) * TS, (ty + 1) * TS).hp = 1e6;
    st.nextLagim = 0; run(st, CFG.DAY_LAND);
    expect(st.lagim.length).toBe(1);
    expect(st.log.some(l => /lağım kazıyor/.test(l.text))).toBe(true);
  });
});

describe('mektup, telgraf, gece', () => {
  it('belli günlerde temsilî siper mektubu gelir; mesajların göndericisi olur', () => {
    const st = createGame('ariburnu', 2); step(st, [{ t: 'start' }]);
    expect(st.log[0].from).toBeTruthy();                 // senaryo mesajı telgraf başlığıyla gelir
    st.nextRaid = 1e9; st.nextBomb = 1e9;
    run(st, CFG.DAY_LAND * 18);
    const L = st.log.filter(l => l.kind === 'letter');
    expect(L.length).toBeGreaterThan(0);
    expect(LETTERS.some(x => x.from === L[0].from && x.text === L[0].text)).toBe(true);
  });
  it('gece donanma ateş etmez, bombardıman şafağı bekler', () => {
    const st = calm();
    while (!isNight(st)) run(st, 1);
    st.bomb = { x: 600, y: 600, day: st.day + 1 }; // gece içinde düşmesi gereken bombardıman
    const n0 = st.t;
    while (isNight(st)) { run(st, 1); if (isNight(st)) expect(st.shells.length).toBe(0); }
    expect(st.t - n0).toBeGreaterThan(CFG.DAY_LAND); // gece birden çok takvim gününe yayılır
    for (let i = 0; i < CFG.DAY_LAND && st.shells.length === 0; i++) run(st, 1);
    expect(st.shells.length).toBeGreaterThan(0);
    expect(isNight(st)).toBe(false); // gündüz düşer
  });
});

describe('moral ve süngü', () => {
  it('yakında düşen arkadaşlar morali düşürür; çöken asker kendi girdiği çatışmadan çekilir', () => {
    const st = calm(), p = tileOf(st, T_GRASS);
    const a = mkUnit(st, 'piyade', 0, p.x, p.y);
    for (let i = 0; i < 6; i++) mkUnit(st, 'piyade', 0, p.x + 10 + i, p.y).hp = 0;
    const m0 = a.mor; run(st, 1);
    expect(a.mor).toBeLessThan(m0 - 15);
    const e = mkUnit(st, 'inf', 1, p.x + 120, p.y); e.hp = 1e6;
    a.mor = 10; a.s = 'attack'; a.tgt = e.id; a.auto = true;
    run(st, 1);
    expect(a.s).toBe('move'); // geri çekiliyor
    // doğrudan emre uyar
    applyCmd(st, { t: 'attack', ids: [a.id], target: e.id }); a.mor = 10; run(st, 1);
    expect(a.s).toBe('attack');
  });
  it('süngü tak: morali yeten piyade koşarak hücum eder, moral harcar', () => {
    const st = calm(), p = tileOf(st, T_GRASS);
    const a = mkUnit(st, 'piyade', 0, p.x, p.y), weak = mkUnit(st, 'piyade', 0, p.x, p.y + 20);
    const e = mkUnit(st, 'inf', 1, p.x + 250, p.y);
    a.mor = 80; weak.mor = 20;
    applyCmd(st, { t: 'bayonet', ids: [a.id, weak.id] });
    expect(a.bay).toBeGreaterThan(st.t); expect(a.tgt).toBe(e.id); expect(a.mor).toBe(68);
    expect(weak.bay).toBe(0);
    let hit = false; for (let i = 0; i < CFG.BAYONET_T && !hit; i++) { run(st, 1); if (st.fx.some(f => f.t === 'charge' || f.t === 'slash')) hit = true; }
    expect(hit).toBe(true); // yakın dövüşe girdi
  });
});

describe('Rumi tarih', () => {
  it('Miladi tarihi Rumi takvime çevirir', () => {
    expect(rumiOf([1915, 3, 18], 0)).toBe('5 Mart 1331');
    expect(rumiOf([1915, 3, 18], 38)).toBe('12 Nisan 1331'); // 25 Nisan 1915
    expect(rumiOf([1915, 3, 18], 297)).toBe('27 Aralık 1331'); // 9 Ocak 1916
  });
});
