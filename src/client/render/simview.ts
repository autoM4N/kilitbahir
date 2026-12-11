// Çizim katmanının simülasyondan okuduğu her şey tek yerden geçer.
export * from '../../sim';
import { FRONTS, TS, type GameState, type Pt } from '../../sim';

/** Bir noktaya en yakın çıkarma koyunun deniz yönü (gemiyi oraya çizmek için). */
export function westOf(st: GameState, p: Pt): [number, number] {
  const F = FRONTS[st.front];
  let best = F.beaches[0], bd = 1e9;
  for (const b of F.beaches) { const d = Math.hypot((b.x0 + b.x1) / 2 * TS - p.x, (b.y0 + b.y1) / 2 * TS - p.y); if (d < bd) { bd = d; best = b; } }
  const [dx, dy] = best.dir, l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}
