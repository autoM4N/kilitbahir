import { dist } from './fmath';
import { TS } from './config';
import { passable, type Rect } from './world';
import type { GameState, Pt, Unit } from './types';

/** A*: dünya noktasından hedef kare dikdörtgenine (dahil) yol. Bulamazsa en yakın noktaya gider. */
export function findPath(st: GameState, sx: number, sy: number, gx0: number, gy0: number, gx1: number, gy1: number): Pt[] {
  const { w, h } = st.map, B = st.block, N = w * h;
  const s = Math.min(h - 1, Math.max(0, Math.floor(sy / TS))) * w + Math.min(w - 1, Math.max(0, Math.floor(sx / TS)));
  const inG = (i: number) => { const x = i % w, y = (i / w) | 0; return x >= gx0 && x <= gx1 && y >= gy0 && y <= gy1 && (!B[i] || i === s); };
  if (inG(s)) return [];
  const cx = (gx0 + gx1) / 2, cy = (gy0 + gy1) / 2;
  const hh = (i: number) => { const dx = Math.abs(i % w - cx), dy = Math.abs(((i / w) | 0) - cy); return Math.max(dx, dy) + .41 * Math.min(dx, dy); };
  const g = new Float32Array(N).fill(1e9), f = new Float32Array(N), came = new Int32Array(N).fill(-1), cl = new Uint8Array(N), heap: number[] = [];
  const push = (i: number) => { heap.push(i); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (f[heap[p]] <= f[heap[c]]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => {
    const r = heap[0], l = heap.pop()!;
    if (heap.length) { heap[0] = l; let c = 0; for (;;) { const a = 2 * c + 1, b = a + 1; let m = c; if (a < heap.length && f[heap[a]] < f[heap[m]]) m = a; if (b < heap.length && f[heap[b]] < f[heap[m]]) m = b; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } }
    return r;
  };
  g[s] = 0; f[s] = hh(s); push(s);
  let best = s, bh = hh(s), found = -1, n = 0;
  while (heap.length && n++ < 6000) {
    const i = pop(); if (cl[i]) continue; cl[i] = 1;
    if (inG(i)) { found = i; break; }
    const hv = hh(i); if (hv < bh) { bh = hv; best = i; }
    const x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx; if (cl[j] || (B[j] && !inG(j))) continue;
      if (dx && dy && (B[y * w + x + dx] || B[(y + dy) * w + x])) continue;
      const ng = g[i] + (dx && dy ? 1.414 : 1);
      if (ng < g[j]) { g[j] = ng; f[j] = ng + hh(j); came[j] = i; push(j); }
    }
  }
  let e = found >= 0 ? found : best; const out: Pt[] = [];
  while (e !== s && e >= 0) { out.push({ x: (e % w + .5) * TS, y: (((e / w) | 0) + .5) * TS }); e = came[e]; }
  return out.reverse();
}
export function pathToPoint(st: GameState, u: Unit, x: number, y: number) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  if (passable(st, x, y)) { u.path = findPath(st, u.x, u.y, tx, ty, tx, ty); if (u.path.length) u.path[u.path.length - 1] = { x, y }; else u.path = [{ x, y }]; }
  else u.path = findPath(st, u.x, u.y, tx - 1, ty - 1, tx + 1, ty + 1);
}
export function pathToRect(st: GameState, u: Unit, tx: number, ty: number, w: number, h: number, inside = false) {
  u.path = inside ? findPath(st, u.x, u.y, tx, ty, tx + w - 1, ty + h - 1) : findPath(st, u.x, u.y, tx - 1, ty - 1, tx + w, ty + h);
}
/** Engellere takılırsa eksen boyunca kayar. Engelin içinde kalmış birim serbestçe çıkabilir. */
export function moveToward(st: GameState, u: Unit, x: number, y: number, spd: number) {
  const dx = x - u.x, dy = y - u.y, d = dist(dx, dy); if (d < .01) return 0;
  u.mv++;
  const s = Math.min(spd, d), nx = u.x + dx / d * s, ny = u.y + dy / d * s;
  if (Math.abs(dx) > .3) u.face = dx > 0 ? 1 : -1;
  if (passable(st, nx, ny) || !passable(st, u.x, u.y)) { u.x = nx; u.y = ny; return s; }
  if (passable(st, nx, u.y)) { u.x = nx; return s; }
  if (passable(st, u.x, ny)) { u.y = ny; return s; }
  return 0;
}
export function follow(st: GameState, u: Unit, spd: number) {
  if (!u.path.length) return false;
  const p = u.path[0]; moveToward(st, u, p.x, p.y, spd);
  if (dist(p.x - u.x, p.y - u.y) < 3) u.path.shift();
  return true;
}
/** Yolu takip et; yol yoksa yeniden ara; hâlâ yoksa hedefe düz yürü. */
export function approach(st: GameState, u: Unit, R: Rect, spd: number, repath: () => void) {
  if (follow(st, u, spd)) return;
  if (u.re <= 0) { repath(); u.re = 12; if (u.path.length) return; } else u.re--;
  moveToward(st, u, Math.max(R.x0 + 2, Math.min(u.x, R.x1 - 2)), Math.max(R.y0 + 2, Math.min(u.y, R.y1 - 2)), spd);
}
