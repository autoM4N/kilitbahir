// Sprite atlası: konsept sayfasından kesilen binalar, ağaçlar, gemiler, efektler ve arayüz parçaları.
// Kesme betiği: tools/slice_atlas.py. Atlas yüklenmezse her şey kodla çizilen haline döner.
// Ek parçalar: atlasın dışında, ayrı PNG olarak duran düzeltilmiş görseller (bkz. EXTRA).
import atlasUrl from '../assets/atlas.webp';
import atlasJson from '../assets/atlas.json';
import sihhiyeUrl from '../assets/sihhiye.png';
// İkinci atlas (docs/atlas.png'den kesildi, adlar 'y_' ile başlar): binalar, ağaçlar, süs eşyaları. Gemileri Türk bayraklı olduğu için alınmadı.
import atlas2Url from '../assets/atlas2.webp';
import atlas2Json from '../assets/atlas2.json';

/**
 * Atlas dışındaki parçalar.
 * - sihhiye: konseptteki beyaz çadır; atlas kesimi sol kenarını kesiyordu ve üstünde kızıl haç vardı
 *   (Osmanlı tarafında kızıl ay olmalı). Haç kumaş rengiyle kapatılıp yeniden kesildi.
 */
const EXTRA = { sihhiye: sihhiyeUrl } as const;

export type SpriteName = keyof typeof atlasJson | keyof typeof atlas2Json | keyof typeof EXTRA;
const POS = atlasJson as unknown as Record<string, [number, number, number, number]>;
const POS2 = atlas2Json as unknown as Record<string, [number, number, number, number]>;
const img = new Image(), img2 = new Image();
const extra: Record<string, HTMLImageElement> = {};
let ready = false, pending = 2 + Object.keys(EXTRA).length;
const listeners: (() => void)[] = [];
const loaded = () => { if (--pending) return; ready = true; for (const f of listeners) f(); };
img.onload = loaded; img.src = atlasUrl;
img2.onload = loaded; img2.onerror = loaded; img2.src = atlas2Url;
for (const [k, u] of Object.entries(EXTRA)) { const im = new Image(); im.onload = loaded; im.onerror = loaded; im.src = u; extra[k] = im; }

/** Parçanın kaynağı: görsel + kaynak dikdörtgeni. */
function src(n: SpriteName): [HTMLImageElement, number, number, number, number] | null {
  const e = extra[n]; if (e) return e.naturalWidth ? [e, 0, 0, e.naturalWidth, e.naturalHeight] : null;
  const q = POS2[n]; if (q) return img2.naturalWidth ? [img2, q[0], q[1], q[2], q[3]] : null;
  const p = POS[n]; return p ? [img, p[0], p[1], p[2], p[3]] : null;
}

export const sprites = {
  get ready() { return ready; },
  onReady(f: () => void) { if (ready) f(); else listeners.push(f); },
  size(n: SpriteName) { const s = src(n); return { w: s?.[3] ?? 0, h: s?.[4] ?? 0 }; },
  /**
   * Sprite’ı çizer. (x, y) = alt orta nokta (ayak / taban). w = hedef genişlik (yükseklik orantılı).
   * flip: yatay aynala.
   */
  draw(c: CanvasRenderingContext2D, n: SpriteName, x: number, y: number, w: number, flip = false) {
    const s = ready && src(n); if (!s) return false;
    const [im, sx, sy, sw, sh] = s, h = sh * (w / sw);
    if (flip) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(im, sx, sy, sw, sh, -w / 2, y - h, w, h); c.restore(); }
    else c.drawImage(im, sx, sy, sw, sh, x - w / 2, y - h, w, h);
    return true;
  },
  /** Sprite’ı merkezden çizer (efektler için). */
  drawCenter(c: CanvasRenderingContext2D, n: SpriteName, x: number, y: number, w: number) {
    const s = ready && src(n); if (!s) return false;
    const [im, sx, sy, sw, sh] = s, h = sh * (w / sw);
    c.drawImage(im, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h); return true;
  },
  /** Bir kare alanını tamamen kaplar (karolar için). */
  drawRect(c: CanvasRenderingContext2D, n: SpriteName, x: number, y: number, w: number, h: number) {
    const s = ready && src(n); if (!s) return false;
    c.drawImage(s[0], s[1], s[2], s[3], s[4], x, y, w, h); return true;
  },
  /** HTML içinde kullanmak için (madalya, portre) bir data URL üretir. */
  url(n: SpriteName, scale = 1): string {
    const s = ready && src(n); if (!s) return '';
    const cv = document.createElement('canvas'); cv.width = Math.round(s[3] * scale); cv.height = Math.round(s[4] * scale);
    const c = cv.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(s[0], s[1], s[2], s[3], s[4], 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/png');
  },
};
