import type { FrontId } from './types';

// Cepheden hikâyeler: savaşın takvimine göre oyunu kısa bir süre durdurup gerçek bir olayı anlatan pencereler.
// Metinler özgündür (hiçbir kitaptan alıntı değildir); iyi bilinen, kayıtlarla belgelenmiş olaylara dayanır.
// kind: 'belge'  → resmî kayıt, hatırat ya da birden çok kaynakla doğrulanan olay
//       'rivayet' → yaygın anlatılan ama ayrıntıları tartışmalı olay; metin bunu açıkça söyler
// d: cephenin başlangıcından sonraki oyun günü (fronts.ts > start). Senaryoya fronts.ts içinde eklenir.
// Kararlarla (decisions.ts) aynı olayı ikinci kez anlatma: Nusret, Seyit Onbaşı, 24 Mayıs ateşkesi,
// Conkbayırı şafak taarruzu, Anafartalar karşı taarruzu ve Kasım fırtınası orada.

export interface Story { front: FrontId; d: number; title: string; when: string; text: string[]; kind: 'belge' | 'rivayet'; src: string }

export const STORIES: Record<string, Story> = {
  // ---------------- Boğaz (başlangıç 19 Şubat 1915) ----------------
  kilitbahir: {
    front: 'bogaz', d: 2, when: 'Şubat 1915', kind: 'belge', title: 'Denizin kilidi',
    text: [
      'Kilitbahir’in adı “denizin kilidi” demek. Kaleyi Fatih Sultan Mehmed 1463’te, karşı kıyıdaki Çimenlik’le birlikte, Boğaz’ın en dar yerini tutmak için yaptırdı.',
      'Dört yüz elli yıl sonra aynı dar geçit yine savunulacak. Bu kez taş burçların yerinde toplar, mayınlar ve ışıldaklar var.',
    ],
    src: 'Kalenin yapım kitabesi ve Osmanlı kaynakları',
  },
  bouvet: {
    front: 'bogaz', d: 28, when: '18 Mart 1915, öğleden sonra', kind: 'belge', title: 'Bouvet iki dakikada battı',
    text: [
      'Fransız zırhlısı Bouvet, ateş hattından dönerken Erenköy Koyu’nda bir mayına çarptı. Gemi yan yatıp birkaç dakika içinde battı; mürettebatının büyük kısmı kurtulamadı.',
      'Aynı gün İngiliz zırhlıları Irresistible ve Ocean da aynı mayın hattında yaralanıp battı, Inflexible ağır hasar aldı. Mayınları, on gün önce gece karanlığında Nusret dökmüştü.',
    ],
    src: 'İngiliz ve Fransız donanma kayıtları; Türk Genelkurmay Çanakkale tarihi',
  },
  queenelizabeth: {
    front: 'bogaz', d: 31, when: '22 Mart 1915', kind: 'belge', title: 'Queen Elizabeth’teki toplantı',
    text: [
      'İngiliz amirali de Robeck ve kara kuvvetleri komutanı General Hamilton, Queen Elizabeth zırhlısında bir araya geldi. Karar netti: donanma Boğaz’ı tek başına geçemeyecekti.',
      'Önce ordu yarımadaya çıkacak, tabyaları karadan alacaktı. Bu karar, bir ay sonraki 25 Nisan çıkarmalarının başlangıcı oldu.',
    ],
    src: 'İngiliz resmî savaş tarihi',
  },

  // ---------------- Arıburnu (başlangıç 18 Mart 1915) ----------------
  olmeyi: {
    front: 'ariburnu', d: 38, when: '25 Nisan 1915, sabah', kind: 'belge', title: '“Ölmeyi emrediyorum”',
    text: [
      'Yarbay Mustafa Kemal, 19. Tümen’le Conkbayırı’na çıkarken sırttan geri çekilen bir grup askerle karşılaştı. “Düşman geliyor, cephanemiz bitti” dediler.',
      '“Cephaneniz yoksa süngünüz var” dedi, süngü taktırıp yere yatırdı. Askerlerin yattığını gören Anzak öncüleri de yere yattı. Kazanılan o birkaç dakikada 57. Alay sırta yetişti.',
      'Alayına verdiği emir hatıratında yazılıdır: “Ben size taarruzu emretmiyorum, ölmeyi emrediyorum. Biz ölünceye kadar geçecek zaman zarfında yerimize başka kuvvetler ve kumandanlar geçebilir.” 57. Alay’ın çok büyük kısmı o günlerde şehit düştü.',
    ],
    src: 'Mustafa Kemal’in Arıburnu Muharebeleri hatıratı',
  },
  siperarasi: {
    front: 'ariburnu', d: 110, when: 'Temmuz 1915', kind: 'rivayet', title: 'Siperler arası',
    text: [
      'Arıburnu’nda bazı yerlerde iki tarafın siperleri arasında yalnızca birkaç düzine metre vardı. Askerler birbirinin sesini, öksürüğünü, şarkısını duyuyordu.',
      'Pek çok Anzak ve Türk hatıratı, sakin günlerde siperler arasında hediye atıldığını anlatır: bir yandan konserve ve sigara, öbür yandan üzüm, zeytin ya da tütün. Ayrıntılar anlatandan anlatana değişir; ama bu sessiz alışverişin olduğu pek çok kaynakta geçer.',
    ],
    src: 'Anzak ve Türk asker hatıraları (ayrıntıları kişiden kişiye değişir)',
  },
  saat: {
    front: 'ariburnu', d: 146, when: '10 Ağustos 1915', kind: 'belge', title: 'Göğüsteki saat',
    text: [
      'Conkbayırı taarruzunu yöneten Mustafa Kemal’in göğsüne bir şarapnel parçası isabet etti. Parça, cebindeki saate çarpıp durdu; göğsünde yalnızca bir morluk kaldı.',
      'Mustafa Kemal parçalanan saati sonradan Liman von Sanders’e hatıra olarak verdi; Liman Paşa da ona kendi aile saatini hediye etti.',
    ],
    src: 'Mustafa Kemal’in ve Liman von Sanders’in hatıraları',
  },
  damlayantufek: {
    front: 'ariburnu', d: 272, when: 'Aralık 1915', kind: 'belge', title: 'Kendi kendine ateş eden tüfek',
    text: [
      'Anzaklar çekilirken siperlerin boşaldığı anlaşılmasın istediler. Bir Avustralyalı er basit bir düzenek buldu: üstteki teneke kutudan alttakine su damlıyor, alttaki kutu dolup ağırlaşınca tetiği çekiyordu.',
      'Son birlikler gemilere binerken bu tüfekler boş siperlerden arada bir ateş etmeyi sürdürdü. Tahliye, iki taraftaki çatışmanın şiddetine bakılınca şaşırtıcı biçimde neredeyse kayıpsız tamamlandı.',
    ],
    src: 'Avustralya resmî savaş tarihi',
  },

  // ---------------- Seddülbahir (başlangıç 18 Mart 1915) ----------------
  riverclyde: {
    front: 'seddulbahir', d: 38, when: '25 Nisan 1915, şafak', kind: 'belge', title: 'Truva atı: River Clyde',
    text: [
      'İngilizler, Ertuğrul Koyu’na askerlerini eski bir kömür gemisinin içinde getirdi. River Clyde’ın yanlarına kapılar açılmıştı; gemi kumsala bindirilecek, askerler bu kapılardan iskeleye inecekti.',
      'Kapılardan çıkan ilk askerler, koyu tutan küçük Türk birliğinin ateşiyle karşılaştı. İngilizler o gün koyda tutunabildi ama ileri gidemedi; çıkarmanın hedefi olan Alçıtepe’ye savaş boyunca hiç ulaşamadılar.',
    ],
    src: 'İngiliz resmî savaş tarihi; Türk Genelkurmay Çanakkale tarihi',
  },
  yahyacavus: {
    front: 'seddulbahir', d: 39, when: '25–26 Nisan 1915', kind: 'belge', title: 'Yahya Çavuş',
    text: [
      'Seddülbahir koylarını tutan 26. Alay’ın askerleri arasında Yahya Çavuş ve takımı da vardı. Birkaç düzine kişilik bu birlik, kıyıya çıkan çok daha kalabalık düşmanı saatlerce kumsalda tuttu.',
      'Yahya Çavuş ve askerlerinin çoğu o gün şehit düştü. Ertuğrul Koyu’na bakan tepedeki şehitlik bugün onların adını taşır.',
    ],
    src: 'Türk Genelkurmay Çanakkale tarihi',
  },
  hamilton: {
    front: 'seddulbahir', d: 212, when: '16 Ekim 1915', kind: 'belge', title: 'Hamilton görevden alındı',
    text: [
      'Altı ayda yarımadayı alamayan General Hamilton Londra’ya geri çağrıldı. Yerine gelen General Monro cepheyi gezdi ve kısa sürede tahliyeyi önerdi.',
      'Savaş Bakanı Lord Kitchener de Kasım’da gelip cepheyi kendi gözüyle gördü. Sonunda Londra kararını verdi: önce Arıburnu ve Anafartalar, sonra Seddülbahir boşaltılacaktı.',
    ],
    src: 'İngiliz resmî savaş tarihi',
  },
  sonasker: {
    front: 'seddulbahir', d: 293, when: '8–9 Ocak 1916 gecesi', kind: 'rivayet', title: 'Son kayık',
    text: [
      'Seddülbahir’in tahliyesi de kayıpsıza yakın bitti. Askerler gece, sessizce, botlarına sarılmış çuvallarla yürüyüp gemilere bindi.',
      'İngiliz anlatılarına göre son kayık, bavulunu almak için geri dönen bir generali beklemek zorunda kaldı. Anlatı belki biraz süslenmiştir; ama o gece kıyıdan son ayrılanların sıkıntısını iyi anlatır.',
    ],
    src: 'İngiliz asker ve subay hatıraları',
  },

  // ---------------- Anafartalar (başlangıç 1 Temmuz 1915) ----------------
  suvla: {
    front: 'anafartalar', d: 36, when: '7 Ağustos 1915', kind: 'belge', title: 'Kumsalda bekleyen ordu',
    text: [
      'İngilizler Suvla’ya gece, neredeyse hiç direnmeyle karşılaşmadan çıktı. Karşılarında yalnızca küçük bir Türk müfrezesi vardı.',
      'Ama komutanları General Stopford çıkarmayı gemiden yönetiyordu ve acele etmedi. Askerler ertesi gün sıcakta, susuz, kumsalın yakınında bekledi. Boş duran tepelere Türk takviyeleri onlardan önce yetişti.',
    ],
    src: 'İngiliz resmî savaş tarihi; Dardanelles Komisyonu raporu',
  },
  grupkomutani: {
    front: 'anafartalar', d: 38, when: '8 Ağustos 1915 gecesi', kind: 'belge', title: 'Anafartalar Grubu',
    text: [
      'Liman von Sanders, Suvla’daki tehlike büyüyünce gece yarısı bir karar verdi: Anafartalar’daki bütün kuvvetler Albay Mustafa Kemal’in emrine verilecekti.',
      'Mustafa Kemal ertesi sabah şafakta karşı taarruz emri verdi. Kısa bir süre içinde hem Anafartalar’da hem de Conkbayırı’nda çarpışmaları o yönetecekti.',
    ],
    src: 'Liman von Sanders’in hatıraları; Türk Genelkurmay Çanakkale tarihi',
  },
  kayiptabur: {
    front: 'anafartalar', d: 42, when: '12 Ağustos 1915', kind: 'rivayet', title: '“Kaybolan tabur”',
    text: [
      'İngiliz Norfolk Alayı’nın bir taburu Anafartalar düzlüğünde taarruza kalktı ve bir daha geri dönmedi. Yıllarca bulutun içine girip kaybolduğu anlatıldı.',
      'Gerçek daha acıdır: savaştan sonra bölgede yapılan aramalarda taburun askerlerinin cesetleri bulundu. Bulut hikâyesi, olaydan elli yıl sonra ortaya çıkmış bir efsanedir.',
    ],
    src: 'İngiliz mezar kayıt raporları (1919)',
  },
  suvlatahliye: {
    front: 'anafartalar', d: 168, when: '19–20 Aralık 1915', kind: 'belge', title: 'Sessiz gece',
    text: [
      'Suvla ve Arıburnu aynı gece boşaltıldı. Askerler adım sesleri duyulmasın diye botlarını çuvallara sardı ve küçük gruplar halinde, sırayla iskelelere indi.',
      'Sabah olduğunda siperler boştu. Geride yakılamayan erzak, cephane ve birkaç kendi kendine ateş eden tüfek kalmıştı.',
    ],
    src: 'İngiliz resmî savaş tarihi',
  },
};
