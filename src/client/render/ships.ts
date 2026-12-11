// Kuşbakışı gemiler: atlastaki gemiler 3/4 açıdan çizildiği için haritada yamuk duruyordu.
// Burada tam üstten, kodla çizilir: sivri pruvalı gövde, güverte, taretler, köprü, bacalar, duman ve dümen suyu.

export type ShipKind = 'zirhli' | 'tarak' | 'nakliye';

/**
 * Gemiyi (x, y) merkezli, ang yönüne bakacak şekilde çizer (0: doğu, -π/2: kuzey).
 * len: boy (piksel). seed: duman ve sallantının her gemide farklı olması için.
 */
export function topShip(c: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, kind: ShipKind, now: number, seed = 0, moving = true) {
  const L = len, B = L * (kind === 'tarak' ? .24 : kind === 'nakliye' ? .2 : .18), roll = Math.sin(now / 900 + seed) * .02;
  // dümen suyu: pruvadan açılan V ve kıçta köpük (dünya ekseninde, gölgeden önce)
  c.save(); c.translate(x, y); c.rotate(ang + roll);
  if (moving) {
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(L * .45, 0); c.quadraticCurveTo(L * .15, B * .8, -L * .3, B * 1.1); c.moveTo(L * .45, 0); c.quadraticCurveTo(L * .15, -B * .8, -L * .3, -B * 1.1); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-L * .62, 0, L * .2, B * .45, 0, 0, 7); c.fill();
  }
  // gölge
  c.fillStyle = 'rgba(0,20,35,.3)'; hull(c, L, B, 3, 3); c.fill();
  // gövde ve güverte
  c.fillStyle = kind === 'nakliye' ? '#3a3530' : '#454b53'; hull(c, L, B); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = kind === 'zirhli' ? '#7c8088' : kind === 'tarak' ? '#8b7f6a' : '#8a7a62'; hull(c, L * .9, B * .72); c.fill();
  if (kind === 'zirhli') {
    // ön ve arka taret: namlular uçlara bakar
    for (const [tx, dir] of [[L * .26, 1], [-L * .3, -1]] as const) {
      c.strokeStyle = '#2b2e33'; c.lineWidth = Math.max(1.5, L * .022); c.beginPath(); c.moveTo(tx, -B * .12); c.lineTo(tx + dir * L * .17, -B * .12); c.moveTo(tx, B * .12); c.lineTo(tx + dir * L * .17, B * .12); c.stroke();
      c.fillStyle = '#5c6169'; c.beginPath(); c.arc(tx, 0, B * .36, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1; c.stroke();
    }
    // köprü ve üst yapı
    c.fillStyle = '#b8b4a8'; c.fillRect(L * .02, -B * .3, L * .14, B * .6);
    c.fillStyle = '#9a968b'; c.fillRect(-L * .2, -B * .24, L * .22, B * .48);
    funnel(c, -L * .04, B * .22); funnel(c, -L * .14, B * .22);
    // yan bataryalar
    c.fillStyle = '#5c6169'; for (const s of [-1, 1]) for (const px of [L * .1, -L * .12]) { c.beginPath(); c.arc(px, s * B * .38, B * .12, 0, 7); c.fill(); }
  } else if (kind === 'tarak') {
    c.fillStyle = '#c9c2b0'; c.fillRect(L * .05, -B * .3, L * .18, B * .6);
    funnel(c, -L * .08, B * .26);
    c.strokeStyle = '#3a3630'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-L * .45, 0); c.lineTo(-L * .25, 0); c.stroke(); // tarama vinci
  } else {
    c.fillStyle = '#c9c2b0'; c.fillRect(-L * .12, -B * .3, L * .2, B * .6); funnel(c, -L * .02, B * .24);
    c.fillStyle = '#6d5a42'; c.fillRect(L * .16, -B * .28, L * .16, B * .56); c.fillRect(-L * .4, -B * .28, L * .16, B * .56); // ambar kapakları
  }
  c.restore();
  // duman: rüzgârla geriye ve hafif yukarı sürüklenir (dünya ekseninde)
  const bx = x + Math.cos(ang) * -L * .08, by = y + Math.sin(ang) * -L * .08;
  for (let i = 0; i < 5; i++) {
    const k = ((now / 1400 + i / 5 + seed * .37) % 1), r = (B * .25 + k * B * .9);
    const sx = bx - Math.cos(ang) * k * L * .55 + k * 6, sy = by - Math.sin(ang) * k * L * .55 - k * 10;
    c.fillStyle = `rgba(90,90,92,${(1 - k) * .4})`; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill();
  }
}
/** Gövde yolu: kıç düz, pruva sivri. */
function hull(c: CanvasRenderingContext2D, L: number, B: number, ox = 0, oy = 0) {
  c.beginPath();
  c.moveTo(-L / 2 + ox, -B * .42 + oy);
  c.quadraticCurveTo(-L / 2 - B * .12 + ox, oy, -L / 2 + ox, B * .42 + oy);
  c.lineTo(L * .18 + ox, B / 2 + oy);
  c.quadraticCurveTo(L * .42 + ox, B * .42 + oy, L / 2 + ox, oy);
  c.quadraticCurveTo(L * .42 + ox, -B * .42 + oy, L * .18 + ox, -B / 2 + oy);
  c.closePath();
}
function funnel(c: CanvasRenderingContext2D, x: number, r: number) {
  c.fillStyle = '#2d2f33'; c.beginPath(); c.ellipse(x, 0, r * .8, r, 0, 0, 7); c.fill();
  c.fillStyle = '#111'; c.beginPath(); c.ellipse(x, 0, r * .45, r * .6, 0, 0, 7); c.fill();
}
