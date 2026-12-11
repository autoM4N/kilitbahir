// Siper mektupları. Bunlar TEMSİLÎ metinlerdir: dönemin asker mektuplarının diliyle ve
// konularıyla yazılmıştır, ama belirli bir kişiye ait gerçek alıntılar değildir.
// Arayüz bunları her zaman "temsilî mektup" etiketiyle gösterir.

export interface Letter { from: string; text: string }

export const LETTERS: Letter[] = [
  { from: 'Bir Konyalı nefer, anasına', text: 'Anacığım, buralar deniz kenarı, gece rüzgâr eser. Ekmeğimiz var, merak etme. Tarlayı komşu Hasan’a sür dersin, bu yıl dönemem.' },
  { from: 'Bir mektepli gönüllü, babasına', text: 'Babacığım, sınıftan altı kişi aynı bölükteyiz. Hocamızın verdiği kitapları siperde okuyoruz. Annemin elini öperim, dua etsin.' },
  { from: 'Bir topçu çavuşu, eşine', text: 'Hanım, top başında günler uzun geçiyor. Oğlan yürümeye başladı mı? Bir dahaki mektupta ayağının izini çiz de göreyim.' },
  { from: 'Bir sıhhiye eri, kardeşine', text: 'Kardeşim, Hilal-i Ahmer çadırında yaralı taşıyorum. Kimin nereli olduğunu sormuyoruz artık, hepsi bizim çocuk.' },
  { from: 'Bir İzmirli nefer, nişanlısına', text: 'Gönderdiğin mendil cebimde. Gece nöbetinde denize bakıyorum, karşıda gemilerin ışığı yanıyor. Düğünü bağ bozumuna bırakalım.' },
  { from: 'Bir Erzurumlu onbaşı, köyüne', text: 'Köyün büyüklerine selam. Burada sıcaklar başladı, su azdır. Kar suyunu, çeşmenin başını özledim.' },
  { from: 'Bir yedek subay, hocasına', text: 'Muallim efendi, bize okuttuğunuz tarihi şimdi yaşıyoruz. Çocuklara söyleyin, iyi okusunlar; bu toprağı onlar için tutuyoruz.' },
  { from: 'Bir kağnıcı kadın, cephedeki oğluna', text: 'Oğul, kağnıyla iskeleden cephane taşıyoruz, köyün bütün kadınları. Sen de bil ki yalnız değilsin.' },
  { from: 'Bir Halepli nefer, ailesine', text: 'Allah’a emanet olun. Buradaki arkadaşlarımın dili ayrı ama ekmeğimiz bir. Bayramda hepinizi anacağım.' },
  { from: 'Bir Trabzonlu er, babasına', text: 'Baba, kış geliyor diyorlar, siperleri tahtayla döşüyoruz. Gönderdiğin yün çorapları arkadaşla paylaştım.' },
];
