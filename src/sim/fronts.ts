import { STORIES } from './stories';
import type { FrontId, NodeKind } from './types';

// Cephe tanımları: harita geometrisi (kare koordinatı), çıkarma koyları ve tarihî senaryo.
// Haritalar gerçek coğrafyadan esinlenen şematik çizimlerdir; ölçek oyun için sıkıştırılmıştır.

export type Poly = [number, number][];
export interface Beach { name: string; x0: number; y0: number; x1: number; y1: number; dir: [number, number] }
export type ScriptEv =
  | { d: number; type: 'msg'; text: string; from?: string }
  | { d: number; type: 'letter'; text: string; from: string }
  | { d: number; type: 'wave'; b: number; n: number; e?: number; msg?: string }
  | { d: number; type: 'decision'; id: string }
  | { d: number; type: 'story'; id: string } // cepheden hikâye penceresi (stories.ts)
  | { d: number; type: 'tahliye'; text: string }
  | { d: number; type: 'win'; text: string }
  | { d: number; type: 'fleet'; n: number; k: 'zirhli' | 'tarak'; push?: boolean; msg?: string };

export interface FrontDef {
  id: FrontId;
  name: string;
  sub: string;
  blurb: string;
  start: [number, number, number];   // yıl, ay (1-12), gün
  landingDay: number;                // ilk çıkarma günü (hazırlık süresi)
  endDay: number;
  w: number; h: number;
  land: Poly;                        // yarımada (oynanabilir kara)
  far: Poly;                         // karşı kıyı (Anadolu yakası, görsel)
  lakes: Poly[];
  hills: [number, number, number, number][]; // cx, cy, rx, ry
  forests: [number, number, number][];
  /** Erzak kaynakları: zeytinlik, böğürtlen çalısı, koyun sürüsü */
  food: [Extract<NodeKind, 'zeytin' | 'bogurtlen' | 'koyun'>, number, number][];
  ikmalRow: number;                  // Boğaz kıyısındaki iskelenin satırı
  /** İskelenin yeri elle verilirse (yatay Boğaz haritası) satırdaki en doğu kara karesi aranmaz. */
  ikmal?: [number, number];
  base: [number, number];
  tents: [number, number];
  army: number;
  beaches: Beach[];
  raidBeaches: (day: number) => number[];
  raidFrom: number; raidUntil: number;
  /** Haritanın güney kenarından karadan gelen düşman yolu (kıyıdan değil). Dalganın koy numarası SOUTH (−1) olur. */
  south?: { name: string; x0: number; y0: number; x1: number; y1: number };
  labels: { t: string; x: number; y: number; sea?: boolean; sz?: number }[];
  script: ScriptEv[];
  /** Genel Boğaz haritasında cephenin yeri (seçim ekranı için, 0-1). */
  overview: { x: number; y: number };
  /** Oyun sonunda gösterilen tarihî not. */
  epilogue: string;
  /** Deniz cephesi (18 Mart): kaç gemi geçerse kaybedilir, hazır tabyalar, Nusret’in başlangıç yeri. */
  naval?: { passLimit: number; forts: [number, number][]; nusret: [number, number] };
  /** PvP haritası: iki takım, senaryo yok. Orman, erzak ve yerleşim yerleri taraf 0 için yazılır, taraf 1’e (180° döndürülerek) aynalanır. */
  pvp?: boolean;
  /** Cephenin kahramanı (karargâhta eğitilir; hikâye modunda). */
  hero?: import('./types').HeroId;
  /** Bu günden sonra büyük dalgalarda İtilaf zırhlı otomobili de çıkar. */
  carsFrom?: number;
  /** PvP: taraf 0’ın yerleşim yerleri (karargâh, çadır, iskele). Taraf 1’inkiler aynalanır. */
  slots?: PvpSlot[];
  /** PvP: takım büyüklüğüne göre kullanılan yerleşim yerleri (slots dizinleri). Takımın i’nci oyuncusu i’nci yere yerleşir. */
  sets?: Record<number, number[]>;
}
export interface PvpSlot { base: [number, number]; tents: [number, number]; ikmal: [number, number] }

const W = 64, H = 44; // tasarım ızgarası; oyunda LAND_W × LAND_H’e ölçeklenir (aşağıda scaleFront)

// 18 Mart (bogaz) aşağıda ayrıca tanımlanır.
const LAND_FRONTS: Omit<Record<FrontId, FrontDef>, 'bogaz' | 'duello' | 'meydan'> = {
  anafartalar: {
    id: 'anafartalar', name: 'Anafartalar', sub: 'Suvla Koyu · Ağustos 1915', hero: 'kemal',
    blurb: 'İngilizler Suvla Koyu’na yeni bir ordu çıkaracak. Kuzeyde kuvvetin az, hazırlık süren kısa. Kireçtepe ve Anafartalar sırtlarını tut.',
    start: [1915, 7, 1], landingDay: 36, endDay: 172, w: W, h: H,
    land: [[9, 0], [57, 0], [56, 12], [55, 24], [56, 34], [55, 44], [9, 44], [10, 36], [9, 28], [13, 27], [17, 24], [18, 20], [17, 16], [13, 13], [8, 11], [8, 6]],
    far: [[61, 0], [64, 0], [64, 44], [60, 44], [59, 30], [60, 15]],
    lakes: [[[20, 19], [25, 18], [28, 21], [26, 25], [21, 25], [19, 22]]],
    hills: [[22, 5, 11, 2.5], [35, 17, 4, 6], [30, 31, 4, 3], [42, 38, 5, 3]],
    forests: [[38, 8, 2.6], [47, 10, 2.2], [33, 26, 2.4], [44, 31, 2.6], [26, 37, 2], [50, 37, 2], [40, 22, 1.6]],
    food: [['koyun', 52, 17], ['koyun', 53, 17], ['koyun', 52, 18], ['bogurtlen', 44, 25], ['bogurtlen', 45, 25], ['bogurtlen', 44, 26], ['zeytin', 49, 13], ['zeytin', 50, 13], ['zeytin', 51, 13], ['koyun', 41, 17], ['koyun', 41, 18]],
    ikmalRow: 26, base: [46, 19], tents: [50, 21], army: 9,
    beaches: [
      { name: 'Suvla Koyu (A)', x0: 15, y0: 16, x1: 19, y1: 24, dir: [-1, 0] },
      { name: 'Nibrunesi (B-C)', x0: 9, y0: 28, x1: 13, y1: 34, dir: [-1, 0] },
      { name: 'Kireçtepe', x0: 8, y0: 4, x1: 12, y1: 10, dir: [-1, 0] },
    ],
    raidBeaches: () => [0, 1, 2], raidFrom: 43, raidUntil: 166,
    south: { name: 'Arıburnu yolu', x0: 24, y0: 41, x1: 34, y1: 43 },
    labels: [{ t: 'Adalar Denizi', x: 4.5, y: 30, sea: true, sz: 22 }, { t: 'Suvla Koyu', x: 13.5, y: 19.5, sea: true }, { t: 'Tuzla Gölü', x: 23.5, y: 22.2, sz: 14 },
      { t: 'Kireçtepe', x: 22, y: 2.6 }, { t: 'Anafartalar sırtı', x: 35, y: 12 }, { t: 'İsmailoğlu Tepe', x: 30, y: 34.8, sz: 14 }, { t: 'Büyük Anafarta', x: 46, y: 16.6, sz: 14 },
      { t: 'Akbaş iskelesi', x: 51, y: 29.4, sz: 13 }, { t: 'Çanakkale Boğazı', x: 58, y: 40, sea: true, sz: 16 }, { t: 'Anadolu yakası', x: 62, y: 8, sz: 13 }],
    script: [
      { d: 0, type: 'msg', text: '1 Temmuz 1915: Arıburnu ve Seddülbahir’de cephe kilitlendi. Kuzey kıyıları neredeyse savunmasız.' },
      { d: 20, type: 'decision', id: 'sicak' },
      { d: 25, type: 'msg', text: 'Keşif raporu: Limni ve İmroz’da yeni nakliye gemileri toplanıyor. Hedef kuzey olabilir!' },
      { d: 34, type: 'msg', text: 'Gözcüler Adalar Denizi’nde büyük bir filo görüyor. Suvla Koyu’nu takviye et!' },
      { d: 36, type: 'wave', b: 0, n: 6, msg: '6 Ağustos gecesi: İngilizler Suvla Koyu’na çıkıyor!' },
      { d: 36, type: 'wave', b: 1, n: 7 },
      { d: 37, type: 'wave', b: 2, n: 5, msg: '7 Ağustos: Kireçtepe’ye çıkarma.' },
      { d: 38, type: 'wave', b: 1, n: 8, e: 2, msg: '8 Ağustos: Düşman Anafartalar düzlüğünde ilerliyor.' },
      { d: 40, type: 'decision', id: 'anafarta' },
      { d: 45, type: 'wave', b: 2, n: 7, e: 2, msg: '15 Ağustos: Kireçtepe’de şiddetli çatışma.' },
      { d: 51, type: 'wave', b: 0, n: 10, e: 3, msg: '21 Ağustos: Suvla’da son büyük İngiliz taarruzu.' },
      { d: 51, type: 'wave', b: 1, n: 6, e: 2 },
      { d: 80, type: 'decision', id: 'kagni' },
      { d: 148, type: 'decision', id: 'firtina' },
      { d: 166, type: 'tahliye', text: '14 Aralık: Suvla’da düşman siperleri boşalıyor, birlikler gece gemilere biniyor! Kıyıda bıraktıkları ikmali ele geçir.' },
      { d: 172, type: 'win', text: '20 Aralık 1915: İngiliz birlikleri gece boyunca Suvla’dan sessizce çekildi. Anafartalar cephesi tutuldu.' },
    ],
    overview: { x: .30, y: .18 },
    epilogue: '6–7 Ağustos 1915’te Suvla’ya çıkan İngiliz kuvvetleri Anafartalar sırtlarına ulaşamadı. 9–10 Ağustos’taki Türk karşı taarruzları ve 21 Ağustos’taki son İngiliz taarruzunun başarısızlığıyla cephe kilitlendi. İtilaf kuvvetleri 19–20 Aralık gecesi Suvla’yı tahliye etti.',
  },
  ariburnu: {
    id: 'ariburnu', name: 'Arıburnu', sub: 'Anzak Koyu · Nisan–Aralık 1915', hero: 'kemal',
    blurb: 'Avustralya ve Yeni Zelanda kolordusu Arıburnu’na çıkacak. Conkbayırı ve Kocaçimen sırtlarını kaybedersen Boğaz’a giden yol açılır.',
    start: [1915, 3, 18], landingDay: 38, endDay: 277, w: W, h: H,
    land: [[9, 0], [57, 0], [56, 10], [56, 20], [55, 28], [54, 36], [52, 44], [11, 44], [10, 38], [9, 34], [10, 30], [8, 26], [8, 22], [10, 20], [10, 18], [8, 17], [6, 15], [7, 13], [8, 10], [9, 6]],
    far: [[61, 0], [64, 0], [64, 44], [57, 44], [58, 36], [60, 26], [61, 12]],
    lakes: [],
    hills: [[24, 13, 6, 4], [21, 7, 4, 3], [27, 30, 5, 4], [36, 22, 3, 5]],
    forests: [[34, 6, 2.6], [46, 7, 2.4], [30, 23, 2.6], [42, 31, 2.4], [17, 24, 2], [36, 38, 2], [48, 16, 1.6], [32, 15, 1.8]],
    food: [['zeytin', 48, 18], ['zeytin', 49, 18], ['zeytin', 48, 19], ['zeytin', 49, 19], ['koyun', 40, 27], ['koyun', 41, 27], ['bogurtlen', 38, 12], ['bogurtlen', 39, 12]],
    ikmalRow: 24, base: [43, 20], tents: [47, 23], army: 8,
    beaches: [
      { name: 'Anzak Koyu', x0: 9, y0: 15, x1: 13, y1: 22, dir: [-1, 0] },
      { name: 'Kabatepe', x0: 9, y0: 27, x1: 13, y1: 33, dir: [-1, 0] },
      { name: 'Ağıldere', x0: 8, y0: 4, x1: 12, y1: 11, dir: [-1, 0] },
    ],
    raidBeaches: d => d >= 141 ? [0, 1, 2] : [0, 1], raidFrom: 45, raidUntil: 272,
    south: { name: 'Kumtepe yolu', x0: 20, y0: 41, x1: 30, y1: 43 },
    labels: [{ t: 'Adalar Denizi', x: 4, y: 30, sea: true, sz: 22 }, { t: 'Arıburnu', x: 4, y: 14.5, sea: true, sz: 14 }, { t: 'Conkbayırı', x: 24, y: 10.4 }, { t: 'Kocaçimen', x: 21, y: 4.6, sz: 14 },
      { t: 'Kanlısırt', x: 17, y: 20.2, sz: 14 }, { t: 'Kabatepe', x: 15, y: 31, sz: 14 }, { t: 'Bigalı', x: 38, y: 14, sz: 14 }, { t: 'Maydos', x: 51, y: 27.6, sz: 14 },
      { t: 'Çanakkale Boğazı', x: 58.5, y: 40, sea: true, sz: 16 }, { t: 'Anadolu yakası', x: 62.5, y: 8, sz: 13 }],
    script: [
      { d: 0, type: 'msg', text: '18 Mart 1915: İtilaf donanması Boğaz’ı geçemedi. Şimdi karaya çıkmaya hazırlanıyorlar.' },
      { d: 24, type: 'msg', text: 'Casus raporu: Limni’deki Mondros limanında yüzlerce nakliye gemisi toplandı.' },
      { d: 35, type: 'msg', text: 'Gözcüler Adalar Denizi’nde büyük bir filo görüyor. Birliklerini kıyıya yakın mevzilere yerleştir.' },
      { d: 38, type: 'wave', b: 0, n: 8, msg: '25 Nisan 1915, şafak: Anzak birlikleri Arıburnu’na çıkıyor!' },
      { d: 38, type: 'wave', b: 1, n: 3 },
      { d: 40, type: 'wave', b: 0, n: 6, msg: '27 Nisan: Düşman sırtlara tırmanıyor.' },
      { d: 45, type: 'wave', b: 0, n: 7, e: 2, msg: '2 Mayıs: Bombasırt’ta gece taarruzu.' },
      { d: 56, type: 'decision', id: 'gonullu' },
      { d: 62, type: 'decision', id: 'taarruz19' },
      { d: 67, type: 'decision', id: 'ateskes' },
      { d: 102, type: 'wave', b: 1, n: 8, e: 2, msg: '28 Haziran: Kabatepe’de oyalama taarruzu.' },
      { d: 106, type: 'decision', id: 'sicak' },
      { d: 135, type: 'msg', text: 'Keşif raporu: Anzak koyuna geceleri yeni birlikler çıkarılıyor. Büyük bir taarruz yakın!' },
      { d: 141, type: 'wave', b: 0, n: 10, e: 3, msg: '6 Ağustos: Kanlısırt’ta taarruz!' },
      { d: 141, type: 'wave', b: 2, n: 9, e: 2, msg: 'Ağıldere’den Sarı Bayır’a gece yürüyüşü.' },
      { d: 143, type: 'wave', b: 2, n: 10, e: 4, msg: '8 Ağustos: Conkbayırı’na yükleniyorlar.' },
      { d: 145, type: 'decision', id: 'conkbayiri' },
      { d: 156, type: 'wave', b: 2, n: 8, e: 3, msg: '21 Ağustos: Bombasırt (60 rakımlı tepe) çatışmaları.' },
      { d: 188, type: 'decision', id: 'kagni' },
      { d: 253, type: 'decision', id: 'firtina' },
      { d: 271, type: 'tahliye', text: '14 Aralık: Anzak koyunda hareketlilik var; düşman sessizce gemilere biniyor! Kıyıda bıraktıkları ikmali ele geçir.' },
      { d: 277, type: 'win', text: '20 Aralık 1915: Anzak birlikleri gece boyunca Arıburnu’ndan sessizce çekildi. Sırtlar elimizde kaldı.' },
    ],
    overview: { x: .22, y: .42 },
    epilogue: '25 Nisan 1915’te Arıburnu’na çıkan Anzak birlikleri Conkbayırı ve Kocaçimen sırtlarına hâkim olamadı. Ağustos taarruzunda ele geçirilen Conkbayırı 10 Ağustos’ta geri alındı. Anzaklar 19–20 Aralık gecesi sessizce tahliye edildi.',
  },
  seddulbahir: {
    id: 'seddulbahir', name: 'Seddülbahir', sub: 'Yarımadanın ucu · Nisan 1915–Ocak 1916', hero: 'yahya', carsFrom: 78, // 4 Haziran, III. Kirte: zırhlı otomobiller
    blurb: 'İngiliz ve Fransızlar yarımadanın güney ucundaki koylara aynı sabah çıkacak. Alçıtepe düşerse Kilitbahir tabyaları tehlikeye girer.',
    start: [1915, 3, 18], landingDay: 38, endDay: 297, w: W, h: H,
    land: [[8, 0], [58, 0], [56, 10], [52, 18], [47, 25], [42, 30], [37, 33], [34, 35], [30, 37], [24, 37], [18, 35], [14, 30], [12, 24], [10, 16], [9, 8]],
    far: [[64, 8], [64, 44], [40, 44], [45, 40], [51, 35], [57, 28], [61, 18]],
    lakes: [],
    hills: [[30, 9, 7, 4], [24, 20, 4, 3], [40, 18, 3, 4]],
    forests: [[22, 6, 2.4], [36, 4, 2.2], [17, 18, 2], [30, 25, 2.6], [40, 25, 1.8], [51, 3, 2], [26, 31, 1.6], [47, 15, 2.6], [38, 11, 2.2], [52, 12, 1.8]],
    food: [['bogurtlen', 47, 10], ['bogurtlen', 48, 10], ['bogurtlen', 47, 11], ['bogurtlen', 48, 11], ['zeytin', 36, 13], ['zeytin', 37, 13], ['koyun', 44, 10], ['koyun', 51, 9]],
    ikmalRow: 7, base: [42, 4], tents: [46, 7], army: 10,
    beaches: [
      { name: 'Ertuğrul Koyu (V)', x0: 17, y0: 32, x1: 23, y1: 36, dir: [0, 1] },
      { name: 'Teke Burnu (W)', x0: 12, y0: 26, x1: 15, y1: 31, dir: [-1, 0] },
      { name: 'Zığındere (Y)', x0: 9, y0: 10, x1: 12, y1: 15, dir: [-1, 0] },
      { name: 'Morto Koyu (S)', x0: 32, y0: 31, x1: 37, y1: 35, dir: [1, 1] },
    ],
    raidBeaches: () => [0, 1, 2, 3], raidFrom: 45, raidUntil: 290,
    labels: [{ t: 'Adalar Denizi', x: 5, y: 32, sea: true, sz: 22 }, { t: 'Alçıtepe', x: 30, y: 13.6 }, { t: 'Kirte', x: 24, y: 23.8, sz: 15 }, { t: 'Zığındere', x: 15, y: 13, sz: 14 },
      { t: 'Kerevizdere', x: 40, y: 23, sz: 14 }, { t: 'Seddülbahir', x: 24, y: 40, sea: true, sz: 15 }, { t: 'Kilitbahir yolu', x: 50, y: 3, sz: 13 },
      { t: 'Çanakkale Boğazı', x: 50, y: 30, sea: true, sz: 16 }, { t: 'Kumkale (Anadolu)', x: 55, y: 41, sz: 13 }],
    script: [
      { d: 0, type: 'msg', text: '18 Mart 1915: İtilaf donanması Boğaz’ı geçemedi. Şimdi karaya çıkmaya hazırlanıyorlar.' },
      { d: 24, type: 'msg', text: 'Casus raporu: Limni’deki Mondros limanında yüzlerce nakliye gemisi toplandı.' },
      { d: 35, type: 'msg', text: 'Gözcüler Adalar Denizi’nde büyük bir filo görüyor. Koyları tahkim et!' },
      { d: 38, type: 'wave', b: 0, n: 6, msg: '25 Nisan 1915: İngilizler Seddülbahir’in koylarına aynı anda çıkıyor!' },
      { d: 38, type: 'wave', b: 1, n: 5 }, { d: 38, type: 'wave', b: 2, n: 3 }, { d: 38, type: 'wave', b: 3, n: 2 },
      { d: 38, type: 'msg', text: 'Fransız birlikleri Boğaz’ın karşısında Kumkale’ye çıktı.' },
      { d: 41, type: 'wave', b: 0, n: 5, msg: '28 Nisan: I. Kirte Muharebesi.' }, { d: 41, type: 'wave', b: 1, n: 4 },
      { d: 49, type: 'wave', b: 0, n: 7, e: 2, msg: '6 Mayıs: II. Kirte Muharebesi.' }, { d: 49, type: 'wave', b: 1, n: 4 },
      { d: 56, type: 'decision', id: 'gonullu' },
      { d: 78, type: 'wave', b: 0, n: 9, e: 3, msg: '4 Haziran: III. Kirte. Güneyde büyük taarruz.' }, { d: 78, type: 'wave', b: 1, n: 5 },
      { d: 102, type: 'wave', b: 2, n: 9, e: 3, msg: '28 Haziran: Zığındere’de şiddetli çatışma.' },
      { d: 106, type: 'decision', id: 'sicak' },
      { d: 116, type: 'wave', b: 3, n: 8, e: 2, msg: '12 Temmuz: Kerevizdere’de Fransız taarruzu.' },
      { d: 141, type: 'wave', b: 0, n: 9, e: 4, msg: '6 Ağustos: Kirte bağlarında taarruz.' },
      { d: 188, type: 'decision', id: 'kagni' },
      { d: 253, type: 'decision', id: 'firtina' },
      { d: 277, type: 'msg', text: '20 Aralık: Kuzeyde Arıburnu ve Anafartalar tahliye edildi. Şimdi tüm baskı Seddülbahir’de.' },
      { d: 290, type: 'wave', b: 0, n: 9, e: 4, msg: '7 Ocak 1916: Zığındere’de son çatışma.' }, { d: 290, type: 'wave', b: 1, n: 4 },
      { d: 292, type: 'tahliye', text: '3 Ocak 1916: Seddülbahir’de son İtilaf birlikleri gemilere biniyor! Koylarda bırakılan ikmali ele geçir.' },
      { d: 297, type: 'win', text: '9 Ocak 1916: Son İtilaf askerleri de Seddülbahir’den gemilere bindi. Çanakkale geçilemedi.' },
    ],
    overview: { x: .30, y: .80 },
    epilogue: '25 Nisan’da güney ucundaki koylara yapılan çıkarmalar, hedeflenen Alçıtepe’ye hiçbir zaman ulaşamadı. Üç Kirte muharebesi ve yaz boyu süren siper savaşlarının ardından son İtilaf birlikleri 8–9 Ocak 1916 gecesi yarımadadan çekildi ve Çanakkale kara savaşları sona erdi.',
  },
};
const BOGAZ_BASE: FrontDef = {
  id: 'bogaz', name: 'Boğaz', sub: '18 Mart deniz savaşı · Şubat–Mart 1915', hero: 'cevat',
  blurb: 'İtilaf donanması Boğaz’ı zorlayacak. Kıyıya tabya ve ışıldak kur, Nusret ile geceleri mayın dök. Tek bir zırhlı bile dar boğazı geçerse İstanbul yolu açılır.',
  // Yatay şematik harita: solda Adalar Denizi (giriş), sağda Marmara. Üstte Gelibolu yakası (oynanabilir),
  // altta Anadolu yakası. Kanal girişte geniş, Kilitbahir–Çanakkale arasında (x 52–55) daralır; Erenköy Koyu
  // Anadolu kıyısında, girişe yakın bir girintidir.
  start: [1915, 2, 19], landingDay: 1, endDay: 35, w: 70, h: 36,
  land: [[0, 0], [70, 0], [70, 12], [66, 12.5], [62, 13], [58, 14.5], [55, 15.5], [52, 15.5], [49, 14.5], [46, 13.5], [42, 12.5], [38, 12], [34, 11.5], [28, 11], [22, 10.5], [16, 10.5], [10, 11], [4, 11], [0, 11]],
  far: [[0, 36], [70, 36], [70, 23], [66, 22.5], [62, 22], [58, 21], [55, 20.5], [52, 21], [49, 22], [46, 23], [42, 24.5], [38, 26], [34, 28], [30, 29.5], [26, 29.5], [22, 28.5], [18, 27], [14, 25.5], [10, 25], [4, 25], [0, 25]],
  lakes: [],
  hills: [[18, 5, 5, 3], [58, 6, 4, 2.5], [38, 4, 3, 2]],
  forests: [[6, 4, 3], [28, 4, 2.5], [13, 8, 2], [66, 4, 2.5], [51, 3, 2]],
  food: [['zeytin', 24, 7], ['zeytin', 25, 7], ['zeytin', 24, 8], ['bogurtlen', 33, 8], ['bogurtlen', 34, 8], ['koyun', 8, 8], ['koyun', 9, 8]],
  ikmalRow: 12, ikmal: [47, 12], base: [43, 6], tents: [39, 8], army: 0,
  beaches: [], raidBeaches: () => [], raidFrom: 1e9, raidUntil: 0,
  labels: [{ t: 'Adalar Denizi', x: 4.5, y: 18.4, sea: true, sz: 18 }, { t: 'Erenköy Koyu', x: 27, y: 27.6, sea: true, sz: 14 }, { t: 'Kilitbahir', x: 49, y: 11.6, sz: 14 },
    { t: 'Çanakkale', x: 60, y: 25.4, sz: 15 }, { t: 'Dar boğaz', x: 53.5, y: 18.3, sea: true, sz: 11 }, { t: 'Marmara’ya', x: 66.5, y: 17.8, sea: true, sz: 13 },
    { t: 'Rumeli Mecidiye', x: 31, y: 10.2, sz: 12 }, { t: 'Hamidiye', x: 47, y: 26, sz: 12 }, { t: 'Anadolu yakası', x: 20, y: 33, sz: 15 }, { t: 'Gelibolu Yarımadası', x: 22, y: 2.2, sz: 15 }],
  script: [
    { d: 0, type: 'msg', text: '19 Şubat 1915: İtilaf donanması Boğaz’ın giriş tabyalarını bombalıyor. Sıra iç tabyalara gelecek.' },
    { d: 1, type: 'fleet', n: 2, k: 'zirhli', msg: 'Zırhlılar Boğaz’a giriyor! Tabyalar menzile gireni vurur; işçilerle kıyıya yeni tabya kur.' },
    { d: 3, type: 'msg', from: 'Müstahkem Mevki Kumandanlığı', text: 'Nusret’i seç ve geceleri N ile mayın dök. Gözcüler, bombardımandan dönen gemilerin Erenköy Koyu’na saptığını bildiriyor.' },
    { d: 7, type: 'fleet', n: 3, k: 'tarak', msg: 'Gece: mayın tarama gemileri Boğaz’a sokuluyor! Işıldak aydınlatırsa tabyalar onları görür.' },
    { d: 10, type: 'fleet', n: 3, k: 'zirhli', msg: '1 Mart: zırhlılar yeniden Boğaz’da.' },
    { d: 14, type: 'fleet', n: 4, k: 'tarak' },
    { d: 17, type: 'decision', id: 'nusret' },
    { d: 18, type: 'fleet', n: 3, k: 'zirhli' },
    { d: 22, type: 'fleet', n: 4, k: 'tarak', msg: '13 Mart gecesi: taraklar ışıldaklar altında yeniden deniyor.' },
    { d: 25, type: 'msg', text: 'Keşif: Bozcaada açıklarında on altı zırhlı toplandı. Büyük saldırı yakın.' },
    { d: 27, type: 'fleet', n: 4, k: 'zirhli', push: true, msg: '18 Mart 1915, sabah: İngiliz zırhlıları dar boğazı geçmek için ilerliyor!' },
    { d: 28, type: 'fleet', n: 3, k: 'zirhli', push: true, msg: 'Fransız filosu ikinci hatta ilerliyor.' },
    { d: 27, type: 'decision', id: 'seyit' },
    { d: 35, type: 'win', text: 'Mart sonu 1915: İtilaf komutanları Boğaz’ı yalnızca donanmayla geçmekten vazgeçti. “Çanakkale geçilmez.”' },
  ],
  overview: { x: .55, y: .68 },
  epilogue: '18 Mart 1915’te İtilaf donanması Boğaz’ı zorladı. Nusret’in 8 Mart gecesi Erenköy Koyu’na kıyıya paralel döktüğü 26 mayın Bouvet, Irresistible ve Ocean’ı batırdı; başka zırhlılar da ağır yara aldı. Donanma geri çekildi ve İtilaf komutanları Boğaz’ı kara harekâtıyla açmaya karar verdi: 25 Nisan çıkarmaları böyle başladı.',
  // tabyalar: Rumeli Mecidiye ve Namazgâh (bizim yaka); Dardanos, Hamidiye ve Çimenlik (Anadolu yakası). Nusret dar boğazın ardında.
  naval: { passLimit: 1, forts: [[33, 9], [52, 13], [40, 25], [48, 22], [56, 21]], nusret: [62, 17] },
};
/** Kara cephelerinin oyundaki boyutu. Tanımlar 64×44’lük tasarım ızgarasında yazılır, buraya ölçeklenir. */
export const LAND_W = 88, LAND_H = 60;

/**
 * Cephe tanımını yeni harita boyutuna ölçekler: kara, tepe, orman, koy, karargâh ve etiketler birlikte büyür.
 * Bina ve kaynak boyları (kare cinsinden) değişmez; böylece harita genişler, yürüme mesafeleri uzar.
 * Bitişik erzak kaynakları (ör. 2×2 zeytinlik) dağılmasın diye öbeğin ilk karesi ölçeklenir, öbek içi düzen korunur.
 */
export function scaleFront(f: FrontDef, w: number, h: number): FrontDef {
  const sx = w / f.w, sy = h / f.h, sr = (sx + sy) / 2;
  const P = (p: Poly): Poly => p.map(([x, y]) => [x * sx, y * sy]);
  const anchor = f.food.map((_, i) => i);
  for (let i = 0; i < f.food.length; i++) for (let j = 0; j < i; j++)
    if (Math.abs(f.food[i][1] - f.food[j][1]) <= 1 && Math.abs(f.food[i][2] - f.food[j][2]) <= 1) { anchor[i] = anchor[j]; break; }
  return {
    ...f, w, h,
    land: P(f.land), far: P(f.far), lakes: f.lakes.map(P),
    hills: f.hills.map(([x, y, rx, ry]) => [x * sx, y * sy, rx * sx, ry * sy]),
    forests: f.forests.map(([x, y, r]) => [x * sx, y * sy, r * sr]),
    food: f.food.map(([k, x, y], i) => {
      const [, ax, ay] = f.food[anchor[i]];
      return [k, Math.round(ax * sx) + x - ax, Math.round(ay * sy) + y - ay];
    }),
    ikmalRow: Math.round(f.ikmalRow * sy),
    base: [Math.round(f.base[0] * sx), Math.round(f.base[1] * sy)],
    tents: [Math.round(f.tents[0] * sx), Math.round(f.tents[1] * sy)],
    beaches: f.beaches.map(b => ({ ...b, x0: Math.round(b.x0 * sx), y0: Math.round(b.y0 * sy), x1: Math.round((b.x1 + 1) * sx) - 1, y1: Math.round((b.y1 + 1) * sy) - 1 })),
    south: f.south && { ...f.south, x0: Math.round(f.south.x0 * sx), y0: Math.round(f.south.y0 * sy), x1: Math.round((f.south.x1 + 1) * sx) - 1, y1: Math.round((f.south.y1 + 1) * sy) - 1 },
    labels: f.labels.map(l => ({ ...l, x: l.x * sx, y: l.y * sy })),
  };
}

/** Boğaz haritasının kuzeyine eklenen Gelibolu karası (satır). Kanal, gemiler ve tabyalar birbirine göre yerinde kalır. */
export const BOGAZ_DY = 10;

/**
 * Cepheyi dy satır aşağı kaydırır ve üst kenara yeni kara ekler (haritanın kuzeyi derinleşir).
 * Kara poligonunun üst kenarındaki (y = 0) köşeler yerinde kalır; böylece kara kuzeye doğru uzar.
 */
function deepenNorth(f: FrontDef, dy: number): FrontDef {
  const P = (p: Poly): Poly => p.map(([x, y]) => [x, y + dy]);
  return {
    ...f, h: f.h + dy,
    land: f.land.map(([x, y]) => [x, y === 0 ? 0 : y + dy]), far: P(f.far), lakes: f.lakes.map(P),
    hills: f.hills.map(([x, y, rx, ry]) => [x, y + dy, rx, ry]),
    forests: f.forests.map(([x, y, r]) => [x, y + dy, r]),
    food: f.food.map(([k, x, y]) => [k, x, y + dy]),
    ikmalRow: f.ikmalRow + dy, ikmal: f.ikmal && [f.ikmal[0], f.ikmal[1] + dy],
    base: [f.base[0], f.base[1] + dy], tents: [f.tents[0], f.tents[1] + dy],
    beaches: f.beaches.map(b => ({ ...b, y0: b.y0 + dy, y1: b.y1 + dy })),
    south: f.south && { ...f.south, y0: f.south.y0 + dy, y1: f.south.y1 + dy },
    labels: f.labels.map(l => ({ ...l, y: l.y + dy })),
    naval: f.naval && { ...f.naval, forts: f.naval.forts.map(([x, y]) => [x, y + dy]), nusret: [f.naval.nusret[0], f.naval.nusret[1] + dy] },
  };
}

const DEEP = deepenNorth(BOGAZ_BASE, BOGAZ_DY);
// yeni kuzey şeridi (y 0–10): Gelibolu’nun iç kesimi. Tepeler, ormanlar ve biraz erzak; tabyalar için değil, yerleşim için.
const BOGAZ: FrontDef = {
  ...DEEP,
  hills: [...DEEP.hills, [9, 5, 5, 2.5], [47, 4, 4, 2.2], [64, 6, 3, 2]],
  forests: [...DEEP.forests, [22, 3, 2.6], [33, 6, 2.4], [56, 3, 2.2], [3, 7, 2], [40, 2, 1.8]],
  food: [...DEEP.food, ['zeytin', 52, 8], ['zeytin', 53, 8], ['zeytin', 52, 9], ['koyun', 28, 3], ['koyun', 29, 3], ['bogurtlen', 15, 8], ['bogurtlen', 16, 8]],
  labels: DEEP.labels.map(l => l.t === 'Gelibolu Yarımadası' ? { ...l, y: 2.2 } : l).concat([{ t: 'Kilitbahir platosu', x: 47, y: 8.4, sz: 13 }]),
};

/** Kara ve tepeler (x, y) → (W − x, H − y) dönüşümüne göre simetrik olsun diye çokgen ve tepeler tam aynalanır. */
const DW = LAND_W, DH = LAND_H;
const mirP = (p: Poly): Poly => p.map(([x, y]) => [DW - x, DH - y]);
// köşeler kare merkezlerine (x,5 ; y,5) denk gelmesin: yoksa sınırdaki kare iki yanda farklı sınıflanır ve simetri bozulur
const DUEL_TOP: Poly = [[0, 8.13], [12, 6.13], [24, 9.13], [36, 6.13], [50, 8.13], [62, 5.13], [76, 7.13], [88, 6.13]];
const DUEL_HILLS: [number, number, number, number][] = [[26, 16, 5, 3], [30, 42, 4, 3]];

/** PvP: Kilitbahir düellosu. Batı (oyuncu 0) ve doğu (oyuncu 1) karargâhları; ortada çekişmeli bir sırt. */
const DUELLO: FrontDef = {
  id: 'duello', name: 'Kilitbahir (çevrimiçi)', sub: 'İki oyuncu · çevrimiçi',
  blurb: 'İki komutan, aynı kuvvetlerle. Ortadaki sırtı tutan ve karşı karargâhı ilk düşüren kazanır.',
  start: [1915, 5, 1], landingDay: 0, endDay: 100000, w: DW, h: DH, pvp: true,
  land: [...DUEL_TOP, ...mirP(DUEL_TOP)], far: [], lakes: [],
  hills: [[44, 30, 7, 3.5], ...DUEL_HILLS, ...DUEL_HILLS.map(([x, y, rx, ry]) => [DW - x, DH - y, rx, ry] as [number, number, number, number])],
  forests: [[18, 15, 2.6], [20, 45, 2.6], [33, 27, 2.2], [13, 20, 2], [36, 12, 2], [38, 48, 2.2]],
  food: [['zeytin', 16, 25], ['zeytin', 17, 25], ['zeytin', 16, 26], ['koyun', 12, 37], ['koyun', 13, 37], ['bogurtlen', 22, 33], ['bogurtlen', 23, 33], ['koyun', 40, 21], ['koyun', 41, 21]],
  ikmalRow: 34, ikmal: [5, 34], base: [8, 27], tents: [12, 32], army: 4,
  slots: [{ base: [8, 27], tents: [12, 32], ikmal: [5, 34] }], sets: { 1: [0] },
  beaches: [], raidBeaches: () => [], raidFrom: 1e9, raidUntil: 0,
  labels: [{ t: 'Kilitbahir sırtı', x: 44, y: 26.4, sz: 14 }, { t: 'Boğaz', x: 44, y: 3, sea: true, sz: 16 }, { t: 'Saros', x: 44, y: 58, sea: true, sz: 16 }],
  script: [], overview: { x: .5, y: .5 }, epilogue: '',
};

// Meydan: 2v2–4v4 için daha büyük, yine 180° simetrik harita. Taraf 0’ın beş yerleşim yeri batı kıyısı boyunca dizilir;
// takım büyüklüğüne göre bunların bir kısmı kullanılır. Yerleşim yerlerinin y’leri (MH − 3 − y) dönüşümüne göre kendi içinde de simetrik:
// böylece karşı takımın karargâhları aynı hizalara düşer.
const MW = 120, MH = 80;
const mirM = (p: Poly): Poly => p.map(([x, y]) => [MW - x, MH - y]);
const MEY_TOP: Poly = [[0, 7.13], [14, 5.13], [28, 8.13], [42, 6.13], [56, 9.13], [70, 6.13], [84, 8.13], [98, 5.13], [112, 7.13], [120, 6.13]];
const MEY_HILLS: [number, number, number, number][] = [[32, 26, 4, 3], [44, 62, 4, 3], [50, 12, 4, 2.5]];
const MEY_Y = [12, 28, 38, 49, 65];
const MEY_SLOTS: PvpSlot[] = MEY_Y.map((y, i) => ({ base: [8, y], tents: i >= 3 ? [12, y - 3] : [12, y + 5], ikmal: [4, y + 1] }));
const MEYDAN: FrontDef = {
  id: 'meydan', name: 'Kilitbahir Meydanı (çevrimiçi)', sub: 'Takım maçı · çevrimiçi',
  blurb: 'İki takım, her oyuncuya aynı kuvvetler. Takım arkadaşlarınla birlikte ortadaki sırtı tut; karşı takımın bütün karargâhlarını düşüren kazanır.',
  start: [1915, 5, 1], landingDay: 0, endDay: 100000, w: MW, h: MH, pvp: true,
  land: [...MEY_TOP, ...mirM(MEY_TOP)], far: [], lakes: [],
  hills: [[60, 40, 8, 4], ...MEY_HILLS, ...MEY_HILLS.map(([x, y, rx, ry]) => [MW - x, MH - y, rx, ry] as [number, number, number, number])],
  forests: [[22, 12, 2.4], [24, 33, 2.4], [22, 45, 2.2], [24, 60, 2.4], [36, 17, 2.2], [38, 40, 2.6], [34, 68, 2.2], [50, 27, 2], [48, 53, 2]],
  food: [
    ...MEY_Y.flatMap((y): FrontDef['food'] => [['zeytin', 16, y - 1], ['zeytin', 17, y - 1], ['zeytin', 16, y], ['koyun', 14, y + 3], ['koyun', 15, y + 3]]),
    ['bogurtlen', 30, 21], ['bogurtlen', 31, 21], ['bogurtlen', 30, 57], ['bogurtlen', 31, 57], ['koyun', 44, 33], ['koyun', 45, 33], ['koyun', 44, 46], ['koyun', 45, 46],
  ],
  ikmalRow: 13, ikmal: MEY_SLOTS[0].ikmal, base: MEY_SLOTS[0].base, tents: MEY_SLOTS[0].tents, army: 4,
  slots: MEY_SLOTS, sets: { 1: [2], 2: [1, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4] },
  beaches: [], raidBeaches: () => [], raidFrom: 1e9, raidUntil: 0,
  labels: [{ t: 'Kilitbahir sırtı', x: 60, y: 35.4, sz: 14 }, { t: 'Boğaz', x: 60, y: 3, sea: true, sz: 16 }, { t: 'Saros', x: 60, y: 78, sea: true, sz: 16 }],
  script: [], overview: { x: .5, y: .5 }, epilogue: '',
};

const SCALED_LAND = Object.fromEntries(Object.entries(LAND_FRONTS).map(([k, f]) => [k, scaleFront(f, LAND_W, LAND_H)])) as typeof LAND_FRONTS;
export const FRONTS: Record<FrontId, FrontDef> = { ...SCALED_LAND, bogaz: BOGAZ, duello: DUELLO, meydan: MEYDAN };
/** PvP haritası: 1v1 düello, daha kalabalık maçlar meydan. */
export const pvpFront = (teamSize: number): FrontId => teamSize > 1 ? 'meydan' : 'duello';

// cepheden hikâyeleri senaryoya ekle: her hikâye, gününden sonraki ilk olayın önüne girer (mevcut sıra bozulmaz)
for (const [id, s] of Object.entries(STORIES)) {
  const F = FRONTS[s.front], i = F.script.findIndex(e => e.d > s.d);
  F.script = [...F.script]; F.script.splice(i < 0 ? F.script.length : i, 0, { d: s.d, type: 'story', id });
}
export const FRONT_ORDER: FrontId[] = ['bogaz', 'ariburnu', 'seddulbahir', 'anafartalar']; // harekât sırası: tarihteki sırayla
