// Simülasyonun kendi kodunda ürettiği telgraf ve bitiş metinleri (senaryo, karar, hikâye ve mektup metinleri kendi dosyalarında).
// Oyun durumu dilden bağımsız kalsın diye: telgraf, metnin Türkçesini (text) ve bu kalıbın adıyla değişkenlerini (m, a) birlikte saklar.
// İstemci çizerken kalıbı seçilen dile çevirip değişkenleri yerleştirir. Değişken adları anlam taşır:
//   b → bina türü, r → virgülle ayrılmış kaynak türleri, s/t/o/w → çevrilebilir metin (gemi adı, başlık), y → yer adı, öteki → sayı.
// Bu kalıplar ve öteki simülasyon metinleri src/i18n/sim/*.ts içinde çevrilir; tests/i18n.test.ts eksiğini yakalar.
export const M = {
  // gönderenler
  istihbarat: 'İstihbarat Şubesi', gozcu: 'Gözcü karakolu', karargah: 'Karargâh', istihkam: 'İstihkâm bölüğü',
  anafartaK: 'Anafartalar Grubu Kumandanlığı', firka19: '19. Fırka Karargâhı', firka9: '9. Fırka Karargâhı', mustahkem: 'Müstahkem Mevki Kumandanlığı',
  ateskesGunu: 'Ateşkes günü', hikaye: 'Cepheden hikâye',
  // günlük işler
  doydu: 'Tayın yeniden dağıtılabiliyor; askerler doydu.',
  ac: 'Erzak tükendi: {n} tayın gerekiyordu. Aç askerler daha zayıf vuruşur ve morali düşer!',
  lagim: 'İstihkâm: {b} altında kazma sesleri! Düşman lağım kazıyor. Bir işçiyi işaretli yere gönder, {n} gün içinde söndürsün.',
  lagimSondu: 'Lağım bulundu ve karşı lağımla söndürüldü.',
  lagimPatladi: 'Düşman lağımı patladı!',
  ateskes: 'Beyaz bayraklar altında iki taraf ölülerini gömdü. Anlatılana göre askerler siperler arasında sigara ve yiyecek değiş tokuşu yaptı; akşam ateş yeniden başladı.',
  // senaryo akışı
  bombardiman: 'Donanma bombardımanı başladı!',
  bombaUyari: 'Gözcü: düşman zırhlıları menzile girdi. Yarın haritada işaretli bölge bombalanacak, birliklerini çek!',
  baskin: '{y}: düşman baskın birlikleri karaya çıkıyor.',
  tepeAldik: '{y} bizim! Tepedeki askerlerimiz daha uzağı görür, daha uzağa ve daha isabetli atar.',
  tepeAldikA: 'Bir tepeyi ele geçirdik! Tepedeki askerlerimiz daha uzağı görür, daha uzağa ve daha isabetli atar.',
  tepeKaybettik: '{y} düşmanın eline geçti! Oradaki düşman daha uzağa ve daha isabetli atıyor.',
  tepeKaybettikA: 'Bir tepe düşmanın eline geçti! Oradaki düşman daha uzağa ve daha isabetli atıyor.',
  baskinGuney: '{y}: düşman birlikleri bu kez denizden değil, güneyden karadan geliyor!',
  taarruzGuney: '{y}: düşman güneyden, karadan büyük bir taarruz başlattı! Hücum birlikleri bataryalarımıza ve gözcü kulelerimize yöneliyor.',
  baskinYakin: '{y} yakınında, beklenmedik bir kıyıdan düşman baskın birlikleri karaya çıkıyor!',
  taarruzYakin: '{y} yakınında, beklenmedik bir kıyıdan düşman büyük bir taarruz başlattı! Hücum birlikleri bataryalarımıza ve gözcü kulelerimize yöneliyor.',
  taarruz: '{y}: düşman büyük bir taarruz başlattı! Hücum birlikleri bataryalarımıza ve gözcü kulelerimize yöneliyor.',
  karsiBatarya: 'Gözcü: düşman zırhlıları bataryamızın yerini tespit etti. Yarın topçu mevzisi bombalanacak!',
  topcuCephane: '{b}: cephane tükendi, toplar susuyor.',
  // kahramanlar (adlar da çevrilir)
  kemal: 'Mustafa Kemal', cevat: 'Cevat Paşa', yahya: 'Yahya Çavuş',
  komutanGeldi: '{s} cepheye geldi. Askerlerin morali yükseldi.',
  komutanGeldiTam: '{s} cepheye geldi! Askerlerin morali tavan yaptı.',
  komutanDustu: '{s} ağır yaralandı ve cepheden çekildi! Askerlerin morali sarsıldı. {n} gün sonra yeniden gelebilir.',
  emirTaarruz: '{s}: taarruz emri! Çevresindeki askerler geri çekilmeyecek.',
  emirSavunma: '{s}: mevzileri tutun! Çevresindeki askerler siperde direnecek.',
  emirTabya: '{s}: bütün tabyalar seri ateşe!',
  // gözcü uçağı ve zırhlı otomobil
  ucak: 'Gözcü: düşman keşif uçağı mevzilerimizin üstünde! Makineli tüfekler ateş açsın.',
  ucakDustu: 'Keşif uçağı düşürüldü!',
  tayyareDustu: 'Keşif tayyaremiz düşürüldü! Yenisi {n} gün sonra hazır olur.',
  ucakKacti: 'Keşif uçağı mevzilerimizi tespit etti. Yarın orası bombalanabilir!',
  oto: '{y}: düşman zırhlı otomobilleri karaya çıktı! Tüfek işlemiyor; bombacı, keskin nişancı ya da topçu gönder.',
  yeniden: '{y}: düşman yeniden yükleniyor!',
  hikayeBasligi: '{t} ({w})',
  karar: '{t}: {o}.',
  gece: 'Gece çöktü. Donanma ateşi kesti, görüş azaldı. Gece yarım dakika sürer; şafakla donanma yeniden ateşe başlar.',
  // inşaat ve tamir
  ulasamiyor: '{b}: işçiler oraya ulaşamıyor.',
  yikildiYari: '{b} yıkıldı (yarı malzeme geri alındı).',
  yikildiTum: '{b} yıkıldı (tüm malzeme geri alındı).',
  ateslaYikildi: '{b} düşman ateşiyle yıkıldı!',
  tamamlandi: '{b} tamamlandı.',
  onarildi: '{b} onarıldı.',
  tamirDurdu: '{b} tamiri durdu: {r} yetmiyor.',
  // deniz
  tarak: 'Tarak gemisi',
  agirIsabet: '{s} ağır isabet aldı!',
  geriDonuyor: '{s} ağır yaralı, geri dönüyor.',
  mayinaCarpti: '{s} mayına çarptı!',
  batti: '{s} battı!',
  gecti: '{s} dar boğazı geçti!',
  tabyaTecrube: 'Tabya tecrübe kazandı ({xp} gemi batırdı): artık {lv}. seviye, menzili {n} kare.',
  tabyaYukseldi: 'Tabya {lv}. seviyeye yükseltildi: menzili {n} kare.',
  mayinGunduz: 'Nusret gündüz mayın dökemez: düşman gözcüleri görür. Mayın hattının başında geceyi bekle.',
  mayinKara: 'Nusret burada mayın dökemez: açık denizde olmalı.',
  mayinStok: 'Mayın stoku bitti: Boğaz’da en çok {n} mayın olabilir.',
  mayinCephane: 'Mayın için cephane yetmiyor: mayın başına {n} cephane gerekir.',
  mayinVar: 'Burada zaten mayın var: Nusret’i biraz ilerlet, sonra yeniden N.',
  // bitiş
  dogu: 'Doğu kuvvetleri karşı karargâhı düşürdü.',
  bati: 'Batı kuvvetleri karşı karargâhı düşürdü.',
  karargahDustu: 'Karargâh düştü. Cephe komutası dağıldı ve düşman Boğaz’a doğru ilerliyor.',
  bogazGecildi: 'Müttefik donanması Çanakkale Boğazı’nı geçti; Marmara ve İstanbul yolu açıldı.',
} as const;

export type MsgId = keyof typeof M;
export type MsgArgs = Record<string, string | number>;
