import type { BuildingKind, Cost, EnemyKind, HeroId, OurUnitKind } from './types';

/** Kare (tile) boyutu, dünya pikseli. */
export const TS = 32;

export interface OurUnitDef { name: string; hp: number; spd: number; cost: Cost; time: number; range?: number; dmg?: number; cd?: number; hit?: number; desc: string; carry?: number; only?: 'cephane'; splash?: number }
export interface EnemyDef { name: string; hp: number; spd: number; range: number; dmg: number; cd: number; hit: number }
export interface BuildingDef {
  name: string; w: number; h: number; hp: number; cost?: Cost; time: number;
  pop?: number; drop?: boolean; walk?: boolean; trains?: OurUnitKind[]; food?: number;
  range?: number; dmg?: number; cd?: number; splash?: number; hit?: number; desc: string;
  coast?: boolean;   // denize komşu kurulmalı
  income?: number;   // kendiliğinden erzak (tick başına)
  heal?: number;     // sıhhiye: yakındaki yaralıya tick başına verilen can
  healR?: number;    // sıhhiye: iyileştirme mesafesi (bina kenarından, dünya pikseli)
  shelter?: number;  // sığınak: bu mesafedeki askerler donanma bombardımanından etkilenmez (bina kenarından, piksel)
  sight?: number;    // görüş (kare); verilmezse binanın varsayılan görüşü
  naval?: boolean;   // tabya: kara birliklerine değil Boğaz’daki gemilere ateş eder
  beam?: number;     // ışıldak: gece bu mesafedeki gemiler aydınlanır, tabyalar onları vurabilir
}

export const CFG = {
  TICK_MS: 100,
  DAY: 150,          // bir oyun günü kaç tick (15 sn); Boğaz ve PvP'de
  DAY_LAND: 75,      // hikâyenin kara bölümlerinde bir takvim günü (7,5 sn): bölümler yarı sürede biter
  POP_MAX: 80,
  GATHER: 2,         // kaç tick'te 1 birim kaynak
  CARRY: 10,
  AGGRO: 210,
  EAGGRO: 230,
  /** Zırh: bu hasarın altındaki vuruşlar (tüfek, makineli) zırhlı otomobile yalnızca bu oranda işler. */
  ARMOR_MIN: 10, ARMOR_MUL: .3, CARS_MAX: 4,
  /** Kahraman (komutan): aura, emir, düşerse. */
  HERO: {
    /** Kahramanın bedeli (toplam: Mustafa Kemal 5000, diğerleri 2500). CFG.U.komutan.cost yalnızca yedek. */
    cost: { kemal: { erzak: 3000, cephane: 2000 }, cevat: { erzak: 1500, cephane: 1000 }, yahya: { erzak: 1500, cephane: 1000 } } as Record<HeroId, Cost>,
    arriveMor: .25,   // komutan cepheye gelince bütün askerlerin morali bu oranda artar (Mustafa Kemal: tam moral)
    aura: 190,        // bu mesafedeki askerlerimize etki eder (piksel)
    auraHit: .1,      // isabet artışı
    auraMor: 12,      // moral hedefi artışı
    cd: 3,            // emir bekleme süresi (gün)
    dur: 300,         // emrin süresi (tick, 30 sn)
    insDmg: 1.25,     // taarruz emri: hasar çarpanı
    guardMul: .5,     // savunma emri: alınan hasar çarpanı
    lostMor: 20,      // kahraman düşerse bütün askerlerin morali bu kadar düşer
    again: 5,         // düşen kahraman bu kadar gün sonra yeniden eğitilebilir
    costUp: .5,       // her düşüşte bedel bu oranda artar
  },
  /** Gözcü uçağı. */
  /** Bizim keşif uçuşumuz (tayyare meydanı). */
  RECON: { cost: { cephane: 40 }, cd: 2, lostCd: 4, spd: 4.5, acc: .18, approach: 130, sight: 7, trail: 6, keep: 300, shipAA: 190, shipP: .06, infAA: 130, infP: .008 },
  PLANE: { hp: 45, spd: 2.6, spot: 260, aa: 200, aaDmg: 4, aaHit: .45, first: 10, every: [16, 13, 10] },
  // Topçu (hikâye): her atış cephane ister, çok yakına ateş edemez, mermi hedefin çevresine dağılır.
  // Ateş eden batarya düşman donanmasının öncelikli hedefi olur (karşı batarya).
  TOPCU_AMMO: 2,       // atış başına cephane
  TOPCU_MIN: 80,       // bundan yakındaki düşmana ateş edemez (piksel)
  TOPCU_SCATTER: 34,   // merminin hedeften en çok sapması (piksel, her eksende)
  COUNTER_P: .7,       // son iki günde ateş etmiş batarya varsa bombardımanın ona yönelme olasılığı
  ELITE_HUNT: .45,     // hücum birlikleri topçu ve kuleye uzaklığı bu çarpanla görür (onları öncelikle hedefler)
  RATION: .15,       // PvP: asker başına günlük erzak (tayın); işçi ve kağnı yemez
  RATION_STORY: [.25, .3, .5], // hikâye: asker başına günlük erzak, zorluğa göre (büyük ordunun bedeli olsun)
  /** Hikâye ekonomisi: toplama hızı çarpanı (kaynağın tick sayısı bununla çarpılır; büyük = yavaş). İkmal iskelesi cephanesi ayrıca yavaş. */
  ECO: { gather: [1, 1.1, 1.25], ikmal: [1.15, 1.3, 2] },  // zorluğa göre (Kolay, Orta, Zor)
  /** Hikâye: bir bölümde kurulabilecek en çok sayı (topçu bataryası, tayyare meydanı). Yıkılan sayılmaz. */
  LIMIT: { topcu: 4, tayyare: 1 } as Partial<Record<string, number>>,
  HILL_RANGE: 1.25,  // tutulan tepedeki atıcının menzil çarpanı
  HILL_HIT: .1,      // tutulan tepedeki atıcının isabet bonusu
  HILL_TOP: .5,      // zirve: tepe elipsinin bu oranı (ele geçirmek için orada durulur)
  HILL_CAP: 50,      // zirvede tek başına bu kadar tick (5 sn) duran taraf tepeyi alır
  CYCLE: 900,        // gece-gündüz döngüsü (tick, 90 sn): takvim gününden bağımsız; oyun şafakla başlar
  NIGHT_FROM: 2 / 3, // döngünün bu kesrinden sonrası gecedir: 60 sn gündüz, 30 sn gece
  LETTER_EVERY: 13,  // kaç günde bir siper mektubu
  LAGIM_EVERY: 28,   // düşman lağımları arası (gün, + rastgele)
  LAGIM_REACH: 420,  // lağım ancak düşmanın bu kadar yakınındaki mevziye kazılır
  LAGIM_DAYS: 5,     // lağımın patlamasına kalan süre (gün)
  LAGIM_R: 44,       // işçinin lağımı söndürmek için durması gereken mesafe
  LAGIM_WORK: 60,    // söndürmek için gereken işçi-tick
  MOR_LOSS: 4,       // yakında düşen her arkadaş için moral kaybı
  MOR_KILL: 3,       // yakında öldürülen her düşman için moral kazancı
  BAYONET_MOR: 40,   // süngü hücumu için gereken en az moral
  // tamir: hasarlı bina işçiyle onarılır, harcanan can oranında malzeme gider
  REPAIR_COST: .5,   // sıfırdan tam onarım, binanın inşa maliyetinin bu kesrine mal olur
  REPAIR_TIME: 1.5,  // tek işçiyle sıfırdan tam onarım = inşa süresi × bu (tick)
  REPAIR_MIN: 120,   // onarım süresi için en kısa inşa süresi (karargâh hazır gelir, süresi 1)
  REPAIR_HQ: { kereste: 200 } as Cost, // karargâhın inşa maliyeti yok: onarımı bunun üzerinden hesaplanır
  // 18 Mart: deniz savaşı
  SHIP: { // hız: yatay Boğaz haritası uzun (girişten dar boğaza ~55 kare); 18 Mart filosu birkaç günde ulaşabilmeli
    zirhli: { hp: 1000, spd: 4.2, range: 330, dmg: 50, cd: 48 },
    tarak: { hp: 150, spd: 4, range: 0, dmg: 0, cd: 0 },
  },
  /** Tabya seviyeleri: menzil (piksel) ve hasar; yükseltme bedeli; kendiliğinden seviye için toplam batırılan gemi. */
  /**
   * Gözcü kulesi seviyeleri: 1 gözcü kulesi · 2 rasat istasyonu · 3 telemetre ve telgraf.
   * sight: görüş (kare; tepede +3). hit: kulenin gördüğü gemiye ateş eden tabyanın isabet artışı.
   * range: kulenin gördüğü gemiye karşı tabya menzili çarpanı (telgrafla bütün tabyalara bildirilir).
   */
  KULE_LV: {
    sight: [12, 16, 20], hit: [0, .15, .15], range: [1, 1, 1.1],
    cost: [{}, { kereste: 80, cephane: 40 }, { kereste: 120, cephane: 100 }] as Partial<Record<'erzak' | 'kereste' | 'cephane', number>>[],
  },
  TABYA_LV: {
    range: [300, 360, 420], dmg: [70, 80, 95],
    cost: [{}, { kereste: 60, cephane: 120 }, { kereste: 100, cephane: 200 }] as Partial<Record<'erzak' | 'kereste' | 'cephane', number>>[],
    xp: [0, 2, 4],
  },
  MINE_COST: 25,     // mayın başına cephane
  MINE_MAX: 24,      // haritada en çok kaç mayın
  MINE_DMG: 1000,    // zırhlıya mayın hasarı: tam can, mayın zırhlıyı batırır (18 Mart: Bouvet, Irresistible, Ocean)
  MINE_R: 24,        // mayına çarpma mesafesi
  PASS_COL: 60,      // bu sütunun doğusuna çıkan gemi dar boğazı geçmiş (Marmara’ya ulaşmış) sayılır
  STAY_DAYS: 3,      // bombardıman gemisi ateş hattında kaç gün kalır
  /** Zorluk ayarları; dizinin sırası kolay, orta, zor. */
  ZOR: {
    ad: ['Kolay', 'Orta', 'Zor'],
    wave: [1, 1.8, 2.6],    // çıkarma ve baskın dalgalarındaki asker çarpanı
    raid: 2,                // baskın ve büyük taarruzlar ayrıca bu kadar kalabalık (tarihî çıkarmalar değil)
    tough: [1, 1.2, 1.5],   // düşman askerinin aldığı hasar bu sayıya bölünür (dayanıklılık)
    elite: [0, .1, .25],    // dalgadaki piyadenin bu oranı ayrıca hücum birliğine döner
    raidGap: [10, 9, 8],    // iki küçük baskın arasındaki en kısa gün
    assaultGap: [26, 22, 18], // iki büyük taarruz arasındaki en kısa gün
    fleet: [-1, 0, 2],      // Boğaz: her filoya eklenen (ya da çıkarılan) gemi
    score: [.8, 1, 1.3],    // puan çarpanı
  },
  MOR_BREAK: 25,     // bu moralin altındaki asker çatışmayı bırakıp çekilir
  BLD_DMG: .5,       // PvP: tüfek ve kılıç binaya bu oranda işler (bina yıkmak için top daha iyi)
  BLD_DMG_TOP: 2,    // PvP: topçunun binaya vurduğu hasar çarpanı
  PVP_RES: { erzak: 200, cephane: 150, kereste: 200 }, // PvP: iki oyuncunun başlangıç kaynakları
  BAYONET_T: 80,     // süngü hücumu süresi (tick)
  BAYONET: { name: 'Süngü', hp: 40, spd: 3.4, range: 22, dmg: 9, cd: 8, hit: .8, cost: {}, time: 0, desc: 'Süngü hücumu' } as OurUnitDef,
  U: {
    isci: { name: 'İşçi', hp: 25, spd: 3, cost: { erzak: 50 }, time: 50, desc: 'Kaynak toplar, bina kurar' },
    piyade: { name: 'Piyade', hp: 40, spd: 2.6, range: 150, dmg: 6, cd: 12, hit: .7, cost: { erzak: 40, cephane: 15 }, time: 60, desc: 'Temel muharebe birliği' },
    mg: { name: 'Makineli tüfek', hp: 55, spd: 1.7, range: 190, dmg: 4, cd: 3, hit: .45, cost: { cephane: 60, kereste: 40 }, time: 90, desc: 'Yavaş, uzun menzil, seri atış' },
    sipahi: { name: 'Sipahi', hp: 75, spd: 4.4, range: 24, dmg: 11, cd: 9, hit: .85, cost: { erzak: 70, cephane: 20 }, time: 80, desc: 'Hızlı süvari: yakın dövüş, uzaktan gelince hücum bonusu' },
    nusret: { name: 'Nusret', hp: 160, spd: 5, cost: {}, time: 0, carry: 0, desc: 'Mayın gemisi. Yalnızca denizde yüzer; geceleri mayın döker (mayın başına 25 cephane).' },
    bombaci: { name: 'Bombacı', hp: 40, spd: 2.6, range: 80, dmg: 12, cd: 24, hit: .9, splash: 34, cost: { erzak: 45, cephane: 35 }, time: 70, desc: 'El bombası atar: kısa menzil, alan hasarı. Siperdeki kalabalığa ve zırhlı otomobile karşı etkili.' },
    keskin: { name: 'Keskin nişancı', hp: 30, spd: 2.4, range: 270, dmg: 24, cd: 45, hit: .85, cost: { erzak: 60, cephane: 30 }, time: 90, desc: 'Çok uzun menzil, yavaş ama sert atış. Ateş edene kadar düşman onu fark etmez.' },
    komutan: { name: 'Komutan', hp: 240, spd: 2.8, range: 170, dmg: 9, cd: 10, hit: .85, cost: { erzak: 400, cephane: 250 }, time: 300, desc: 'Cephenin kahramanı. Çevresindeki askerler daha isabetli vurur, morali yüksek kalır. Özel bir emri vardır.' },
    kagni: { name: 'Kağnı', hp: 45, spd: 2.2, cost: { erzak: 50, kereste: 30 }, time: 60, carry: 30, only: 'cephane', desc: 'Kağnı kolu: iskeleden depoya bir seferde 30 cephane taşır' },
  } satisfies Record<OurUnitKind, OurUnitDef>,
  E: {
    inf: { name: 'İtilaf piyadesi', hp: 30, spd: 2.3, range: 140, dmg: 5, cd: 14, hit: .6 },
    elite: { name: 'Hücum birliği', hp: 50, spd: 2.5, range: 150, dmg: 7, cd: 12, hit: .65 },
    oto: { name: 'Zırhlı otomobil', hp: 220, spd: 3.2, range: 170, dmg: 4, cd: 4, hit: .5 }, // 1915 Haziran, III. Kirte: İngiliz donanmasının zırhlı otomobilleri
  } satisfies Record<EnemyKind, EnemyDef>,
  B: {
    karargah: { name: 'Karargâh', w: 3, h: 3, hp: 2000, pop: 10, drop: true, trains: ['isci', 'kagni', 'komutan'], time: 1, range: 200, dmg: 8, cd: 8, hit: .7, desc: 'Komuta merkezi. Düşerse harekât biter.' },
    cadir: { name: 'Çadır', w: 2, h: 2, hp: 250, pop: 6, cost: { kereste: 40 }, time: 60, desc: '+6 nüfus' },
    kisla: { name: 'Kışla', w: 3, h: 3, hp: 800, cost: { kereste: 150 }, time: 150, trains: ['piyade', 'mg', 'bombaci', 'keskin'], desc: 'Piyade, makineli tüfek, bombacı ve keskin nişancı eğitir' },
    ahir: { name: 'Ahır', w: 3, h: 2, hp: 600, cost: { kereste: 120, erzak: 40 }, time: 120, trains: ['sipahi'], desc: 'Sipahi yetiştirir' },
    dalyan: { name: 'Dalyan', w: 2, h: 2, hp: 200, cost: { kereste: 80 }, time: 70, coast: true, income: .12, desc: 'Kıyıya kurulur; balıkçılar kendiliğinden günde 6 erzak getirir' },
    sihhiye: { name: 'Sıhhiye çadırı', w: 2, h: 2, hp: 300, cost: { kereste: 60, erzak: 40 }, time: 70, heal: .3, healR: 64, desc: 'Hilal-i Ahmer çadırı. Yanına gönderilen yaralılar iyileşir.' },
    siginak: { name: 'Sığınak', w: 2, h: 2, hp: 900, cost: { kereste: 90, cephane: 20 }, time: 110, shelter: 56, desc: 'Taş sığınak. Çevresindeki askerler donanma bombardımanından korunur.' },
    tabya: { name: 'Tabya', w: 2, h: 2, hp: 1800, cost: { kereste: 80, cephane: 100 }, time: 120, coast: true, naval: true, range: 300, dmg: 70, cd: 20, hit: .5, sight: 9, desc: 'Kıyı tabyası: Boğaz’daki gemilere ateş eder. Gece yalnızca ışıldağın aydınlattığı gemiyi vurabilir.' },
    isildak: { name: 'Işıldak', w: 1, h: 1, hp: 300, cost: { kereste: 50, cephane: 30 }, time: 60, coast: true, beam: 340, sight: 6, desc: 'Gece Boğaz’ı tarar; aydınlattığı gemiyi tabyalar vurabilir, mayın taramayı engeller.' },
    kule: { name: 'Gözcü kulesi', w: 1, h: 1, hp: 250, cost: { kereste: 70 }, time: 70, sight: 12, desc: 'Uzağı görür; tepeye kurulursa daha da uzağı. Gece de gözler.' },
    depo: { name: 'Depo', w: 2, h: 2, hp: 400, cost: { kereste: 100 }, time: 80, drop: true, desc: 'Kaynak bırakma noktası' },
    tarla: { name: 'Buğday tarlası', w: 2, h: 2, hp: 150, cost: { kereste: 50 }, time: 50, walk: true, food: 500, desc: '500 erzak verir, tükenince yeniden ek' },
    siper: { name: 'Siper', w: 1, h: 3, hp: 300, cost: { kereste: 30 }, time: 40, walk: true, desc: 'İçindeki asker yarı hasar alır' },
    tayyare: { name: 'Tayyare meydanı', w: 7, h: 3, hp: 600, cost: { kereste: 150, cephane: 100 }, time: 150, desc: 'Keşif tayyaresi: seçilen yere uçar, geçtiği yeri bir süre sisten açar. Gemileri ve yaklaşan çıkarmayı gösterir.' },
    topcu: { name: 'Topçu bataryası', w: 2, h: 2, hp: 500, cost: { cephane: 250, kereste: 150 }, time: 160, range: 300, dmg: 20, cd: 40, splash: 44, hit: 1, desc: 'Uzun menzil, alan hasarı' },
  } satisfies Record<BuildingKind, BuildingDef> as Record<BuildingKind, BuildingDef>,
  /** rate: kaç tick'te 1 birim toplanır (küçük = hızlı) */
  NODES: {
    tree: { name: 'Ağaç', res: 'kereste', amt: 150, w: 1, h: 1, block: true, rate: 2 },
    zeytin: { name: 'Zeytinlik', res: 'erzak', amt: 300, w: 1, h: 1, block: true, rate: 2 },
    bogurtlen: { name: 'Böğürtlenlik', res: 'erzak', amt: 220, w: 1, h: 1, block: true, rate: 2 },
    koyun: { name: 'Koyun sürüsü', res: 'erzak', amt: 200, w: 1, h: 1, block: true, rate: 1 },
    ikmal: { name: 'İkmal iskelesi', res: 'cephane', amt: 1e9, w: 2, h: 2, block: true, rate: 2 },
    tarla: { name: 'Buğday tarlası', res: 'erzak', amt: 500, w: 2, h: 2, block: false, rate: 2 },
    ganimet: { name: 'Terk edilmiş ikmal', res: 'cephane', amt: 120, w: 1, h: 1, block: true, rate: 1 },
  } as const,
};

export const BUILDABLE: BuildingKind[] = ['cadir', 'sihhiye', 'tarla', 'dalyan', 'depo', 'kisla', 'ahir', 'siper', 'siginak', 'kule', 'topcu', 'tayyare'];
/** 18 Mart cephesinde kurulabilenler: kara birliği binaları yerine tabya ve ışıldak. */
export const BUILDABLE_NAVAL: BuildingKind[] = ['cadir', 'tarla', 'dalyan', 'depo', 'tabya', 'isildak', 'kule', 'siginak', 'tayyare'];
export const RES_NAME = { erzak: 'erzak', kereste: 'kereste', cephane: 'cephane' } as const;
