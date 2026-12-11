# Fikir havuzu: ayıklanmış

Kesin plan değil; aklımızda dursun diye. Her fikir oyunun bugünkü yapısına göre ayrıldı:
Osmanlı tarafında, kuşbakışı, gerçek zamanlı, 3 kara cephesi, deterministik simülasyon (`src/sim`) + ayrı çizim katmanı.

Ölçü: **S** birkaç saat · **M** birkaç gün · **L** yeni oyun modu / haftalar.

> **Durum (Aralık 2026):** A, B ve C gruplarının hepsi oyuna eklendi. Seyit Onbaşı kararı tarihî yeri olan 18 Mart cephesinde. Rumi tarih tarih satırında hep görünür (ayrı ayar yok). Moral, süngü ve lağımın yanında tayın da eklendi. Savaş sisi yalnızca görseldir. D grubu ve emir gecikmesi bilerek yapılmadı.

## A. Hemen yapılabilir: mevcut sisteme oturuyor

| Fikir | Nasıl | Boy |
|---|---|---|
| **Tepelerin üstünlüğü** (Conkbayırı vb.) | Haritada tepe karesi (`T_HILL`) zaten var. Tepedeki askere menzil ve isabet bonusu: `units.ts` içinde tek kontrol, `config.ts`'te sayı. Bot testleri dengeyi denetler. | S |
| **Ateşkes günü** (24 Mayıs 1915, Arıburnu) | Gerçek olay: ölüleri gömmek için 9 saatlik ateşkes. Cephe senaryosuna (`fronts.ts > script`) bir gün: dalga yok, bombardıman yok (`quietUntil` zaten var), telgraf + kısa bir ekran. Askerlerin sigara/yiyecek değiş tokuşu önce metinle, sonra küçük bir sahneyle. | S |
| **Siper mektupları / hatıra defteri** | Cephe aralarında ve oyun sonu ekranında 2–3 satırlık mektup. Kaynak: yayımlanmış asker mektupları (1915'ten, kamu malı). Gerçek bir kişiye söz uydurmamak için ya gerçek metin + kaynak ya da "temsilî" etiketi. | S |
| **Dönem adları** | "Adalar Denizi" yapıldı. Sıradakiler: genel haritada "Bahr-i Sefid Boğazı" (Çanakkale Boğazı'nın altında küçük yazı), tarih satırında Rumi tarih seçeneği. | S |
| **Telgraf / sahra telefonu dokusu** | "Telgraflar" paneli zaten var. Mesajlara gönderen eklenebilir (Sahra telefonu · 19. Tümen); önemli olaylarda işaret fişeği efekti. *Mekanik olarak değil, atmosfer olarak.* | S |
| **Kıtlık: günlük tayın** | Her asker günde biraz erzak yesin; erzak bitince moral/hız düşsün. Kaynak sistemi hazır, tek satırlık tüketim + uyarı telgrafı. Dengeyi bot testi söyler. | S–M |
| **Kağnı ile ikmal** (atlasta `kagni`) | İkmal iskelesinden uzaktaki depoya cephane taşıyan birim. Kağnı kadınları Çanakkale'nin en bilinen hikâyelerinden. | M |
| **Sığınak** (atlasta `siginak`) | İçindeki askerleri donanma bombardımanından koruyan bina. Bombardıman mekaniği zaten var. | S–M |
| **Seyit Onbaşı anı** | Tam nişan mekaniği yerine önce bir **karar anı** (`decisions.ts`): vinç bozuk, 215 kiloluk mermi elle taşınacak mı? Seçim topçu bataryasına geçici güç verir. Ocean'ı vurduğu rivayettir; metinde "rivayet edilir" demek doğru olur. | S |
| **Hüzünlü ses dokusu** | Sesler tarayıcıda sentezleniyor; uzak top uğultusu ve rüzgâr sentezle olur. Gerçek ney/bağlama için lisanslı kayıt gerekir (`docs/SES.md`). | S (sentez) / M (kayıt) |

## B. Orta: yeni bir sistem ister ama oyunu güçlendirir

| Fikir | Nasıl | Boy |
|---|---|---|
| **Savaş sisi + gözcüler** | Yol haritasında zaten 1. sırada. Görünürlük ızgarası (`GameState`), çizimde karartma. Gözcü kulesi (atlasta `kule`) ve tepedeki birlik geniş görür. Çıkarmalar sürpriz olur; gerilim artar. Balon/uçak sonra: tarihî doğruluğu (hangi cephede, ne zaman) kontrol edilmeli. | M |
| **Gece / gündüz** | Görsel karartma kolay (S). Mekanik: gece bombardıman yok, inşaat ve ikmal güvenli; gündüz gemiler ateş eder. Sis ile birlikte yapılırsa projektör ışığı (gemiden gelen dönen ışık konisi) da eklenir. | M |
| **Moral + süngü hücumu** | Birime moral değeri: kayıp, yalnız kalma, erzaksızlık düşürür; karargâha yakınlık, zafer yükseltir. "Süngü tak" komutu: piyade ateşi bırakıp yakın dövüşe koşar (sipahi hücum kodu hazır). Düşük morale düşen birim geri çekilir. | M |
| **Lağım** | Bizim taraf savunmada; lağımı **düşman** kullanırsa anlamlı: siperin altına kazılan tünel, birkaç gün önceden "kazma sesi" telgrafı, oyuncu karşı lağım ya da siperi boşaltma kararı verir. | M |
| **Çıkarma sandallarının görselliği** | Dalgada sallanan, kıyıya yanaşan sandallar (sprite'lar var). Oynanabilir taraf olarak değil, düşman çıkarmasının görüntüsü olarak. | S–M |

## C. Büyük: ayrı mod / ayrı bölüm

| Fikir | Not | Boy |
|---|---|---|
| **18 Mart Boğaz Savunması** (tabyalar + Nusret) | En güçlü aday. Genel haritada Boğaz zaten var; 4. "cephe" olarak eklenebilir. Gündüz: kıyı tabyalarını (Rumeli Mecidiye, Anadolu Hamidiye…) yerleştir, zırhlılar Boğaz'a girer. Gece: Nusret ile projektörlere yakalanmadan Erenköy'e mayın hattı. Gemi sprite'ları, top mevzii, kule hazır. Simülasyon ayrı bir "deniz" kuralı ister. | L |
| **Nusret gizlilik görevi** (tek başına) | 18 Mart modunun gece aşaması olarak yapılırsa ayrıca bir oyun gerekmez. | (C'nin parçası) |
| **İletişim hatları / ulak / emir gecikmesi** | Gerçekçi ama RTS'de oyuncunun tıklamasının çalışmaması sinir bozar. Ancak isteğe bağlı "zor" ayarı ya da yalnızca uzak birlikler için olursa düşünülebilir. | L (riskli) |

## D. Uymuyor ya da şimdilik önerilmiyor

| Fikir | Neden |
|---|---|
| **Anzak çıkarmasını oynamak** (tırmanma, hattı yarma) | Oyun Osmanlı savunmasını anlatıyor; karşı tarafı oynatmak ayrı bir oyun. Görsel olarak düşman çıkarmasında kullanılabilir (bkz. B). |
| **Tüm haritayı kurmay haritası / ahşap blok yapmak** | Sprite atlasıyla kurulan görünümü çöpe atar. Bunun yerine **menülerde ve genel haritada** kurmay haritası estetiği (kâğıt doku, mürekkep semboller, Osmanlıca başlıklar) — orası zaten bu yöne yakın. Mini haritaya mürekkep sembol stili eklenebilir (S). |
| **Seyit Onbaşı rüzgâr/mesafe nişan oyunu** (ayrı mekanik) | RTS'nin içinde ayrı bir beceri oyunu dağıtır. 18 Mart modunda topçu atışı olarak daha doğal durur; şimdilik karar anı (bkz. A). |

## Önerilen sıra

1. **Tepelerin üstünlüğü** + **ateşkes günü** + **mektuplar**: küçük, hemen fark edilir, tarihî dokuyu artırır.
2. **Savaş sisi + gözcü kulesi**, ardından **gece/gündüz**: oynanışı en çok değiştiren ikili.
3. **Moral + süngü hücumu**.
4. **18 Mart Boğaz Savunması** modu: en büyük ama en özgün parça.

## Tarihî doğruluk notları

- 24 Mayıs 1915 ateşkesi gerçek (Arıburnu, ölülerin gömülmesi için).
- Bouvet, Nusret'in döşediği mayınlara çarparak battı; Ocean ve Irresistible da mayınlarla ağır hasar aldı. Seyit Onbaşı'nın mermisinin Ocean'ı vurduğu yaygın anlatıdır ama kesin değildir.
- Osmanlı sıhhiyesi kızıl ay kullanırdı (Hilal-i Ahmer); sıhhiye çadırı buna göre düzeltildi.
- Uçak/balon gibi keşif araçlarını eklemeden önce hangi cephede ve hangi tarihte kullanıldığına bakılmalı.
