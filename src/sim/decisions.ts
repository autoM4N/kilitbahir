import { dist } from './fmath';
import { rnd } from './rng';
import { CFG } from './config';
import { mineLine } from './naval';
import { log, spawnOurs } from './world';
import type { Cost, GameState } from './types';

export interface DecisionOpt { label: string; desc: string; cost?: Cost; apply: (st: GameState) => void }
export interface Decision { title: string; text: string; opts: DecisionOpt[]; after?: (st: GameState) => void }

const losePiyade = (st: GameState, frac: number) => {
  let n = Math.ceil(st.units.filter(u => !u.side && u.k === 'piyade').length * frac);
  for (const u of st.units) { if (n <= 0) break; if (!u.side && u.k === 'piyade') { u.hp = 0; n--; } }
};
const hurtAll = (st: GameState, keep: number) => { for (const u of st.units) if (!u.side) u.hp = Math.max(1, u.hp * keep); };

export const DECISIONS: Record<string, Decision> = {
  gonullu: {
    title: 'Gönüllüler geldi',
    text: 'İstanbul’dan, aralarında okullarını bırakmış öğrencilerin de olduğu bir gönüllü kafilesi cepheye ulaştı. Onları nerede kullanacaksın?',
    opts: [
      { label: 'Cepheye gönder', desc: 'Karargâhta 5 piyade', apply: st => spawnOurs(st, 'piyade', 5) },
      { label: 'Cephe gerisinde çalışsınlar', desc: 'Karargâhta 5 işçi', apply: st => spawnOurs(st, 'isci', 5) },
    ],
  },
  taarruz19: {
    title: '19 Mayıs taarruzu',
    text: 'Karargâh, düşmanı denize dökmek için tüm cephede gece taarruzu öneriyor. Düşman siperleri sağlam, makineli tüfekleri hazır.',
    opts: [
      { label: 'Taarruz et', desc: 'Haritadaki düşmanın yarısı silinir, piyadenin %40’ı kaybedilir', apply: st => { const en = st.units.filter(u => u.side); en.slice(0, Math.ceil(en.length / 2)).forEach(u => u.hp = 0); losePiyade(st, .4); } },
      { label: 'Mevzileri koru', desc: 'Hiçbir şey değişmez', apply: () => {} },
    ],
  },
  ateskes: {
    title: '24 Mayıs 1915: Ateşkes teklifi',
    text: 'Son taarruzdan sonra iki siper arası doldu. Düşman, ölüleri gömmek için dokuz saatlik ateşkes öneriyor.',
    opts: [
      { label: 'Kabul et', desc: '5 gün baskın ve bombardıman yok; moral yükselir', apply: st => {
        st.quietUntil = st.day + 5;
        for (const u of st.units) if (!u.side) u.mor = Math.min(100, u.mor + 15);
        log(st, 'Beyaz bayraklar altında iki taraf ölülerini gömdü. Anlatılana göre askerler siperler arasında sigara ve yiyecek değiş tokuşu yaptı; akşam ateş yeniden başladı.', 'letter', 'Ateşkes günü');
      } },
      { label: 'Reddet', desc: 'Siperlerde hastalık: tüm birimler canlarının %20’sini kaybeder', apply: st => hurtAll(st, .8) },
    ],
  },
  sicak: {
    title: 'Yaz sıcağı',
    text: 'Su kıt, sinekler her yerde. Siperlerde hastalık yayılıyor, revirler doluyor.',
    opts: [
      { label: 'Su ve temizlik ekipleri kur', desc: '60 kereste · 60 erzak', cost: { kereste: 60, erzak: 60 }, apply: () => {} },
      { label: 'Mevcut düzenle idare et', desc: 'Tüm birimler canlarının %35’ini kaybeder', apply: st => hurtAll(st, .65) },
    ],
  },
  conkbayiri: {
    title: 'Conkbayırı, şafak',
    text: '10 Ağustos, şafak öncesi. Sırttaki düşman birlikleri yorgun ve dağınık. Süngülü bir şafak taarruzuyla Conkbayırı geri alınabilir.',
    opts: [
      { label: 'Şafak taarruzu', desc: 'Haritadaki tüm düşman silinir, piyadenin %25’i kaybedilir', apply: st => { for (const u of st.units) if (u.side) u.hp = 0; st.spawns = []; losePiyade(st, .25); } },
      { label: 'Siperde bekle', desc: 'Düşman yarın Ağıldere’den yeniden yüklenir', apply: st => { st.extra.push({ d: st.day + 1, beach: 2, n: 10, e: 4 }); } },
    ],
  },
  anafarta: {
    title: 'Anafartalar karşı taarruzu',
    text: '9–10 Ağustos. Takviye tümenler yetişti. Düzlükte dağınık duran düşmana karşı taarruz emri verilebilir.',
    opts: [
      { label: 'Karşı taarruz', desc: 'Haritadaki tüm düşman silinir, piyadenin %25’i kaybedilir', apply: st => { for (const u of st.units) if (u.side) u.hp = 0; st.spawns = []; losePiyade(st, .25); } },
      { label: 'Sırtları tut', desc: 'Düşman yarın Suvla’dan yeniden yüklenir', apply: st => { st.extra.push({ d: st.day + 1, beach: 0, n: 10, e: 4 }); } },
    ],
  },
  kagni: {
    title: 'Kağnı kolları',
    text: 'Boğaz kıyısındaki iskeleden cepheye cephane taşıyan kağnılar yetmiyor. Çevre köylerden kadınlar ve yaşlılar kağnılarıyla taşımaya gönüllü.',
    opts: [
      { label: 'Gönüllüleri kabul et', desc: 'Karargâhta 4 kağnı: iskeleden cephane taşır', apply: st => spawnOurs(st, 'kagni', 4) },
      { label: 'Ordu kendisi taşısın', desc: 'Bir defalık +150 cephane', apply: st => { st.res.cephane += 150; } },
    ],
  },
  nusret: {
    title: '8 Mart 1915: Nusret',
    text: 'Gözcüler, düşman zırhlılarının bombardımandan dönerken Erenköy Koyu’nda hep aynı yere saptığını gördü. Mayın gemisi Nusret’in kumandanı Yüzbaşı Hakkı Bey bu gece gizlice bir mayın hattı dökmeye hazır.',
    opts: [
      { label: 'Erenköy Koyu’na, kıyıya paralel', desc: 'Dönen gemilerin yoluna 10 mayın; taraklar orayı aramaz', apply: st => mineLine(st, 10, 20, 34, .74) },
      { label: 'Boğaz’ın ortasına', desc: 'Kanalın ortasına 12 mayın; taraklar bulabilir', apply: st => mineLine(st, 12, 28, 40, 0) },
    ],
  },
  seyit: {
    title: 'Seyit Onbaşı',
    text: '18 Mart. Rumeli Mecidiye Tabyası’nda topun mermi vinci kırıldı. Seyit Onbaşı 215 kiloluk mermiyi sırtına alıp namluya sürdü.',
    opts: [
      { label: 'Mermiyi sırtlansın', desc: 'En yakın zırhlıya ağır isabet (−400); bütün tabyalar hemen ateşe hazır', apply: st => {
        const f = st.blds.find(b => b.k === 'tabya'); for (const b of st.blds) if (b.k === 'tabya') b.cd = 0;
        if (!f) return; const fx = (f.tx + 1) * 32, fy = (f.ty + 1) * 32;
        const s = st.ships.filter(s => s.k === 'zirhli').sort((a, b) => dist(a.x - fx, a.y - fy) - dist(b.x - fx, b.y - fy))[0];
        if (s) { s.hp -= 400; st.fx.push({ t: 'shiphit', bx: s.x, by: s.y }); log(st, `${s.name} ağır isabet aldı!`, 'good'); }
      } },
      { label: 'Vinci onarsınlar', desc: '40 kereste: bütün tabyalar +300 dayanıklılık', cost: { kereste: 40 }, apply: st => { for (const b of st.blds) if (b.k === 'tabya') b.hp = Math.min(CFG.B.tabya.hp, b.hp + 300); } },
    ],
  },
  firtina: {
    title: 'Büyük fırtına',
    text: '26 Kasım. Sağanağı kar ve dondurucu soğuk izliyor. Siperleri su bastı; iki taraf da savaşamaz halde.',
    opts: [
      { label: 'Kereste ile barınak ve ateş', desc: '80 kereste', cost: { kereste: 80 }, apply: () => {} },
      { label: 'Askerler idare etsin', desc: 'Her birim %15 ihtimalle donarak kaybedilir', apply: st => { for (const u of st.units) if (!u.side && rnd(st) < .15) u.hp = 0; } },
    ],
    after: st => { st.quietUntil = st.day + 5; },
  },
};
