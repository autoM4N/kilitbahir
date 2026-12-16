import type { HeroId, Nation, Side, Unit, UnitKind } from '../../sim';
import { sprites } from './sprites';

/**
 * Animasyon bilgisi: çizim tarafı her kare için hesaplar (simülasyona girmez).
 * - phase: yürüme döngüsü (radyan, katedilen mesafeyle ilerler)
 * - actAge: son eylemden (ateş, balta, çekiç) bu yana geçen ms
 */
export interface AnimInfo { moving: boolean; phase: number; now: number; actAge: number; working: boolean }
export type AnimName = 'idle' | 'walk' | 'fire' | 'gather' | 'build' | 'carry';

/** Birim görünümü. Prosedürel çizim ya da sprite sheet ile değiştirilebilir. */
export interface UnitSkin {
  draw(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo): void;
  drawCorpse(c: CanvasRenderingContext2D, x: number, y: number, k: UnitKind, side: 0 | 1, age: number, own?: number): void;
}

export function animName(u: Unit, a: AnimInfo): AnimName {
  if (u.k === 'isci') { if (a.working) return u.s === 'build' || u.s === 'repair' ? 'build' : 'gather'; if (u.carry && a.moving) return 'carry'; }
  if (a.actAge < 260 && u.act === 'fire') return 'fire';
  if (u.s === 'attack' && !a.moving) return 'fire';
  return a.moving ? 'walk' : 'idle';
}

type Hat = 'kabalak' | 'fez' | 'brodie' | 'slouch' | 'kalpak' | 'kepi';
interface Look { coat: string; legs: string; skin: string; hat: Hat; hatCol: string; band?: string }
const LOOK: Record<UnitKind, Look> = {
  piyade: { coat: '#7d7449', legs: '#5d5838', skin: '#d6b089', hat: 'kabalak', hatCol: '#8b8053' },
  mg: { coat: '#736a42', legs: '#57522f', skin: '#d6b089', hat: 'kabalak', hatCol: '#80764a' },
  isci: { coat: '#9a7a52', legs: '#4c463a', skin: '#d9b48c', hat: 'fez', hatCol: '#a3242a' },
  nusret: { coat: '#3a3f46', legs: '#2a2e33', skin: '#d6b089', hat: 'fez', hatCol: '#a3242a' }, // gemi; yalnızca yedek
  kagni: { coat: '#7a3b2e', legs: '#4c3a2a', skin: '#d9b48c', hat: 'fez', hatCol: '#e8dcc0' }, // kağnı sprite ile çizilir; bu yalnızca yedek
  sipahi: { coat: '#6a6640', legs: '#4f4a2e', skin: '#d6b089', hat: 'kalpak', hatCol: '#2a2420', band: '#a3242a' },
  inf: { coat: '#4f5f73', legs: '#3d4a5a', skin: '#e3be96', hat: 'brodie', hatCol: '#3b4654' },
  elite: { coat: '#36424f', legs: '#2b3440', skin: '#e3be96', hat: 'slouch', hatCol: '#4a3d2b', band: '#b23a2a' },
  bombaci: { coat: '#7a6f45', legs: '#5a5435', skin: '#d6b089', hat: 'kabalak', hatCol: '#857a4d', band: '#4a3a22' }, // bomba çantası kayışı
  keskin: { coat: '#5e6a3c', legs: '#4c5232', skin: '#d6b089', hat: 'kabalak', hatCol: '#6a7440' },                    // dal ve yaprakla gizlenmiş
  komutan: { coat: '#6e6a4a', legs: '#3e3a2a', skin: '#d6b089', hat: 'kalpak', hatCol: '#2a2420', band: '#c9a24a' },  // subay: kalpak, altın apolet
  oto: { coat: '#5c6650', legs: '#3a3f34', skin: '#e3be96', hat: 'brodie', hatCol: '#3b4654' },                        // araç; yalnızca yedek
};

/**
 * Düelloda İtilaf tarafının görünümü (birlik türleri Osmanlı’yla aynı, kıyafet ülkeye göre).
 * Piyade hikâyedeki düşmanlardan: İngiliz Brodie miğferi (inf), ANZAC geniş kenarlı şapka (elite).
 */
const ALLY: Record<Exclude<Nation, 'tr'>, Partial<Record<UnitKind, Look>>> = {
  gb: {
    piyade: LOOK.inf, mg: { ...LOOK.inf, coat: '#46566a' },
    isci: { coat: '#6f6a58', legs: '#4a4638', skin: '#e3be96', hat: 'brodie', hatCol: '#4a5240' },
    sipahi: { coat: '#4f5f73', legs: '#3d4a5a', skin: '#e3be96', hat: 'kalpak', hatCol: '#3b4654', band: '#c8102e' },
  },
  fr: {
    piyade: { coat: '#5f7fa8', legs: '#a3342a', skin: '#e3be96', hat: 'kepi', hatCol: '#3d5a86' }, mg: { coat: '#56739a', legs: '#a3342a', skin: '#e3be96', hat: 'kepi', hatCol: '#3d5a86' },
    isci: { coat: '#7a7464', legs: '#4c463a', skin: '#e3be96', hat: 'kepi', hatCol: '#a3342a' },
    sipahi: { coat: '#5f7fa8', legs: '#a3342a', skin: '#e3be96', hat: 'kalpak', hatCol: '#3d5a86', band: '#e8dcc0' },
  },
  au: {
    piyade: LOOK.elite, mg: { ...LOOK.elite, coat: '#3a4552' },
    isci: { coat: '#7d6f52', legs: '#4c463a', skin: '#e3be96', hat: 'slouch', hatCol: '#6a5a3a' },
    sipahi: { coat: '#4a5442', legs: '#3a4032', skin: '#e3be96', hat: 'kalpak', hatCol: '#4a3d2b', band: '#b23a2a' },
  },
  nz: {
    piyade: { ...LOOK.elite, coat: '#4a5243', hatCol: '#5e5236', band: '#2f6b3a' }, mg: { ...LOOK.elite, coat: '#434a3c', hatCol: '#5e5236', band: '#2f6b3a' },
    isci: { coat: '#7d6f52', legs: '#4c463a', skin: '#e3be96', hat: 'slouch', hatCol: '#5e5236', band: '#2f6b3a' },
    sipahi: { coat: '#4a5243', legs: '#3a4032', skin: '#e3be96', hat: 'kalpak', hatCol: '#5e5236', band: '#2f6b3a' },
  },
};

/** Kodla çizilen, iskelet benzeri animasyonlu figürler. Dosya gerektirmez. */
export class ProceduralSkin implements UnitSkin {
  /** Tarafın ülkesi (düello). Hikâyede herkes Osmanlı; düşman türleri (inf, elite) kendi görünümünü korur. */
  nat: (own: number) => Nation = () => 'tr';
  /** Cephenin kahramanı (komutanın görünümü buna göre). */
  hero: () => HeroId | undefined = () => undefined;
  /** own: sahibi oyuncu (çok oyunculuda her oyuncunun ülkesi ayrı); yoksa taraf. */
  private look(k: UnitKind, side: Side, own: number = side): Look {
    const n = this.nat(own);
    if (n !== 'tr' && (k === 'bombaci' || k === 'keskin')) { const p = ALLY[n].piyade!; return k === 'keskin' ? { ...p, coat: '#4f5a3a' } : { ...p, band: '#4a3a22' }; } // düelloda İtilaf bombacısı ve nişancısı
    if (k === 'komutan' && this.hero() === 'kemal') return { ...LOOK.komutan, skin: '#e9c7a4', hatCol: '#5a5650' }; // açık tenli, gri kalpaklı
    if (k === 'komutan' && this.hero() === 'yahya') return { ...LOOK.komutan, hat: 'kabalak', hatCol: '#8b8053', band: '#a3242a' }; // çavuş: kabalak, kırmızı şerit
    return (n !== 'tr' && ALLY[n][k]) || LOOK[k];
  }
  draw(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    if (u.k === 'mg') return this.mg(c, u, a);
    if (u.k === 'sipahi') return this.sipahi(c, u, a);
    if (u.k === 'kagni') return this.kagni(c, u, a);
    if (u.k === 'nusret') return this.nusret(c, u, a);
    if (u.k === 'oto') return this.oto(c, u, a);
    const L = this.look(u.k, u.side, u.own ?? u.side), f = u.face, an = animName(u, a), x = u.x;
    const bob = an === 'walk' || an === 'carry' ? -Math.abs(Math.sin(a.phase)) * 1.6 : Math.sin(a.now / 520 + u.id) * .35;
    const y = u.y + bob;
    // gölge
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, u.y + 9, 6.5, 2.4, 0, 0, 7); c.fill();
    // bacaklar
    const sw = an === 'walk' || an === 'carry' ? Math.sin(a.phase) * 3.2 : 0;
    c.strokeStyle = L.legs; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 1.2, y + 2); c.lineTo(x - 1.2 + sw * f, y + 8.5 - Math.max(0, sw) * .5);
    c.moveTo(x + 1.2, y + 2); c.lineTo(x + 1.2 - sw * f, y + 8.5 - Math.max(0, -sw) * .5); c.stroke();
    // gövde
    c.fillStyle = L.coat; c.beginPath(); c.roundRect(x - 3.6, y - 5, 7.2, 8.4, 2); c.fill();
    if (L.band) { c.fillStyle = L.band; c.fillRect(x - 3.6, y - 1, 7.2, 1.4); }
    // sırttaki yük
    if (u.k === 'isci' && u.carry) {
      c.fillStyle = u.ck === 'erzak' ? '#c9a04a' : u.ck === 'kereste' ? '#8a5a2a' : '#4b4b4b';
      if (u.ck === 'kereste') { c.save(); c.translate(x - 4 * f, y - 4); c.rotate(-.5 * f); c.fillRect(-1.5, -7, 3, 13); c.fillRect(1.5, -6, 3, 12); c.restore(); }
      else { c.beginPath(); c.roundRect(x - 7.5 * f - 3, y - 6, 6, 7, 2); c.fill(); }
    }
    // kollar ve alet
    c.strokeStyle = L.coat; c.lineWidth = 2.2;
    const sh = { x: x + 1.2 * f, y: y - 3.5 };
    if (u.k === 'isci') {
      if (an === 'gather' || an === 'build') {
        const per = an === 'build' ? 900 : 1100, p = ((a.now + u.id * 97) % per) / per; // sakin tempo: saniyede bir vuruş
        const ang = p < .55 ? -2.2 + p / .55 * 2.6 : .4 - (p - .55) / .45 * 2.6; // kaldır-indir
        const hx = sh.x + Math.cos(ang) * 6 * f, hy = sh.y + Math.sin(ang) * 6;
        c.beginPath(); c.moveTo(sh.x, sh.y); c.lineTo(hx, hy); c.stroke();
        const tx = sh.x + Math.cos(ang) * 12 * f, ty = sh.y + Math.sin(ang) * 12;
        c.strokeStyle = '#5a3d22'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx, hy); c.lineTo(tx, ty); c.stroke();
        c.fillStyle = an === 'build' ? '#444' : '#9aa0a6'; c.save(); c.translate(tx, ty); c.rotate(ang * f); c.fillRect(-2, -2.5, 4, 5); c.restore();
      } else {
        const asw = an === 'walk' || an === 'carry' ? Math.sin(a.phase) * 3 : 0;
        c.beginPath(); c.moveTo(sh.x, sh.y); c.lineTo(sh.x + asw * f, sh.y + 6); c.stroke();
      }
    } else if (u.k === 'bombaci') { // el bombası: atışta kol baştan geriye savrulur; yürürken elde bomba
      const p = an === 'fire' ? Math.min(1, a.actAge / 260) : 0, ang = an === 'fire' ? -2.6 + p * 2.4 : .9;
      const hx = sh.x + Math.cos(ang) * 6 * f, hy = sh.y + Math.sin(ang) * 6;
      c.beginPath(); c.moveTo(sh.x, sh.y); c.lineTo(hx, hy); c.stroke();
      if (an !== 'fire' || p < .4) { c.fillStyle = '#2f3328'; c.beginPath(); c.arc(hx, hy, 1.8, 0, 7); c.fill(); }
      c.fillStyle = '#3a3324'; c.beginPath(); c.arc(x - 2.6 * f, y + 1.5, 1.6, 0, 7); c.arc(x - .6 * f, y + 2, 1.6, 0, 7); c.fill(); // kemerdeki bombalar
    } else {
      if (an === 'fire') {
        const rec = a.actAge < 90 ? -2 : 0, L2 = u.k === 'keskin' ? 4 : 0; // nişancı tüfeği daha uzun
        c.beginPath(); c.moveTo(sh.x - 2 * f, sh.y + 1); c.lineTo(sh.x + (5 + rec) * f, sh.y - .5); c.stroke();
        c.strokeStyle = '#3b2a1a'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x + (rec - 2) * f, y - 4); c.lineTo(x + (13 + rec + L2) * f, y - 4.5); c.stroke();
        if (a.actAge < 70) { c.fillStyle = 'rgba(255,226,130,.95)'; c.beginPath(); c.arc(x + (15 + rec + L2) * f, y - 4.6, 2.6, 0, 7); c.fill(); }
      } else {
        const asw = an === 'walk' ? Math.sin(a.phase) * 2.5 : 0;
        c.beginPath(); c.moveTo(sh.x, sh.y); c.lineTo(sh.x + (2 + asw) * f, sh.y + 5); c.stroke();
        c.strokeStyle = '#3b2a1a'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x - 3 * f, y + 3); c.lineTo(x + 6 * f, y - 12); c.stroke();
      }
    }
    // baş ve başlık
    c.fillStyle = L.skin; c.beginPath(); c.arc(x + .4 * f, y - 8, 3.4, 0, 7); c.fill();
    c.fillStyle = L.hatCol; c.beginPath();
    if (L.hat === 'kabalak') { c.ellipse(x + .4 * f, y - 10, 3.9, 2.8, 0, Math.PI, 0); c.fill(); c.fillRect(x - 3.4 + .4 * f, y - 10.2, 7.6, 1.6); }
    else if (L.hat === 'fez') { c.moveTo(x - 2.6, y - 10); c.lineTo(x - 2, y - 14); c.lineTo(x + 2.6, y - 14); c.lineTo(x + 3, y - 10); c.fill(); }
    else if (L.hat === 'brodie') { c.ellipse(x, y - 10.2, 6.2, 1.9, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y - 10.8, 3.2, 2.3, 0, Math.PI, 0); c.fill(); }
    else if (L.hat === 'kalpak') { c.fillRect(x - 3.4 + .4 * f, y - 14, 7.6, 4.5); }
    else if (L.hat === 'kepi') { c.moveTo(x - 2.8, y - 10); c.lineTo(x - 2.2, y - 14.2); c.lineTo(x + 2.6, y - 13.4); c.lineTo(x + 3, y - 10); c.fill(); c.fillStyle = '#2a2a2a'; c.fillRect(x + (f > 0 ? 1.6 : -5.2), y - 10.4, 3.6, 1.3); } // Fransız kepi: siperlik öne
    else { c.ellipse(x, y - 10.4, 6.4, 1.6, -.15 * f, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y - 11.2, 3.3, 2.6, 0, Math.PI, 0); c.fill(); }
    if (u.k === 'keskin') this.ghillie(c, x, y, f, a.now, u.id); // başı ve omuzları örten ot-yaprak kamuflajı
    if (u.k === 'komutan' && this.hero() === 'kemal') { // sarı saç ve mavi göz
      c.fillStyle = '#d8b868'; c.fillRect(x - 3 + .4 * f, y - 10, 1.4, 2.6); c.fillRect(x + 1.6 + .4 * f, y - 10, 1.4, 2.6);
      c.fillStyle = '#3f8fd8'; c.fillRect(x + (f > 0 ? 1.6 : -2.4), y - 8.6, 1, 1);
    }
    if (u.k === 'komutan') { // apoletler ve dürbün
      c.fillStyle = '#d8b24a'; c.fillRect(x - 4.2, y - 5.4, 2.4, 1.3); c.fillRect(x + 1.8, y - 5.4, 2.4, 1.3);
      c.fillStyle = '#1e1e1e'; c.fillRect(x - 1.6 * f - 1, y - 2.6, 2.4, 1.8);
    }
  }
  /** Keskin nişancı kamuflajı (ghillie): baştan omuzlara sarkan ot şeritleri ve yaprak kümeleri; rüzgârda hafif sallanır. Şekil birime göre sabittir (titremez). */
  private ghillie(c: CanvasRenderingContext2D, x: number, y: number, f: number, now: number, id: number) {
    const G = ['#4e6a2e', '#5f7a34', '#6e6a3a', '#3f5526', '#7d7444', '#56702f'], sway = Math.sin(now / 650 + id) * .7;
    const h = (i: number) => ((i * 2654435761 + id * 40503) >>> 0) % 1000 / 1000; // birime özgü sabit sözde rastgele
    c.lineCap = 'round';
    // başlığın üstünü kaplayan kabarık ot yığını
    c.fillStyle = '#4a6230'; c.beginPath(); c.ellipse(x + .4 * f, y - 11.2, 5.4, 3.6, 0, Math.PI, 0); c.fill();
    // baştan sarkan uzun şeritler (yüzün önü biraz açık kalır)
    for (let i = 0; i < 16; i++) {
      const k = i / 15 * 2 - 1, ax = x + .4 * f + k * 5, ay = y - 12.5 + Math.abs(k) * 1.6;
      if (k * f > .15 && k * f < .65) continue; // yüz ve nişan için boşluk
      const len = 5 + h(i) * 5, bx = ax + k * 1.6 + sway * len / 9;
      c.strokeStyle = G[(i + id) % G.length]; c.lineWidth = .9 + h(i + 40) * .6;
      c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(ax + k * 1.2, ay + len * .55, bx, ay + len); c.stroke();
    }
    // omuz ve sırttaki kısa çalı şeritleri
    for (let i = 0; i < 10; i++) {
      const ax = x - 4 + i * .9, ay = y - 5.5 + h(i + 80) * 2, len = 3 + h(i + 20) * 3.5;
      c.strokeStyle = G[(i * 3 + id) % G.length]; c.lineWidth = 1;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax - f * .8 + sway * .5, ay + len); c.stroke();
    }
    // yaprak kümeleri
    for (let i = 0; i < 7; i++) {
      const lx = x + (h(i + 100) * 10 - 5) * f, ly = y - 14 + h(i + 120) * 11;
      c.fillStyle = G[(i + id * 2) % G.length]; c.beginPath(); c.ellipse(lx, ly, 1.7, .9, (h(i + 140) - .5) * 2.4, 0, 7); c.fill();
    }
  }
  /** İtilaf zırhlı otomobili: kutu gövde, dört tekerlek, döner kulede makineli. */
  private oto(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    const f = u.face, x = u.x, y = u.y + (a.moving ? Math.sin(a.phase * 2) * .4 : 0);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, u.y + 8, 15, 3.6, 0, 0, 7); c.fill();
    c.fillStyle = '#20221e'; for (const dx of [-9, 8]) { c.beginPath(); c.arc(x + dx * f, y + 5, 3.4, 0, 7); c.fill(); } // tekerlekler
    c.fillStyle = '#5c6650'; c.beginPath(); c.roundRect(x - 13, y - 5, 26, 10, 2); c.fill();                          // gövde
    c.fillStyle = '#4a5240'; c.beginPath(); c.moveTo(x + 13 * f, y - 5); c.lineTo(x + 18 * f, y - 1); c.lineTo(x + 18 * f, y + 4); c.lineTo(x + 13 * f, y + 5); c.fill(); // motor kaputu
    c.fillStyle = '#4f5845'; c.beginPath(); c.arc(x - 2 * f, y - 6, 5.2, Math.PI, 0); c.fill();                    // kule
    c.strokeStyle = '#2a2a26'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 2 * f, y - 8); c.lineTo(x + 9 * f, y - 8.6); c.stroke(); // makineli
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.strokeRect(x - 13, y - 5, 26, 10);
    if (u.act === 'fire' && a.actAge < 70) { c.fillStyle = 'rgba(255,226,130,.95)'; c.beginPath(); c.arc(x + 11 * f, y - 8.7, 2.4, 0, 7); c.fill(); }
  }
  /** Makineli tüfek ekibi. Kurulu/taşınıyor kararı tick bazlı hareketten ve son atıştan verilir: titreme yok. */
  private mg(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    const f = u.face, x = u.x, y = u.y, L = this.look('mg', u.side, u.own ?? u.side);
    const firing = u.act === 'fire' && a.actAge < 240, deployed = !a.moving || (u.act === 'fire' && a.actAge < 700);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, y + 9, 11, 3, 0, 0, 7); c.fill();
    if (!deployed) {
      // taşınıyor: önde ve arkada iki asker, silah omuzlarında
      const crew = (dx: number, ph: number) => {
        const cx = x + dx * f, sw = Math.sin(a.phase + ph) * 3, by = y - Math.abs(Math.sin(a.phase + ph)) * 1.4;
        c.strokeStyle = L.legs; c.lineWidth = 2.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx - 1, by + 2); c.lineTo(cx - 1 + sw * f, by + 8.5); c.moveTo(cx + 1, by + 2); c.lineTo(cx + 1 - sw * f, by + 8.5); c.stroke();
        c.fillStyle = L.coat; c.beginPath(); c.roundRect(cx - 3.5, by - 5, 7, 8.4, 2); c.fill();
        c.fillStyle = L.skin; c.beginPath(); c.arc(cx + .4 * f, by - 8, 3.3, 0, 7); c.fill();
        c.fillStyle = L.hatCol; c.beginPath(); c.ellipse(cx + .4 * f, by - 10, 3.8, 2.7, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 3.4, by - 10.2, 7.6, 1.6);
        return by;
      };
      const b1 = crew(-6, 0), b2 = crew(6, Math.PI);
      c.fillStyle = '#26261f'; c.save(); c.translate(x, (b1 + b2) / 2 - 6); c.rotate(.08 * f); c.fillRect(-11, -1.6, 22, 3.6); c.fillStyle = '#3a3a34'; c.fillRect(-4 * f - 2.5, -3, 5, 6); c.restore();
      return;
    }
    const jit = firing ? (Math.floor(a.now / 40) % 2) * .8 : 0;
    c.strokeStyle = '#22221f'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 3 * f, y + 1); c.lineTo(x - 1 * f, y + 8); c.moveTo(x + 3 * f, y + 1); c.lineTo(x + 7 * f, y + 8); c.stroke();
    c.fillStyle = '#2b2b27'; c.fillRect(f > 0 ? x - 2 - jit : x - 14 + jit, y - 2, 16, 4.5);
    c.fillStyle = '#3a3a34'; c.fillRect(f > 0 ? x - 4 - jit : x + 1 + jit, y - 3.5, 5, 6);
    if (firing && Math.floor(a.now / 55) % 2) { c.fillStyle = 'rgba(255,226,130,.95)'; c.beginPath(); c.arc(x + 15 * f, y, 3, 0, 7); c.fill(); }
    const gx = x - 8 * f, gy = y + 1;
    c.fillStyle = L.coat; c.beginPath(); c.roundRect(gx - 3.5, gy - 4, 7, 7, 2); c.fill();
    c.fillStyle = L.skin; c.beginPath(); c.arc(gx + 1.5 * f, gy - 7, 3.3, 0, 7); c.fill();
    c.fillStyle = L.hatCol; c.beginPath(); c.ellipse(gx + 1.5 * f, gy - 9, 3.8, 2.6, 0, Math.PI, 0); c.fill();
    const ax = x - 3 * f, ay = y - 7;
    c.fillStyle = L.coat; c.beginPath(); c.roundRect(ax - 3, ay - 2, 6, 7, 2); c.fill();
    c.fillStyle = L.skin; c.beginPath(); c.arc(ax, ay - 5, 3, 0, 7); c.fill();
    c.fillStyle = L.hatCol; c.beginPath(); c.ellipse(ax, ay - 7, 3.5, 2.4, 0, Math.PI, 0); c.fill();
    if (firing) { c.fillStyle = '#b9a35a'; for (let i = 0; i < 3; i++) { const p = ((a.now / 300 + i / 3) % 1); c.fillRect(x - 2 * f - p * 6 * f, y + 2 + p * 6, 1.5, 1); } }
  }
  /** Sipahi: dörtnala koşan at, kalpaklı süvari, kılıç savurma. */
  private sipahi(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    const f = u.face, x = u.x, y = u.y, L = this.look('sipahi', u.side, u.own ?? u.side), run = a.moving, ph = a.phase * .8;
    const bob = run ? Math.sin(ph * 2) * 1.6 : Math.sin(a.now / 700 + u.id) * .4;
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, y + 9, 14, 3.2, 0, 0, 7); c.fill();
    c.strokeStyle = '#4a2e1a'; c.lineWidth = 2.2; c.lineCap = 'round';
    const leg = (lx: number, p: number) => { const sw = run ? Math.sin(ph + p) * 5 : 0, lift = run ? Math.max(0, Math.cos(ph + p)) * 2 : 0; c.beginPath(); c.moveTo(x + lx * f, y + 1 + bob); c.lineTo(x + (lx + sw) * f, y + 8.5 - lift); c.stroke(); };
    leg(-7, 0); leg(-5, .6); leg(6, Math.PI); leg(8, Math.PI + .6);
    c.fillStyle = '#6b4226'; c.beginPath(); c.ellipse(x, y - 1 + bob, 10, 5, 0, 0, 7); c.fill();
    // boyun ve kafa tek parça: dörtnalda baş biraz öne eğilir; ağız kapalı, burun aşağı bakar
    c.save(); c.translate(x, y + bob); c.scale(f, 1); c.translate(6, -2); c.rotate(run ? .18 + Math.sin(ph * 2) * .05 : 0); c.translate(-6, 2);
    c.beginPath(); c.moveTo(4.5, -3); c.lineTo(8, -12); c.quadraticCurveTo(10, -14.2, 12, -13);
    c.lineTo(16.6, -8.6); c.quadraticCurveTo(17.6, -6.6, 15.6, -6); c.lineTo(13.4, -6.6);
    c.quadraticCurveTo(11.4, -7.4, 11, -8.6); c.quadraticCurveTo(10.4, -4, 9.6, .5); c.closePath(); c.fill();
    c.fillStyle = '#2e1c10'; c.beginPath(); c.moveTo(4, -3.5); c.lineTo(7.6, -12.6); c.quadraticCurveTo(8.6, -13.6, 9.6, -13.4); c.lineTo(6.6, -3.5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(9.4, -12.8); c.lineTo(9.6, -16); c.lineTo(11.2, -13.1); c.fill();
    c.beginPath(); c.arc(12.3, -11, .75, 0, 7); c.fill(); c.beginPath(); c.arc(16.2, -7.4, .55, 0, 7); c.fill();
    c.restore();
    c.strokeStyle = '#2e1c10'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 10 * f, y - 2 + bob); c.quadraticCurveTo(x - 15 * f, y + (run ? -2 : 3) + bob, x - 14 * f, y + 5 + bob); c.stroke();
    c.fillStyle = '#a3242a'; c.fillRect(x - 4, y - 5 + bob, 8, 3);
    const ry = y - 10 + bob;
    c.fillStyle = L.coat; c.beginPath(); c.roundRect(x - 3.3, ry - 4, 6.6, 8, 2); c.fill();
    c.fillStyle = L.skin; c.beginPath(); c.arc(x + .5 * f, ry - 7, 3.2, 0, 7); c.fill();
    c.fillStyle = L.hatCol; c.fillRect(x - 3 + .5 * f, ry - 13, 7, 4.6);
    const hit = u.act === 'fire' && a.actAge < 280, p = hit ? a.actAge / 280 : 0;
    const ang = hit ? -2 + p * 2.8 : -1.1, hx = x + 2 * f, hy = ry - 2;
    c.strokeStyle = L.coat; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 1 * f, ry - 2); c.lineTo(hx + Math.cos(ang) * 4 * f, hy + Math.sin(ang) * 4); c.stroke();
    c.strokeStyle = '#d8dde2'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx + Math.cos(ang) * 4 * f, hy + Math.sin(ang) * 4); c.lineTo(hx + Math.cos(ang) * 15 * f, hy + Math.sin(ang) * 15); c.stroke();
  }
  /** Nusret mayın gemisi: koyu gövde, baca, kıçta ay yıldızlı bayrak, güvertede mayınlar. */
  private nusret(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    const x = u.x, y = u.y + Math.sin(a.now / 420 + u.id) * 1.2, f = u.face;
    c.save(); c.translate(x, y); c.scale(f, 1);
    if (a.moving) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-22, 4); c.lineTo(-34, 1); c.moveTo(-22, 6); c.lineTo(-34, 9); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 6, 24, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#2f3338'; c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.lineTo(16, 7); c.lineTo(-20, 7); c.closePath(); c.fill();
    c.fillStyle = '#c9c2ad'; c.fillRect(-20, -1.5, 40, 2);
    c.fillStyle = '#5b5e60'; c.fillRect(-6, -8, 14, 7); c.fillStyle = '#26292c'; c.fillRect(0, -16, 4, 9);
    c.fillStyle = '#1e1c13'; for (const mx of [-16, -11]) { c.beginPath(); c.arc(mx, -3, 2.6, 0, 7); c.fill(); }
    c.strokeStyle = '#3a2a1a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-19, -1); c.lineTo(-19, -14); c.stroke();
    c.fillStyle = '#c8102e'; c.fillRect(-19, -14, 8, 5); c.fillStyle = '#fff'; c.beginPath(); c.arc(-16, -11.5, 1.5, 0, 7); c.fill(); c.fillStyle = '#c8102e'; c.beginPath(); c.arc(-15.5, -11.5, 1.2, 0, 7); c.fill();
    c.fillStyle = 'rgba(150,150,150,.4)'; c.beginPath(); c.arc(3 - (a.now / 60 % 8), -20 - (a.now / 90 % 6), 3.5, 0, 7); c.fill();
    c.restore();
  }
  /** Kağnı kolu: atlastaki kağnı; yüklüyken üstünde cephane sandığı, yürürken hafif sarsıntı. */
  private kagni(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    const x = u.x, y = u.y, jolt = a.moving ? Math.abs(Math.sin(a.phase * .7)) * 1.2 : 0;
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + 9, 15, 4, 0, 0, 7); c.fill();
    if (!sprites.draw(c, 'kagni', x, y + 11 - jolt, 36, u.face < 0)) {
      c.fillStyle = '#7a5530'; c.fillRect(x - 13, y - 4 - jolt, 22, 8);
      c.fillStyle = '#3a2814'; c.beginPath(); c.arc(x - 7, y + 6, 4.5, 0, 7); c.arc(x + 5, y + 6, 4.5, 0, 7); c.fill();
      c.fillStyle = '#8a6a4a'; c.beginPath(); c.ellipse(x + 15 * u.face, y + 1, 6, 4, 0, 0, 7); c.fill();
    }
    if (u.carry) { c.fillStyle = '#5a6040'; c.fillRect(x - 6, y - 10 - jolt, 10, 7); c.strokeStyle = '#2e3020'; c.lineWidth = 1; c.strokeRect(x - 5.5, y - 9.5 - jolt, 9, 6); }
  }
  drawCorpse(c: CanvasRenderingContext2D, x: number, y: number, k: UnitKind, side: 0 | 1, age: number, own: number = side) {
    const L = this.look(k, side, own), al = Math.max(0, 1 - age / 4000), fall = Math.min(1, age / 220);
    if (al <= 0) return;
    if (k === 'oto') { c.save(); c.globalAlpha = al; c.fillStyle = '#2e2c28'; c.beginPath(); c.roundRect(x - 13, y - 4, 26, 10, 2); c.fill(); c.fillStyle = `rgba(90,90,90,${.5 * al})`; c.beginPath(); c.arc(x - 3, y - 10 - age / 300, 6 + age / 600, 0, 7); c.fill(); c.restore(); return; } // yanmış araç, tüten duman
    if (k === 'kagni') { c.save(); c.globalAlpha = al * .8; c.fillStyle = '#4a3420'; c.fillRect(x - 12, y + 2, 20, 5); c.beginPath(); c.arc(x + 9, y + 6, 4, 0, 7); c.fill(); c.restore(); return; }
    if (k === 'sipahi') { c.save(); c.globalAlpha = al * .9; c.fillStyle = '#6b4226'; c.beginPath(); c.ellipse(x, y + 5, 11, 4.5, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 12, y + 7, 4, 2.4, .3, 0, 7); c.fill(); c.restore(); }
    c.save(); c.globalAlpha = al * .9; c.translate(x, y + 6); c.rotate(fall * (side ? 1.45 : -1.45));
    c.fillStyle = L.coat; c.beginPath(); c.roundRect(-3.5, -9, 7, 9, 2); c.fill();
    c.fillStyle = L.legs; c.fillRect(-3, 0, 6, 5);
    c.fillStyle = L.skin; c.beginPath(); c.arc(0, -12, 3.2, 0, 7); c.fill();
    c.restore();
  }
}
