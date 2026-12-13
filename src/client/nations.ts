// Düello ülkeleri: adlar, bayraklar (kodla çizilir) ve İtilaf askerlerinin görünümü.
// Kurallar iki taraf için aynıdır; ülke yalnızca görünümü değiştirir (bkz. GameState.nat).
import type { GameState, Nation, Side } from '../sim';

export const NATION_NAME: Record<Nation, string> = {
  tr: 'Osmanlı İmparatorluğu', gb: 'Britanya İmparatorluğu', fr: 'Fransa', au: 'Avustralya (ANZAC)', nz: 'Yeni Zelanda (ANZAC)',
};
/** Kısa ad (tablo başlıkları, bildirimler). */
export const NATION_SHORT: Record<Nation, string> = { tr: 'Osmanlı', gb: 'İngiliz', fr: 'Fransız', au: 'Avustralyalı', nz: 'Yeni Zelandalı' };
export const FACTION = (n: Nation) => n === 'tr' ? 'Osmanlı İmparatorluğu ve destekçileri' : 'İtilaf Devletleri';

/** Oyuncunun ülkesi: düello değilse (hikâye) taraf 0 Osmanlı. */
export const natOf = (st: GameState, side: Side): Nation => st.nat?.[side] ?? 'tr';

// --- bayraklar: 20×13 birimlik dikdörtgen, (x, y) sol üst köşe ---

const RED = '#c8102e', BLUE = '#012169', WHITE = '#fff';

/** Sadeleştirilmiş Union Jack (w×h alana). */
function unionJack(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = BLUE; c.fillRect(0, 0, w, h);
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  c.strokeStyle = WHITE; c.lineWidth = h * .2; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
  c.strokeStyle = RED; c.lineWidth = h * .08; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
  c.restore();
  c.fillStyle = WHITE; c.fillRect(w * .4, 0, w * .2, h); c.fillRect(0, h * .33, w, h * .34);
  c.fillStyle = RED; c.fillRect(w * .45, 0, w * .1, h); c.fillRect(0, h * .4, w, h * .2);
}
const star = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, edge?: string) => {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); if (edge) { c.strokeStyle = edge; c.lineWidth = r * .35; c.stroke(); } c.fillStyle = col; c.fill();
};

/** Ülke bayrağı. s: ölçek (1 = 20×13). */
export function natFlag(c: CanvasRenderingContext2D, n: Nation, x: number, y: number, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  switch (n) {
    case 'tr':
      c.fillStyle = RED; c.fillRect(0, 0, 20, 13); c.fillStyle = WHITE; c.beginPath(); c.arc(8, 6.5, 4.2, 0, 7); c.fill();
      c.fillStyle = RED; c.beginPath(); c.arc(9.4, 6.5, 3.4, 0, 7); c.fill(); star(c, 13.6, 6.5, 1.9, WHITE); break;
    case 'gb': unionJack(c, 20, 13); break;
    case 'fr': c.fillStyle = '#0055a4'; c.fillRect(0, 0, 7, 13); c.fillStyle = WHITE; c.fillRect(7, 0, 6, 13); c.fillStyle = '#ef4135'; c.fillRect(13, 0, 7, 13); break;
    case 'au': case 'nz':
      c.fillStyle = BLUE; c.fillRect(0, 0, 20, 13); unionJack(c, 10, 6.5);
      if (n === 'au') { star(c, 5, 10, 1.7, WHITE); for (const [sx, sy, r] of [[15, 2.6, 1], [12.4, 6, 1], [17.4, 5.2, 1], [15, 10.6, 1.1]] as const) star(c, sx, sy, r, WHITE); }
      else for (const [sx, sy, r] of [[15.2, 2.4, 1.1], [12.8, 6, 1], [17.4, 5.4, 1], [15.2, 10.6, 1.2]] as const) star(c, sx, sy, r, RED, WHITE);
      break;
  }
  c.restore();
}

/** Sıhhiye bayrağı: Osmanlı’da Hilal-i Ahmer (kızıl ay), İtilaf’ta kızıl haç. */
export function medFlag(c: CanvasRenderingContext2D, n: Nation, x: number, y: number, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#f2e7c9'; c.fillRect(0, 0, 20, 13); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = .8; c.strokeRect(0, 0, 20, 13);
  c.fillStyle = RED;
  if (n === 'tr') { c.beginPath(); c.arc(9, 6.5, 4.6, 0, 7); c.fill(); c.fillStyle = '#f2e7c9'; c.beginPath(); c.arc(10.6, 6.5, 3.8, 0, 7); c.fill(); }
  else { c.fillRect(8, 2, 4, 9); c.fillRect(5.5, 4.5, 9, 4); }
  c.restore();
}

/**
 * Bina görsellerinde (atlas2) çizili Türk bayraklarının yeri: [x, y, w, h], görselin kendi pikselleriyle.
 * İtilaf binalarında bu alanın üstüne ülkenin bayrağı çizilir. Ölçüm: kırmızı piksellerin kapsayan kutusu.
 */
export const BAKED_FLAG: Partial<Record<string, [number, number, number, number]>> = {
  y_karargah: [194, 11, 20, 17], y_kule: [62, 10, 26, 20], y_tabya1: [178, 11, 22, 18], y_tabya3: [178, 11, 23, 17], y_kisla: [177, 11, 22, 17],
  y_sihhiye: [146, 78, 21, 20], // çadırın önündeki kızıl ay (İtilaf’ta kızıl haçla örtülür)
};
