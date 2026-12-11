# Çanakkale 1915: tarayıcı RTS prototipi

Age of Empires tarzı, tarayıcıda çalışan gerçek zamanlı strateji oyunu. 1915’te Çanakkale Boğazı’nı Osmanlı tarafından savunuyorsun. Boğaz’ın genel haritasından bir cephe seçiyorsun: **Anafartalar**, **Arıburnu** ya da **Seddülbahir**. İşçilerle kaynak toplayıp bina kuruyor, askerleri fareyle yönetiyorsun. Düşman, cepheye özel tarihî takvime göre çıkarma yapıyor.

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # simülasyon testleri (harita, determinizm, denge botu)
npm run build          # dist/: normal statik site
npm run build:single   # dist-single/index.html: her şey tek dosyada (artifact, itch.io)
```

## Oyun içeriği

- **Birimler:** işçi (fesli), piyade (kabalaklı), makineli tüfek ekibi, sipahi (atlı, yakın dövüş, uzaktan dörtnala gelince ilk darbesi iki kat).
- **Binalar:** karargâh, çadır, sıhhiye çadırı (Hilal-i Ahmer: yanına gönderilen yaralılar iyileşir; askerleri seçip çadıra sağ tıkla ya da "Sıhhiyeye git"), buğday tarlası, dalyan (kıyıya kurulur, kendiliğinden erzak), depo, kışla, ahır, siper, topçu bataryası. Seçili bina **Yık** butonu ya da `Del` ile yıkılır: tamamlanmışsa yarı, inşaattaysa tüm malzeme geri gelir. Hasarlı bina **tamir** edilir: işçi seçip binaya sağ tıkla, ya da binayı seçip **Tamir et** düğmesine bas veya `R` tuşuna bas (en yakın 3 işçi gider). Sıfırdan tam onarım inşa maliyetinin yarısıdır ve malzeme onarılan can oranında harcanır; yetmezse tamir durur. Karargâh da onarılır (tam onarım 100 kereste). Boğaz’da karşı yakadaki tabyalara işçi ulaşamaz. Ayarlar `config.ts > REPAIR_*`.
- **Kaynaklar:** ağaç (kereste), zeytinlik, böğürtlen çalısı ve koyun sürüsü (erzak), Boğaz kıyısındaki ikmal iskelesi (cephane). Her kaynağa tıklayınca kalan ve başlangıç miktarı ile çalışan işçi sayısı görünür.
- **İşçi yardımı:** 2 saniye boşta duran işçi, yakındaki bitmemiş binaya kendiliğinden gider. Bina bitince yakındaki diğer inşaata, depo bitince yanındaki kaynağa geçer.
- **Takılma çözümü:** Yürümeye çalışıp ilerleyemeyen birim önce yeni yol arar, sonra en yakın boş kareye kaydırılır.
- **Oyun sonu:** Son günlerde düşman tahliyeye başlar: gemilere koşar, koylarda ganimet sandıkları bırakır. Bitişte puan dökümü, madalya (Harp, Gümüş Liyakat, Altın İmtiyaz), gün gün asker/düşman grafiği, tarihî not ve 3 cephelik harekât ilerlemesi gösterilir (tarayıcıda saklanır).
- **Kontroller:** Sol tık seç, sağ tık komut. **F** ya da "Hücumla ilerle" butonu, ardından tık: birlik yolda düşmanla çatışır, sonra hedefe devam eder. **Ctrl/Shift + 1–9** kontrol grubu atar, **1–9** çağırır, iki kez basınca kamera gruba gider. İşçi seçiliyken inşa: **C** çadır, **U** sıhhiye, **T** tarla, **Y** dalyan, **P** depo, **K** kışla, **R** ahır, **V** siper, **N** sığınak, **L** gözcü kulesi, **B** topçu (Boğaz’da tabya), **I** ışıldak (Boğaz). Bina seçiliyken eğitim: **I** işçi, **K** kağnı, **P** piyade, **T** makineli tüfek, **V** sipahi (Shift ile 5 tane). Q tüm askerler, H karargâh, `.` boştaki işçi, Boşluk durdur, M ses.
- **Harekât:** Oyun bir giriş ekranıyla açılır. Cepheler olayların sırasıyla dört bölüm halinde oynanır: 1. Boğaz (18 Mart), 2. Arıburnu ve 3. Seddülbahir (25 Nisan çıkarmaları), 4. Anafartalar (Ağustos). Her bölüm bir öncekini tutunca açılır; tutulan bölüm madalya için yeniden oynanabilir. “Yeni harekât” ilerlemeyi sıfırlar.
- **Kayıt:** Oyun her gün ve sekme kapanırken kendiliğinden tarayıcıya (localStorage) kaydedilir; üst çubuktaki **Kaydet** elle kaydeder, **Menü** kaydedip giriş ekranına döner, giriş ekranındaki **Devam et** kaldığın yerden sürdürür. Tek kayıt yuvası vardır; biten oyunun kaydı silinir. Simülasyon belirlenimci olduğu için yüklenen oyun aynen devam eder (`src/sim/save.ts`, `tests/kayit.test.ts`).
- **Boğaz (18 Mart):** İlk bölüm, deniz savaşı. Harita yataydır (giriş ekranındaki gibi): solda Adalar Denizi, sağda Marmara; üstte Gelibolu yakası, altta Anadolu yakası. Kanal girişte geniş, Kilitbahir–Çanakkale arasında daralır. İşçiler kıyıya **tabya** ve **ışıldak** kurar; zırhlılar batıdan girer, bombardıman eder, döner ve dönerken Erenköy Koyu’na sapar. **Nusret** (yalnızca denizde yüzer) geceleri **N** ile mayın döker; mayınlar kanalın dar yerinde daha etkilidir. Gece zırhlılar demirler, tabyalar yalnızca ışıldağın aydınlattığı gemiyi vurabilir; taraklar ışık altında mayın tarayamaz. 8 Mart’ta Nusret kararı, 18 Mart’ta Seyit Onbaşı kararı ve taarruz. Tek bir zırhlı bile dar boğazı geçerse cephe düşer; mayına çarpan zırhlı batar.
- **Tabya seviyeleri (Boğaz):** Tabyalar 3 seviyelidir; menzil 300 → 360 → 420 piksel, hasar 70 → 80 → 95. Tabyayı seçip **Yükselt** ile kaynak karşılığında (60 kereste + 120 cephane, sonra 100 kereste + 200 cephane) ya da gemi batırarak (son isabeti vuran tabya; 2 gemide 2. seviye, 4 gemide 3. seviye) seviye atlatılır. Mayının batırdığı gemi tabyaya yazılmaz. Seviye haritada yıldızla, menzil seçince çemberle görünür.
- **God modu (test):** Oyun içinde F9 paneli açar: +1000 kaynak, ölümsüzlük, anında inşa ve eğitim, +5 piyade, düşmanları sil, sisi kaldır, geceye geç, sonraki gün, 10× hız, kazan, kaybet. Hileler Command olarak simülasyondan geçer (src/sim/tanri.ts). Hile kullanılan oyunun sonucu harekât ilerlemesine ve madalyalara yazılmaz.
- **Görseller:** İki sprite atlası var. src/client/assets/atlas.webp ilk konsept sayfasından, atlas2.webp ise docs/atlas.png’den kesildi (adları y_ ile başlar: karargâh, kışla, çadırlar, sıhhiye, topçu, gözcü kulesi, sığınak, depo, iki tabya görünümü, meşe ve servi ağaçları, çalı, çiçek, kaya). docs/atlas.png’deki gemiler Türk bayraklı olduğu için düşman gemisi olarak kullanılmadı; asker çizimleri şimdilik bekliyor.
- **Zaman şeridi:** Haritanın üstünde günler akar. Her gün kutusunun solu gündüz (güneş), sağı gece (ay); bugünün kutusunda kırmızı saat çizgisi şafaktan geceye kayar, yanında “gündüz/gece” yazar. Düşman dalgası ya da filo (kırmızı), ilk çıkarma (turuncu) ve harekâtın son günü (yeşil) işaretlidir.
- **Günlük ritim:** Askerler her gün **tayın** (erzak) yer; erzak biterse aç kalırlar, daha zayıf vurur ve morali düşer. Bir oyun günü 15 saniye sürer; ilk 9 saniyesi gündüz, son 6 saniyesi **gece**dir; yeni gün şafakla başlar. Gece donanma ateş etmez, düşman baskın çıkarmaz, görüş kısalır; düşman gemilerinin ışıldakları kıyıyı tarar.
- **Moral ve süngü:** Yakında düşen arkadaşlar morali düşürür; karargâh, sıhhiye, siper ve yanındaki arkadaşlar toparlar. Morali çöken asker kendi girdiği çatışmadan çekilir (doğrudan emre uyar). Piyade seçiliyken **G** (süngü tak): morali yeten piyade en yakın düşmana koşar, koşarak gelen ilk darbe iki kat.
- **Tepe:** Tepe karesindeki askerimiz %20 daha uzağa, daha isabetli atar.
- **Savaş sisi ve gözcü kulesi:** Yalnızca birliklerinin ve binalarının gördüğünü görürsün (görsel; düşman yapay zekâsı etkilenmez). Tepeden ve gözcü kulesinden uzak görülür, gece görüş kısalır.
- **Lağım:** Düşman, askerlerinin yakınındaki bir mevzinin altına tünel kazar. Turuncu işaretli yere bir işçi gönder; birkaç saniye durursa lağım söner, yoksa patlar.
- **Kağnı ve sığınak:** Karargâhta kağnı eğitilir (**K**): iskeleden bir seferde 30 cephane taşır. **Sığınak** çevresindeki askerleri donanma bombardımanından korur.
- **Yağmur:** Ara ara yağmur yağar; kışın sık, yazın seyrek. 26–28 Kasım’daki tarihî fırtınada sağanak. Gri örtü, eğik damlalar, halkalar ve yağmur sesi; tarih satırında “yağmur/sağanak” yazar. Şimdilik yalnızca görsel ve ses: oynanışa etkisi yok. Simülasyonun rastgele dizisine dokunmayan saf bir fonksiyondur (`src/sim/weather.ts`).
- **Cepheden hikâyeler:** Savaşın takvimine göre oyun kısa bir pencereyle durur ve o günlerde yaşanmış gerçek bir olayı anlatır (Kilitbahir Kalesi, Bouvet’nin batışı, “ölmeyi emrediyorum”, River Clyde, Yahya Çavuş, Suvla, kaybolan tabur, damlayan tüfek …). Her hikâyenin altında “belgelenmiş” ya da “anlatılagelen” etiketi ve kaynak türü yazar. Metinler özgündür, kitaplardan alıntı değildir (`src/sim/stories.ts`). Pencerede ya da giriş ekranında kapatılabilir.
- **Atmosfer:** Telgraflar göndericisiyle gelir (karargâh, gözcü, istihkâm). Arada bir **temsilî** siper mektubu düşer (gerçek alıntı değil, öyle etiketlenir). Tarih satırında Rumi takvim tarihi de yazar (18 Mart 1915 = 5 Mart 1331). Uzaktan top gürlemesi savaşın yoğunluğuna göre gelir. Arıburnu’nda 24 Mayıs ateşkesi.

## Görseller (sprite atlası)

Binalar, ağaçlar, gemiler, sandallar, patlama ve duman efektleri, kaya ve çalılar, karar ekranındaki portre ve madalya `docs/konsept-atlas.png` konsept sayfasından kesildi. Kesme betiği `tools/slice_atlas.py`, bu parçaları `src/client/assets/atlas.webp` + `atlas.json` olarak paketler (57 parça, ~170 KB). Atlas yüklenemezse oyun kodla çizilen görünüme döner.

Kullanılmayanlar ve nedenleri:
- **Askerler:** Tek poz, animasyon karesi yok. Kodla çizilen animasyonlu birimler kaldı.
- **Zemin karoları:** Kenarları birbirine bağlanmıyor. Yalnızca bağ karosu ve iskele karosu kullanıldı.
- **Tarihî hatalar:** Şehitler Abidesi 1960 yapımı. Mavi üniformalar dönemle uyuşmuyor. Osmanlı tarafında kızıl haç değil kızıl ay olmalı. Türk bayraklı gemi de düşman gemisi olarak kullanılamazdı.

Yeni parça eklemek için: `tools/slice_atlas.py` içindeki `R` sözlüğüne `ad: (x0, y0, x1, y1)` kutusunu ekle, betiği çalıştır, sonra `render/world.ts` içinde `sprites.draw(c, 'ad', x, y, genişlik)` ile çiz.

## Mimari

```
src/
  sim/                 Simülasyon. DOM YOK. Tarayıcıda, testte ve ileride sunucuda aynı kod.
    types.ts           Tüm veri tipleri (GameState, Unit, Command, Fx …)
    config.ts          Birim/bina/kaynak sayıları: denge ayarı buradan
    fronts.ts          4 cephe (3 kara + Boğaz): harita geometrisi, çıkarma koyları, tarihî senaryo. Kara cepheleri 64×44 tasarım ızgarasında yazılır, `scaleFront` ile 88×60’a büyütülür. Boğaz’a `deepenNorth` ile kuzeyden 10 satır kara eklenir (70×46).
    map.ts             Cephe tanımından kare haritası üretir
    world.ts           Yardımcılar: engel ızgarası, akış alanı, yerleştirme, dalga çıkarma
    path.ts            A* yol bulma, hareket
    units.ts           İşçi / asker / düşman / bina davranışları (her tick)
    decisions.ts       Tarihî karar anları
    daily.ts           Tayın, moral, gece/gündüz, mektup, telgraf göndericisi, lağım
    letters.ts         Temsilî siper mektupları
    naval.ts           18 Mart: gemiler, mayınlar, Nusret, tabya ve ışıldak
    game.ts            createGame, applyCmd, step (tek giriş noktası)
    save.ts            Oyun kaydı: durumu JSON’a çevirir, yüklerken haritayı ve ızgaraları yeniden kurar
  client/              Tarayıcı katmanı: sadece durumu okur, Command üretir
    main.ts            Oyun döngüsü (sabit 100 ms tick, değişken çizim)
    input.ts           Fare, dokunma, klavye → Command
    audio.ts           Web Audio ile sentezlenen sesler (dosya yok)
    render/terrain.ts  Arazinin önceden çizimi + mini harita
    render/ground.ts   Yumuşak zemin: kıvrımlı kıyı, kum şeridi, köpük, geçişli renkler (kare izi yok)
    render/world.ts    Binalar, kaynaklar, birimler, efektler, olay → ses eşlemesi
    render/skins.ts    Prosedürel animasyonlu birimler (UnitSkin arayüzü)
    render/fog.ts      Savaş sisi (yalnızca görsel)
    render/sheet.ts    Aseprite sprite sheet oynatıcısı (aynı arayüz)
    ui/hud.ts          Seçim paneli (kaynak bilgisi dahil), komutlar, telgraflar
    ui/menu.ts         Giriş ekranı: atlas görselleriyle hareketli Boğaz sahnesi, ana menü
    ui/screens.ts      Harekât haritası (bölüm kilitleri), kararlar, oyun sonu
tests/                 Vitest: harita bağlantısı, determinizm, her cephe için denge
docs/                  ANIMASYON.md, SES.md, ONLINE.md
```

**Üç kural** her şeyi taşıyor:
1. **Simülasyon saftır.** `step(state, commands)` dışında hiçbir şey durumu değiştirmez. Çizim yalnızca okur.
2. **Her oyuncu eylemi bir `Command`’dır.** Tek oyunculuda kuyruğa, online’da sunucuya gider.
3. **Deterministik.** Tohumlu RNG (`rng.ts`). Aynı tohum ve aynı komutlar her zaman aynı oyunu verir (`checksum()` testi).

## Denge nasıl test ediliyor

`tests/bot.ts` basit bir yapay oyuncu. Kaynak dengeler, kışla kurar, tehdit gelince ordusunu sürer, bombardıman bölgesinden kaçar. Testler her cephede şunu doğrular:
- hiçbir şey yapmayan oyuncu **kaybeder**,
- bot 3 tohumdan en az 2’sinde **kazanır**.

`config.ts` ya da `fronts.ts` içinde bir sayıyı değiştirdikten sonra `npm test` dengeyi bozup bozmadığını söyler. Tüm harekâtlar birkaç saniyede simüle edilir.

## Yeni içerik eklemek

- **Yeni birim:** `config.ts` içinde `U`’ya ekle, `types.ts`’te `OurUnitKind`’e ekle, bir binanın `trains` listesine koy, `skins.ts`’e görünüm ekle.
- **Yeni bina:** `config.ts` içinde `B`’ye ve `BUILDABLE`’a ekle, `world.ts > Renderer.bld()` içine çizim ekle.
- **Yeni tarihî olay:** `fronts.ts` içinde cephenin `script` listesine `{ d, type: 'wave' | 'msg' | 'decision' }` ekle. Kararlar `decisions.ts`’te.
- **Yeni cephe:** `FRONTS`’a bir tanım ekle (kara poligonu, karşı kıyı, koylar, senaryo), `FRONT_ORDER` ve `screens.ts` içindeki genel harita iğnesi.

## Yol haritası (öneri)

1. Sis (fog of war): `GameState`’e görünürlük ızgarası, çizimde karartma.
2. Gerçek sprite’lar: `docs/ANIMASYON.md`.
3. Gerçek ses kayıtları: `docs/SES.md`.
4. Düşman yapay zekâsı: hedef seçimi (en zayıf bina, işçiler), geri çekilme.
5. Online: `docs/ONLINE.md` (co-op, sunucu otoriteli).
6. İzometrik görünüm: yalnızca `client/render` değişir; simülasyon aynı kalır.

Ayıklanmış fikir havuzu ve önerilen sıra: `docs/FIKIRLER.md`.
