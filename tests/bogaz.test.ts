// 18 Mart Boğaz cephesi: gemiler, mayınlar, Nusret, tabya ve ışıldak.
import { describe, expect, it } from 'vitest';
import { BOGAZ_DY, CFG, TS, T_SEA, canPlace, createGame, step, applyCmd, isNight, buildableFor, type GameState } from '../src/sim';
import { addBld } from '../src/sim/world';
import { kuleLv, kuleSight, lit, seaSpan, spawnFleet, tabyaLv, tabyaRange, targetable, watchLv } from '../src/sim/naval';

const run = (st: GameState, n: number) => { for (let i = 0; i < n; i++) step(st, st.pending ? [{ t: 'decide', i: 0 }] : []); };
function calm() { const st = createGame('bogaz', 4); step(st, [{ t: 'start' }]); st.si = 1e9; st.ships = []; return st; }
/** Saati bu döngünün gecesinin başına ya da sabahına al. */
const toDay = (st: GameState, night: boolean) => { const c0 = Math.floor(st.t / CFG.CYCLE) * CFG.CYCLE; st.t = c0 + (night ? Math.ceil(CFG.CYCLE * CFG.NIGHT_FROM) + 1 : 2); };

describe('18 Mart: Boğaz', () => {
  it('harita: dar boğaz, hazır tabyalar ve denizde Nusret', () => {
    const st = createGame('bogaz', 1);
    const [a, b] = seaSpan(st, 53); expect(b - a + 1).toBeLessThanOrEqual(6); // dar boğaz
    const [c0, c1] = seaSpan(st, 2); expect(c1 - c0 + 1).toBeGreaterThanOrEqual(12); // geniş giriş
    expect(st.blds.filter(x => x.k === 'tabya').length).toBe(5);
    const nu = st.units.find(u => u.k === 'nusret')!;
    expect(st.map.t[Math.floor(nu.y / TS) * st.map.w + Math.floor(nu.x / TS)]).toBe(T_SEA);
    expect(buildableFor(st)).toContain('tabya');
    expect(buildableFor(createGame('ariburnu', 1))).not.toContain('tabya');
  });
  it('Nusret yalnızca gece, denizde ve cephane karşılığında mayın döker', () => {
    const st = calm(), nu = st.units.find(u => u.k === 'nusret')!;
    toDay(st, false); applyCmd(st, { t: 'mine', ids: [nu.id] });
    expect(st.mines.length).toBe(0);
    toDay(st, true); expect(isNight(st)).toBe(true);
    st.res.cephane = 100; applyCmd(st, { t: 'mine', ids: [nu.id] });
    expect(st.mines.length).toBe(1); expect(st.res.cephane).toBe(100 - CFG.MINE_COST);
    applyCmd(st, { t: 'mine', ids: [nu.id] }); expect(st.mines.length).toBe(1); // aynı yere ikinci mayın yok
  });
  it('Nusret denizde yüzer, karaya çıkamaz', () => {
    const st = calm(), nu = st.units.find(u => u.k === 'nusret')!;
    applyCmd(st, { t: 'move', ids: [nu.id], x: nu.x - 6 * TS, y: nu.y }); // batıya, dar boğaza
    run(st, 60);
    expect(Math.abs(nu.x - (62.5 - 6) * TS)).toBeLessThan(6);
    applyCmd(st, { t: 'move', ids: [nu.id], x: nu.x, y: 4 * TS }); // kuzeydeki karaya
    run(st, 200);
    expect(st.map.t[Math.floor(nu.y / TS) * st.map.w + Math.floor(nu.x / TS)]).toBe(T_SEA);
  });
  it('mayına çarpan zırhlı batar', () => {
    const st = calm(); toDay(st, false);
    spawnFleet(st, 1, 'zirhli', true); const s = st.ships[0];
    s.x = 12 * TS; s.lane = 0; const [a, b] = seaSpan(st, 12); s.y = (a + b + 1) / 2 * TS;
    st.mines.push({ id: 900, x: s.x + 20, y: s.y }); // tek mayın yeter
    run(st, 40);
    expect(st.mines.length).toBe(0);
    expect(st.ships.length).toBe(0);
    expect(st.stats.kills).toBe(1);
  });
  it('gece tabya yalnızca ışıldağın aydınlattığı gemiyi vurabilir', () => {
    const st = calm(); toDay(st, true);
    spawnFleet(st, 1, 'zirhli', false); const s = st.ships[0]; s.x = 32 * TS; s.y = (19 + BOGAZ_DY) * TS;
    expect(targetable(st, s)).toBe(false);
    let spot: [number, number] | null = null;
    for (let y = 12 + BOGAZ_DY; y > 6 + BOGAZ_DY && !spot; y--) for (let x = 28; x < 38 && !spot; x++) if (canPlace(st, 'isildak', x, y)) spot = [x, y];
    addBld(st, 'isildak', spot![0], spot![1], true);
    expect(lit(st, s.x, s.y)).toBe(true);
    expect(targetable(st, s)).toBe(true);
  });
  it('gece zırhlılar demirler, gündüz ilerler', () => {
    const st = calm(); toDay(st, true);
    spawnFleet(st, 1, 'zirhli', true); const s = st.ships[0]; s.x = 8 * TS;
    run(st, 20); expect(s.x).toBe(8 * TS);
    toDay(st, false); run(st, 20); expect(s.x).toBeGreaterThan(8 * TS);
  });
  it('tabya kaynakla seviye atlar: menzil ve hasar artar, son seviyede durur', () => {
    const st = calm(), b = st.blds.find(x => x.k === 'tabya')!;
    expect(tabyaRange(b)).toBe(CFG.TABYA_LV.range[0]);
    st.res.kereste = 0; applyCmd(st, { t: 'upgrade', bid: b.id }); expect(tabyaLv(b)).toBe(1); // parası yok
    st.res.kereste = 1000; st.res.cephane = 1000;
    applyCmd(st, { t: 'upgrade', bid: b.id }); expect(tabyaLv(b)).toBe(2);
    expect(st.res.cephane).toBe(1000 - CFG.TABYA_LV.cost[1].cephane!);
    expect(tabyaRange(b)).toBeGreaterThan(CFG.TABYA_LV.range[0]);
    applyCmd(st, { t: 'upgrade', bid: b.id }); applyCmd(st, { t: 'upgrade', bid: b.id });
    expect(tabyaLv(b)).toBe(3);
  });
  it('gözcü kulesi rasat istasyonuna, sonra telgrafa yükselir; gördüğü gemiyi tabyalar daha uzaktan vurur', () => {
    const st = calm(); toDay(st, false);
    let spot: [number, number] | null = null;
    for (let y = 12 + BOGAZ_DY; y > 4 + BOGAZ_DY && !spot; y--) for (let x = 24; x < 40 && !spot; x++) if (canPlace(st, 'kule', x, y)) spot = [x, y];
    const k = addBld(st, 'kule', spot![0], spot![1], true);
    expect(kuleLv(k)).toBe(1); expect(kuleSight(k)).toBe(CFG.KULE_LV.sight[0]);
    st.res.kereste = 0; applyCmd(st, { t: 'upgrade', bid: k.id }); expect(kuleLv(k)).toBe(1); // parası yok
    st.res.kereste = 1000; st.res.cephane = 1000;
    applyCmd(st, { t: 'upgrade', bid: k.id }); expect(kuleLv(k)).toBe(2);
    expect(st.res.cephane).toBe(1000 - CFG.KULE_LV.cost[1].cephane!);
    applyCmd(st, { t: 'upgrade', bid: k.id }); applyCmd(st, { t: 'upgrade', bid: k.id }); expect(kuleLv(k)).toBe(3); // son seviyede durur
    const kx = (k.tx + .5) * TS, ky = (k.ty + .5) * TS;
    expect(watchLv(st, 0, kx + 5 * TS, ky)).toBe(3);
    expect(watchLv(st, 0, kx + 40 * TS, ky)).toBe(0); // görüşün dışı
    expect(watchLv(st, 1, kx + 5 * TS, ky)).toBe(0); // başka tarafın kulesi sayılmaz
  });
  it('gemi batıran tabya tecrübe kazanıp kendiliğinden seviye atlar; mayının batırdığı sayılmaz', () => {
    const st = calm(); toDay(st, false); const b = st.blds.find(x => x.k === 'tabya')!;
    for (let i = 0; i < CFG.TABYA_LV.xp[1]; i++) { spawnFleet(st, 1, 'tarak', false); const s = st.ships[st.ships.length - 1]; s.hp = 0; s.hitBy = b.id; }
    run(st, 1);
    expect(b.xp).toBe(CFG.TABYA_LV.xp[1]); expect(tabyaLv(b)).toBe(2);
    spawnFleet(st, 1, 'zirhli', false); const z = st.ships[st.ships.length - 1]; z.hitBy = b.id;
    const [a, b2] = seaSpan(st, 12); z.x = 12 * TS; z.y = (a + b2 + 1) / 2 * TS;
    st.mines.push({ id: 990, x: z.x + 10, y: z.y }); run(st, 10);
    expect(b.xp).toBe(CFG.TABYA_LV.xp[1]); // mayın batırdı
  });
  it('tek bir zırhlı dar boğazı geçerse cephe düşer', () => {
    const st = calm(); toDay(st, false);
    spawnFleet(st, 1, 'zirhli', true);
    for (const s of st.ships) { s.x = (CFG.PASS_COL + .3) * TS; s.y = (17.5 + BOGAZ_DY) * TS; s.hp = 1e6; }
    run(st, 10);
    expect(st.passed).toBe(1);
    expect(st.status).toBe('lost');
  });
  it('Nusret kararı: Erenköy Koyu’na kıyıya paralel mayın hattı', () => {
    const st = createGame('bogaz', 2); step(st, [{ t: 'start' }]);
    while (st.pending !== 'nusret' && st.day < 20) step(st, st.pending ? [{ t: 'decide', i: 0 }] : []);
    expect(st.pending).toBe('nusret');
    const before = st.mines.length; step(st, [{ t: 'decide', i: 0 }]);
    const added = st.mines.slice(before);
    expect(added.length).toBeGreaterThanOrEqual(8);
    // hepsi kanalın güney (Anadolu) yarısında, Erenköy Koyu’nda
    for (const m of added) { const [a, b] = seaSpan(st, Math.floor(m.x / TS)); expect(m.y / TS).toBeGreaterThan((a + b + 1) / 2); }
  });
});

describe('gemi rotası', () => {
  it('gemiler dar boğazda karaya taşmaz', () => {
    const st = createGame('bogaz', 3); step(st, [{ t: 'start' }]);
    const sea = (x: number, y: number) => { const tx = Math.floor(x / TS), ty = Math.floor(y / TS); return tx < 0 || tx >= st.map.w || st.map.t[ty * st.map.w + tx] === T_SEA; };
    let n = 0, bad = 0, hull = 0;
    for (let i = 0; i < 35 * CFG.DAY && st.status === 'play'; i++) {
      step(st, st.pending ? [{ t: 'decide', i: 1 }] : []);
      for (const s of st.ships) { n++; if (!sea(s.x, s.y)) bad++; const m = s.k === 'zirhli' ? 24 : 16; if (!sea(s.x, s.y - m) || !sea(s.x, s.y + m)) hull++; }
    }
    expect(n).toBeGreaterThan(1000);
    expect(bad).toBe(0);
    expect(hull / n).toBeLessThan(.01);
  });
});
