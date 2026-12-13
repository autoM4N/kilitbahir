import type { MapData } from './types';
import type { FrontDef, Poly } from './fronts';

export const T_GRASS = 0, T_SAND = 1, T_SEA = 2, T_HILL = 3, T_FAR = 4, T_LAKE = 5;

export function inPoly(x: number, y: number, p: Poly): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Cephe tanımından kare haritası üretir. Aynı tanım her zaman aynı haritayı verir. */
export function buildMap(f: FrontDef): MapData {
  const { w, h } = f, t = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = x + .5, cy = y + .5;
    let v = T_SEA;
    if (inPoly(cx, cy, f.far)) v = T_FAR;
    else if (inPoly(cx, cy, f.land)) {
      v = T_GRASS;
      for (const [hx, hy, rx, ry] of f.hills) { const ex = (cx - hx) / rx, ey = (cy - hy) / ry; if (ex * ex + ey * ey < 1) v = T_HILL; }
      for (const l of f.lakes) if (inPoly(cx, cy, l)) v = T_LAKE;
    }
    t[y * w + x] = v;
  }
  // kıyı şeridi: denize komşu kara kareleri kum olur
  const sea = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x] === T_SEA;
  const out = t.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = t[y * w + x];
    if (v !== T_GRASS && v !== T_HILL) continue;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (sea(x + dx, y + dy)) { near = true; break; }
    if (near) out[y * w + x] = T_SAND;
  }
  return { w, h, t: out };
}
