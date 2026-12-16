# Ses kaynakları ve lisanslar

## Western Front Sound Sampler (Turkraft Games), 16 Aralık 2026'dan beri

Tüfek, makineli tüfek, top, patlama, mermi ıslığı, uzak çatışma, yağmur, gece ve siper ortamı, gök gürültüsü, alarm gongu, sahra telefonu, at, tarla kuşu ve süngü hücumu sesleri bu paketten. Eşleştirme ve kopyalama: `node tools/paket_sesleri.mjs` (hangi dosyanın hangi ses olduğu betiğin içinde yazıyor).

Lisans: ticari ya da değil, oyunun içinde dağıtılabilir, değiştirilebilir; atıf istenmiyor (jenerikte yine de var). **Ham dosyalar ayrıca paylaşılamaz**: paketi açık bir repoya koyma. Kaynak: https://turkraftgames.itch.io/western-front-sounds

Aşağıdaki tablodaki `rifle`, `erifle`, `mg`, `cannon`, `boom`, uzak çatışma (`war`) ve yağmur (`rain`) kayıtları artık oyunda değil; paket sesleri onların yerini aldı. Borazan, gemi düdüğü, balta ve çekiç hâlâ Freesound kayıtları.

## Eski kayıtlar (Freesound)

Ham kayıtlar `docs/sounds/` altında. Oyunun kullandığı kırpılmış kopyalar `src/client/assets/sfx/` altında ve `node tools/sesleri_hazirla.mjs` ile üretiliyor. Dosyası olmayan sesler `src/client/audio.ts` içinde sentezlenmeye devam ediyor.

Lisanslar 12 Aralık 2026’da Freesound sayfalarından kontrol edildi.

## Oyunda kullanılanlar

| Oyundaki ses | Kayıt | Yazar | Lisans | Değişiklik |
|---|---|---|---|---|
| `rifle` (Osmanlı tüfeği) | [Mauser 98k Shooting](https://freesound.org/s/802675/) | Walking.With.Microphones | CC0 | 0,03–1,15 sn kırpıldı, mono, 24 kHz |
| `erifle` (İngiliz tüfeği) | [gun lee enfield 303 rifle clean shot](https://freesound.org/s/450853/) | kyles | CC0 | 0–0,95 sn kırpıldı, mono, 24 kHz |
| `mg` (makineli tüfek) | [Machine Gun 001 - loop](https://freesound.org/s/212602/) | pgi | CC0 | Değiştirilmedi |
| `cannon` (topçu bataryası) | [Cannon artillery - distant gunshots](https://freesound.org/s/345844/) | Aegersum | **CC BY 3.0** | 1. atış (0,40–2,30 sn), mono, 22 kHz |
| `boom` (donanma mermisi) ve uzak top gürlemesi | Aynı kayıt | Aegersum | **CC BY 3.0** | 2. atış (3,14–5,80 sn), mono, 22 kHz |
| `chop` (ağaç kesme, 1. varyasyon) | [Wood - Chopping 1](https://freesound.org/s/386223/) | ldezem | CC0 | 0–1,0 sn, mono, 96 → 24 kHz. Not: dosyanın WAV başlığı veriden uzun yazıyor, okuyucu eldeki veriyle sınırlar |
| `chop_2`…`chop_6` (ağaç kesme, 5 varyasyon) | [axe on wood .mp3](https://freesound.org/s/544089/) | Cheney777 | **CC BY 3.0** | 5 vuruş (1,22 · 2,57 · 3,89 · 5,26 · 9,62. sn), her biri 0,79 sn; MP3 çerçeve kesimi. Vuruşlar çerçevelerin global_gain sıçramasından bulundu |
| `hammer` (inşaat, tamir; 4 varyasyon) | [02052 wooden hammering](https://freesound.org/s/106481/) | Robinhood76 | **CC BY-NC 4.0** | 4 ayrı vuruş kesildi, mono, 22 kHz |
| `bugle` (çıkarma uyarısı, oyun başı) | [a7p2-trumpet](https://freesound.org/s/329349/) | cafeface | **CC BY-NC 3.0** | 0,42–3,30 sn, 22 kHz |
| `horn` (zırhlılar Boğaz’a girerken, tahliye) | [06934 distant ship horn](https://freesound.org/s/371535/) | Robinhood76 | **CC BY-NC 4.0** | 0–4,7 sn, mono, 22 kHz |
| `war` (yoğun çatışmada uzak savaş dokusu) | [Environment War 3](https://freesound.org/s/232643/) | mensageirocs | **CC BY-NC 3.0** | Mono, 22 kHz; boğuk ve kısık çalınır |
| `rain` (yağmur döngüsü) | [20261124_1553_Rain](https://freesound.org/s/885122/) | Benson_Arizona | **CC BY-NC 4.0** | 20–30. saniyeler, MP3 çerçeve kesimi (çözmeden); iki kopya geçişli döngü. Kayıtta uzaktan hafif trafik/köy sesi olabilir |

Top kaydı başka bir kayıttan türetilmiş: [Salute_Cannons.MP3](https://freesound.org/s/95129/), nofeedbak, CC BY 4.0. CC0 kayıtlar atıf istemiyor ama yine de yazıldı.

## Lisans notu

Oyun kişisel ve ticari değil; bu yüzden **NC** (NonCommercial) kayıtlar da atıfla kullanılıyor. Oyun ileride satılır, bağış ya da reklam geliri alırsa NC kayıtlar (çekiç, borazan, gemi düdüğü, uzak çatışma, yağmur) çıkarılmalı ya da CC0/CC BY karşılıklarıyla değiştirilmeli.

Bütün atıflar oyunda gösteriliyor: giriş ekranının altında ve oyun sayfasının altındaki notta (`index.html`, iki `credits` satırı). **Bu atıflar kaldırılmamalı.**

## Kullanılmayanlar

[War of the worlds Horn 1](https://freesound.org/s/244796/) (JarredGibb, CC0): bilimkurgu “tripod” kornası, döneme uymuyor.

## Yeni ses eklemek

1. Kaydı `docs/sounds/` altına koy ve lisansını bu tabloya yaz. CC0, CC BY ya da (oyun ticari olmadığı sürece) CC BY-NC olabilir.
2. `tools/sesleri_hazirla.mjs` içindeki `CUTS` (WAV) ya da `MP3` listesine kesimi ekle (`ad` oyundaki ses adıdır: `rifle`, `hammer`, `bugle` …). Sonra betiği çalıştır.
3. Aynı sesin varyasyonları için `ad: 'rifle_2'` gibi adlar kullan. Oyun her çalışta rastgele birini seçer.
4. Düzeyi `audio.ts > SAMPLE_GAIN` içinde ayarla.
5. Atfı `index.html` içindeki iki `credits` satırına ekle.
