# Ses

`src/client/audio.ts` bir sesin kaydı varsa (`src/client/assets/sfx/<ad>.wav|ogg`) onu çalar, yoksa Web Audio ile **anında sentezler** (gürültü + filtre + osilatör). Şu an tüfekler, makineli tüfek, top ve donanma mermisi kayıttır. Kaynaklar ve lisanslar: [SES-KAYNAKLARI.md](SES-KAYNAKLARI.md).

| Ses | Ne zaman | Nasıl |
|---|---|---|
| `rifle` / `erifle` | Bizim / düşman tüfeği | Bant geçiren gürültü patlaması + alçak gürültü |
| `mg` | Makineli tüfek | 4’lü seri patlama |
| `cannon` | Topçu bataryası | Alçak gürültü + düşen sinüs |
| `boom` | Donanma mermisi | Uzun alçak gürültü + çatırtı |
| `chop`, `pick`, `hammer`, `deposit` | İşçiler | Kısa vuruş tonları |
| `built`, `trained` | Bina bitti / birim hazır | Kısa akor / iki nota |
| `bugle` | Çıkarma başladı | Boru çağrısı |
| `bell` | Bombardıman uyarısı | Çan |
| ortam | Sürekli | Süzülmüş gürültü. Kamera denize yaklaştıkça dalga sesi artar |

**Konumsal ses:** Ses, olayın kameraya uzaklığına göre kısılır ve sağ/sol kanala yayılır (`Renderer.ingest`). Aynı tür ses en fazla 25–90 ms’de bir çalar, aynı anda en fazla 28 ses çalar. Kalabalık savaşta kulak yorulmasın diye.

**Tarayıcı kuralı:** Ses ancak ilk tıklamadan sonra açılabilir (`audio.unlock()`). Arayüzde ses aç/kapat (`M`) ve ses düzeyi kaydırıcısı var.

## Gerçek kayıtlar
Kayıtlar başlangıçta arka planda yüklenir. Yüklenene kadar ya da tarayıcı çözemezse ses sentezle çalar. Her çalışta perde ±%7, düzey ±%15 oynar. Aynı ad için birden çok dosya varsa rastgele biri seçilir. Yeni ses eklemek için [SES-KAYNAKLARI.md](SES-KAYNAKLARI.md) sonundaki adımlara bak.

Müzik için ayrı bir `GainNode` (müzik kanalı) eklenebilir. Dönem havası için Çanakkale türküsünün telifsiz bir enstrümantal kaydı iyi olur; kaydın lisansını mutlaka kontrol et.
