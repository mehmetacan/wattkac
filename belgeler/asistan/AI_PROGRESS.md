# İlerleme (23.12.2026)

Dal: `asistan-hibrit` (yerel). Yayın sahibinin onayıyla gönderiliyor (23.12.2026).

- Tamamlanan: analiz, yerel motor, yapay zekâ katmanı ve kota koruması, komutların bağlanması, acil/kampanya/maliyet, testler, belgeler
- Yayında: ilk sürüm (`94a5e14`)
- 24.12.2026: sonuçlar haritada açılıyor, "…istasyona git" Google Haritalar'ı açıyor, rota onay istemeden planlanıyor (`eylem.js`, `yolculuk.ts`, `haritalar.ts`). Sahibinin onayıyla yayınlandı.
- Bekleyen: gerçek telefon ve ses denemesi
- Test durumu: kalite kapısı geçti, 543 birim test geçti; ayrıntı `AI_TEST_RESULTS.md`
- Not: `app/vite.config.ts` içinde her sayfanın yüklediği küçük parçalar birleştirildi (paket sınırı için). Giriş dosyası `baslat-*` ayrı kalmalı: `surum.spec.ts` adına bakar.

## Değişen dosyalar

```
 A app/e2e/asistan-komut.spec.ts
 M app/e2e/asistan.spec.ts
 M app/e2e/sunucu.mjs
 M app/src/harita/asistan/Asistan.tsx
 M app/src/harita/asistan/Onay.tsx
 A app/src/harita/asistan/Yanit.tsx
 M app/src/harita/asistan/asistan.css
 A app/src/harita/asistan/calistir.ts
 M app/src/harita/asistan/istek.ts
 A app/src/harita/asistan/komutSuz.ts
 A app/src/harita/asistan/maliyet.test.ts
 A app/src/harita/asistan/maliyet.ts
 M app/src/harita/asistan/menzil.ts
 M app/src/harita/asistan/taslak.ts
 M app/src/harita/asistan/yolUstu.ts
 M app/src/harita/bilesen/IstasyonSatiri.tsx
 M app/src/harita/bilesen/Ustler.tsx
 M app/src/harita/cekirdek/depo.ts
 A app/src/harita/cekirdek/ek.ts
 M app/src/harita/cekirdek/eylem.ts
 M app/src/harita/cekirdek/suzme.ts
 M app/src/harita/cekirdek/tipler.ts
 M app/src/lib/rotaIstegi.ts
 M app/src/rota/usePlan.ts
 M app/vite.config.ts
 A belgeler/asistan/AI_ARCHITECTURE.md
 A belgeler/asistan/AI_CAPABILITIES.md
 A belgeler/asistan/AI_CONFIGURATION.md
 A belgeler/asistan/AI_COST_ANALYSIS.md
 A belgeler/asistan/AI_CURRENT_STATE.md
 A belgeler/asistan/AI_DEPLOYMENT.md
 A belgeler/asistan/AI_IMPLEMENTATION_PLAN.md
 A belgeler/asistan/AI_INTENT_SCHEMA.md
 A belgeler/asistan/AI_KNOWN_LIMITATIONS.md
 A belgeler/asistan/AI_ROLLBACK.md
 A belgeler/asistan/AI_SYSTEM_PROMPT.md
 A belgeler/asistan/AI_TEST_PLAN.md
 A belgeler/asistan/AI_TOOLS.md
 A belgeler/asistan/SYSTEM_ARCHITECTURE.md
 M site/gizlilik.html
 M site/panel.html
 M worker/analiz.js
 M worker/asistan.js
 A worker/asistan/kota.js
 A worker/asistan/metin.js
 A worker/asistan/sema.js
 A worker/asistan/sozler.js
 A worker/asistan/sozluk.js
 A worker/asistan/varlik.js
 A worker/asistan/yer-adi.js
 A worker/asistan/yerel.js
 A worker/asistan/yz.js
 M worker/panel.js
 A worker/test/asistan-komut.test.mjs
 M worker/test/asistan.test.mjs
 M worker/test/d1.mjs
 A worker/test/veri/asistan-gorulmemis.txt
 A worker/test/veri/asistan-komutlar.txt
 M wrangler.jsonc
?? belgeler/asistan/AI_PROGRESS.md
?? belgeler/asistan/AI_TEST_RESULTS.md
?? belgeler/asistan/TESLIM_SORULARI.md
```
