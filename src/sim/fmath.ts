// Belirlenimci matematik: her tarayıcıda bit bit aynı sonuç.
// IEEE 754 yalnızca + − × ÷ ve Math.sqrt için tam yuvarlama ister. Math.hypot, Math.sin, Math.cos ve ** ise
// motordan motora son basamakta farklı çıkabilir. Kilitli adım (lockstep) online oyunda bu fark iki makineyi
// yavaş yavaş ayırır. Bu yüzden src/sim içinde yalnızca bu dosyadaki fonksiyonlar kullanılır.

/** İki nokta arası uzaklık (Math.hypot yerine). */
export const dist = (dx: number, dy: number) => Math.sqrt(dx * dx + dy * dy);

const PI = 3.141592653589793, TAU = 6.283185307179586, HALF = 1.5707963267948966;

/** sin(x): [−π/2, π/2] aralığına indirgenmiş Taylor serisi (hata < 1e−11). Yalnızca temel işlemler kullanır. */
export function dsin(x: number) {
  x -= Math.round(x / TAU) * TAU;          // [−π, π]
  if (x > HALF) x = PI - x; else if (x < -HALF) x = -PI - x; // [−π/2, π/2]
  const x2 = x * x;
  return x * (1 + x2 * (-1 / 6 + x2 * (1 / 120 + x2 * (-1 / 5040 + x2 * (1 / 362880 + x2 * (-1 / 39916800 + x2 * (1 / 6227020800 + x2 * (-1 / 1307674368000))))))));
}
/** cos(x) = sin(x + π/2). */
export const dcos = (x: number) => dsin(x + HALF);
