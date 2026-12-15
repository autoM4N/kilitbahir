// Sıralama: OpenSkill (Weng-Lin) beceri tahmini, oyuncuya askerî rütbe olarak gösterilir.
// Her oyuncunun bir mu (tahmini beceri) ve sigma (belirsizlik) değeri var. Gösterilen puan temkinli tahmindir:
// mu − 3·sigma. Yeni oyuncu 1000 puanla başlar; oynadıkça sigma küçülür, puan gerçek beceriye yaklaşır.
// Bu dosya hem sunucuda (puan güncellemesi) hem istemcide (rütbe gösterimi) kullanılır; OpenSkill kütüphanesi yalnızca sunucuda.

export const MU0 = 25, SIGMA0 = 25 / 3;
/** Rütbe almadan önce oynanacak dereceli maç sayısı (o zamana dek “Acemi”). */
export const PLACEMENT = 5;

/** Gösterilen puan. */
export const points = (mu: number, sigma: number) => Math.max(0, Math.round((mu - 3 * sigma) * 40 + 1000));

/** Rütbeler, en düşükten: [anahtar, gereken puan]. Adlar çeviri dosyalarında (rank.<anahtar>). */
export const RANKS = [
  ['er', 0], ['onbasi', 1100], ['cavus', 1200], ['bascavus', 1300], ['astegmen', 1400], ['tegmen', 1500],
  ['ustegmen', 1600], ['yuzbasi', 1700], ['binbasi', 1800], ['yarbay', 1900], ['albay', 2000], ['pasa', 2150],
] as const;
export type RankKey = typeof RANKS[number][0] | 'acemi';

/** Puana ve oynanan maç sayısına göre rütbe. */
export function rankOf(pts: number, games: number): RankKey {
  if (games < PLACEMENT) return 'acemi';
  let r: RankKey = 'er';
  for (const [k, min] of RANKS) if (pts >= min) r = k;
  return r;
}

/** Kullanıcı adı: 3–16 harf, rakam, _ ya da -. Boşluk yok (liderlik tablosunda ve bağlantıda karışmasın). */
export const NAME_RE = /^[\p{L}\p{N}_-]{3,16}$/u;
export const validName = (s: unknown): s is string => typeof s === 'string' && NAME_RE.test(s);
