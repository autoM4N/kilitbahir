# Claude Code için proje notları

- Dil: arayüz metinleri ve yorumlar **Türkçe**. Kod tanımlayıcıları kısa Türkçe/İngilizce karışık (mevcut stile uy).
- `src/sim` içine **asla** DOM, `window`, `Date.now()` ya da `Math.random()` girmez. Rastgelelik sadece `rnd(st)` ile.
- `src/sim` içinde `Math.hypot/sin/cos/atan2/exp/pow` ve `**` da yasak (tarayıcıdan tarayıcıya farklı sonuç verir, online kilitli adımı bozar). Yerine `fmath.ts`: `dist`, `dsin`, `dcos`.
- Taraf 0 = oyuncu, taraf 1 = düşman varsayma: PvP’de iki takım var (1v1–4v4). Düşmanlık **tarafa** (`side`), emir/kaynak/nüfus/karargâh **oyuncuya** (`own`, 0–7) göredir. `bSide`, `uOwn`, `bOwn`, `teamOf`, `actor`, `mineU`, `resOf(st, p)`, `hq(st, p)`, `teamHq` gibi yardımcıları kullan. Ayrıntı: `docs/ONLINE.md`.
- Oyuncunun yapabildiği her yeni şey bir `Command` tipi olarak `types.ts`’e eklenir ve `game.ts > applyCmd` içinde işlenir.
- Görsel ya da ses gerektiren her olay için simülasyon `st.fx`’e bir `Fx` ekler. Çizim ve ses `Renderer.ingest` içinde eşlenir.
- Denge sayıları `config.ts` ve `fronts.ts` içinde. Değiştirdikten sonra mutlaka `npm test` çalıştır. Bot testleri her cephenin kazanılabilir kaldığını doğrular.
- Değişiklikten sonra: `npm run typecheck && npm test`. Görsel değişiklikte `npm run dev` ile elle bak.
- Tek dosyalık sürüm (paylaşım için): `npm run build:single` → `dist-single/index.html`.
- Çok dilli: arayüz metni koda gömülmez. Yeni metin Türkçe kaynağa anahtarla eklenir: arayüz için `src/i18n/tr.ts`, ekranlar (rehber, harekât haritası, bitiş ekranı, cephe tanıtımları, yer adları) için `src/i18n/ekran/tr.ts`. Sonra aynı anahtar 10 dile de çevrilir (`src/i18n/lang/*.ts` ve `src/i18n/ekran/*.ts`). Kodda `t('anahtar', { n })`; birim/bina/kaynak/cephe/yer adları için `src/client/names.ts`. HTML’de `data-i18n*` öznitelikleri. `tests/i18n.test.ts` eksik anahtarı, kayıp `{yer tutucu}` ve HTML etiketini yakalar. Arapça sağdan soladır (`[dir=rtl]`): yön için `left/right` yerine `start/end`.
- `src/sim` hâlâ Türkçe metin üretiyor (telgraflar, kararlar, hikâyeler, bitiş metni `endText`): çevirisi 3. aşamada. Geliştirici araçları (god modu paneli, hata ayıklama katmanı) bilerek Türkçe.
