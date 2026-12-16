// Simülasyonun tüm veri tipleri. Simülasyon DOM bilmez; aynı kod tarayıcıda, testte ve ileride sunucuda koşar.

export type ResKind = 'erzak' | 'kereste' | 'cephane';
export type Res = Record<ResKind, number>;
export type Cost = Partial<Res>;

export type OurUnitKind = 'isci' | 'piyade' | 'mg' | 'sipahi' | 'kagni' | 'nusret' | 'bombaci' | 'keskin' | 'komutan';
export type EnemyKind = 'inf' | 'elite' | 'oto';
/** Cephenin kahramanı (karargâhta eğitilen komutan). */
export type HeroId = 'kemal' | 'cevat' | 'yahya';
export type UnitKind = OurUnitKind | EnemyKind;
export type BuildingKind = 'karargah' | 'cadir' | 'kisla' | 'ahir' | 'depo' | 'tarla' | 'dalyan' | 'siper' | 'topcu' | 'sihhiye' | 'siginak' | 'kule' | 'tabya' | 'isildak' | 'tayyare';
/** Erzak kaynakları Çanakkale’nin ürünleri: zeytinlik, böğürtlen çalısı, koyun sürüsü, buğday tarlası. Ganimet: tahliyede düşmanın bıraktığı ikmal. */
export type NodeKind = 'tree' | 'zeytin' | 'bogurtlen' | 'koyun' | 'ikmal' | 'tarla' | 'ganimet';
export type FrontId = 'anafartalar' | 'ariburnu' | 'seddulbahir' | 'bogaz' | 'duello' | 'meydan';
/** Taraf (takım): 0 Osmanlı (hikâyede tek oyuncu), 1 İtilaf (hikâyede yapay zekâ, PvP’de karşı takım). Düşmanlık tarafa göredir. */
export type Side = 0 | 1;
/** PvP oyuncu numarası (0–7). Çift numaralılar taraf 0’da, tek numaralılar taraf 1’de. Hikâyede yalnızca 0. */
export type Pid = number;
/** Düelloda oyuncunun ülkesi. tr: Osmanlı; ötekiler İtilaf. Yalnızca görünümü değiştirir, kurallar aynıdır. */
export type Nation = 'tr' | 'gb' | 'fr' | 'au' | 'nz';

/** Birimin o anki işi. Çizim tarafı animasyonu buna göre seçer. */
export type UnitState = 'idle' | 'move' | 'attack' | 'gather' | 'return' | 'build' | 'repair';
/** Son yapılan eylem (animasyon ve ses için): ateş, toplama vuruşu, çekiç. */
export type UnitAct = '' | 'fire' | 'gather' | 'build';

export interface Pt { x: number; y: number }

/** Keşif uçuşu: meydandan hedefe uçar, döner; geçtiği şerit bir süre sisten açılır. */
/** ph: 'roll' pistte kalkış koşusu, 'air' havada, 'land' alçalıp piste iniş. alt: yükseklik (0 yerde … 1). v: hız. hx/hy: dönüşte yaklaşma noktası. */
export interface Sortie { id: number; x: number; y: number; tx: number; ty: number; hx: number; hy: number; back: boolean; ph?: 'roll' | 'air' | 'land'; alt?: number; v?: number; bid?: number }
/** Gözcü uçağı: haritayı batıdan doğuya geçer, gördüğü binaları donanmaya bildirir; makineli tüfek düşürebilir. */
export interface Plane { id: number; x: number; y: number; vx: number; hp: number; seen: number[] }

export interface Unit {
  id: number;
  k: UnitKind;
  side: Side;               // 0: biz, 1: düşman (PvP’de karşı takım)
  own?: Pid;                 // PvP: sahibi oyuncu; yoksa side (hikâye ve 1v1’de hep böyle)
  x: number; y: number;      // dünya pikseli
  hp: number;
  cd: number;                // atış bekleme
  s: UnitState;
  path: Pt[];
  tgt: number;               // >0 birim id, <0 bina id (düşman için)
  node: number;              // toplanan kaynak
  bid: number;               // inşa ya da tamir edilen bina
  carry: number;
  ck: ResKind | '';
  gt: number;                // toplama sayacı
  re: number;                // yeniden yol arama sayacı
  face: 1 | -1;
  auto: boolean;             // otomatik mi saldırıyor
  act: UnitAct;              // son eylem
  actT: number;              // son eylemin tick'i
  lx: number; ly: number; stuck: number; mv: number; // takılma tespiti: son konum, sayaç, hareket denemesi
  run: number;               // sipahi: hücum için katedilen mesafe
  mor: number;               // moral (0–100): kayıp, açlık, yalnızlık düşürür; karargâh, zafer yükseltir
  bay: number;               // piyade: süngü hücumunun bittiği tick (0: yok)
  retreat?: boolean;         // düşman: tahliyede gemiye dönüyor
  ins?: number;              // komutanın taarruz emri: bu tick'e kadar geri çekilmez, daha sert vurur
  guard?: number;            // komutanın savunma emri: bu tick'e kadar yarı hasar alır
  am?: Pt | null;            // hücumla ilerle: varış noktası (yolda düşmanla çatışır, sonra devam eder)
}

export interface QueueItem { k: OurUnitKind; p: number }
export interface Building {
  id: number;
  k: BuildingKind;
  tx: number; ty: number;    // sol üst kare
  hp: number;
  done: boolean;
  prog: number;
  q: QueueItem[];
  cd: number;
  rally: (Pt & { node: number }) | null;
  lv?: number;  // tabya ya da gözcü kulesi seviyesi (1–3); yoksa 1
  shot?: number; // topçu: son ateş ettiği tick (karşı batarya için)
  xp?: number;  // tabya: batırdığı gemi sayısı (son isabet)
  side?: Side;  // tarafı; yoksa 0 (hikâyede bütün binalar bizim)
  own?: Pid;    // PvP: sahibi oyuncu; yoksa side
}

export interface ResNode {
  id: number;
  kind: NodeKind;
  res: ResKind;
  amt: number;
  max: number;               // başlangıç miktarı (bilgi paneli için)
  tx: number; ty: number; w: number; h: number;
  block: boolean;
  bid: number;               // tarla ise bağlı bina
}

export type FxKind = 'shot' | 'eshot' | 'mg' | 'shell' | 'bboom' | 'die' | 'chop' | 'pick' | 'deposit' | 'hammer'
  | 'built' | 'trained' | 'landing' | 'alarm' | 'wreck' | 'slash' | 'charge' | 'baa' | 'demolish' | 'loot' | 'embark' | 'heal' | 'rout' | 'bayonet' | 'lagim' | 'defuse' | 'mine' | 'sink' | 'pass' | 'letter' | 'shiphit' | 'splash' | 'repaired' | 'horn' | 'incoming'
  | 'grenade' | 'hero' | 'plane' | 'down' | 'car' | 'recon' | 'hill';
export interface Fx { t: FxKind; ax?: number; ay?: number; bx: number; by: number; side?: 0 | 1; o?: Pid /* sahibi oyuncu (PvP) */; k?: string }

/** Düşman gemisi: zırhlı (bombardıman, geçmeye çalışır) ya da tarak (mayın tarama gemisi). */
export interface Ship { id: number; k: 'zirhli' | 'tarak'; name: string; x: number; y: number; hp: number; cd: number; lane: number; push: boolean; stay: number; back: boolean; hitBy?: number /* son isabet eden tabya */ }
/** text: Türkçesi. m/a: msg.ts’teki kalıp ve değişkenleri (istemci bunlardan çevirir). */
export interface LogEntry { day: number; text: string; kind: 'info' | 'warn' | 'bad' | 'good' | 'letter'; from?: string; p?: Pid /* PvP: yalnızca bu oyuncuya ait */; m?: string; a?: Record<string, string | number> }

export interface Spawn { k: EnemyKind; beach: number; x: number; y: number; at: number }

/** Oyuncu komutu. p: komutu veren oyuncu (yoksa 0; SYS ise sunucu). Online’da p’yi sunucu doldurur; istemcinin yazdığına güvenilmez. */
export type Command = (CommandBody | SysCommand) & { p?: Pid };
/**
 * Sunucunun karelere koyduğu komutlar (p = SYS). İstemci bunları yollayamaz (cleanCmd tanımaz).
 * ctl: bağlantısı kopan oyuncunun (of) her şeyi takım arkadaşına (to) geçer; of dönerse to ile birlikte yönetir.
 * gg: takımın bütün oyuncuları maçı bıraktı; o taraf kaybeder.
 */
export type SysCommand = { t: 'ctl'; of: Pid; to: Pid } | { t: 'gg'; team: Side };
export type CommandBody =
  | { t: 'start' }
  | { t: 'decide'; i: number }
  | { t: 'move'; ids: number[]; x: number; y: number }
  | { t: 'amove'; ids: number[]; x: number; y: number }
  | { t: 'bayonet'; ids: number[] }
  | { t: 'ability' } // kahramanın özel yeteneği
  | { t: 'recon'; x: number; y: number } // tayyare meydanından keşif uçuşu
  | { t: 'mine'; ids: number[] }
  | { t: 'attack'; ids: number[]; target: number } // target > 0 birim id, < 0 bina id (PvP’de düşman binası)
  | { t: 'gather'; ids: number[]; node: number }
  | { t: 'build'; ids: number[]; k: BuildingKind; tx: number; ty: number }
  | { t: 'help'; ids: number[]; bid: number }
  | { t: 'repair'; ids: number[]; bid: number } // işçiler hasarlı binayı onarır
  | { t: 'dropoff'; ids: number[] }
  | { t: 'train'; bid: number; k: OurUnitKind }
  | { t: 'cancel'; bid: number }
  | { t: 'rally'; bid: number; x: number; y: number; node: number }
  | { t: 'stop'; ids: number[] }
  | { t: 'demolish'; bid: number }
  | { t: 'upgrade'; bid: number } // tabyayı ya da gözcü kulesini bir seviye yükselt
  | { t: 'tanri'; op: TanriOp }; // god modu (test hileleri)

/** God modu işlemleri: kaynak, ölümsüzlük, anında inşa, asker, düşmanları sil, gün/gece atla, kazan/kaybet. */
export type TanriOp = 'kaynak' | 'olumsuz' | 'hizli' | 'asker' | 'temizle' | 'gun' | 'gece' | 'kazan' | 'kaybet';

export type Status = 'intro' | 'play' | 'won' | 'lost';
/** Zorluk: 0 kolay, 1 orta, 2 zor. */
export type Zorluk = 0 | 1 | 2;

export interface MapData {
  w: number; h: number;
  /** 0 çayır, 1 kum, 2 deniz, 3 tepe, 4 karşı kıyı (Anadolu, girilemez), 5 tuzla/bataklık */
  t: Uint8Array;
}

/** PvP: oyuncu başına istatistik (dizinin i’nci elemanı i numaralı oyuncunun). */
export interface DuelStats { lost: number[]; trained: number[]; bldLost: number[]; built: number[]; gathered: number[] }
/** PvP oyuncusu. as: kimin birliklerini yönetiyor (kendisi; ya da dönüşte, birliklerini devralan takım arkadaşı). */
export interface Player { team: Side; res: Res; as: Pid; hungry?: boolean }
export interface Stats {
  kills: number; lost: number; built: number; bldLost: number; trained: number; loot: number; escaped: number;
  gathered: Res;
}
/** Günlük örnek: oyun sonu grafikleri için. */
export interface DaySample { d: number; army: number; workers: number; enemy: number; res: number }

export interface GameState {
  front: FrontId;
  /** 'pvp': çok oyunculu maç, 1v1’den 4v4’e (senaryo, yapay zekâ, karar ve hikâye yok). Yoksa hikâye modu. */
  mode?: 'pvp';
  /** PvP: oyuncular (kaynakları, takımları). Hikâyede yok: kaynak res’tedir. */
  pl?: Player[];
  /** PvP: kazanan taraf (takım). status ('won' ya da 'lost') taraf 0’ın gözünden yazılır. */
  winner?: Side;
  /** PvP: oyuncu başına istatistik; oyun sonu tablosu için. */
  pst?: DuelStats;
  /** PvP: oyuncuların ülkeleri. Yalnızca çizim için; simülasyon kullanmaz. */
  nat?: Nation[];
  zor: Zorluk;
  map: MapData;
  seed: number;
  t: number;
  day: number;
  status: Status;
  res: Res;
  units: Unit[];
  blds: Building[];
  nodes: ResNode[];
  uIdx: Map<number, Unit>;
  nid: number;
  block: Uint8Array;
  flow: Int32Array;
  cover: Uint8Array;
  dirty: boolean;
  si: number;
  nextRaid: number;
  nextBomb: number;
  bomb: (Pt & { day: number; cb?: boolean /* karşı batarya: dar alana daha çok mermi */ }) | null;
  nextAssault?: number; // bir sonraki büyük taarruz günü (eski kayıtlarda yok)
  shells: (Pt & { at: number })[];
  spawns: Spawn[];
  quietUntil: number;
  flags: Record<string, boolean>;
  extra: { d: number; beach: number; n: number; e: number }[];
  /** Düşmanın kazdığı lağımlar: at tick’inde patlar; yanında duran işçi prog’u doldurursa söner. */
  lagim: (Pt & { id: number; at: number; prog: number })[];
  /** 18 Mart cephesi: Boğaz’daki düşman gemileri, döşenmiş mayınlar, geçen gemi sayısı. */
  ships: Ship[];
  /** Kahraman: kaç kez düştü, en son hangi gün düştü, yeteneği hangi tick'te hazır. Eski kayıtlarda yok. */
  hero?: { lost: number; deadDay: number; ready: number };
  /** Tepeler (FrontDef.hills sırasıyla): own tutan taraf (−1 kimse), by ele geçirmeye çalışan, prog ilerleme (tick). */
  hills?: { own: -1 | 0 | 1; by: -1 | 0 | 1; prog: number }[];
  /** Cevat Bey'in tabya ateşi: bu tick'e kadar tabyalar iki kat hızlı ateş eder. */
  tabyaRush?: number;
  /** Gözcü uçakları (hikâye, kara cepheleri). */
  planes?: Plane[];
  nextPlane?: number;
  /** Bizim keşif uçuşlarımız: havadaki tayyare, açtığı yerler, bir sonraki uçuşun hazır olduğu tick. */
  sorties?: Sortie[];
  reveals?: { x: number; y: number; until: number }[];
  reconReady?: number;
  /** Gönderilen zırhlı otomobil sayısı. */
  carsSent?: number;
  /** Son baskının koyu: düşman aynı koya art arda gelmeyi sevmez. */
  lastBeach?: number;
  /** Keşif uçağının tespit ettiği yer: bir sonraki bombardıman buraya. */
  spot?: Pt | null;
  mines: (Pt & { id: number })[];
  passed: number;
  nextLagim: number;
  pending: string | null;
  log: LogEntry[];
  fx: Fx[];
  stats: Stats;
  hist: DaySample[];
  endText?: string;
}
