// "Nasıl oynanır" rehberi: bir asker (Mehmet Onbaşı) oyunu sayfa sayfa anlatır. Menüden açılır.
// Portre atlastaki 'portre' parçasıdır; atlas yüklenmezse yalnızca isim levhası görünür.
import { sprites } from '../render/sprites';
import { t, type Key } from '../../i18n';

const $ = (id: string) => document.getElementById(id)!;
/** Rehber sayfaları: başlık ve askerin ağzından anlatım (metinler i18n’de gd.N.t / gd.N.h). */
const N_PAGES = 9;
const PAGES = Array.from({ length: N_PAGES }, (_, i) => ({ t: t(`gd.${i}.t` as Key), h: t(`gd.${i}.h` as Key) }));

let page = 0, onClose: (() => void) | null = null;
/** Rehberi açar (menünün ya da oyunun üstünde). Kapanınca onClose çağrılır (oyun içinde: duraklatmayı geri al). */
export function showGuide(close?: () => void) {
  const el = $('guide'); if (!el.hidden) return; el.hidden = false; page = 0; onClose = close ?? null;
  // portre: alttaki yeşil şerit kırpılır
  const cv = $('gport') as HTMLCanvasElement, c = cv.getContext('2d')!;
  const paint = () => { c.clearRect(0, 0, cv.width, cv.height); sprites.draw(c, 'portre', cv.width / 2, cv.height + 10, cv.width); };
  sprites.onReady(paint); paint();
  render();
  el.onclick = e => {
    const b = (e.target as Element).closest('[data-g]') as HTMLElement | null;
    if (!b) { if (e.target === el) hideGuide(); return; }
    const g = b.dataset.g;
    if (g === 'next') { if (page < PAGES.length - 1) { page++; render(); } else hideGuide(); }
    else if (g === 'prev') { if (page > 0) { page--; render(); } }
    else if (g === 'close') hideGuide();
    else if (g?.startsWith('p')) { page = +g.slice(1); render(); }
  };
  document.addEventListener('keydown', onKey, true); // yakalama evresi: rehber açıkken oyun kısayolları çalışmaz
  ($('gnext') as HTMLButtonElement).focus();
}
function hideGuide() { $('guide').hidden = true; document.removeEventListener('keydown', onKey, true); const f = onClose; onClose = null; f?.(); }
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') hideGuide();
  else if (e.key === 'ArrowRight' && page < PAGES.length - 1) { page++; render(); }
  else if (e.key === 'ArrowLeft' && page > 0) { page--; render(); }
  else if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); return; } // düğmeler klavyeyle kullanılabilsin
  else { e.stopPropagation(); return; }
  e.preventDefault(); e.stopPropagation();
}
function render() {
  const P = PAGES[page], last = page === PAGES.length - 1;
  $('gtitle').textContent = P.t;
  $('gtext').innerHTML = P.h;
  $('gdots').innerHTML = PAGES.map((p, i) => `<button class="${i === page ? 'on' : ''}" data-g="p${i}" title="${p.t}" aria-label="${t('guide.page', { n: i + 1, title: p.t })}"></button>`).join('');
  $('gcount').textContent = `${page + 1} / ${PAGES.length}`;
  ($('gprev') as HTMLButtonElement).disabled = page === 0;
  $('gnext').textContent = last ? t('guide.done') : t('guide.next');
}
