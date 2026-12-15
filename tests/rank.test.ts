// Sıralama: OpenSkill güncellemesi, ayrılanın cezası, puan ve rütbe.
import { describe, expect, it } from 'vitest';
import { rerate } from '../worker/rate';
import { MU0, PLACEMENT, SIGMA0, points, rankOf, validName } from '../src/net/rank';

const fresh = (uid: number, team: 0 | 1, left = false) => ({ uid, team, mu: MU0, sigma: SIGMA0, left });

describe('sıralama', () => {
  it('yeni oyuncu 1000 puanla başlar; kazanan takım puan kazanır, kaybeden kaybeder', () => {
    expect(points(MU0, SIGMA0)).toBe(1000);
    const r = rerate([fresh(1, 0), fresh(2, 1), fresh(3, 0), fresh(4, 1)], 0);
    for (const p of r) {
      expect(p.sigma2).toBeLessThan(p.sigma);
      if (p.team === 0) { expect(p.mu2).toBeGreaterThan(p.mu); expect(p.won).toBe(true); }
      else { expect(p.mu2).toBeLessThan(p.mu); expect(p.won).toBe(false); }
    }
  });
  it('maçı bırakan oyuncu, takımı kazansa da kaybetmiş gibi puanlanır', () => {
    const r = rerate([fresh(1, 0), fresh(2, 1), fresh(3, 0, true), fresh(4, 1)], 0);
    const stay = r.find(p => p.uid === 1)!, quit = r.find(p => p.uid === 3)!;
    expect(stay.mu2).toBeGreaterThan(MU0);
    expect(quit.mu2).toBeLessThan(MU0); expect(quit.won).toBe(false);
  });
  it('güçlü rakibi yenmek zayıfı yenmekten çok kazandırır', () => {
    const weak = rerate([fresh(1, 0), { uid: 2, team: 1, mu: 18, sigma: 3, left: false }], 0)[0];
    const strong = rerate([fresh(1, 0), { uid: 2, team: 1, mu: 32, sigma: 3, left: false }], 0)[0];
    expect(strong.mu2).toBeGreaterThan(weak.mu2);
  });
  it('rütbe: yerleştirme maçlarından önce acemi, sonra puana göre', () => {
    expect(rankOf(2500, PLACEMENT - 1)).toBe('acemi');
    expect(rankOf(900, PLACEMENT)).toBe('er');
    expect(rankOf(1250, 20)).toBe('cavus');
    expect(rankOf(9999, 20)).toBe('pasa');
  });
  it('kullanıcı adı', () => {
    for (const n of ['Mehmetçik', 'ali_57', 'Çavuş-1']) expect(validName(n)).toBe(true);
    for (const n of ['ab', 'iki kelime', '<b>x</b>', 'a'.repeat(17), 42]) expect(validName(n)).toBe(false);
  });
});
