// Yumuşak arazi zemini: kare kare boyamak yerine kareler arasında geçişli, kıyısı eğri bir zemin üretir.
// Yöntem: her karenin “deniz mi” değeri ve kara rengi önce komşularıyla bulanıklaştırılır, sonra her piksel için
// en yakın dört kare merkezinden çift doğrusal (bilinear) ara değer alınır. Deniz değeri 0,5’i geçen piksel denizdir;
// böylece kıyı çizgisi kare kenarlarından geçer (yürünebilir kareler ile görünen kıyı neredeyse aynı kalır) ama
// basamaklar yuvarlanır. Hafif gürültü kıyıyı doğal kıvrımlı yapar ve karaya leke dokusu verir.
import { TS, T_FAR, T_HILL, T_LAKE, T_SAND, T_SEA, type MapData } from '../../sim';

type RGB = [number, number, number];
const COL: Record<number, RGB> = {
  0: [156, 164, 104],          // çayır
  [T_SAND]: [226, 212, 160],
  [T_HILL]: [128, 138, 84],
  [T_FAR]: [168, 166, 120],
  [T_LAKE]: [218, 212, 188],   // tuzla
};
const BEACH: RGB = [222, 206, 150], FOAM: RGB = [236, 244, 246];
const DEEP: RGB[] = [[74, 160, 186], [62, 142, 172], [52, 126, 158], [44, 113, 143], [38, 101, 131], [33, 91, 119], [29, 82, 108], [27, 76, 100]];

/** Deterministik değer gürültüsü (0..1), yumuşak ara değerli. */
function noise(seed: number) {
  const hsh = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hsh(x0, y0), b = hsh(x0 + 1, y0), c = hsh(x0, y0 + 1), d = hsh(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

const cache = new Map<string, HTMLCanvasElement>();
/** Zemini çizer (binalar, ağaçlar, yazılar hariç). Aynı harita için sonuç önbellekten gelir. */
export function groundCanvas(key: string, map: MapData): HTMLCanvasElement {
  const hit = cache.get(key); if (hit) return hit;
  const { w, h, t } = map, W = w * TS, H = h * TS, N = w * h;
  const at = (x: number, y: number) => t[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  // 1) kare alanları: deniz değeri (3×3 bulanık), deniz derinliği, kara rengi (yalnız kara komşulardan)
  const sea = new Float32Array(N), dep = new Float32Array(N), lr = new Float32Array(N), lg = new Float32Array(N), lb = new Float32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, k = 0, r = 0, g = 0, b = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const v = at(x + dx, y + dy), wt = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
      s += (v === T_SEA ? 1 : 0) * wt; k += wt;
      if (v !== T_SEA) { const C = COL[v] ?? COL[0]; r += C[0] * wt; g += C[1] * wt; b += C[2] * wt; n += wt; }
    }
    const i = y * w + x; sea[i] = s / k;
    if (n) { lr[i] = r / n; lg[i] = g / n; lb[i] = b / n; } else { lr[i] = BEACH[0]; lg[i] = BEACH[1]; lb[i] = BEACH[2]; }
    if (at(x, y) === T_SEA) { let d = 8; for (let q = 1; q < 8 && d === 8; q++) for (let a = -q; a <= q; a++) if (at(x + a, y - q) !== T_SEA || at(x + a, y + q) !== T_SEA || at(x - q, y + a) !== T_SEA || at(x + q, y + a) !== T_SEA) { d = q; break; } dep[i] = d; } else dep[i] = 0;
  }
  // 2) piksel geçişi
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, img = c.createImageData(W, H), px = img.data;
  const n1 = noise(11), n2 = noise(23), n3 = noise(37);
  for (let py = 0; py < H; py++) {
    const fy = py / TS - .5, y0 = Math.max(0, Math.min(h - 1, Math.floor(fy))), y1 = Math.min(h - 1, y0 + 1), ty = Math.max(0, Math.min(1, fy - Math.floor(fy)));
    for (let pxx = 0; pxx < W; pxx++) {
      const fx = pxx / TS - .5, x0 = Math.max(0, Math.min(w - 1, Math.floor(fx))), x1 = Math.min(w - 1, x0 + 1), tx = Math.max(0, Math.min(1, fx - Math.floor(fx)));
      const i00 = y0 * w + x0, i10 = y0 * w + x1, i01 = y1 * w + x0, i11 = y1 * w + x1;
      const bl = (A: Float32Array) => (A[i00] * (1 - tx) + A[i10] * tx) * (1 - ty) + (A[i01] * (1 - tx) + A[i11] * tx) * ty;
      const wob = (n1(pxx / 22, py / 22) - .5) * .16 + (n2(pxx / 7, py / 7) - .5) * .05; // kıyı kıvrımı
      const s = bl(sea) + wob;
      let r: number, g: number, b: number;
      if (s >= .5) { // deniz: derinliğe göre renk, kıyıda köpük, üstünde hafif dalga dokusu
        const d = Math.max(1, bl(dep)), di = Math.min(DEEP.length - 2, Math.floor(d - 1)), df = Math.min(1, d - 1 - di);
        r = DEEP[di][0] + (DEEP[di + 1][0] - DEEP[di][0]) * df; g = DEEP[di][1] + (DEEP[di + 1][1] - DEEP[di][1]) * df; b = DEEP[di][2] + (DEEP[di + 1][2] - DEEP[di][2]) * df;
        const ripple = (n3(pxx / 11, py / 5) - .5) * 9; r += ripple; g += ripple; b += ripple;
        const foam = s < .56 ? 1 - (s - .5) / .06 : 0, shallow = s < .7 ? (1 - (s - .5) / .2) * .35 : 0;
        r += (110 - r) * shallow * .3; g += (200 - g) * shallow * .3; b += (210 - b) * shallow * .3;
        r += (FOAM[0] - r) * foam * .85; g += (FOAM[1] - g) * foam * .85; b += (FOAM[2] - b) * foam * .85;
      } else { // kara: komşu renklerin geçişi, kıyıda kum şeridi, leke dokusu
        r = bl(lr); g = bl(lg); b = bl(lb);
        const beach = s > .36 ? (s - .36) / .14 : 0;
        r += (BEACH[0] - r) * beach; g += (BEACH[1] - g) * beach; b += (BEACH[2] - b) * beach;
        if (s > .47) { const wet = (s - .47) / .03; r -= 28 * wet; g -= 26 * wet; b -= 20 * wet; } // ıslak kum
        const blot = n1(pxx / 40 + 50, py / 40) * .6 + n2(pxx / 13, py / 13 + 30) * .4, sh = (blot - .5) * 34 * (1 - beach);
        r += sh; g += sh * 1.05; b += sh * .7;
      }
      const o = (py * W + pxx) * 4; px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  cache.set(key, cv); return cv;
}
