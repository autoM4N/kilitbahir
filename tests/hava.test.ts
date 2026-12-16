// Hava: yağmur belirlenimci, mevsime uygun, her sağanak 1 dakika sürer ve simülasyonun rastgele dizisini değiştirmez.
// Gece-gündüz: 60 sn gündüz, 30 sn gece; takvim gününden bağımsız.
import { describe, expect, it } from 'vitest';
import { CFG, checksum, createGame, isNight, rainAt, step } from '../src/sim';

/** Bir cephede verilen günler arasında zamanın ne kadarında yağmur yağdığı. */
const rainShare = (front: 'bogaz' | 'ariburnu' | 'anafartalar', seed: number, from: number, to: number) => {
  const st = createGame(front, seed); let n = 0, all = 0;
  for (let t = from * CFG.DAY_LAND; t < to * CFG.DAY_LAND; t += 10) { all++; if (rainAt(st, t) > .05) n++; }
  return n / all;
};

describe('hava', () => {
  it('aynı tohum aynı yağmuru verir, şiddet 0–1 arası', () => {
    const a = createGame('ariburnu', 5), b = createGame('ariburnu', 5);
    for (let t = 0; t < 280 * CFG.DAY_LAND; t += 37) {
      const r = rainAt(a, t); expect(r).toBe(rainAt(b, t)); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(1);
    }
  });
  it('kış yazdan yağışlı: Mart–Nisan, Temmuz–Ağustos’tan çok daha sık', () => {
    let winter = 0, summer = 0;
    for (const s of [1, 2, 3, 4, 5]) { winter += rainShare('ariburnu', s, 0, 40); summer += rainShare('ariburnu', s, 110, 160); }
    expect(winter).toBeGreaterThan(summer * 2);
    expect(winter / 5).toBeLessThan(.5); // hep yağmaz
  });
  it('her sağanak 1 dakika (600 tick) sürer', () => {
    const spells: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const st = createGame('ariburnu', seed); let on = -1;
      for (let t = 0; t < 200 * CFG.DAY_LAND; t++) { // Kasım fırtınasından (215. gün) önce
        const r = rainAt(st, t) > 0;
        if (r && on < 0) on = t; else if (!r && on >= 0) { spells.push(t - on); on = -1; }
      }
    }
    expect(spells.length).toBeGreaterThan(2);
    for (const d of spells) expect(Math.abs(d - 600)).toBeLessThanOrEqual(2);
  });
  it('26–28 Kasım büyük fırtınasında sağanak (Anafartalar: 1 Temmuz + 148 gün)', () => {
    const st = createGame('anafartalar', 1);
    expect(rainAt(st, 148 * CFG.DAY_LAND + 37)).toBe(1);
  });
  it('yağmur simülasyonu değiştirmez (rnd dizisine dokunmaz)', () => {
    const a = createGame('bogaz', 9), b = createGame('bogaz', 9);
    step(a, [{ t: 'start' }]); step(b, [{ t: 'start' }]);
    for (let i = 0; i < CFG.DAY * 3; i++) { rainAt(a, a.t); step(a, []); step(b, []); }
    expect(checksum(a)).toBe(checksum(b));
  });
  it('gece-gündüz: 60 sn gündüz, 30 sn gece', () => {
    const st = createGame('ariburnu', 1); let night = 0;
    for (let t = 0; t < CFG.CYCLE; t++) { st.t = t; if (isNight(st)) night++; }
    expect(night * CFG.TICK_MS / 1000).toBeCloseTo(30, 0);
    expect((CFG.CYCLE - night) * CFG.TICK_MS / 1000).toBeCloseTo(60, 0);
  });
});
