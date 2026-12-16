// Kara haritalarını dolduran statik süsler: köyler (taş evler, kuyu, selvi, taş duvarlı tarlalar),
// köyleri bağlayan patikalar, maki kümeleri ve 1915 Şubat–Mart deniz bombardımanından kalma kıyı kraterleri.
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

  // 2) köyler: adı yazan yerde; ayrıca karargâhtan ve koylardan uzak 3 mezra
  const centers: [number, number, number][] = [];
  for (const L of F.labels) if (VILLAGES.includes(L.t)) centers.push([L.x, L.y + 1.6, 1]);
  for (let tries = 0, n = 0; tries < 600 && n < 3; tries++) {
    const x = 4 + Math.floor(r() * (w - 8)), y = 4 + Math.floor(r() * (h - 8));
    if (!open(x, y) || at(x, y) !== 0 || nearBase(x, y, 12) || centers.some(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y) < 14)) continue;
    let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -3; dx <= 3; dx++) if (!open(x + dx, y + dy)) { ok = false; break; }
    if (ok) { centers.push([x, y, .55]); n++; }
  }
  // 1) patikalar: her köy en yakın köye bağlanır; büyük köylerden en yakın koya da bir yol iner. Her patika bir köyde biter.
  //    Önce çizilir: evlerin ve tarlaların altında kalır.
  const linked = new Set<string>();
  centers.forEach(([ax, ay], i) => {
    let bj = -1, bd = 1e9; centers.forEach(([bx, by], j) => { const d = (ax - bx) ** 2 + (ay - by) ** 2; if (j !== i && d < bd) { bd = d; bj = j; } });
    const key = [Math.min(i, bj), Math.max(i, bj)].join(); if (bj < 0 || linked.has(key)) return; linked.add(key);
    trail(c, at, ax, ay, centers[bj][0], centers[bj][1], r, put);
  });
  for (const [ax, ay, size] of centers) if (size >= 1) {
    let bx = 0, by = 0, bd = 1e9; for (const B of F.beaches) { const x = (B.x0 + B.x1 + 1) / 2, y = (B.y0 + B.y1 + 1) / 2, d = (x - ax) ** 2 + (y - ay) ** 2; if (d < bd) { bd = d; bx = x; by = y; } }
    if (bd < 1e9) trail(c, at, bx, by, ax, ay, r, put);
  }
  for (const [cx, cy, size] of centers) village(c, cx, cy, size, open, nearBase, r, put, items);

  // 3) maki: kümeler halinde çalılık (tepelerin eteğinde ve çayırda)
  for (let k = 0; k < 26; k++) {
    const x0 = 3 + r() * (w - 6), y0 = 3 + r() * (h - 6); if (!open(Math.floor(x0), Math.floor(y0)) || nearBase(x0, y0, 7)) continue;
    const n = 6 + Math.floor(r() * 8);
    for (let i = 0; i < n; i++) {
      const x = x0 + (r() - .5) * 4.5, y = y0 + (r() - .5) * 3.2; if (!open(Math.floor(x), Math.floor(y))) continue;
      const kk = r(); put(kk < .2 ? 'y_cali' : kk < .5 ? 'cali' : kk < .7 ? 'cali2' : kk < .85 ? 'y_cali3' : 'y_cali4', x * TS, y * TS, 16 + r() * 10);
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

/** Toprak patika: (x0,y0)'dan köye (x1,y1) kıvrılarak gider; denize ya da göle girmez. Açık renkli toprak, iki tekerlek izi, kenarında ara sıra çalı. */
function trail(c: CanvasRenderingContext2D, at: At, x0: number, y0: number, x1: number, y1: number, r: () => number, put: (n: SpriteName, x: number, y: number, w: number) => void) {
  const pts: [number, number][] = []; let x = x0, y = y0; const ph = r() * 6;
  for (let i = 0; i < 400; i++) {
    const dx = x1 - x, dy = y1 - y, l = Math.hypot(dx, dy); if (l < .8) break;
    const wob = Math.sin(i * .3 + ph) * .7;
    x += dx / l * .6 - dy / l * wob * .35; y += dy / l * .6 + dx / l * wob * .35;
    const v = at(Math.floor(x), Math.floor(y)); if (v === T_SEA || v === T_LAKE || v === T_FAR) continue; // suya düşen noktayı atla
    pts.push([x * TS, y * TS]);
  }
  pts.push([x1 * TS, y1 * TS]);
  if (pts.length < 4) return;
  const path = () => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); };
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(110,92,58,.28)'; c.lineWidth = 11; path(); c.stroke(); // ezilmiş ot kenarı
  c.strokeStyle = 'rgba(176,150,104,.8)'; c.lineWidth = 7; path(); c.stroke(); // toprak yol
  c.setLineDash([5, 4]); c.strokeStyle = 'rgba(120,98,62,.45)'; c.lineWidth = 1.3; // tekerlek izleri
  c.translate(-1.6, -1.2); path(); c.stroke(); c.translate(3.2, 2.4); path(); c.stroke();
  c.restore();
  for (let i = 5; i < pts.length - 4; i += 7) if (r() < .5) { const s = r() < .5 ? -1 : 1; put(r() < .5 ? 'y_cali' : 'cali3', pts[i][0] + s * (9 + r() * 5), pts[i][1] + 6, 12 + r() * 5); }
}

/** Köy: taş evler, kuyu, selvi, saman; çevresinde taş duvarla ayrılmış tarlalar. size: 1 köy, ~.5 mezra. */
function village(c: CanvasRenderingContext2D, cx: number, cy: number, size: number, open: (x: number, y: number) => boolean, nearBase: (x: number, y: number, d: number) => boolean,
  r: () => number, put: (n: SpriteName, x: number, y: number, w: number) => void, items: Item[]) {
  const ok = (x: number, y: number) => open(Math.floor(x), Math.floor(y)) && !nearBase(x, y, 6);
  // evler: köyün göbeğinde (ex × ey kare yarıçaplı elips içinde)
  const ex = 2.4 * Math.sqrt(size), ey = 1.6 * Math.sqrt(size);
  const nh = Math.round(6 + 6 * size), HOUSES: SpriteName[] = ['tas_ev', 'tas_kulube', 'tas_kulube', 'kulube', 'atolye'];
  for (let i = 0; i < nh; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()), x = cx + Math.cos(a) * ex * d, y = cy + Math.sin(a) * ey * d; if (!ok(x, y)) continue;
    put(HOUSES[Math.floor(r() * HOUSES.length)], x * TS, (y + .6) * TS, 30 + r() * 10);
  }
  // tarlalar: köyün bittiği yerde, evlerin çevresinde halka gibi; ne evlerin ne birbirinin üstüne gelir. Sürülmüş toprak, taş duvar.
  type R = { x: number; y: number; w: number; h: number };
  const fields: R[] = [], village: R = { x: cx - ex - .6, y: cy - ey - 1, w: 2 * ex + 1.2, h: 2 * ey + 1.6 }; // evlerin kapladığı alan (+çatı payı)
  const hit = (a: R, b: R, m: number) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
  const nf = Math.round(3 + 3 * size);
  for (let tries = 0; tries < 60 && fields.length < nf; tries++) {
    const fw = 2.2 + r() * 1.8, fh = 1.4 + r() * 1, a = r() * Math.PI * 2;
    const fx = cx + Math.cos(a) * (ex + 1 + fw / 2 + r() * 1.2) - fw / 2, fy = cy + Math.sin(a) * (ey + 1 + fh / 2 + r() * .8) - fh / 2;
    const f: R = { x: fx, y: fy, w: fw, h: fh };
    if (hit(f, village, .2) || fields.some(g => hit(f, g, .35))) continue;
    let good = true; for (let y = Math.floor(fy); y <= fy + fh && good; y++) for (let x = Math.floor(fx); x <= fx + fw; x++) if (!ok(x, y)) { good = false; break; }
    if (!good) continue;
    fields.push(f);
    const X = fx * TS, Y = fy * TS, W = fw * TS, H = fh * TS, ripe = r() < .5;
    c.fillStyle = ripe ? 'rgba(196,170,96,.55)' : 'rgba(128,96,60,.45)'; c.fillRect(X, Y, W, H);
    c.strokeStyle = ripe ? 'rgba(160,130,60,.5)' : 'rgba(90,66,40,.45)'; c.lineWidth = 1.2;
    for (let yy = Y + 4; yy < Y + H - 2; yy += 5) { c.beginPath(); c.moveTo(X + 2, yy); c.lineTo(X + W - 2, yy); c.stroke(); } // karık
    stoneWall(c, X, Y, W, H, r);
  }
  const inFields = (x: number, y: number) => fields.some(f => x > f.x - .3 && x < f.x + f.w + .3 && y > f.y - .3 && y < f.y + f.h + .6);
  if (ok(cx + 1.4, cy + 1.2)) put('y_kuyu', (cx + 1.4) * TS, (cy + 1.8) * TS, 20);
  for (let i = 0; i < 3 + 3 * size; i++) { const x = cx + (r() - .5) * 6, y = cy + (r() - .5) * 4; if (ok(x, y) && !inFields(x, y)) put(r() < .6 ? 'y_servi' : 'y_servi2', x * TS, (y + .6) * TS, 13 + r() * 4); }
  for (let i = 0; i < 2 * size + 1; i++) { const x = cx + (r() - .5) * 5, y = cy + (r() - .5) * 3.5; if (ok(x, y) && !inFields(x, y)) put('saman', x * TS, (y + .6) * TS, 18 + r() * 4); }
}

/** Kuru taş duvar: tarlanın çevresinde küçük gri taşlar, bir yerinde geçit. */
function stoneWall(c: CanvasRenderingContext2D, X: number, Y: number, W: number, H: number, r: () => number) {
  const gap = r() * (W - 14);
  const stone = (x: number, y: number) => { c.fillStyle = r() < .5 ? '#9c9584' : '#8a8372'; c.beginPath(); c.ellipse(x, y, 2.4 + r(), 1.8 + r() * .6, 0, 0, 7); c.fill(); };
  for (let x = X; x <= X + W; x += 4) { if (x - X < gap || x - X > gap + 12) stone(x, Y); stone(x, Y + H); }
  for (let y = Y; y <= Y + H; y += 4) { stone(X, y); stone(X + W, y); }
}

