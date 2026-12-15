# Çevrimiçi (PvP): 1v1’den 4v4’e takım maçları, hesaplar ve sıralama

Hikâye modu tek oyunculu kalır. Çevrimiçi modda iki takım vardır: taraf 0 Osmanlı, taraf 1 İtilaf. Her takımda 1–4 oyuncu, en çok 8 oyuncu. Her oyuncuya aynı birimler, aynı binalar, ayrı kaynaklar. 1v1 simetrik `duello` haritasında, 2v2–4v4 ise daha büyük ve yine 180° simetrik `meydan` haritasında oynanır. Karşı takımın **bütün** karargâhlarını düşüren takım kazanır.

## Taraf ve oyuncu

- `side` (taraf, takım): düşmanlık, hedef seçimi, sis, siper koruması, sıhhiye. Takım arkadaşları birbirine ateş etmez.
- `own` (oyuncu numarası, 0–7): emir yetkisi, kaynak (`st.pl[p].res`), nüfus, karargâh, tayın, istatistik (`st.pst`). Çift numaralar taraf 0, tek numaralar taraf 1. `own` yalnızca taraftan farklıysa yazılır, bu yüzden 1v1’de ve hikâyede hiç görünmez.
- Yardımcılar (`world.ts`): `uOwn`, `bOwn`, `teamOf`, `actor`, `mineU`, `mineB`, `resOf(st, p)`, `hq(st, p)`, `teamHq(st, side)`, `players(st)`.
- `actor(st, p)`: p’nin emir verdiği birliklerin sahibi. Normalde p’nin kendisi. Bağlantısı kopan oyuncunun her şeyi takım arkadaşına geçtiyse ve oyuncu geri döndüyse, ikisi aynı orduyu birlikte yönetir.
- Sunucu komutları (`SysCommand`, `p = SYS`): `ctl` bir oyuncunun birliklerini, binalarını ve kaynaklarını takım arkadaşına devreder. `gg` takımın maçı bıraktığını bildirir. İstemci bunları yollayamaz (`cleanCmd` tanımaz, `applyCmd` `p !== SYS` ise yok sayar).

## Model: sunucu üzerinden kilitli adım

- İstemci komutunu sunucuya yollar, kendisi uygulamaz. Sunucu her 100 ms’de bir kare yayınlar. Damgayı (`p`) sunucu basar.
- Her 50 karede istemciler checksum yollar. Sunucu (`Room.judge`) **çoğunluğa** bakar: çoğunluktan ayrışan oyuncunun durumu çoğunluktaki bir oyuncudan istenir (`need` → `snap`) ve aktarılır. Eşitlikte en küçük oyuncu numaralı grup esas alınır (1v1’de oyuncu 0). Her aktarımda “dönem” artar.
- Bağlantı kopunca oyun durmaz: takım arkadaşlarına `gone` gider, 20 sn sonra sunucu `ctl` ile birlikleri bağlı bir takım arkadaşına devreder. Dönen oyuncunun durumu bağlı bir oyuncudan alınır, aradaki kareler sunucunun geçmişinden yollanır. Takımında bağlı kimse kalmazsa oyun durur (`wait`), 90 sn içinde kimse dönmezse `gg` ile o takım kaybeder.
- 3 dakikadan uzun dönmeyen ya da bilerek çıkan (`bye`) oyuncu maçı bırakmış sayılır (`left`). Takımı kazansa da puanı kaybetmiş gibi hesaplanır.
- Oyun bitince her istemci kazanan takımı bildirir (`end`). Sunucu bağlı oyuncuların hepsini (ya da ilk bildirimden 20 sn sonra eldekileri) sayar, çoğunluğun dediğini kabul eder (`Room.verdict`). Anlaşma yoksa maç sıralamaya işlenmez. Tek bir hileci sonucu çeviremez. Sunucu simülasyonu koşturmadığından bu, hakemsiz modelin bilinen sınırıdır; aynı takımın bütün oyuncuları birlikte yalan söylerse karşı takım da aksini bildirir ve sonuç geçersiz kalır.

Bilinen sınır: kilitli adımda her istemci haritanın tamamını bilir. Savaş sisi istemcide çizilir, yani teorik olarak açılabilir.

## Determinizm kuralları (`src/sim`)

- `Math.hypot`, `Math.sin`, `Math.cos`, `Math.atan2`, `Math.exp`, `Math.pow` ve `**` **kullanılmaz**. Yerine `fmath.ts`: `dist`, `dsin`, `dcos`.
- `checksum` sayıların tam bitlerini karıştırır; PvP’de sahiplik (`own`, `as`) ve bütün oyuncuların kaynakları da girer.
- Yeni bir davranış taraf 0’ı “oyuncu”, taraf 1’i “düşman” varsaymamalı; kaynak ve emir için oyuncu numarasını, düşmanlık için tarafı kullanmalı.
- Aynalı muharebe testi (`tests/pvp.test.ts > taraf eşitliği`) taraf avantajını yakalar. Takım testleri `tests/takim.test.ts`’te.

## Hesaplar ve sıralama

- **D1** (Cloudflare’in SQLite veritabanı): `users`, `sessions`, `matches`, `match_players` (`migrations/0001_init.sql`).
- **Giriş:** Google OAuth (yetkilendirme kodu + PKCE, `worker/auth.ts`). Yalnızca Google hesap kimliği (`sub`) ve oyuncunun seçtiği ad saklanır; e-posta saklanmaz. Oturum anahtarı HttpOnly çerezde, D1’de yalnızca SHA-256 özeti. WebSocket ve POST istekleri için `Origin` denetlenir. Kimlik odaya (Durable Object) Worker’dan `X-Kb-*` başlıklarıyla geçer; istemcinin yolladığı başlıkların üzerine yazılır.
- **Sıralama:** OpenSkill (Plackett-Luce, `worker/rate.ts`). Gösterilen puan `(mu − 3·sigma)·40 + 1000`; yeni oyuncu 1000 ile başlar. İlk 5 dereceli maçtan sonra puana göre rütbe: Er, Onbaşı, Çavuş, Başçavuş, Asteğmen, Teğmen, Üsteğmen, Yüzbaşı, Binbaşı, Yarbay, Albay, Paşa (`src/net/rank.ts`). Kurucu odayı “dostluk maçı” olarak açarsa puanlar değişmez.
- **Uçlar:** `GET /api/me`, `POST /api/me/name`, `GET /api/siralama`, `GET /api/oyuncu/:ad`, `GET /api/auth/google`, `GET /api/auth/callback`, `POST /api/auth/logout`, `WS /api/oda/:KOD`.

## Kurulum (bir kez)

1. `npx wrangler login`
2. `npx wrangler d1 create kilitbahir`. Çıkan `database_id`’yi `wrangler.jsonc` içindeki `BURAYA-D1-KIMLIGI` yerine yaz.
3. Google Cloud Console → APIs & Services → Credentials → “OAuth client ID” (Web application). Yetkili yönlendirme adresleri: `https://<alan-adın>/api/auth/callback` ve yerel deneme için `http://localhost:5173/api/auth/callback`. İstemci kimliğini `wrangler.jsonc > vars.GOOGLE_CLIENT_ID`’ye yaz, sırrı `npx wrangler secret put GOOGLE_CLIENT_SECRET` ile ver. Yerelde ikisini de `.dev.vars`’a yazabilirsin (depoya girmez).
4. `npm run deploy` (derler, D1 göçlerini uygular, yayınlar).

## Çalıştırma

- Geliştirme: `npm run db:migrate:local` (bir kez), sonra bir uçbirimde `npm run dev:worker` (yerel Durable Object ve D1, 8787), ötekinde `npm run dev`. Vite `/api`’yi 8787’ye yönlendirir.
- Google olmadan yerel giriş: `.dev.vars`’ta `DEV_LOGIN=1` iken `http://localhost:5173/api/auth/dev?as=ali` ile “ali” olarak girilir (yalnızca localhost’ta çalışır). Farklı hesaplar için farklı tarayıcı profilleri ya da gizli pencere kullan.
- Gerçek sunucuya karşı uçtan uca test: `npm run dev:worker` açıkken `ONLINE_URL=http://127.0.0.1:8787 npx vitest run tests/online.int.test.ts`.
- Yayın: `npx wrangler login` (bir kez), sonra `npm run deploy`.
