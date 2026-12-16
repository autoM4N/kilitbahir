// Kara haritalarını dolduran statik süsler: köyler (taş evler, minareli cami, kuyu, selvi, taş duvarlı tarlalar),
// kuru dere yatakları, maki kümeleri ve 1915 Şubat–Mart deniz bombardımanından kalma kıyı kraterleri.
// Yalnızca görüntü: simülasyona, yürünebilirliğe ve kaynaklara dokunmaz. Deterministik: her cephe her açılışta aynı görünür.
import { FRONTS, TS, T_FAR, T_HILL, T_LAKE, T_SEA, type GameState } from '../../sim';
import { sprites, type SpriteName } from './sprites';

/** Haritada adı yazan ve köy olan yerler (etiketin altına köy kurulur). */
const VILLAGES = ['Bigalı', 'Maydos', 'Büyük Anafarta', 'Kirte'];

type At = (x: number, y: number) => number;
type Item = { n: SpriteName; x: number; y: number; w: number; f: boolean } | { draw: (c: CanvasRenderingContext2D) => void; y: number };

export function decorate(c: CanvasRenderingContext2D, st: GameState, at: At, busy: Set<number>) {
  const F = FRONTS[st.front], { w, h } = st.map;
  if (F.naval || F.pvp || !F.beaches.length) return;
  let q = 1915 + st.front.length * 7; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  const open = (x: number, y: number) => { const v = at(x, y); return (v === 0 || v === T_HILL) && !busy.has(y * w + x); };
  const nearBase = (x: number, y: number, d: number) => Math.abs(x - F.base[0]) < d && Math.abs(y - F.base[1]) < d;
  const items: Item[] = [];
  const put = (n: SpriteName, x: number, y: number, wd: number) => items.push({ n, x, y, w: wd, f: r() < .5 });

  // 1) kuru dere yatakları: en büyük iki tepeden denize, kıvrılarak (önce çizilir, her şeyin altında kalır)
  const hills = [...F.hills].sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, 2);
  for (const [hx, hy] of hills) creek(c, at, w, h, hx, hy, r, put);

  // 2) köyler: adı yazan yerde; ayrıca karargâhtan ve koylardan uzak 3 mezra
  const centers: [number, number, number][] = [];
  for (const L of F.labels) if (VILLAGES.includes(L.t)) centers.push([L.x, L.y + 1.6, 1]);
  for (let tries = 0, n = 0; tries < 600 && n < 3; tries++) {
    const x = 4 + Math.floor(r() * (w - 8)), y = 4 + Math.floor(r() * (h - 8));
    if (!open(x, y) || at(x, y) !== 0 || nearBase(x, y, 12) || centers.some(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y) < 14)) continue;
    let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -3; dx <= 3; dx++) if (!open(x + dx, y + dy)) { ok = false; break; }
    if (ok) { centers.push([x, y, .55]); n++; }
  }
  for (const [cx, cy, size] of centers) village(c, cx, cy, size, open, nearBase, r, put, items);

  // 3) maki: kümeler halinde çalılık (tepelerin eteğinde ve çayırda)
  for (let k = 0; k < 26; k++) {
    const x0 = 3 + r() * (w - 6), y0 = 3 + r() * (h - 6); if (!open(Math.floor(x0), Math.floor(y0)) || nearBase(x0, y0, 7)) continue;
    const n = 6 + Math.floor(r() * 8);
    for (let i = 0; i < n; i++) {
      const x = x0 + (r() - .5) * 4.5, y = y0 + (r() - .5) * 3.2; if (!open(Math.floor(x), Math.floor(y))) continue;
      const kk = r(); put(kk < .25 ? 'defne' : kk < .5 ? 'cali' : kk < .7 ? 'cali2' : kk < .85 ? 'y_cali3' : 'y_cali4', x * TS, y * TS, 16 + r() * 10);
    }
  }

  // 4) kıyıya yakın eski bombardıman kraterleri ve devrilmiş araba, kütük
  for (let i = 0, n = 0; i < 3000 && n < 10; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * h); if (!open(x, y) || nearBase(x, y, 9)) continue;
    let coast = false; for (let d = 1; d <= 4 && !coast; d++) coast = at(x - d, y) === T_SEA || at(x + d, y) === T_SEA || at(x, y - d) === T_SEA || at(x, y + d) === T_SEA;
    if (!coast) continue; n++;
    const cx = (x + r()) * TS, cy = (y + r()) * TS;
    items.push({ y: cy - 40, draw: k => { k.globalAlpha = .55; sprites.draw(k, r() < .5 ? 'krater1' : 'krater2', cx, cy, 22 + r() * 12); k.globalAlpha = 1; } });
  }
  for (let i = 0, n = 0; i < 2000 && n < 5; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * h); if (!open(x, y) || at(x, y) !== 0 || nearBase(x, y, 9)) continue;
    n++; put(r() < .4 ? 'araba' : 'y_kutuk', (x + .5) * TS, (y + .8) * TS, 22 + r() * 6);
  }

  items.sort((a, b) => a.y - b.y);
  for (const it of items) if ('draw' in it) it.draw(c); else sprites.draw(c, it.n, it.x, it.y, it.w, it.f);
}

/** Kuru dere: tepeden en yakın denize kıvrılarak iner. Kumlu yatak, koyu kenar, kıyısında saz ve çalı. */
function creek(c: CanvasRenderingContext2D, at: At, w: number, h: number, hx: number, hy: number, r: () => number, put: (n: SpriteName, x: number, y: number, w: number) => void) {
  // en yakın deniz karesi
  let best: [number, number] | null = null, bd = 1e9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === T_SEA) { const d = (x - hx) ** 2 + (y - hy) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
  if (!best) return;
  const pts: [number, number][] = []; let x = hx, y = hy;
  for (let i = 0; i < 200; i++) {
    const dx = best[0] - x, dy = best[1] - y, l = Math.hypot(dx, dy); if (l < 1) break;
    const wob = Math.sin(i * .45 + hx) * .9;
    x += dx / l * .7 - dy / l * wob * .5; y += dy / l * .7 + dx / l * wob * .5;
    const v = at(Math.floor(x), Math.floor(y)); if (v === T_SEA || v === T_LAKE || v === T_FAR) break;
    pts.push([x * TS, y * TS]);
  }
  if (pts.length < 6) return;
  const path = () => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } };
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(70,62,38,.35)'; c.lineWidth = 15; path(); c.stroke(); // gölgeli kenar
  c.strokeStyle = 'rgba(196,176,128,.85)'; c.lineWidth = 10; path(); c.stroke(); // kumlu yatak
  c.strokeStyle = 'rgba(120,140,150,.45)'; c.lineWidth = 3; path(); c.stroke(); // dipte kalan su izi
  c.fillStyle = 'rgba(150,135,100,.9)'; for (let i = 2; i < pts.length; i += 3) { c.beginPath(); c.arc(pts[i][0] + (r() - .5) * 6, pts[i][1] + (r() - .5) * 6, 1.6 + r() * 1.5, 0, 7); c.fill(); } // çakıl
  c.restore();
  for (let i = 3; i < pts.length; i += 4) { const s = r() < .5 ? -1 : 1; put(r() < .5 ? 'y_cali' : 'cali3', pts[i][0] + s * (10 + r() * 6), pts[i][1] + 6, 14 + r() * 6); }
}

/** Köy: taş evler, minareli küçük cami, kuyu, selvi, saman; çevresinde taş duvarla ayrılmış tarlalar. size: 1 köy, ~.5 mezra. */
function village(c: CanvasRenderingContext2D, cx: number, cy: number, size: number, open: (x: number, y: number) => boolean, nearBase: (x: number, y: number, d: number) => boolean,
  r: () => number, put: (n: SpriteName, x: number, y: number, w: number) => void, items: Item[]) {
  const ok = (x: number, y: number) => open(Math.floor(x), Math.floor(y)) && !nearBase(x, y, 6);
  // tarlalar: köyün çevresinde 3–5 dikdörtgen; sürülmüş toprak ve taş duvar (zeminde, evlerin altında)
  const nf = Math.round(3 + 2 * size);
  for (let i = 0; i < nf; i++) {
    const a = r() * Math.PI * 2, d = 3 + r() * 2.5 * size, fx = cx + Math.cos(a) * d, fy = cy + Math.sin(a) * d * .7, fw = 2.2 + r() * 2, fh = 1.4 + r() * 1.2;
    let good = true; for (let y = Math.floor(fy); y <= fy + fh && good; y++) for (let x = Math.floor(fx); x <= fx + fw; x++) if (!ok(x, y)) { good = false; break; }
    if (!good) continue;
    const X = fx * TS, Y = fy * TS, W = fw * TS, H = fh * TS, ripe = r() < .5;
    c.fillStyle = ripe ? 'rgba(196,170,96,.55)' : 'rgba(128,96,60,.45)'; c.fillRect(X, Y, W, H);
    c.strokeStyle = ripe ? 'rgba(160,130,60,.5)' : 'rgba(90,66,40,.45)'; c.lineWidth = 1.2;
    for (let yy = Y + 4; yy < Y + H - 2; yy += 5) { c.beginPath(); c.moveTo(X + 2, yy); c.lineTo(X + W - 2, yy); c.stroke(); } // karık
    stoneWall(c, X, Y, W, H, r);
  }
  // evler
  const nh = Math.round(6 + 6 * size), HOUSES: SpriteName[] = ['tas_ev', 'tas_kulube', 'tas_kulube', 'kulube', 'atolye'];
  for (let i = 0; i < nh; i++) {
    const x = cx + (r() - .5) * 4.4 * Math.sqrt(size), y = cy + (r() - .5) * 2.8 * Math.sqrt(size); if (!ok(x, y)) continue;
    put(HOUSES[Math.floor(r() * HOUSES.length)], x * TS, (y + .6) * TS, 30 + r() * 10);
  }
  if (size >= 1 && ok(cx, cy - .6)) { const mx = cx * TS, my = (cy - .4) * TS; items.push({ y: my, draw: k => mosque(k, mx, my) }); }
  if (ok(cx + 1.4, cy + 1.2)) put('y_kuyu', (cx + 1.4) * TS, (cy + 1.8) * TS, 20);
  for (let i = 0; i < 3 + 3 * size; i++) { const x = cx + (r() - .5) * 6, y = cy + (r() - .5) * 4; if (ok(x, y)) put(r() < .6 ? 'y_servi' : 'y_servi2', x * TS, (y + .6) * TS, 13 + r() * 4); }
  for (let i = 0; i < 2 * size + 1; i++) { const x = cx + (r() - .5) * 5, y = cy + (r() - .5) * 3.5; if (ok(x, y)) put('saman', x * TS, (y + .6) * TS, 18 + r() * 4); }
}

/** Kuru taş duvar: tarlanın çevresinde küçük gri taşlar, bir yerinde geçit. */
function stoneWall(c: CanvasRenderingContext2D, X: number, Y: number, W: number, H: number, r: () => number) {
  const gap = r() * (W - 14);
  const stone = (x: number, y: number) => { c.fillStyle = r() < .5 ? '#9c9584' : '#8a8372'; c.beginPath(); c.ellipse(x, y, 2.4 + r(), 1.8 + r() * .6, 0, 0, 7); c.fill(); };
  for (let x = X; x <= X + W; x += 4) { if (x - X < gap || x - X > gap + 12) stone(x, Y); stone(x, Y + H); }
  for (let y = Y; y <= Y + H; y += 4) { stone(X, y); stone(X + W, y); }
}

/** Köy camisi: taş gövde, kurşun kubbe ve ince minare (kuşbakışı-yan karışık, diğer görsellerle aynı açı). */
function mosque(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save();
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x + 4, y + 2, 22, 6, 0, 0, 7); c.fill();
  c.fillStyle = '#d9d0bb'; c.fillRect(x - 15, y - 18, 30, 20); // gövde
  c.fillStyle = '#b9ae96'; c.fillRect(x - 15, y - 2, 30, 4);
  c.fillStyle = '#7d8790'; c.beginPath(); c.ellipse(x, y - 18, 12, 9, 0, Math.PI, 0); c.fill(); // kurşun kubbe
  c.fillStyle = '#5e666d'; c.fillRect(x - .7, y - 30, 1.4, 4); // alem
  c.fillStyle = '#4a3a2a'; c.fillRect(x - 3, y - 8, 6, 10); // kapı
  c.fillStyle = '#e6decb'; c.fillRect(x + 16, y - 44, 5, 46); // minare
  c.fillStyle = '#cfc5ae'; c.fillRect(x + 14.5, y - 32, 8, 2.4); // şerefe
  c.fillStyle = '#7d8790'; c.beginPath(); c.moveTo(x + 15.5, y - 44); c.lineTo(x + 18.5, y - 56); c.lineTo(x + 21.5, y - 44); c.fill(); // külah
  c.restore();
}
