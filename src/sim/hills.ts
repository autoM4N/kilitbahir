// Tepeler: zirvesinde bir süre yalnızca bir tarafın askeri durursa tepe o tarafın olur.
// Tepeyi tutan tarafın tepedeki atıcıları daha uzağa ve daha isabetli atar (units.ts power); bizim tuttuğumuz tepe sisi daha geniş açar (fog.ts).
import { CFG, TS } from './config';
import { FRONTS } from './fronts';
import { logM } from './world';
import type { GameState, Side } from './types';

/** (x, y) piksel noktası hangi tepenin içinde (inner: elipsin bu oranı; zirve için küçük). Yoksa −1. */
export function hillAt(st: GameState, x: number, y: number, inner = 1): number {
  const H = FRONTS[st.front].hills;
  for (let i = 0; i < H.length; i++) {
    const [cx, cy, rx, ry] = H[i], dx = (x / TS - cx) / (rx * inner), dy = (y / TS - cy) / (ry * inner);
    if (dx * dx + dy * dy <= 1) return i;
  }
  return -1;
}
/** Bu taraf, (x, y)'nin bulunduğu tepeyi tutuyor mu? */
export function holdsHill(st: GameState, side: Side, x: number, y: number) {
  const i = hillAt(st, x, y); return i >= 0 && st.hills?.[i]?.own === side;
}
/** Tepenin adı: merkezine yakın bir kara etiketi varsa o (Conkbayırı, Alçıtepe…), yoksa boş. */
export function hillName(st: GameState, i: number): string {
  const F = FRONTS[st.front], [cx, cy] = F.hills[i];
  let best = '', bd = 36; // en çok 6 kare
  for (const L of F.labels) { if (L.sea) continue; const d = (L.x - cx) ** 2 + (L.y - cy) ** 2; if (d < bd) { bd = d; best = L.t; } }
  return best;
}

/** Her 10 tickte: zirvede tek taraf varsa ele geçirme ilerler; iki taraf da varsa (çekişme) ya da kimse yoksa durur. */
export function tickHills(st: GameState) {
  if (st.t % 10) return;
  const F = FRONTS[st.front]; if (F.naval || !F.hills.length) return;
  st.hills ??= F.hills.map(() => ({ own: -1 as const, by: -1 as const, prog: 0 }));
  const n0 = F.hills.map(() => 0), n1 = F.hills.map(() => 0);
  for (const u of st.units) {
    if (u.k === 'isci' || u.k === 'kagni' || u.hp <= 0) continue;
    const i = hillAt(st, u.x, u.y, CFG.HILL_TOP); if (i < 0) continue;
    if (u.side) n1[i]++; else n0[i]++;
  }
  st.hills.forEach((H, i) => {
    const side = n0[i] && !n1[i] ? 0 : n1[i] && !n0[i] ? 1 : -1;
    if (side < 0 || H.own === side) { if (H.own === side) { H.prog = 0; H.by = -1; } return; }
    if (H.by !== side) { H.by = side; H.prog = 0; }
    if ((H.prog += 10) < CFG.HILL_CAP) return;
    H.own = side; H.by = -1; H.prog = 0;
    const [cx, cy] = F.hills[i]; st.fx.push({ t: 'hill', bx: cx * TS, by: cy * TS, side: side as Side });
    if (st.mode) return; // PvP: telgraf yok, bayrak yeter
    const y = hillName(st, i);
    if (side === 0) logM(st, y ? 'tepeAldik' : 'tepeAldikA', { y }, 'good');
    else logM(st, y ? 'tepeKaybettik' : 'tepeKaybettikA', { y }, 'bad');
  });
}
