// docs/sounds altındaki ham kayıtlardan oyunun kullandığı kısa ses dosyalarını üretir: src/client/assets/sfx/
// Kırpar, mono'ya indirir, örnekleme hızını yarıya düşürür (48k → 24k, 44.1k → 22.05k), tepe düzeyini eşitler, sonunu yumuşatır.
// ffmpeg gerekmez: yalnızca PCM WAV okur/yazar. OGG dosyaları olduğu gibi kopyalanır.
// Çalıştır: node tools/sesleri_hazirla.mjs
// Lisanslar ve atıflar: docs/SES-KAYNAKLARI.md. Oyun kişisel ve ticari değil: CC0, CC BY ve CC BY-NC kayıtlar atıfla kullanılır.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'docs/sounds'), OUT = join(ROOT, 'src/client/assets/sfx');

/** ad: oyundaki ses adı (Sfx). from/to: kaynakta saniye. fade: sondaki yumuşatma (sn). peak: hedef tepe (0-1). */
const CUTS = [
  { ad: 'rifle', file: '802675__walkingwithmicrophones__mauser-98k-shooting.wav', from: .03, to: 1.15, fade: .35, peak: .89 }, // Osmanlı: Mauser (CC0)
  { ad: 'erifle', file: '450853__kyles__gun-lee-enfield-303-rifle-clean-shot.wav', from: 0, to: .95, fade: .35, peak: .89 },   // İngiliz: Lee Enfield (CC0)
  { ad: 'cannon', file: '345844__aegersum__cannon-artillery-distant-gunshots.wav', from: .40, to: 2.3, fade: .8, peak: .89 },  // topçu bataryası (CC-BY 3.0)
  { ad: 'boom', file: '345844__aegersum__cannon-artillery-distant-gunshots.wav', from: 3.14, to: 5.8, fade: 1.0, peak: .89 },  // donanma mermisi (CC-BY 3.0)
  // ahşap çekiç: beş vuruştan dördü ayrı varyasyon (CC BY-NC 4.0)
  { ad: 'hammer', file: '106481__robinhood76__02052-wooden-hammering.wav', from: .18, to: .43, fade: .12, peak: .8 },
  { ad: 'hammer_2', file: '106481__robinhood76__02052-wooden-hammering.wav', from: .43, to: .72, fade: .12, peak: .8 },
  { ad: 'hammer_3', file: '106481__robinhood76__02052-wooden-hammering.wav', from: .73, to: 1.07, fade: .12, peak: .8 },
  { ad: 'hammer_4', file: '106481__robinhood76__02052-wooden-hammering.wav', from: 1.08, to: 1.33, fade: .12, peak: .8 },
  { ad: 'bugle', file: '329349__cafeface__a7p2-trumpet.wav', from: .42, to: 3.3, fade: .15, peak: .85 },                    // borazan (CC BY-NC 3.0)
  { ad: 'horn', file: '371535__robinhood76__06934-distant-ship-horn.wav', from: 0, to: 4.7, fade: 1.2, peak: .85 },            // gemi düdüğü (CC BY-NC 4.0)
  { ad: 'chop', file: '386223__ldezem__wood-chopping-1.wav', from: 0, to: 1.0, fade: .4, peak: .85, halves: 2 },             // balta (CC0); 96 kHz → 24 kHz
  { ad: 'war', file: '232643__mensageirocs__environment-war-3.wav', from: 0, to: 5.6, fade: .6, peak: .85, keepRate: true },  // uzak çatışma dokusu (CC BY-NC 3.0); zaten 22 kHz
];
/** MP3 (sabit bit hızı) çerçeve sınırından kesilir; çözmeden. Yağmur döngüsü (CC BY-NC 4.0). */
const MP3 = [
  { ad: 'rain', file: '885122__benson_arizona__20261124_1553_rain.mp3', from: 20, to: 30 },
  // balta vuruşları (CC BY 3.0, Cheney777): MP3 çerçeve yan bilgisindeki global_gain sıçramalarından bulundu; vuruştan 3 çerçeve önce başlar
  { ad: 'chop_2', file: '544089__cheney777__axe-on-wood.mp3', from: 1.152, to: 1.944 }, // 1.22. sn vuruş
  { ad: 'chop_3', file: '544089__cheney777__axe-on-wood.mp3', from: 2.496, to: 3.288 }, // 2.57. sn vuruş
  { ad: 'chop_4', file: '544089__cheney777__axe-on-wood.mp3', from: 3.816, to: 4.608 }, // 3.89. sn vuruş
  { ad: 'chop_5', file: '544089__cheney777__axe-on-wood.mp3', from: 5.184, to: 5.976 }, // 5.26. sn vuruş
  { ad: 'chop_6', file: '544089__cheney777__axe-on-wood.mp3', from: 9.552, to: 10.344 }, // 9.62. sn vuruş
];
const COPY = [{ ad: 'mg', file: '212602__pgi__machine-gun-001-loop.ogg' }]; // makineli tüfek (CC0)

function readWav(path) {
  const b = readFileSync(path); let p = 12, fmt, off = 0, len = 0;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { code: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') { off = p + 8; len = Math.min(sz, b.length - off); } // bazı dosyalarda başlık, eldeki veriden uzun yazıyor
    p += 8 + sz + (sz & 1);
  }
  if (!fmt || fmt.code !== 1 || ![16, 24].includes(fmt.bits)) throw new Error(`${path}: yalnızca 16/24 bit PCM WAV okunur`);
  const bps = fmt.bits / 8, n = Math.floor(len / (bps * fmt.ch)), x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < fmt.ch; c++) { const o = off + (i * fmt.ch + c) * bps; s += bps === 2 ? b.readInt16LE(o) / 32768 : b.readIntLE(o, 3) / 8388608; }
    x[i] = s / fmt.ch; // mono
  }
  return { x, sr: fmt.sr };
}
function writeWav(path, x, sr) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  writeFileSync(path, b);
}

mkdirSync(OUT, { recursive: true });
for (const c of CUTS) {
  const { x, sr } = readWav(join(SRC, c.file));
  let y = x.slice(Math.round(c.from * sr), Math.round(c.to * sr));
  // yarı hıza indir (halves kez, varsayılan 1): önce [¼ ½ ¼] alçak geçiren süzgeç (örtüşmeyi azaltır), sonra her iki örnekten biri
  const halves = c.keepRate ? 0 : (c.halves ?? 1);
  for (let k = 0; k < halves; k++) {
    const h = new Float32Array(Math.floor(y.length / 2));
    for (let i = 0; i < h.length; i++) { const j = i * 2; h[i] = .25 * (y[j - 1] ?? y[j]) + .5 * y[j] + .25 * (y[j + 1] ?? y[j]); }
    y = h;
  }
  const osr = sr / 2 ** halves;
  // başta 2 ms açılış, sonda yumuşak kapanış (tıkırtı olmasın)
  const fi = Math.round(.002 * osr), fo = Math.min(y.length, Math.round(c.fade * osr));
  for (let i = 0; i < fi; i++) y[i] *= i / fi;
  for (let i = 0; i < fo; i++) y[y.length - 1 - i] *= (i / fo) ** 1.5;
  let peak = 0; for (const v of y) peak = Math.max(peak, Math.abs(v));
  const k = c.peak / (peak || 1); for (let i = 0; i < y.length; i++) y[i] *= k;
  writeWav(join(OUT, `${c.ad}.wav`), y, osr);
  console.log(`${c.ad}.wav  ${(y.length / osr).toFixed(2)} sn  ${osr} Hz  ${Math.round((44 + y.length * 2) / 1024)} KB`);
}
function cutMp3(path, from, to) {
  const b = readFileSync(path); let p = 0;
  if (b.toString('ascii', 0, 3) === 'ID3') p = 10 + (((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127));
  const BR = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], SR = [44100, 48000, 32000], parts = []; let t = 0;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff || (b[p + 1] & 0xe0) !== 0xe0) { p++; continue; }
    if (((b[p + 1] >> 3) & 3) !== 3 || ((b[p + 1] >> 1) & 3) !== 1) throw new Error('yalnızca MPEG-1 Layer III');
    const br = BR[b[p + 2] >> 4], sr = SR[(b[p + 2] >> 2) & 3], pad = (b[p + 2] >> 1) & 1, len = Math.floor(144 * br * 1000 / sr) + pad;
    if (!br || !sr) { p++; continue; }
    if (t >= from && t < to) parts.push(b.subarray(p, p + len));
    t += 1152 / sr; p += len; if (t >= to) break;
  }
  return Buffer.concat(parts);
}
for (const c of MP3) { const out = cutMp3(join(SRC, c.file), c.from, c.to); writeFileSync(join(OUT, `${c.ad}.mp3`), out); console.log(`${c.ad}.mp3  ${(c.to - c.from).toFixed(2)} sn  ${Math.round(out.length / 1024)} KB (çerçeve kesimi)`); }
for (const c of COPY) { const ext = c.file.split('.').pop(); copyFileSync(join(SRC, c.file), join(OUT, `${c.ad}.${ext}`)); console.log(`${c.ad}.${ext}  (kopya)`); }
