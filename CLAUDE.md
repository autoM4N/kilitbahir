# Claude Code için proje notları

- Dil: arayüz metinleri ve yorumlar **Türkçe**. Kod tanımlayıcıları kısa Türkçe/İngilizce karışık (mevcut stile uy).
- `src/sim` içine **asla** DOM, `window`, `Date.now()` ya da `Math.random()` girmez. Rastgelelik sadece `rnd(st)` ile.
- `src/sim` içinde `Math.hypot/sin/cos/atan2/exp/pow` ve `**` da yasak (tarayıcıdan tarayıcıya farklı sonuç verir, online kilitli adımı bozar). Yerine `fmath.ts`: `dist`, `dsin`, `dcos`.
- Taraf 0 = oyuncu, taraf 1 = düşman varsayma: PvP’de iki taraf da oyuncu. `bSide`, `isAI`, `resOf`, `hq(st, side)` gibi yardımcıları kullan. Ayrıntı: `docs/ONLINE.md`.
- Oyuncunun yapabildiği her yeni şey bir `Command` tipi olarak `types.ts`’e eklenir ve `game.ts > applyCmd` içinde işlenir.
- Görsel ya da ses gerektiren her olay için simülasyon `st.fx`’e bir `Fx` ekler. Çizim ve ses `Renderer.ingest` içinde eşlenir.
- Denge sayıları `config.ts` ve `fronts.ts` içinde. Değiştirdikten sonra mutlaka `npm test` çalıştır. Bot testleri her cephenin kazanılabilir kaldığını doğrular.
- Değişiklikten sonra: `npm run typecheck && npm test`. Görsel değişiklikte `npm run dev` ile elle bak.
- Tek dosyalık sürüm (paylaşım için): `npm run build:single` → `dist-single/index.html`.
