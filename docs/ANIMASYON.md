# Asker ve işçi animasyonları

## Şu anki durum: prosedürel animasyon

`src/client/render/skins.ts > ProceduralSkin` her birimi kodla çiziyor. Dosya yok.

| Animasyon | Ne oluyor |
|---|---|
| `walk` | Bacaklar katedilen mesafeyle sallanır, gövde zıplar, kol sallanır, tüfek omuzda |
| `idle` | Hafif nefes alma, tüfek omuzda |
| `fire` | Tüfek yatay nişanda, geri tepme ve namlu alevi |
| `gather` | Balta kaldır–indir döngüsü (ağaç), aynı hareketle bostan |
| `build` | Çekiç döngüsü, kıvılcım efekti |
| `carry` | Sırtta kereste demeti / erzak çuvalı / cephane sandığı |
| ölüm | Düşüş + 4 saniyede solma (ceset) |
| makineli tüfek | Sehpa, çömelmiş nişancı, yardımcı; ateşte titreşim, kovan atma; yürürken iki asker taşır |

Kıyafetler: Osmanlı askeri **kabalak**, işçi **fes**, İtilaf piyadesi düz kenarlı **çelik miğfer**, hücum birliği **geniş kenarlı şapka**.

Çizim tarafı animasyonu simülasyondan **türetir**:
- `Unit.act` / `Unit.actT`: son eylem (ateş, toplama, çekiç) ve tick’i
- `Unit.s`: o anki iş
- hareket: çizici bir önceki kareyle konumu karşılaştırır

Yani animasyon eklemek simülasyona hiç dokunmaz, online’da da sorun çıkarmaz.

## Hazır paket örneği: Turkraft Games “Western Front Lite”
Ücretsiz (fiyatı sen belirliyorsun). Birinci Dünya Savaşı temalı, kuşbakışı bir paket: 8 yönlü İngiliz ve Alman piyadesi (15 animasyon), makineli tüfek, siper, tel örgü, krater ve yol karoları, meşe ve çalılar, patlama ve duman efektleri, 31 ses. Lisans: ticari ya da değil, istediğin projede kullanabilir ve değiştirebilirsin, atıf gerekmez. **Ama ham dosyaları yeniden yayınlayamazsın.**
- **Açık (public) GitHub reposuna koyma.** `src/client/assets/` klasörünü `.gitignore`’a ekle ya da repoyu özel (private) tut. Oyunun derlenmiş hali içinde dağıtmak serbest.
- İngiliz piyadesi düşman için doğrudan kullanılabilir. Not: Paketteki miğferler 1916–18 dönemine ait; Çanakkale’de 1915’te kep ve şapka vardı.
- Osmanlı askeri için Alman piyadesini Aseprite’ta yeniden boya: üniforma hakiye, başlık kabalağa.
- Zeytin, üzüm bağı ve makilik pakette yok. Meşe ve çalılar kullanılabilir; zeytin ve bağ için Kenney (CC0) ya da kendi çizimin gerekir.
- Paket 8 yönlü. `SheetSkin` şu an sağ/sol aynalama yapıyor; 8 yön için etiket adlarına yön soneki (`piyade_walk_E`, `_NE`, …) ve `face` yerine yön açısı eklemek gerekir (birkaç satırlık değişiklik).
- Sesleri (WAV/OGG) `docs/SES.md`’deki yolla sentez seslerin yerine koyabilirsin.

## Gerçek sprite’lara geçiş: üç yol

### 1. Hazır paketler (en hızlı)
- **Kenney.nl** (CC0, ticari kullanım serbest): top-down asker ve tank paketleri.
- **OpenGameArt.org**: LPC karakterleri yürüme, saldırı ve ölüm animasyonlarıyla gelir. Lisansı CC-BY-SA / GPL; atıf ve aynı lisans şartı var.
- **itch.io > game assets**: “WW1”, “top down soldier” ara. Her paketin lisansını ayrıca oku.

Hazır paketlerde dönem doğruluğu (kabalak, fes) zor bulunur. En iyi sonucu genelde bir pakete kendi başlıklarını boyamak verir.

### 2. Aseprite ile kendin çiz (en tutarlı görünüm)
- **Aseprite** (ücretli, açık kaynak derlenebilir) ya da tarayıcıda ücretsiz **Piskel / LibreSprite**.
- Ölçek: birim kanvası **32×32**, ayaklar alttan 2 piksel yukarıda.
- Kare sayıları: yürüme 6, nişan/ateş 3, balta 4, çekiç 4, ölüm 5, bekleme 2–4.
- Sadece **sağa bakan** çiz; sola bakış kodda aynalanıyor.
- Dışa aktarım: `File > Export Sprite Sheet` → *Packed*, JSON Data: *Hash*, **Tags açık**.
- Etiket adları: `<birim>_<anim>`. Birim: `isci`, `piyade`, `mg`, `inf`, `elite`. Anim: `idle`, `walk`, `fire`, `gather`, `build`, `carry`, `die`.

### 3. 3D modelden render (izometriğe geçeceksen en iyisi)
- Mixamo’dan ücretsiz animasyonlu bir asker modeli al (yürüme, nişan, ölüm).
- Blender’da başlığı ve rengi değiştir. Kamerayı yukarıdan ya da izometrik koy, 8 yönden 32 piksellik kareler render et.
- Tek model, sonsuz poz demek. İzometrik görünümde 8 yön şart olduğu için uzun vadede en az emek isteyen yol bu.

### AI ile görsel üretmek
Tek bir “konsept” karakter için işe yarar. Ama kareler arası tutarlılık zayıf olduğu için animasyon karelerini doğrudan üretmek zor. Pratik yol: AI ile karakter tasarımını üret, sonra Aseprite’ta piksel piksel temizleyip kareleri elle çıkar.

## Kodda geçiş: iki satır

```ts
// src/client/main.ts içinde, renderer oluşturulduktan sonra
import { SheetSkin } from './render/sheet';
import sheetUrl from './assets/units.png';
import sheetJson from './assets/units.json';
renderer.skin = await new SheetSkin(2, 1).load(sheetUrl, sheetJson);
```

`SheetSkin`, sheet’te karşılığı olmayan birimleri otomatik olarak prosedürel çizimle gösterir. Önce sadece `piyade_*` etiketlerini çizip deneyebilir, gerisini zamanla ekleyebilirsin.
