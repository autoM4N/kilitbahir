// 1915 keşif çift kanatlısı, yukarıdan (harita görünümüne uygun). Burun +x yönünde çizilir; ang ile döndürülür.
// İtilaf: İngiliz B.E.2c benzeri, keten rengi kanat, RFC halkası (mavi-beyaz-kırmızı).
// Bizim (tr): Alman yapımı Osmanlı keşif uçağı benzeri, koyu keten, siyah kare işaret.

/** s: ölçek (1 ≈ 52 px kanat açıklığı). ang: uçuş yönü (radyan). bank: dönüşte yatma (-1…1, alt kanadı kaydırır). */
export function drawPlane(c: CanvasRenderingContext2D, x: number, y: number, s: number, tr = false, ang = 0, bank = 0) {
  const linen = tr ? '#b8ad84' : '#d6cba4', rib = tr ? 'rgba(80,70,50,.28)' : 'rgba(110,95,60,.25)', under = tr ? '#8f8564' : '#ada27c';
  const body = tr ? '#a89c72' : '#cdbf96';
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  const off = 5 + bank * 2; // alt kanat: üst kanadın altından hafif kaymış görünür (eğik bakış)
  // alt kanat
  c.fillStyle = under; rr(c, -9.5, -24 + off, 10, 48, 2); c.fill(); // kademeli: alt kanat üsttekinin gerisinde
  c.fillStyle = 'rgba(50,40,25,.55)'; for (const sy of [-20, -9, 9, 20]) { c.fillRect(-7.5, sy + off * .5 - .5, 4, 1); } // kanat dikmeleri (eğik bakışta görünür)
  // kuyruk takımı (yatay stabilize ve dikey dümen)
  c.fillStyle = under; c.beginPath(); c.moveTo(-21, -9); c.lineTo(-25, -9); c.quadraticCurveTo(-29, 0, -25, 9); c.lineTo(-21, 9); c.closePath(); c.fill();
  c.fillStyle = linen; c.beginPath(); c.moveTo(-20, -8); c.lineTo(-24, -8); c.quadraticCurveTo(-27.5, 0, -24, 8); c.lineTo(-20, 8); c.closePath(); c.fill();
  // gövde: buruna doğru genişleyen keten kutu
  c.fillStyle = body; c.beginPath(); c.moveTo(15, -4.2); c.lineTo(-24, -1.4); c.lineTo(-24, 1.4); c.lineTo(15, 4.2); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(60,50,30,.35)'; c.lineWidth = .6; c.stroke();
  if (!tr) { // İngiliz dümeni: mavi-beyaz-kırmızı şerit (yukarıdan ince çizgi gibi)
    c.fillStyle = '#1f3a93'; c.fillRect(-28, -.9, 1.4, 1.8); c.fillStyle = '#fff'; c.fillRect(-26.6, -.9, 1.4, 1.8); c.fillStyle = '#c8102e'; c.fillRect(-25.2, -.9, 1.4, 1.8);
  } else { c.fillStyle = '#222'; c.fillRect(-27.5, -.9, 2.6, 1.8); }
  // üst kanat: yuvarlak uçlu, kaburgalı
  c.fillStyle = linen; rr(c, -6, -27, 12, 54, 3); c.fill();
  c.strokeStyle = rib; c.lineWidth = .5; c.beginPath();
  for (let i = -24; i <= 24; i += 4) { c.moveTo(-5.5, i); c.lineTo(5.5, i); }
  c.stroke();
  c.strokeStyle = 'rgba(60,50,30,.45)'; c.lineWidth = .7; c.beginPath(); c.moveTo(-6, -27); c.lineTo(-6, 27); c.stroke(); // firar kenarı
  c.strokeStyle = 'rgba(60,50,30,.3)'; c.beginPath(); c.moveTo(-3, -26); c.lineTo(-3, -15); c.moveTo(-3, 15); c.lineTo(-3, 26); c.stroke(); // kanatçıklar
  // kanat işaretleri
  for (const sy of [-18, 18]) {
    if (tr) { c.fillStyle = '#fff'; c.fillRect(-4, sy - 4, 8, 8); c.fillStyle = '#111'; c.fillRect(-3, sy - 3, 6, 6); }
    else { ring(c, 0, sy, 4.2, '#1f3a93'); ring(c, 0, sy, 2.8, '#fff'); ring(c, 0, sy, 1.4, '#c8102e'); }
  }
  // kokpitler (gözcü önde, pilot arkada) ve motor kaputu
  c.fillStyle = '#3a2e20'; c.beginPath(); c.ellipse(9, 0, 2.2, 1.8, 0, 0, 7); c.fill();
  c.beginPath(); c.ellipse(-10, 0, 2.2, 1.6, 0, 0, 7); c.fill();
  c.fillStyle = '#d9c9a6'; c.beginPath(); c.arc(9, 0, 1, 0, 7); c.arc(-10, 0, 1, 0, 7); c.fill(); // başlıklar
  c.fillStyle = '#6d6d68'; rr(c, 14, -3.6, 4.5, 7.2, 1.5); c.fill();
  c.fillStyle = '#4b4b47'; c.fillRect(16, -4.4, 1, 1.6); c.fillRect(16, 2.8, 1, 1.6); // egzoz
  // pervane: dönerken bulanık disk
  const ph = (typeof performance !== 'undefined' ? performance.now() : 0) / 25;
  c.fillStyle = 'rgba(40,36,30,.22)'; c.beginPath(); c.ellipse(19.5, 0, 1.2, 9, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(50,40,28,.75)'; c.lineWidth = 1.3; c.beginPath(); const py = Math.sin(ph) * 9; c.moveTo(19.5, -py); c.lineTo(19.5, py); c.stroke();
  c.restore();
}
function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function ring(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

/** Yerdeki gölge: uçağın silueti, yükseklikle kayar ve yumuşar. */
export function planeShadow(c: CanvasRenderingContext2D, x: number, y: number, s: number, ang = 0) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s); c.fillStyle = 'rgba(0,0,0,.16)';
  c.beginPath(); c.roundRect(-6, -27, 12, 54, 3); c.fill();
  c.beginPath(); c.moveTo(15, -3); c.lineTo(-24, -1); c.lineTo(-24, 1); c.lineTo(15, 3); c.fill();
  c.fillRect(-25, -8, 5, 16);
  c.restore();
}
