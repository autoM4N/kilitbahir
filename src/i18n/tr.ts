// Kaynak dil: Türkçe. Anahtarlar burada tanımlanır; öteki diller (lang/*.ts) aynı anahtarları çevirir.
// {ad} biçimindeki yer tutucular çeviride korunmalı.
import { TR_EKRAN } from './ekran/tr';

const TEMEL = {
  // --- sayfa iskeleti (index.html) ---
  'html.desc': 'Tarayıcıda oynanan gerçek zamanlı strateji oyunu: 1915’te Çanakkale Boğazı’nı savun. 18 Mart’tan Arıburnu, Seddülbahir ve Anafartalar’a dört bölüm; işçilerle kaynak topla, tabya ve siper kur, askerlerini yönet.',
  'top.frontSelect': 'Cephe seçimi',
  'res.erzak': 'Erzak', 'res.kereste': 'Kereste', 'res.cephane': 'Cephane', 'res.pop': 'Nüfus',
  'resl.erzak': 'erzak', 'resl.kereste': 'kereste', 'resl.cephane': 'cephane',
  'btn.save': 'Kaydet', 'btn.save.t': 'Oyunu kaydet (oyun her gün kendiliğinden de kaydedilir)',
  'btn.menu': 'Menü', 'btn.menu.t': 'Kaydedip ana menüye dön',
  'btn.guide': 'Rehber', 'btn.guide.t': 'Nasıl oynanır: Mehmet Onbaşı anlatsın (oyun durur)',
  'snd.on': 'Ses açık', 'snd.off': 'Ses kapalı', 'snd.vol': 'Ses düzeyi',
  'speed.aria': 'Oyun hızı', 'speed.pause': 'Durdur', 'speed.resume': 'Devam', 'full.aria': 'Tam ekran',
  'map.aria': 'Cephe haritası', 'zoom.in': 'Yakınlaştır', 'zoom.out': 'Uzaklaştır', 'cancel': 'İptal',
  'tl.aria': 'Zaman şeridi: günler, gece ve gündüz',
  'mb.desel': '✕ Bırak', 'g.idle': 'Boştaki işçi', 'g.army': 'Askerler', 'g.armyAll': 'Tüm askerler', 'g.hq': 'Karargâh', 'mb.log': '✉ Telgraf',
  'cmd.title': 'Komutlar', 'cmd.pick': 'Bir birim veya bina seç',
  'log.title': 'Telgraflar', 'log.sub': 'Cepheden gelen haberler',
  'note.game': 'Tarihî olaylardan esinlenen, basitleştirilmiş bir oyun prototipi. Haritalar şematiktir; sayılar ve oranlar oyun için uydurulmuştur.',
  'note.sounds': 'Silah, top, balta, çekiç, borazan, gemi düdüğü ve yağmur sesleri kayıttır; diğerleri tarayıcıda sentezlenir.',
  'cr.intro': 'Ses kayıtları (Freesound, kırpılarak kullanıldı):', 'cr.rifles': 'tüfekler', 'cr.and': 've', 'cr.mg': 'makineli tüfek', 'cr.axe': 'balta',
  'cr.cannon': 'top', 'cr.source': 'kaynağı', 'cr.hammer': 'çekiç', 'cr.horn': 'gemi düdüğü', 'cr.bugle': 'borazan', 'cr.battle': 'uzak çatışma', 'cr.rain': 'yağmur',
  'menu.kicker': 'Bahr-i Sefid Boğazı · 1915', 'menu.tag': 'Boğaz’ı savun: 18 Mart’tan Anafartalar’a dört bölüm',
  'menu.note': 'Tarihî olaylardan esinlenen, basitleştirilmiş bir oyun. Sayılar ve oranlar oyun için uydurulmuştur.',
  'menu.credits': 'Ses kaynakları ve lisanslar',
  'guide.name': 'Mehmet Onbaşı', 'guide.role': '57. Alay · rehberin', 'guide.close': 'Rehberi kapat', 'guide.prev': '‹ Geri', 'guide.next': 'İleri ›',

  // --- ana menü ---
  'menu.held': '{name} · tutuldu',
  'menu.cont': 'Devam et', 'menu.contSub': 'Kayıtlı oyun: {name} · {date}',
  'menu.campMap': 'Harekât haritası', 'menu.campCont': 'Harekâta devam', 'menu.campStart': 'Harekâta başla',
  'menu.allHeld': 'Dört cephe de tutuldu. Madalyaları yükselt.',
  'menu.chapter': 'Bölüm {n} / {total}: {name} · {sub}',
  'menu.online': 'Çevrimiçi', 'menu.onlineSub': 'İki oyuncu, Kilitbahir’de karşı karşıya',
  'menu.fresh': 'Yeni harekât', 'menu.freshSub': 'İlerlemeyi sıfırla, 18 Mart’tan başla',
  'menu.freshSure': 'Emin misin? Madalyalar ve kayıt silinir. Onaylamak için yine tıkla.',
  'menu.guide': 'Nasıl oynanır?', 'menu.guideSub': 'Mehmet Onbaşı anlatsın',
  'menu.sound': 'Ses: {v}', 'menu.stories': 'Cepheden hikâyeler: {v}', 'menu.storiesSub': 'Savaşın takvimine göre gerçek olaylar',
  'menu.lang': 'Dil', 'on': 'açık', 'off': 'kapalı',

  // --- oyun içi bildirimler ---
  'toast.loaded': 'Kayıtlı oyun yüklendi', 'toast.badSave': 'Kayıt açılamadı',
  'toast.saved': 'Kaydedildi', 'toast.savedAt': 'Kaydedildi · {date}', 'toast.noSave': 'Şu an kaydedilecek oyun yok',
  'toast.onlineSpeed': 'Çevrimiçi oyunda hız değişmez, oyun durmaz.',
  'toast.noFull': 'Bu tarayıcı tam ekranı desteklemiyor. iPhone’da: Paylaş → Ana Ekrana Ekle, oradan açınca tam ekran olur.',
  'toast.fullFail': 'Tam ekran açılamadı. iPhone’da: Paylaş → Ana Ekrana Ekle.',
  'toast.commander': '{nation} komutanısın ({faction}). Karşı karargâh {dir}.', 'dir.west': 'batıda', 'dir.east': 'doğuda',

  // --- üst çubuk (tarih satırı) ---
  'date.rumiT': 'Rumi takvim (dönemin resmî tarihi)', 'date.night': 'gece', 'date.day': 'gündüz', 'date.nightM': '☾ gece', 'date.dayM': '☀ gündüz',
  'date.storm': 'sağanak', 'date.rain': 'yağmur', 'date.passed': 'geçen gemi {n}/{max}', 'date.mines': 'mayın {n}', 'date.shipsM': 'gemi {n}/{max}',
  'date.hungry': 'aç', 'date.toLanding': 'çıkarmaya {n} gün', 'date.battleDay': '{n}. muharebe günü',
  'ration.perDay': '−{n}/gün',
  'ration.t': 'Günlük tayın: {eaters} asker her şafakta {need} erzak yer (işçi ve kağnı yemez). Stok {left}',
  'ration.short': 'yarına yetmiyor: askerler aç kalacak!', 'ration.days': '{n} gün yeter.',
  'ration.none': 'Erzak: asker eğitmek ve askerlere günlük tayın için. Henüz tayın yiyen asker yok.',

  // --- seçim paneli ---
  'sel.building': 'İnşa ediliyor: %{n}', 'sel.hp': 'Dayanıklılık {hp} / {max}', 'sel.rallyHint': ' · sağ tık: toplanma noktası',
  'sel.level': 'Seviye', 'sel.rangeDmg': 'Menzil · hasar', 'sel.rangeDmgV': '{r} kare · {d}', 'sel.sunk': 'Batırdığı gemi', 'sel.sunkNext': ' ({n} olunca seviye atlar)',
  'sel.res': 'Kaynak', 'sel.left': 'Kalan', 'sel.endless': 'tükenmez', 'sel.gathered': 'Toplanan', 'sel.workers': 'Çalışan işçi',
  'sel.nodeTap': 'İşçi seçip buraya dokun.', 'sel.nodeClick': 'İşçi seçip buraya sağ tıkla.',
  'st.idle': 'Bekliyor', 'st.move': 'İlerliyor', 'st.bayonet': 'Süngü hücumunda!', 'st.attack': 'Çatışmada',
  'st.gather': '{res} topluyor ({n}/{max})', 'st.return': '{res} taşıyor', 'st.build': 'İnşa ediyor', 'st.cover': ' · siperde, korumalı',
  'sel.morale': 'Moral', 'sel.unitHp': 'Can {hp} / {max}', 'sel.range': ' · menzil {n} kare', 'sel.hill': ' (tepeden +%20)',
  'mor.high': 'Yüksek', 'mor.good': 'İyi', 'mor.shaken': 'Sarsılmış', 'mor.broken': 'Kırık', 'mor.routed': 'Çözülmüş',
  'sel.many': '{n} birlik seçili',
  'sel.manyTap': 'Dokun: yürü · düşmana dokun: saldır', 'sel.manyTapG': ' · kaynağa dokun: topla',
  'sel.manyClick': 'Sağ tık: yürü · düşmana sağ tık: saldır', 'sel.manyClickG': ' · kaynağa sağ tık: topla',
  'sel.none': 'Seçim yok',
  'sel.noneTap': 'Birime dokunarak seç. Çift dokunuş aynı türdeki görünür birimleri seçer. Seçiliyken dokunduğun yer komuttur: yürü, topla, saldır. Haritayı tek parmakla kaydır, iki parmakla yakınlaştır.',
  'sel.noneClick': 'Birimleri sürükleyerek ya da tıklayarak seç. Çift tık aynı türdeki görünür birimleri seçer. Ağaç, bostan ve iskeleye tıklayarak kalan miktarı görebilirsin.',

  // --- komutlar ---
  'cmd.amove': 'Hücumla ilerle', 'cmd.amoveSub': 'F · yolda düşmanla çatışır',
  'cmd.medic': 'Sıhhiyeye git', 'cmd.medicSub': '{n} yaralı',
  'cmd.rivalB': 'Rakibin binası · askerlerin seçiliyken sağ tıkla saldır',
  'cmd.bayonet': 'Süngü tak!', 'cmd.bayonetSub': '{n}/{all} hazır',
  'cmd.bayonetT': 'Morali {n} üstündeki piyade en yakın düşmana süngüyle koşar; uzaktan koşan ilk darbeyi iki kat vurur. Moral harcar.',
  'cmd.popFull': 'Nüfus dolu: çadır kur!', 'cmd.train': 'Eğit', 'cmd.trainRally': 'Eğit · sağ tık ile toplanma noktası', 'cmd.trainShift': ' · Shift ile 5 sıraya',
  'cmd.dequeue': 'Sıradan çıkar', 'cmd.dequeueSub': 'son eklenen, iade',
  'cmd.rally': 'Toplanma noktası', 'cmd.rallyOn': 'haritada bir yere dokun', 'cmd.rallySub': 'yeni birlikler oraya gider',
  'cmd.upgrade': 'Yükselt: {n}. seviye', 'cmd.upgradeT': 'Menzil {r} kare, hasar {d}. Ya da {x} gemi batırınca kendiliğinden yükselir.',
  'cmd.repair': 'Tamir et', 'cmd.repairSub': '{hp}/{max} can · {cost}',
  'cmd.repairT': 'En yakın 3 işçi gidip onarır. Malzeme onarılan can oranında harcanır; yetmezse tamir durur. İşçi seçiliyken binaya sağ tıklayarak da tamir ettirebilirsin.',
  'cmd.damaged': 'Hasarlı bina', 'cmd.bld': 'Bina', 'cmd.site': 'İnşaat',
  'cmd.halfBack': 'yarı malzeme iade', 'cmd.allBack': 'tüm malzeme iade',
  'cmd.sure': 'Emin misin? Yık', 'cmd.no': 'Vazgeç', 'cmd.demolish': 'Yık', 'cmd.cancelSite': 'İnşaatı iptal et',
  'cmd.placeTap': 'Haritaya yerleştir · İptal ile vazgeç', 'cmd.placeClick': 'Haritaya yerleştir · Esc veya sağ tık iptal', 'cmd.build': 'İnşa et',
  'cmd.stop': 'Dur', 'cmd.stopSub': 'olduğu yerde bekle', 'cmd.desel': 'Seçimi bırak', 'cmd.focus': 'Kamerayı götür',
  'cmd.nusretNight': 'Nusret · {act}: denizde yüz · gece: mayın dök', 'cmd.nusretDay': 'Nusret · gündüz mayın dökülemez, geceyi bekle',
  'cmd.tap': 'dokun', 'cmd.rclick': 'sağ tık',
  'cmd.mine': 'Mayın dök', 'cmd.mineSub': '{n} cephane · {c}/{max}', 'cmd.mineT': 'Nusret’in bulunduğu yere mayın döker. Gemiler çarparsa ağır yara alır.',
  'cmd.unit': 'Birlik', 'cmd.unitGroups': 'Birlik · Ctrl/Shift+1–9 grup ata', 'cmd.res': 'Kaynak',

  // --- ipucu satırı ---
  'hint.rallyTap': 'Toplanma noktası: haritada bir yere ya da kaynağa dokun · İptal ile vazgeç',
  'hint.amoveTap': 'Hücumla ilerle: hedef noktaya dokun · İptal ile vazgeç',
  'hint.placeTap': '{name}: yere dokun, onaylamak için önizlemeye tekrar dokun · İptal ile vazgeç',
  'hint.tap': 'Dokun: seç · seçiliyken dokun: komut · çift dokun: aynı türü seç · iki parmak: yakınlaştır',
  'hint.amove': 'Hücumla ilerle: hedef noktaya tıkla · birlik yolda düşmanla çatışıp devam eder · Esc veya sağ tık iptal',
  'hint.place': '{name}: yerleştirmek için tıkla · Shift ile birden fazla · Esc iptal',
  'hint.default': 'Sol tık seç · sağ tık komut · F hücumla ilerle · Ctrl/Shift+1–9 grup ata, 1–9 çağır · WASD kamera',

  // --- telgraf kutusu ---
  'log.letter': 'Mektup', 'log.letterNote': 'temsilî mektup',

  // --- zaman şeridi ---
  'tl.win': 'Harekâtın son günü', 'tl.push': 'Taarruz filosu', 'tl.sweep': 'Mayın tarama gemileri', 'tl.fleet': 'Zırhlı filosu', 'tl.wave': 'Düşman çıkarması', 'tl.land': 'İlk çıkarma',
  'tl.day': 'Gün {n} / {max}', 'tl.left': '{n} gün kaldı', 'tl.last': 'son gün',

  // --- haritadaki yazılar ---
  'map.lagim': 'Lağım · {n} gün', 'map.bombard': 'Yarın bombardıman!',

  // --- birimler, binalar, kaynaklar ---
  'u.isci': 'İşçi', 'u.isci.d': 'Kaynak toplar, bina kurar',
  'u.piyade': 'Piyade', 'u.piyade.d': 'Temel muharebe birliği',
  'u.mg': 'Makineli tüfek', 'u.mg.d': 'Yavaş, uzun menzil, seri atış',
  'u.sipahi': 'Sipahi', 'u.sipahi.d': 'Hızlı süvari: yakın dövüş, uzaktan gelince hücum bonusu',
  'u.nusret': 'Nusret', 'u.nusret.d': 'Mayın gemisi. Yalnızca denizde yüzer; geceleri mayın döker (mayın başına 25 cephane).',
  'u.kagni': 'Kağnı', 'u.kagni.d': 'Kağnı kolu: iskeleden depoya bir seferde 30 cephane taşır',
  'u.inf': 'İtilaf piyadesi', 'u.elite': 'Hücum birliği',
  'b.karargah': 'Karargâh', 'b.karargah.d': 'Komuta merkezi. Düşerse harekât biter.',
  'b.cadir': 'Çadır', 'b.cadir.d': '+6 nüfus',
  'b.kisla': 'Kışla', 'b.kisla.d': 'Piyade ve makineli tüfek eğitir',
  'b.ahir': 'Ahır', 'b.ahir.d': 'Sipahi yetiştirir',
  'b.dalyan': 'Dalyan', 'b.dalyan.d': 'Kıyıya kurulur; balıkçılar kendiliğinden günde 6 erzak getirir',
  'b.sihhiye': 'Sıhhiye çadırı', 'b.sihhiye.d': 'Hilal-i Ahmer çadırı. Yanına gönderilen yaralılar iyileşir.',
  'b.siginak': 'Sığınak', 'b.siginak.d': 'Taş sığınak. Çevresindeki askerler donanma bombardımanından korunur.',
  'b.tabya': 'Tabya', 'b.tabya.d': 'Kıyı tabyası: Boğaz’daki gemilere ateş eder. Gece yalnızca ışıldağın aydınlattığı gemiyi vurabilir.',
  'b.isildak': 'Işıldak', 'b.isildak.d': 'Gece Boğaz’ı tarar; aydınlattığı gemiyi tabyalar vurabilir, mayın taramayı engeller.',
  'b.kule': 'Gözcü kulesi', 'b.kule.d': 'Uzağı görür; tepeye kurulursa daha da uzağı. Gece de gözler.',
  'b.depo': 'Depo', 'b.depo.d': 'Kaynak bırakma noktası',
  'b.tarla': 'Buğday tarlası', 'b.tarla.d': '500 erzak verir, tükenince yeniden ek',
  'b.siper': 'Siper', 'b.siper.d': 'İçindeki asker yarı hasar alır',
  'b.topcu': 'Topçu bataryası', 'b.topcu.d': 'Uzun menzil, alan hasarı',
  'n.tree': 'Ağaç', 'n.tree.d': 'Kesilince kereste verir. Ağaç küçüldükçe azalır.',
  'n.zeytin': 'Zeytinlik', 'n.zeytin.d': 'Yarımadanın yaşlı zeytin ağaçları. Bol ama yavaş toplanan erzak.',
  'n.bogurtlen': 'Böğürtlenlik', 'n.bogurtlen.d': 'Gelibolu yamaçlarının yabani böğürtlen çalıları. Askerler dalından toplar; meyvesi ve pekmezi erzak olur.',
  'n.koyun': 'Koyun sürüsü', 'n.koyun.d': 'Köylülerin sürüsü. Hızlı toplanır ama çabuk biter.',
  'n.ikmal': 'Cephane ikmal iskelesi', 'n.ikmal.d': 'Boğaz’dan gemiyle gelen cephane burada kağnılara yüklenir. Tükenmez.',
  'n.tarla': 'Buğday tarlası', 'n.tarla.d': 'Ekili buğday tarlası. Tükenince yeniden kurulabilir.',
  'n.ganimet': 'Terk edilmiş ikmal', 'n.ganimet.d': 'Düşmanın tahliyede kıyıda bıraktığı sandıklar. Hızlı toplanır, cephane verir; oyun sonu puanına eklenir.',
  // komut düğmelerindeki kısa bina adları
  'bs.karargah': 'Karargâh', 'bs.cadir': 'Çadır', 'bs.kisla': 'Kışla', 'bs.ahir': 'Ahır', 'bs.dalyan': 'Dalyan', 'bs.sihhiye': 'Sıhhiye', 'bs.siginak': 'Sığınak',
  'bs.tabya': 'Tabya', 'bs.isildak': 'Işıldak', 'bs.kule': 'Gözcü', 'bs.depo': 'Depo', 'bs.tarla': 'Buğday', 'bs.siper': 'Siper', 'bs.topcu': 'Topçu',
  'zor.0': 'Kolay', 'zor.1': 'Orta', 'zor.2': 'Zor',

  // --- cepheler (ad ve alt başlık) ---
  'f.bogaz': 'Boğaz', 'f.bogaz.s': '18 Mart deniz savaşı · Şubat–Mart 1915',
  'f.ariburnu': 'Arıburnu', 'f.ariburnu.s': 'Anzak Koyu · Nisan–Aralık 1915',
  'f.seddulbahir': 'Seddülbahir', 'f.seddulbahir.s': 'Yarımadanın ucu · Nisan 1915–Ocak 1916',
  'f.anafartalar': 'Anafartalar', 'f.anafartalar.s': 'Suvla Koyu · Ağustos 1915',
  'f.duello': 'Kilitbahir (çevrimiçi)', 'f.duello.s': 'İki oyuncu · çevrimiçi',

  // --- çevrimiçi ---
  'on.title': 'Çevrimiçi', 'on.intro': 'İki komutan, aynı kuvvetlerle, Kilitbahir’de karşı karşıya. Karşı karargâhı ilk düşüren kazanır.',
  'on.create': 'Oda kur', 'on.createSub': 'kodu arkadaşına gönder', 'on.code': 'KOD', 'on.codeAria': 'Oda kodu', 'on.join': 'Koda katıl', 'on.mainMenu': 'Ana menü',
  'on.badCode': 'Kod {n} harf ya da rakam olmalı.', 'on.copied': 'kopyalandı',
  'on.starting': 'Maç başlıyor…', 'on.youAre': '{nation} komutanısın.',
  'on.pickTitle': 'Tarafını seç', 'on.pickIntro': 'Arkadaşın karşı cepheden oynar. Kurallar ve birlikler iki tarafta aynı; askerlerin kıyafeti ve bayraklar değişir.',
  'on.trSub': 've destekçileri', 'on.allies': 'İtilaf Devletleri', 'on.back': 'Geri',
  'on.foeTr': 'Rakibin Osmanlı', 'on.pickAlly': 'İtilaf Devletleri’nden ülkeni seç.', 'on.cancel': 'Vazgeç',
  'on.rejoining': 'Maça dönülüyor…', 'on.connecting': 'Bağlanılıyor…', 'on.room': 'Oda',
  'on.lost': 'Bağlantı koptu', 'on.retry': 'Yeniden bağlanılıyor… ({n}/{max})', 'on.leave': 'Maçı bırak', 'on.serverLost': 'Sunucu bağlantısı koptu.',
  'on.foeIs': 'Rakibin {foe}; sen Osmanlı komutanısın.',
  'on.waiting': 'Rakip bekleniyor', 'on.yourSide': 'Tarafın: <b>{nation}</b>. ', 'on.friendAlly': 'Arkadaşın İtilaf ülkelerinden birini seçerek katılacak.', 'on.friendTr': 'Arkadaşın Osmanlı tarafında katılacak.',
  'on.roomCode': 'Oda kodu:', 'on.share': 'Kodu ya da bağlantıyı arkadaşına gönder. Katıldığı anda oyun başlar.', 'on.copy': 'Bağlantıyı kopyala',
  'on.foeLost': 'Rakibin bağlantısı koptu', 'on.foeWait': 'Oyun durdu. Dönmesi {n} saniye beklenir; dönmezse zafer senin.',
  'on.foeLeft': 'Rakip oyundan ayrıldı.', 'on.foeHqDown': 'Karşı karargâh düştü.', 'on.hqDown': 'Karargâhın düştü.',
  'on.ended': 'Bağlantı bitti', 'on.won': 'Zafer!', 'on.lostGame': 'Yenilgi', 'on.again': 'Yeni maç',
  'on.min': '{n} dakika', 'on.you': 'Sen · {n}', 'on.rival': 'Rakip · {n}',
  'on.gathered': 'Toplanan kaynak', 'on.trained': 'Yetiştirilen birlik', 'on.unitsLost': 'Kaybedilen birlik', 'on.built': 'Kurulan bina', 'on.bldLost': 'Kaybedilen bina',
  'on.err.version': 'Oyunun sürümü rakibinkinden farklı. Sayfayı yenileyin.', 'on.err.running': 'Bu odada oyun sürüyor. Yeni bir oda kurun.',
  'on.err.full': 'Oda dolu.', 'on.err.noFoe': 'Rakip gelmedi, oda kapandı.', 'on.err.timeUp': 'Maç süresi doldu.',

  // --- ülkeler ---
  'nat.tr': 'Osmanlı İmparatorluğu', 'nat.gb': 'Britanya İmparatorluğu', 'nat.fr': 'Fransa', 'nat.au': 'Avustralya (ANZAC)', 'nat.nz': 'Yeni Zelanda (ANZAC)',
  'nats.tr': 'Osmanlı', 'nats.gb': 'İngiliz', 'nats.fr': 'Fransız', 'nats.au': 'Avustralyalı', 'nats.nz': 'Yeni Zelandalı',
  'nat.sub.gb': 'İngiliz piyadesi, Brodie miğferli', 'nat.sub.fr': 'Doğu Seferi Kolordusu', 'nat.sub.au': 'Avustralya ve Yeni Zelanda Kolordusu', 'nat.sub.nz': 'Avustralya ve Yeni Zelanda Kolordusu',
  'fac.tr': 'Osmanlı İmparatorluğu ve destekçileri', 'fac.ally': 'İtilaf Devletleri',
} as const;
/** Bütün Türkçe metinler: arayüz (1. aşama) + ekranlar (2. aşama). */
export const TR = { ...TEMEL, ...TR_EKRAN } as const;

export type Key = keyof typeof TR;
