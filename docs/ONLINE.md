# Online’a geçiş planı

Simülasyon zaten online’a hazır yazıldı:
- `src/sim` DOM’a dokunmuyor. Node’da aynen çalışıyor (testler bunu kanıtlıyor).
- Oyuncu eylemleri `Command` nesneleri. İstemci durumu asla doğrudan değiştirmiyor.
- RNG tohumlu, `checksum(state)` ile iki makinenin aynı durumda olduğu kontrol edilebiliyor.

## Önerilen ilk mod: 2 kişilik co-op (aynı cephe)
Biri ekonomiyi, diğeri orduyu yönetir; ya da her biri ayrı bir koyu savunur.

**Sunucu otoriteli** model (bu tempo için en basiti):
1. Sunucu (Node + `ws` ya da Colyseus) `createGame` + `step` döngüsünü 10 Hz koşturur.
2. İstemci `Command` gönderir: `{ tick, playerId, cmd }`.
3. Sunucu her tick’in komutlarını uygular. Her 2–5 tick’te istemcilere durum farkını (delta) ya da tam durumu yollar.
4. İstemci aradaki kareleri enterpolasyonla yumuşatır. Bunun için `Renderer` zaten bir önceki konumu tutuyor.

**Kilitli adım (lockstep)** alternatifi: Herkes simülasyonu kendi makinesinde koşturur, sadece komutlar paylaşılır. Bant genişliği düşüktür ama tek bir desync bütün oyunu bozar. `checksum` her 50 tick’te karşılaştırılmalıdır. Ondalıklı sayı farkları yüzünden farklı tarayıcılar arasında risklidir. Bu oyun için sunucu otoriteli model daha güvenli.

## Yapılacaklar
- `GameState`’e `owner` alanı (birim ve bina hangi oyuncunun), `res` oyuncu başına.
- `Command`’a `player` alanı, `applyCmd` içinde sahiplik kontrolü.
- `Map` tabanlı `uIdx` serileştirilemez. Ağ için durumu düz nesneye çeviren `serialize/deserialize` yaz.
- Lobi: oda kodu ile katılma, cephe seçimi oylaması.
