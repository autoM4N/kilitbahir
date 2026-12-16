import { FRONTS, TS, T_FAR, T_HILL, T_LAKE, T_SAND, T_SEA, type GameState } from '../../sim';
import { groundCanvas } from './ground';
import { sprites, type SpriteName } from './sprites';
import { place } from '../names';
import { decorate } from './decor';

/** Tuvalde yazı yönü metnin kendi yazısına göre: Latin özel adlar (Zığındere (Y)) sağdan sola sayfada da ters dönmesin. */
const dirOf = (s: string): CanvasDirection => (/[\u0590-\u08FF]/.test(s) ? 'rtl' : 'ltr');

/**
 * Karşı kıyı (Anadolu yakası, girilemez): atlastaki evlerle küçük köyler, ağaçlar, saman ve seyrek gözetleme kulesi.
 * Deterministik: her cephe her açılışta aynı görünür. Arkadakiler önce çizilsin diye y’ye göre sıralanır.
 */
function farVillages(c: CanvasRenderingContext2D, w: number, h: number, at: (x: number, y: number) => number) {
  let q = 4242; const rr = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  // karşı kıyı çoğu cephede harita kenarında 2–3 karelik bir şerit: yatayda harita dışı sayılmaz, sadece denize taşmasın
  const far = (x: number, y: number) => x >= w ? at(w - 1, y) === T_FAR : x < 0 ? at(0, y) === T_FAR : at(x, y) === T_FAR;
  const inner = (x: number, y: number) => far(x, y) && far(x - 1, y) && far(x + 1, y) && far(x, y - 1) && far(x, y + 1);
  const HOUSES = ['ev_bayrak', 'tas_kulube', 'kulube', 'atolye', 'tas_kulube', 'kulube'] as const;
  const items: { n: SpriteName; x: number; y: number; w: number; f: boolean }[] = [];
  const taken = new Set<number>();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w; x++) {
    if (!inner(x, y) || rr() > .16) continue;
    // köy merkezi: yakında başka köy yoksa 2–4 ev, çevresinde ağaç ve saman
    let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (taken.has((y + dy) * w + x + dx)) { near = true; break; }
    if (near) continue; taken.add(y * w + x);
    const n = 3 + Math.floor(rr() * 3);
    for (let i = 0; i < n; i++) {
      const hx = Math.min(w - .7, x + (rr() - .5) * 2.6), hy = y + (rr() - .5) * 2.2; if (!inner(Math.floor(hx), Math.floor(hy))) continue;
      items.push({ n: HOUSES[Math.floor(rr() * HOUSES.length)], x: hx * TS, y: (hy + .6) * TS, w: 30 + rr() * 10, f: rr() < .5 });
    }
    for (let i = 0; i < 4; i++) {
      const tx = Math.min(w - .5, x + (rr() - .5) * 4.4), ty = y + (rr() - .5) * 3.6; if (!inner(Math.floor(tx), Math.floor(ty))) continue;
      const k = rr(); items.push({ n: k < .4 ? 'agac_sari' : k < .6 ? 'y_servi' : k < .8 ? 'y_mese2' : 'saman', x: tx * TS, y: (ty + .6) * TS, w: k < .4 ? 26 + rr() * 8 : k < .6 ? 13 + rr() * 3 : k < .8 ? 28 + rr() * 6 : 20, f: rr() < .5 }); // köy ağaçları: zeytin, servi, meşe
    }
    if (rr() < .25) items.push({ n: 'kule', x: Math.min(w - .5, x + 1.6) * TS, y: (y + .4) * TS, w: 18, f: false });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) sprites.draw(c, it.n, it.x, it.y, it.w, it.f);
}

/** Statik araziyi bir kez çizer: harita + mini harita. */
export function renderTerrain(st: GameState) {
  const { w, h, t } = st.map, F = FRONTS[st.front];
  const big = document.createElement('canvas'); big.width = w * TS; big.height = h * TS;
  const mini = document.createElement('canvas'); mini.width = w * 3; mini.height = h * 3;
  const c = big.getContext('2d')!, m = mini.getContext('2d')!;
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? t[y * w + x] : T_SEA);
  const landish = (v: number) => v !== T_SEA;
  // zemin: kıyısı yumuşak, geçişli (bkz. ground.ts); mini harita da ondan küçültülür
  c.drawImage(groundCanvas(st.front, st.map), 0, 0);
  m.imageSmoothingQuality = 'high'; m.drawImage(big, 0, 0, w * 3, h * 3);
  // doku: çalı lekeleri, tuzla çatlakları, karşı kıyıda köy ve tarlalar
  for (let i = 0; i < 2400; i++) {
    const x = r() * w * TS, y = r() * h * TS, v = at(Math.floor(x / TS), Math.floor(y / TS));
    if (v === T_SEA) continue;
    c.fillStyle = v === T_SAND ? 'rgba(150,130,80,.25)' : v === T_LAKE ? 'rgba(160,150,120,.35)' : v === T_FAR ? 'rgba(90,95,55,.25)' : 'rgba(70,85,40,.28)';
    c.beginPath(); c.arc(x, y, 1 + r() * 2.2, 0, 7); c.fill();
  }
  if (!sprites.ready) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === T_FAR && r() < .05) {
    c.fillStyle = '#d8ccb0'; c.fillRect(x * TS + 8, y * TS + 10, 10, 8); c.fillStyle = '#9a5a3a'; c.fillRect(x * TS + 7, y * TS + 7, 12, 4);
  }
  if (sprites.ready) farVillages(c, w, h, at);
  // atlas hazırsa: tepelere kaya, çayıra çalı, kıyıya taş yığını serp (başlangıçta dolu kareler hariç)
  if (sprites.ready) {
    const busy = new Set<number>();
    for (const n of st.nodes) for (let y = n.ty - 1; y <= n.ty + n.h; y++) for (let x = n.tx - 1; x <= n.tx + n.w; x++) busy.add(y * w + x);
    for (const b of st.blds) for (let y = b.ty - 1; y <= b.ty + 4; y++) for (let x = b.tx - 1; x <= b.tx + 4; x++) busy.add(y * w + x);
    for (const b of F.beaches) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) busy.add(y * w + x);
    decorate(c, st, at, busy); // köyler, dereler, maki, kıyı kraterleri
    let q = 91; const rr = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = at(x, y), roll = rr(), px = (x + .2 + rr() * .6) * TS, py = (y + .5 + rr() * .4) * TS;
      if (busy.has(y * w + x)) continue;
      if (v === T_HILL && roll < .2) { const k = (['y_kaya', 'y_kaya2', 'y_kaya3', 'kaya', 'y_cali', 'y_cali5'] as const)[Math.floor(rr() * 6)]; sprites.draw(c, k, px, py, (k === 'y_kaya' || k === 'y_kaya3' ? 34 : 22) + rr() * 12); }
      else if ((v === 0) && roll < .03) { const k = (['y_cali', 'y_cali2', 'y_cali3', 'y_cali4', 'y_cicek', 'y_cicek2', 'kayacik'] as const)[Math.floor(rr() * 7)]; sprites.draw(c, k, px, py, (k.startsWith('y_cicek') ? 14 : 18) + rr() * 8); }
      else if (v === T_SAND && roll < .03) sprites.draw(c, 'tas_yigin', px, py, 22);
    }
  }
  c.strokeStyle = 'rgba(80,75,40,.25)'; c.lineWidth = 1.5;
  for (const [cx, cy, rx, ry] of F.hills) for (let k = 1; k <= 4; k++) { c.beginPath(); c.ellipse(cx * TS, cy * TS, rx * TS * k / 4, ry * TS * k / 4, 0, 0, 7); c.stroke(); }
  // çıkarma koyları: kesikli işaret
  c.setLineDash([6, 6]); c.strokeStyle = 'rgba(200,16,46,.35)'; c.lineWidth = 2;
  for (const b of F.beaches) c.strokeRect(b.x0 * TS, b.y0 * TS, (b.x1 - b.x0 + 1) * TS, (b.y1 - b.y0 + 1) * TS);
  c.setLineDash([]);
  for (const L of F.labels) {
    c.font = `italic 600 ${L.sz ?? 17}px Oswald, sans-serif`; c.textAlign = 'center';
    c.fillStyle = L.sea ? 'rgba(230,242,248,.78)' : 'rgba(45,40,20,.58)'; { const t = place(L.t); c.direction = dirOf(t); c.fillText(t, L.x * TS, L.y * TS); }
  }
  for (const b of F.beaches) {
    c.font = '600 13px "Source Sans 3", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(150,20,35,.75)';
    { const t = place(b.name); c.direction = dirOf(t); c.fillText(t, (b.x0 + b.x1 + 1) / 2 * TS, (b.y0 - .25) * TS); }
  }
  return { big, mini };
}
