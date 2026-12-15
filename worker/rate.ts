// Maç sonucu → yeni beceri değerleri (OpenSkill, Plackett-Luce). Saf fonksiyon: D1 bilmez, testte de çalışır.
import { rate } from 'openskill';

export interface Rated { uid: number; team: 0 | 1; mu: number; sigma: number; left: boolean }
export interface Rerated extends Rated { mu2: number; sigma2: number; won: boolean }

/**
 * win: kazanan takım. Maçı bırakan oyuncu (left), takımı kazansa bile kaybetmiş sayılır:
 * onun değeri, takımı kaybetmiş gibi hesaplanır.
 */
export function rerate(ps: Rated[], win: 0 | 1): Rerated[] {
  const teams = [ps.filter(p => p.team === 0), ps.filter(p => p.team === 1)];
  const R = (w: 0 | 1) => rate(teams.map(t => t.map(p => ({ mu: p.mu, sigma: p.sigma }))), { rank: w === 0 ? [1, 2] : [2, 1] });
  const real = R(win), lost = ps.some(p => p.left && p.team === win) ? R(win ? 0 : 1) : real;
  return ps.map(p => {
    const t = p.team, i = teams[t].indexOf(p), src = p.left && t === win ? lost : real;
    return { ...p, mu2: src[t][i].mu, sigma2: src[t][i].sigma, won: t === win && !p.left };
  });
}
