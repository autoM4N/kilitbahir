// 2. aşama metinleri (Türkçe kaynak): rehber, harekât haritası, bitiş ekranı, cephe tanıtımları, harita yer adları.
// tr.ts bunları ana sözlüğe katar; her dil ekran/<dil>.ts ile aynı anahtarları çevirir.
// HTML içeren metinlerde etiketler (<b>, <kbd>, <ul>…) korunmalı.
export const TR_EKRAN = {
  // ---------- Mehmet Onbaşı rehberi ----------
  'guide.done': 'Anlaşıldı!', 'guide.page': '{n}. sayfa: {title}',
  'gd.0.t': 'Hoş geldin kumandanım',
  'gd.0.h': '<p>Ben Mehmet Onbaşı. Bu cephede sana yol göstereceğim.</p><p>Harekât dört bölümden oluşur. Tarihteki sırayla gider: önce <b>18 Mart’ta Boğaz</b>, sonra <b>Arıburnu</b>, <b>Seddülbahir</b> ve <b>Anafartalar</b>. Bir bölümü tutarsan sıradaki açılır.</p><p>Her bölümün sonunda madalya alırsın. Daha iyisi için bölümü yeniden oynayabilirsin.</p>',
  'gd.1.t': 'Kumanda nasıl verilir',
  'gd.1.h': '<ul><li><b>Sol tık</b> ile birlik ya da bina seç. Sol tıkı basılı tutup sürüklersen bir grubu birden seçersin.</li><li><b>Sağ tık</b> emir verir: yere tıklarsan oraya yürür, düşmana tıklarsan saldırır, ağaca ya da tarlaya tıklarsan işçi toplamaya gider.</li><li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ya da ekranın kenarı kamerayı kaydırır. <b>Fare tekerleği</b> yakınlaştırır.</li><li><kbd>Boşluk</kbd> oyunu durdurur. Sağ üstteki <b>1× 2× 3×</b> zamanı hızlandırır.</li><li>Alttaki <b>Komutlar</b> panelinde seçtiğin şeyin yapabildikleri yazar. Kısayol harfi düğmenin köşesindedir.</li></ul>',
  'gd.2.t': 'Erzak, kereste, cephane',
  'gd.2.h': '<p>Askerin karnı doymazsa tüfeği ağır gelir, kumandanım.</p><ul><li><b>Erzak</b>: zeytinlik, böğürtlen çalısı, koyun ve tarladan gelir. Her sabah askerlere <b>tayın</b> (günlük yiyecek payı) dağıtılır. Yaklaşık 7 askere günde 1 erzak gider; işçi ve kağnı yemez. Erzak sayacının yanındaki <b>−3/gün</b> gibi yazı bunu gösterir. Erzak biterse askerler aç kalır, zayıf vurur, morali düşer.</li><li><b>Kereste</b>: ağaçtan kesilir. İnşaatın çoğu kereste ister.</li><li><b>Cephane</b>: ikmal iskelesinden <b>kağnılarla</b> taşınır. Asker eğitmek, top, tabya ve mayın cephane ister.</li></ul><p><b>İşçiyi</b> seçip kaynağa sağ tıkla. Yükünü en yakın depoya ya da karargâha getirir. Uzaktaki kaynakların yanına <b>depo</b> kur, yol kısalsın. Nüfus dolunca <b>çadır</b> kur.</p>',
  'gd.3.t': 'İnşaat ve asker',
  'gd.3.h': '<ul><li>İşçi seçiliyken alttaki panelden bir bina seç ve haritaya yerleştir. İşçiler gidip kurar.</li><li><b>Karargâh</b> işçi ve kağnı yetiştirir. <b>Kışla</b> piyade ve makineli tüfek, <b>ahır</b> sipahi (atlı asker) verir.</li><li><b>Siper</b> askeri korur. <b>Topçu</b> uzağı döver. <b>Sığınak</b> bombardımandan saklar. <b>Sıhhiye</b> çadırı yaralıyı iyileştirir.</li><li>Eğitim düğmesine <kbd>Shift</kbd> basılıyken tıklarsan <b>5 tane</b> birden sıraya girer.</li><li>Morali yüksek piyade <kbd>G</kbd> ile <b>süngü takar</b> ve en yakın düşmana koşar.</li><li><kbd>Ctrl</kbd>+<kbd>1</kbd>…<kbd>9</kbd> bir birliği gruba atar, <kbd>1</kbd>…<kbd>9</kbd> o grubu çağırır.</li></ul><p>Karargâh düşerse cephe dağılır. Gözün hep onun üstünde olsun.</p>',
  'gd.4.t': 'Gündüz, gece, zaman şeridi',
  'gd.4.h': '<p>Haritanın üstündeki <b>zaman şeridi</b> günleri gösterir. Her kutunun solu gündüz, sağı gecedir. Kırmızı çizgi şimdiki saati gösterir.</p><ul><li>Kutudaki <b>kırmızı nokta</b> o gün düşman gelecek demektir. Turuncu nokta ilk çıkarma, yeşil nokta bölümün son günüdür.</li><li><b>Gece</b> düşman donanması ateş etmez, düşman yeni baskın çıkarmaz, görüş kısalır.</li><li>Gözcü “yarın bombalanacak” derse haritada işaretli yeri boşalt ya da askerini sığınağa al.</li></ul><p>Sağdaki <b>Telgraflar</b> cepheden gelen haberlerdir. Okumadan geçme, kumandanım.</p>',
  'gd.5.t': 'Boğaz: tabyalar',
  'gd.5.h': '<p>18 Mart’ta düşman donanması Boğaz’ı geçmeye çalışacak. <b>Tek bir zırhlı bile</b> dar boğazı geçerse İstanbul yolu açılır, bölümü kaybederiz.</p><ul><li><b>Tabyalar</b> menzile giren gemiyi kendiliğinden döver. İşçiyle kıyıya yeni tabya kurabilirsin.</li><li>Tabyayı seçince menzili çemberle görünür. <b>Yükselt</b> düğmesiyle kereste ve cephane karşılığında menzili ve hasarı artar.</li><li>Gemi batıran tabya tecrübe kazanır: 2 gemide 2. seviye, 4 gemide 3. seviye olur. Altındaki yıldızlar seviyesini gösterir.</li></ul>',
  'gd.6.t': 'Boğaz: ışıldaklar',
  'gd.6.h': '<p>Gece karanlıkta topçu gemiyi göremez, kumandanım. Işıldak bunun için var.</p><ul><li>Gece tabyalar <b>yalnızca ışıldağın aydınlattığı</b> gemiyi vurabilir.</li><li><b>Mayın tarama gemileri</b> ışık altında mayın tarayamaz. Işıldağın yoksa geceleri mayınlarını temizlerler.</li><li>Işıldağı kıyıya, tabyaların yanına, kanalın dar yerine bakacak şekilde kur.</li></ul>',
  'gd.7.t': 'Boğaz: Nusret ve mayın',
  'gd.7.h': '<p>Asıl kozumuz mayın gemisi <b>Nusret</b>.</p><ul><li>Nusret’i seçip denize sağ tıkla, oraya yüzer. Karaya çıkamaz.</li><li>Mayın <b>yalnızca gece</b> dökülür. Gündüzden Nusret’i mayın döşeyeceğin yere götür, geceyi bekle. Gece olunca <kbd>N</kbd>’ye bas, biraz ilerlet, yine <kbd>N</kbd>.</li><li>Her mayın 25 cephane ister. Mayına çarpan <b>zırhlı batar</b>.</li><li>Mayınları kanalın <b>dar yerine</b> dök. Geniş yerde gemiler aradan geçip gider.</li><li>Zırhlılar yaklaşınca Nusret’i dar boğazın arkasına çek. Onu da vururlar.</li></ul>',
  'gd.8.t': 'Kararlar ve kayıt',
  'gd.8.h': '<ul><li>Bazı günler karargâhtan <b>karar</b> gelir. Oyun durur, seçimini yaparsın. Her seçeneğin bir bedeli vardır.</li><li>Oyun <b>her yeni günde</b> kendiliğinden kaydedilir. Üstteki <b>Kaydet</b> düğmesiyle de kaydedebilirsin.</li><li><b>Menü</b> düğmesi buraya döner. “Devam et” ile kaldığın yerden sürersin.</li></ul><p>Hepsi bu kadar, kumandanım. Boğaz sana emanet. <b>Çanakkale geçilmez!</b></p>',

  // ---------- Harekât haritası (cephe seçimi) ----------
  'fs.title': 'Harekât haritası', 'fs.when': 'Çanakkale 1915 · olayların sırasıyla dört bölüm · {won} / {total} cephe tutuldu',
  'fs.locked': 'kilitli', 'fs.best': ' · en iyi puan {n}', 'fs.opens': '{name} tutulunca açılır', 'fs.chapter': 'Bölüm {n}: {name}',
  'fs.metaN': 'Başlangıç: <b>{start}</b> · ilk filoya <b>{n} gün</b> · zafer: <b>{end}</b>',
  'fs.metaL': 'Başlangıç: <b>{start}</b> · ilk çıkarmaya <b>{n} gün</b> · zafer: <b>{end}</b>',
  'fs.how1': '<b>Sol tık</b> seç, <b>sürükle</b> çoklu seç, <b>sağ tık</b> yürüt / saldır / topla.',
  'fs.how2': 'İşçiler ağaçtan <b>kereste</b>, bostan ve tarladan <b>erzak</b>, Boğaz kıyısındaki iskeleden <b>cephane</b> getirir.',
  'fs.howN': 'Kıyıya <b>tabya</b> ve <b>ışıldak</b> kur. <b>Nusret</b> geceleri mayın döker; tek bir zırhlı bile dar boğazı geçerse cephe düşer. Mayına çarpan zırhlı batar.',
  'fs.howL': 'Kırmızı kesikli alanlar çıkarma koylarıdır. Bombardıman bölgesi bir gün önceden işaretlenir; <b>sığınak</b> askerlerini korur. <b>Karargâh düşerse kaybedersin.</b>',
  'fs.how3': 'Askerler her gün <b>tayın</b> (erzak) yer; aç kalan asker zayıflar. <b>Moral</b> kayıpla düşer, karargâh, sıhhiye ve siper yakınında toparlanır. Oyun her gün kendiliğinden kaydedilir.',
  'fs.keys': 'Kısayollar: <kbd>WASD</kbd> kamera · <kbd>Boşluk</kbd> durdur · <kbd>.</kbd> boştaki işçi · <kbd>Q</kbd> tüm askerler · <kbd>H</kbd> karargâh · <kbd>M</kbd> ses · <kbd>F</kbd> hücumla ilerle · <kbd>G</kbd> süngü tak{nusret} · <kbd>Esc</kbd> iptal',
  'fs.keysN': ' · <kbd>N</kbd> Nusret: mayın dök',
  'fs.zor': 'Zorluk', 'zor.0.d': 'Çıkarmalar küçük, öğrenmek için', 'zor.1.d': 'Dengeli; önerilen', 'zor.2.d': 'Kalabalık ve dayanıklı düşman',
  'fs.menu': 'Ana menü', 'fs.menuSub': 'Giriş ekranına dön', 'fs.replay': 'Yeniden oyna', 'fs.start': 'Hazırlığa başla',
  'ov.aria': 'Çanakkale Boğazı ve Gelibolu Yarımadası genel haritası',

  // ---------- Cephe tanıtımı ve tarihçesi ----------
  'f.bogaz.b': 'İtilaf donanması Boğaz’ı zorlayacak. Kıyıya tabya ve ışıldak kur, Nusret ile geceleri mayın dök. Tek bir zırhlı bile dar boğazı geçerse İstanbul yolu açılır.',
  'f.ariburnu.b': 'Avustralya ve Yeni Zelanda kolordusu Arıburnu’na çıkacak. Conkbayırı ve Kocaçimen sırtlarını kaybedersen Boğaz’a giden yol açılır.',
  'f.seddulbahir.b': 'İngiliz ve Fransızlar yarımadanın güney ucundaki koylara aynı sabah çıkacak. Alçıtepe düşerse Kilitbahir tabyaları tehlikeye girer.',
  'f.anafartalar.b': 'İngilizler Suvla Koyu’na yeni bir ordu çıkaracak. Kuzeyde kuvvetin az, hazırlık süren kısa. Kireçtepe ve Anafartalar sırtlarını tut.',
  'f.duello.b': 'İki komutan, aynı kuvvetlerle. Ortadaki sırtı tutan ve karşı karargâhı ilk düşüren kazanır.',
  'f.bogaz.e': '18 Mart 1915’te İtilaf donanması Boğaz’ı zorladı. Nusret’in 8 Mart gecesi Erenköy Koyu’na kıyıya paralel döktüğü 26 mayın Bouvet, Irresistible ve Ocean’ı batırdı; başka zırhlılar da ağır yara aldı. Donanma geri çekildi ve İtilaf komutanları Boğaz’ı kara harekâtıyla açmaya karar verdi: 25 Nisan çıkarmaları böyle başladı.',
  'f.ariburnu.e': '25 Nisan 1915’te Arıburnu’na çıkan Anzak birlikleri Conkbayırı ve Kocaçimen sırtlarına hâkim olamadı. Ağustos taarruzunda ele geçirilen Conkbayırı 10 Ağustos’ta geri alındı. Anzaklar 19–20 Aralık gecesi sessizce tahliye edildi.',
  'f.seddulbahir.e': '25 Nisan’da güney ucundaki koylara yapılan çıkarmalar, hedeflenen Alçıtepe’ye hiçbir zaman ulaşamadı. Üç Kirte muharebesi ve yaz boyu süren siper savaşlarının ardından son İtilaf birlikleri 8–9 Ocak 1916 gecesi yarımadadan çekildi ve Çanakkale kara savaşları sona erdi.',
  'f.anafartalar.e': '6–7 Ağustos 1915’te Suvla’ya çıkan İngiliz kuvvetleri Anafartalar sırtlarına ulaşamadı. 9–10 Ağustos’taki Türk karşı taarruzları ve 21 Ağustos’taki son İngiliz taarruzunun başarısızlığıyla cephe kilitlendi. İtilaf kuvvetleri 19–20 Aralık gecesi Suvla’yı tahliye etti.',

  // ---------- Bitiş ekranı ----------
  'md.altin': 'Altın İmtiyaz Madalyası', 'md.gumus': 'Gümüş Liyakat Madalyası', 'md.bronz': 'Harp Madalyası',
  'sc.held': 'Cephe tutuldu', 'sc.days': 'Dayanılan gün ({d} / {max})', 'sc.sunk': 'Batırılan gemi ({n} × 40)', 'sc.passed': 'Dar boğazı geçen gemi ({n} × 150)',
  'sc.kills': 'Etkisiz düşman ({n} × 4)', 'sc.lost': 'Kaybedilen birim ({n} × 3)', 'sc.bld': 'Düşman ateşiyle yıkılan bina ({n} × 25)',
  'sc.hq': 'Karargâhın durumu (%{n})', 'sc.res': 'Toplanan kaynak ({n} / 50)', 'sc.loot': 'Ele geçirilen ganimet ({n} / 2)', 'sc.zor': 'Zorluk: {name} (×{m})', 'sc.total': 'Toplam',
  'ch.aria': 'Gün gün asker, işçi ve düşman sayısı', 'ch.land': 'ilk çıkarma', 'ch.army': 'Asker', 'ch.workers': 'İşçi', 'ch.enemy': 'Haritadaki düşman',
  'end.done': 'Harekât tamamlandı', 'end.doneSub': 'Ana menüye dön', 'end.again': '{name} yeniden', 'end.againSub': 'Daha yüksek madalya için',
  'end.map': 'Harekât haritası', 'end.mapSub': 'Bölümleri gör', 'end.retry': 'Yeniden dene', 'end.menuSub': 'Giriş ekranı',
  'end.held': '{name} tutuldu', 'end.passed': 'Boğaz geçildi', 'end.hqDown': 'Karargâh düştü', 'end.noMedal': 'madalya yok', 'end.pts': '{n} puan', 'end.chap': 'Bölüm {n}',
  'end.shipAlt': 'Ağır yaralı, yanan bir İtilaf zırhlısı',
  'end.tanri': 'God modu kullanıldı: bu sonuç harekât ilerlemesine ve madalyalara yazılmadı.',
  'es.sunk': 'batırılan gemi', 'es.kills': 'etkisiz düşman', 'es.lost': 'kaybedilen birim', 'es.trained': 'eğitilen birim', 'es.built': 'kurulan bina',
  'es.loot': 'ganimet', 'es.passed': 'dar boğazı geçen gemi', 'es.fled': 'gemiye kaçan düşman',
  'end.hist': 'Tarihte', 'end.toll': 'Çanakkale savaşları iki tarafta da yüz binlerce askerin ölümüne ya da yaralanmasına yol açtı.',
  'end.prog': 'Harekât: {done} / {total} cephe tutuldu', 'end.allHeld': ' · Çanakkale geçilmedi!', 'end.thresh': 'Madalya eşikleri: gümüş 1400, altın 1900 puan.',

  // ---------- Hikâye ve karar pencerelerinin çerçevesi (içerikleri 3. aşamada) ----------
  'sty.kick': 'Cepheden bir hikâye', 'sty.doc': 'Belgelenmiş olay', 'sty.lore': 'Anlatılagelen; ayrıntıları tartışmalı',
  'sty.cont': 'Devam', 'sty.contSub': 'Savaş kaldığı yerden sürer', 'sty.off': 'Hikâyeleri gösterme', 'sty.offSub': 'Yalnızca telgraflarda başlık görünür. Giriş ekranından yeniden açılır.',
  'dec.staff': 'Kurmay heyeti',

  // ---------- Harita üstü yazılar ----------
  'map.paused': 'Durduruldu', 'map.back': 'geri!', 'map.ikmal': 'Cephane ikmali',
  // yer adları: özel adlar (Conkbayırı, Kilitbahir…) çevrilmez; yalnızca genel adı olanlar burada
  'pl.Adalar Denizi': 'Adalar Denizi', 'pl.Saros Körfezi': 'Saros Körfezi', 'pl.Saros': 'Saros', 'pl.Çanakkale Boğazı': 'Çanakkale Boğazı', 'pl.(Bahr-i Sefid Boğazı)': '(Bahr-i Sefid Boğazı)',
  'pl.Boğaz': 'Boğaz', 'pl.Dar boğaz': 'Dar boğaz', 'pl.Gelibolu Yarımadası': 'Gelibolu Yarımadası', 'pl.Gelibolu': 'Gelibolu', 'pl.Anadolu': 'Anadolu', 'pl.Anadolu yakası': 'Anadolu yakası',
  'pl.Akbaş iskelesi': 'Akbaş iskelesi', 'pl.Anafartalar sırtı': 'Anafartalar sırtı', 'pl.Erenköy Koyu': 'Erenköy Koyu', 'pl.Kilitbahir platosu': 'Kilitbahir platosu',
  'pl.Kilitbahir sırtı': 'Kilitbahir sırtı', 'pl.Kilitbahir yolu': 'Kilitbahir yolu', 'pl.Kumkale (Anadolu)': 'Kumkale (Anadolu)', 'pl.Marmara’ya': 'Marmara’ya',
  'pl.Suvla Koyu': 'Suvla Koyu', 'pl.Tuzla Gölü': 'Tuzla Gölü',
  'pl.Suvla Koyu (A)': 'Suvla Koyu (A)', 'pl.Anzak Koyu': 'Anzak Koyu', 'pl.Ertuğrul Koyu (V)': 'Ertuğrul Koyu (V)', 'pl.Teke Burnu (W)': 'Teke Burnu (W)', 'pl.Morto Koyu (S)': 'Morto Koyu (S)',
  'pl.Kumtepe yolu': 'Kumtepe yolu', 'pl.Arıburnu yolu': 'Arıburnu yolu',
  // --- çok oyunculu: hesap, lobi, sıralama ---
  'f.meydan.b': 'İki takım, her oyuncuya aynı kuvvetler. Takım arkadaşlarınla ortadaki sırtı tut; karşı takımın bütün karargâhlarını düşüren kazanır.',
} as const;

/** Bir dilin ekran metinleri: TR_EKRAN’daki bütün anahtarlar. */
export type EkranDict = Record<keyof typeof TR_EKRAN, string>;
