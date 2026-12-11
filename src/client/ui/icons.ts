// Arayüz ikonları: bina, kaynak ve birimler oyundaki çizimleriyle küçük resimlere dönüştürülür.
// Ayrı ikon dosyası yok; harita görünümü değişirse ikonlar da kendiliğinden değişir.
import type { BuildingKind, NodeKind, ResKind, UnitKind } from '../../sim';
import type { IconSubject, Renderer } from '../render/world';
import { sprites, type SpriteName } from '../render/sprites';

/** İkon çıktısı: kare, retina için 2 kat (CSS’te 1/2 boyutta gösterilir). */
const OUT = 72;
const cache = new Map<string, string>();
let painter: Renderer | null = null;
const listeners: (() => void)[] = [];

/** Renderer hazır olunca bir kez çağrılır. Atlas sonradan yüklenirse ikonlar yenilenir. */
export function initIcons(r: Renderer) {
  painter = r;
  sprites.onReady(() => { cache.clear(); for (const f of listeners) f(); });
}
/** Atlas yüklenip ikonlar değişince haber verir (statik HTML’deki ikonları yenilemek için). */
export function onIconsChanged(f: () => void) { listeners.push(f); }

type Subject = IconSubject | { s: SpriteName };
const keyOf = (s: Subject) => 'b' in s ? 'b:' + s.b : 'n' in s ? 'n:' + s.n : 'u' in s ? 'u:' + s.u : 's:' + s.s;

/** Bir şeyin ikonunu data URL olarak verir. Çizilemiyorsa boş metin. */
function url(s: Subject): string {
  const k = keyOf(s), hit = cache.get(k); if (hit !== undefined) return hit;
  if (!painter) return '';
  // geniş bir tuvale oyun ölçeğinde çiz, sonra dolu piksellerin sınırına göre kırp
  const W = 220, cv = document.createElement('canvas'); cv.width = cv.height = W;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  if ('u' in s) { c.translate(W / 2, W * .72); c.scale(3.2, 3.2); painter.paintIcon(c, s); }
  else if ('s' in s) { if (!sprites.drawCenter(c, s.s, W / 2, W / 2, 140)) { cache.set(k, ''); return ''; } }
  else { c.translate(W * .25, W * .3); painter.paintIcon(c, s); }
  const d = c.getImageData(0, 0, W, W).data;
  let x0 = W, y0 = W, x1 = -1, y1 = -1;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return '';
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sc = (OUT - 4) / Math.max(bw, bh);
  const out = document.createElement('canvas'); out.width = out.height = OUT;
  const o = out.getContext('2d')!; o.imageSmoothingQuality = 'high';
  o.drawImage(cv, x0, y0, bw, bh, (OUT - bw * sc) / 2, (OUT - bh * sc) / 2, bw * sc, bh * sc);
  const r = out.toDataURL('image/png');
  cache.set(k, r); // atlas sonradan gelirse initIcons önbelleği temizler
  return r;
}

/** Kaynak türlerinin simgesi: erzak buğday demeti, kereste ağaç, cephane mermi sandığı. */
const RES_ICON: Record<ResKind | 'pop', Subject> = { erzak: { s: 'saman' }, kereste: { n: 'tree' }, cephane: { s: 'mermi_sandik' }, pop: { u: 'piyade' } };
/** Haritadaki çizimi küçükken okunmayan binalar için atlas parçası (siper haritada ince uzun bir hendek). */
const BLD_ICON: Partial<Record<BuildingKind, SpriteName>> = { siper: 'siper_uzun' };

const img = (src: string, cls: string, alt = '') => src ? `<img class="${cls}" src="${src}" alt="${alt}" draggable="false">` : '';
export const icon = {
  building: (k: BuildingKind, cls = 'ico') => img((BLD_ICON[k] && url({ s: BLD_ICON[k] })) || url({ b: k }), cls),
  node: (k: NodeKind, cls = 'ico') => img(url({ n: k }), cls),
  unit: (k: UnitKind, cls = 'ico') => img(url({ u: k }), cls),
  res: (k: ResKind | 'pop', cls = 'ri', alt = '') => img(url(RES_ICON[k]), cls, alt),
};
