// Hava: yağmur belirlenimci, mevsime uygun ve simülasyonun rastgele dizisini değiştirmez.
import { describe, expect, it } from 'vitest';
import { CFG, checksum, createGame, rainAt, step } from '../src/sim';

/** Bir cephede kaç günün içinde yağmur olduğunu sayar (günde 10 örnek). */
const rainyDays = (front: 'bogaz' | 'ariburnu' | 'anafartalar', seed: number, from: number, to: number) => {
  const st = createGame(front, seed); let n = 0;
  for (let d = from; d < to; d++) { let r = 0; for (let f = 0; f < 1; f += .1) r = Math.max(r, rainAt(st, d, f)); if (r > .05) n++; }
  return n / (to - from);
};

describe('hava', () => {
  it('aynı tohum aynı yağmuru verir, şiddet 0–1 arası', () => {
    const a = createGame('ariburnu', 5), b = createGame('ariburnu', 5);
    for (let d = 0; d < 280; d += 3) for (let f = 0; f < 1; f += .05) {
      const r = rainAt(a, d, f); expect(r).toBe(rainAt(b, d, f)); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(1);
    }
  });
  it('kış yazdan yağışlı: Mart–Nisan, Temmuz–Ağustos’tan çok daha sık', () => {
    let winter = 0, summer = 0;
    for (const s of [1, 2, 3, 4, 5]) { winter += rainyDays('ariburnu', s, 0, 40); summer += rainyDays('ariburnu', s, 110, 160); }
    expect(winter).toBeGreaterThan(summer * 2);
    expect(winter / 5).toBeLessThan(.6); // her gün yağmaz
  });
  it('26–28 Kasım büyük fırtınasında sağanak (Anafartalar: 1 Temmuz + 148 gün)', () => {
    const st = createGame('anafartalar', 1);
    expect(rainAt(st, 148, .5)).toBe(1);
  });
  it('yağmur simülasyonu değiştirmez (rnd dizisine dokunmaz)', () => {
    const a = createGame('bogaz', 9), b = createGame('bogaz', 9);
    step(a, [{ t: 'start' }]); step(b, [{ t: 'start' }]);
    for (let i = 0; i < CFG.DAY * 3; i++) { rainAt(a, a.day, .5); step(a, []); step(b, []); }
    expect(checksum(a)).toBe(checksum(b));
  });
});
