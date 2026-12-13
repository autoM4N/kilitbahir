# Online düello (PvP)

Hikâye modu tek oyunculu kalır. Online mod iki oyunculu bir düellodur: aynı birimler, aynı binalar, simetrik bir harita (`duello`, Kilitbahir Düellosu). Karşı karargâhı ilk düşüren kazanır.

## Model: sunucu üzerinden kilitli adım

- İstemci komutunu sunucuya yollar, kendisi uygulamaz.
- Sunucu her 100 ms’de bir **kare** yayınlar: o arada gelen komutlar, gönderen oyuncunun damgasıyla (`p`). Damgayı sunucu basar; istemcinin yazdığına güvenilmez.
- İki istemci de kareleri aynı sırayla `step()`’e verir. Simülasyon belirlenimci olduğundan iki makinedeki oyun aynı kalır.
- Her 50 karede istemciler `checksum` yollar. Sunucu karşılaştırır; ayrışma olursa oyuncu 0’ın durumu (`saveGame`) oyuncu 1’e gider. Oyuncu 1 bu durumu yükler, aradaki kareleri yeniden oynar. Her eşitlemede “dönem” sayacı artar; eski dönemden kalan checksum’lar yok sayılır.

Neden P2P/WebRTC değil: WebRTC de sinyal ve TURN sunucusu ister (CGNAT ve mobil hatlarda doğrudan bağlantı çoğu zaman kurulamaz). UDP benzeri iletimin getirisi RTS komutlarında yok, çünkü komutların hepsi kesin ulaşmalı. Ayrıca host avantajı ve host ayrılınca oyunun bitmesi sorun olur.

Neden sunucunun her şeyi simüle ettiği model değil: bant genişliği (bütün birimlerin durumu), `Map` tabanlı durumun serileştirilmesi ve sunucuda CPU. Kilitli adımda ağdan yalnızca komutlar geçer.

Bilinen sınır: kilitli adımda her istemci haritanın tamamını bilir. Savaş sisi istemcide çizilir, yani teorik olarak açılabilir (maphack). Gerekirse ileride sunucu da simülasyonu koşturup hakem olabilir (`src/sim` Workers’ta aynen çalışır).

## Determinizm kuralları (`src/sim`)

- `Math.hypot`, `Math.sin`, `Math.cos`, `Math.atan2`, `Math.exp`, `Math.pow` ve `**` **kullanılmaz**. Bunların sonucu tarayıcıdan tarayıcıya son basamakta farklı çıkabilir. Yerine `fmath.ts`: `dist`, `dsin`, `dcos`. `+ − × ÷`, `Math.sqrt`, `Math.floor/round/min/max/abs/imul` güvenlidir.
- `checksum` sayıların tam bitlerini karıştırır. Son basamaktaki fark bile yakalanır.
- Yeni bir davranış taraf 0’ı “oyuncu”, taraf 1’i “düşman” varsaymamalı. Yardımcılar: `bSide(b)`, `isAI(u)`, `resOf(st, side)`, `hq(st, side)`, `popUsed/popCap(st, side)`, `canPay/pay/refund(..., side)`, `logP(st, side, ...)`.
- Aynalı muharebe testi (`tests/pvp.test.ts > taraf eşitliği`) taraf avantajını yakalar. Örneğin sarmal diziliş dünyaya göre sabit yönlüyken, eşit ordularda oyuncu 1 maçların neredeyse hepsini kazanıyordu.

## Durum

1. ✅ Belirlenimci matematik (`src/sim/fmath.ts`).
2. ✅ Sahiplik: `Building.side`, `GameState.res1`, `Command.p`, `applyCmd` içinde sahiplik kontrolü, düşman binasına saldırı (`attack` ile `target < 0`), topçunun bina dövmesi, `st.winner`.
3. ✅ Düello haritası ve kurulumu (`FRONTS.duello`, `createDuel`).
4. ✅ Taşımadan bağımsız kilitli adım: `src/net/protocol.ts`, `src/net/lockstep.ts` (`Room` sunucu tarafı, `LockstepClient` istemci tarafı). Gecikmeli sahte ağ testi ve ayrışma ile yeniden eşitleme testi geçiyor.
5. ✅ Sunucu: `worker/index.ts`. Her oda bir Durable Object (`DuelRoom`): iki WebSocket, 100 ms’de bir kare, gelen komutların doğrulanması (`cleanCmd`), oyuncu başına kare başı en çok 40 komut, sürüm kontrolü (`PROTO_V`), rakip ayrılınca haber, 15 dk bekleme ve 3 saatlik maç sınırı.
6. ✅ İstemci: ana menüde “Çevrimiçi düello”, oda kur ya da koda katıl, davet bağlantısı (`?oda=KOD`). Oyuncu kendi tarafını yönetir (`cs.me`), sis kendi birliklerine göre, rakibin askerleri kırmızı halka ve flamayla, binaları kırmızı kesik çizgiyle çizilir. Düelloda hız, durdurma, kayıt ve hileler kapalı.
7. ✅ Yeniden bağlanma: sunucu her koltuğa bir anahtar verir (`hello.tok`, sekmede `sessionStorage`). Bağlantısı kopan oyuncu için oyun durur ve 60 sn beklenir (rakibe `wait`, dönünce `back`). Dönen oyuncu boş oyun kurar, durumu rakipten alınır (`Room.refresh` → `need` → `snap`) ve aradaki kareler sunucunun geçmişinden yollanır. Ağ kısa süre koparsa istemci kendisi yeniden dener. Menüden çıkış `bye` yollar, rakip hemen kazanır. Oyun sonunda iki tarafın istatistik tablosu (`st.pst`) gösterilir.
8. ✅ Taraflar: odayı kuran Osmanlı’yı ya da bir İtilaf ülkesini (İngiltere, Fransa, Avustralya, Yeni Zelanda) seçer; katılan karşı cepheden olur (kurucu İtilaf’sa kendiliğinden Osmanlı, Osmanlı’ysa İtilaf ülkesini seçer). Sunucu iki oyuncunun karşı cephelerden olmasını denetler (`?nat=`, `nat` mesajı, `start.nat`). Ülke yalnızca görünümü değiştirir (`GameState.nat`, checksum’a girmez): İtilaf askerleri hikâyedeki düşman kıyafetleriyle (`skins.ts > ALLY`), binalardaki Türk bayrağının üstüne ülkenin bayrağı çizilir (`nations.ts > BAKED_FLAG`, sıhhiyede kızıl haç).
9. ⏳ Sonra: ülkeye özel bina görselleri, eşleştirme (kodsuz rakip bulma), birden çok harita.

## Çalıştırma

- Geliştirme: bir uçbirimde `npm run dev:worker` (yerel Durable Object, 8787), ötekinde `npm run dev`. Vite `/api`’yi 8787’ye yönlendirir. İki tarayıcı sekmesi açıp birinde oda kur, ötekinde koda katıl.
- Gerçek sunucuya karşı uçtan uca test: `npm run dev:worker` açıkken `ONLINE_URL=ws://127.0.0.1:8787 npx vitest run tests/online.int.test.ts` (yayındaki adres için `wss://…`).
- Yayın: `npx wrangler login` (bir kez), sonra `npm run deploy`.
