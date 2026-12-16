// Kahramanlar (cephe komutanları) ve yeni birlikler: bombacı, keskin nişancı, zırhlı otomobil, gözcü uçağı.
import { describe, expect, it } from 'vitest';
import { CFG, TS, applyCmd, atLimit, buildableFor, createGame, power, step, type GameState } from '../src/sim';
import { addBld, mkUnit, damageUnit } from '../src/sim/world';
import { abilityWait, heroArrived, heroBlock, heroOf, unitCost } from '../src/sim/hero';
import { tickPlanes } from '../src/sim/air';

/** Çıkarmasız, sakin bir başlangıç. */
function calm(f: Parameters<typeof createGame>[0] = 'ariburnu') {
  const st = createGame(f, 3); step(st, [{ t: 'start' }]); st.si = 1e9; st.quietUntil = 1e9; st.nextRaid = 1e9; st.nextAssault = 1e9; st.nextBomb = 1e9; st.nextPlane = 1e9;
  st.res.erzak = st.res.cephane = st.res.kereste = 9000; return st;
}
const run = (st: GameState, n: number) => { for (let i = 0; i < n; i++) step(st, st.pending ? [{ t: 'decide', i: 0 }] : []); };
const hqOf = (st: GameState) => st.blds.find(b => b.k === 'karargah')!;
function trainHero(st: GameState) { applyCmd(st, { t: 'train', bid: hqOf(st).id, k: 'komutan' }); run(st, CFG.U.komutan.time + 5); return st.units.find(u => u.k === 'komutan'); }

describe('kahraman', () => {
  it('her cephenin kendi komutanı var; PvP’de yok', () => {
    expect(heroOf(createGame('ariburnu', 1))).toBe('kemal');
    expect(heroOf(createGame('anafartalar', 1))).toBe('kemal');
    expect(heroOf(createGame('seddulbahir', 1))).toBe('yahya');
    expect(heroOf(createGame('bogaz', 1))).toBe('cevat');
  });
  it('karargâhta pahalıya eğitilir, aynı anda tek olur', () => {
    const st = calm(), e0 = st.res.erzak;
    applyCmd(st, { t: 'train', bid: hqOf(st).id, k: 'komutan' });
    expect(st.res.erzak).toBe(e0 - CFG.HERO.cost.kemal.erzak!);
    applyCmd(st, { t: 'train', bid: hqOf(st).id, k: 'komutan' }); // ikinci kez: reddedilir
    expect(hqOf(st).q.filter(q => q.k === 'komutan').length).toBe(1);
    run(st, CFG.U.komutan.time + 5);
    expect(st.units.filter(u => u.k === 'komutan').length).toBe(1);
    expect(heroBlock(st)?.why).toBe('busy');
  });
  it('aurası isabeti artırır, emri (taarruz) moral doldurur ve geri çekilmeyi engeller', () => {
    const st = calm(), h = trainHero(st)!;
    const p = mkUnit(st, 'piyade', 0, h.x + 40, h.y), far = mkUnit(st, 'piyade', 0, h.x + 900, h.y);
    p.mor = far.mor = 70;
    expect(power(st, p, 150, .7, 6).hit).toBeCloseTo(.7 + CFG.HERO.auraHit);
    expect(power(st, far, 150, .7, 6).hit).toBeCloseTo(.7);
    p.mor = 20; applyCmd(st, { t: 'ability' });
    expect(p.mor).toBe(100); expect(p.ins).toBeGreaterThan(st.t); expect(far.ins ?? 0).toBe(0);
    expect(power(st, p, 150, .7, 6).dmg).toBeGreaterThan(power(st, far, 150, .7, 6).dmg);
    expect(abilityWait(st)).toBe(CFG.HERO.cd * CFG.DAY);
    const mor = p.mor; applyCmd(st, { t: 'ability' }); expect(abilityWait(st)).toBe(CFG.HERO.cd * CFG.DAY); expect(p.mor).toBe(mor); // beklemede ikinci emir yok
  });
  it('Yahya Çavuş: mevzi savunması yarı hasar aldırır', () => {
    const st = calm('seddulbahir'), h = trainHero(st)!;
    const p = mkUnit(st, 'piyade', 0, h.x + 30, h.y); applyCmd(st, { t: 'ability' });
    const hp = p.hp; damageUnit(st, p, 10); expect(hp - p.hp).toBeCloseTo(10 * CFG.HERO.guardMul);
  });
  it('Cevat Paşa: tabyalar seri ateş eder', () => {
    const st = calm('bogaz'); trainHero(st); applyCmd(st, { t: 'ability' });
    expect(st.tabyaRush).toBeGreaterThan(st.t);
  });
  it('düşerse moral sarsılır, beklemeden sonra daha pahalıya gelir', () => {
    const st = calm(), h = trainHero(st)!, p = mkUnit(st, 'piyade', 0, h.x + 900, h.y); p.mor = 80;
    h.hp = 0; run(st, 1);
    expect(st.units.some(u => u.k === 'komutan')).toBe(false);
    expect(p.mor).toBeLessThanOrEqual(80 - CFG.HERO.lostMor + 2);
    expect(heroBlock(st)?.why).toBe('wait');
    applyCmd(st, { t: 'train', bid: hqOf(st).id, k: 'komutan' }); expect(hqOf(st).q.length).toBe(0);
    st.day += CFG.HERO.again; expect(heroBlock(st)).toBeNull();
    expect(unitCost(st, 'komutan').erzak).toBe(Math.round(CFG.HERO.cost.kemal.erzak! * (1 + CFG.HERO.costUp)));
  });
  it('Mustafa Kemal 5000, diğer komutanlar 2500 kaynağa çıkar', () => {
    const top = (f: Parameters<typeof createGame>[0]) => { const c = unitCost(createGame(f, 1), 'komutan'); return (c.erzak ?? 0) + (c.cephane ?? 0) + (c.kereste ?? 0); };
    expect(top('ariburnu')).toBe(5000); expect(top('anafartalar')).toBe(5000);
    expect(top('bogaz')).toBe(2500); expect(top('seddulbahir')).toBe(2500);
  });
  it('PvP’de kahraman eğitilemez', () => {
    const st = createGame('ariburnu', 1); st.mode = 'pvp' as never;
    expect(heroBlock(st)?.why).toBe('none');
  });
});

describe('yeni birlikler', () => {
  it('bombacı alan hasarı verir', () => {
    const st = calm(), b = mkUnit(st, 'bombaci', 0, 40 * TS, 20 * TS);
    const es = [0, 1, 2].map(i => mkUnit(st, 'inf', 1, b.x + 60 + i * 8, b.y));
    applyCmd(st, { t: 'attack', ids: [b.id], target: es[1].id }); run(st, 60);
    expect(es.filter(e => e.hp < CFG.E.inf.hp).length).toBeGreaterThanOrEqual(2);
  });
  it('keskin nişancı ateş edene kadar düşmanın hedefi olmaz', () => {
    const st = calm(), k = mkUnit(st, 'keskin', 0, 40 * TS, 20 * TS); k.actT = -1000; k.cd = 1e6; // ateş edemez: gizli kalır
    const e = mkUnit(st, 'inf', 1, k.x + 150, k.y); k.s = 'move'; k.path = [];
    run(st, 5);
    expect(e.tgt).not.toBe(k.id);
  });
  it('zırhlı otomobile tüfek az işler', () => {
    const st = calm(), o = mkUnit(st, 'oto', 1, 40 * TS, 20 * TS), i = mkUnit(st, 'inf', 1, 40 * TS, 22 * TS);
    const a = o.hp, b = i.hp; damageUnit(st, o, 6); damageUnit(st, i, 6);
    expect(a - o.hp).toBeLessThan((b - i.hp) * .5);
  });
  it('gözcü uçağını makineli tüfek düşürebilir; kaçarsa bombardımanı yönlendirir', () => {
    const st = calm(), H = hqOf(st);
    st.planes = [{ id: 999, x: (H.tx + 1) * TS, y: (H.ty + 1) * TS, vx: CFG.PLANE.spd, hp: CFG.PLANE.hp, seen: [] }];
    for (let i = 0; i < 4; i++) mkUnit(st, 'mg', 0, (H.tx + 1) * TS + i * 10, (H.ty + 3) * TS);
    for (let i = 0; i < 400 && st.planes.length; i++) { tickPlanes(st); st.t++; }
    expect(st.planes.length).toBe(0); expect(st.spot ?? null).toBeNull(); // düşürüldü
    const st2 = calm(), H2 = hqOf(st2), W = st2.map.w * TS;
    st2.planes = [{ id: 999, x: W - 4 * TS, y: (H2.ty + 1) * TS, vx: CFG.PLANE.spd, hp: CFG.PLANE.hp, seen: st2.blds.filter(b => b.k !== 'karargah').map(b => b.id) }];
    for (let i = 0; i < 200 && st2.planes.length; i++) tickPlanes(st2);
    expect(st2.spot).toBeTruthy();
  });
});
describe('keskin nişancı görünürlüğü', () => {
  it('ateş edince hedef olur', () => {
    const st = calm(), k = mkUnit(st, 'keskin', 0, 40 * TS, 20 * TS), e = mkUnit(st, 'inf', 1, k.x + 150, k.y);
    k.actT = st.t; run(st, 5); expect(e.tgt).toBe(k.id);
  });
});

describe('tayyare meydanı', () => {
  it('keşif uçuşu: bedel öder, hedefe gidip döner, geçtiği yeri bir süre açar', async () => {
    const { addBld } = await import('../src/sim/world');
    const { reconWait } = await import('../src/sim/air');
    const st = calm(), H = hqOf(st);
    applyCmd(st, { t: 'recon', x: 10 * TS, y: 10 * TS }); expect(st.sorties?.length ?? 0).toBe(0); // meydan yok
    const A = addBld(st, 'tayyare', H.tx + 5, H.ty, true); expect(A).toBeTruthy();
    const c0 = st.res.cephane; applyCmd(st, { t: 'recon', x: 10 * TS, y: 10 * TS });
    expect(st.res.cephane).toBe(c0 - CFG.RECON.cost.cephane); expect(st.sorties!.length).toBe(1);
    expect(reconWait(st)).toBe(CFG.RECON.cd * CFG.DAY);
    applyCmd(st, { t: 'recon', x: 10 * TS, y: 10 * TS }); expect(st.sorties!.length).toBe(1); // havadayken ikincisi yok
    run(st, 40); expect(st.reveals!.length).toBeGreaterThan(0);
    run(st, 1500); expect(st.sorties!.length).toBe(0); // döndü
    run(st, CFG.RECON.keep + 10); expect(st.reveals!.length).toBe(0); // açılan yer yeniden sise girer
  });
  it('yalnızca hikâyede kurulur', () => {
    const st = createGame('ariburnu', 1); expect(buildableFor(st)).toContain('tayyare');
    st.mode = 'pvp' as never; expect(buildableFor(st)).not.toContain('tayyare');
  });
  it('hikâyede en çok bir tayyare meydanı, en çok dört topçu bataryası kurulur', () => {
    const st = calm(), H = st.blds.find(b => b.k === 'karargah')!;
    expect(atLimit(st, 'tayyare')).toBe(false);
    addBld(st, 'tayyare', H.tx + 5, H.ty + 4, true);
    expect(atLimit(st, 'tayyare')).toBe(true);
    const n = st.blds.length, cer = st.res.cephane;
    applyCmd(st, { t: 'build', ids: st.units.filter(u => u.k === 'isci').map(u => u.id), k: 'tayyare', tx: H.tx - 9, ty: H.ty + 6 }); // ikincisi reddedilir, bedel alınmaz
    expect(st.blds.length).toBe(n); expect(st.res.cephane).toBe(cer);
    expect(CFG.LIMIT.topcu).toBe(4);
  });
});

describe('tayyare pisti', () => {
  it('pistte hızlanıp kalkar, dönüşte piste inip durur', async () => {
    const { addBld } = await import('../src/sim/world');
    const { runway } = await import('../src/sim/air');
    const st = calm(), H = hqOf(st), A = addBld(st, 'tayyare', H.tx + 5, H.ty + 4, true), P = runway(A);
    applyCmd(st, { t: 'recon', x: 10 * TS, y: 10 * TS });
    const s = st.sorties![0], seen = new Set<string>(); let lastX = 0, lastAlt = 0;
    expect(s.ph).toBe('roll'); expect(s.alt).toBe(0); expect(Math.abs(s.y - P.y)).toBeLessThan(1);
    for (let i = 0; i < 3000 && st.sorties!.length; i++) { run(st, 1); seen.add(s.ph!); lastX = s.x; lastAlt = s.alt!; }
    expect([...seen]).toEqual(['roll', 'air', 'land']);
    expect(st.sorties!.length).toBe(0);
    expect(lastAlt).toBe(0); // yere indi
    expect(lastX).toBeGreaterThan(P.x0); expect(lastX).toBeLessThanOrEqual(P.x1); // pistin üstünde durdu
  });
});

describe('komutanın gelişi moral', () => {
  it('Mustafa Kemal gelince bütün askerlerin morali 100; Yahya Çavuş gelince %25 artar', () => {
    const a = calm('ariburnu'); for (const u of a.units) u.mor = 40;
    heroArrived(a); for (const u of a.units.filter(u => !u.side && (u.k === 'piyade' || u.k === 'mg'))) expect(u.mor).toBe(100);
    const b = calm('seddulbahir'), ps = b.units.filter(u => u.k === 'piyade'); for (const u of ps) u.mor = 40;
    heroArrived(b); for (const u of ps) expect(u.mor).toBeCloseTo(50);
    expect(b.units.find(u => u.k === 'isci')?.mor ?? 0).not.toBe(50); // işçiye dokunmaz
  });
});
