# WattKaç — React uygulaması

Sitenin React + shadcn/ui ile yeniden yazılan bölümleri. Şu an canlıda: **Rota planla** → https://wattkac.com/rota/

```bash
cd app && npm install
npm run dev          # http://localhost:5173/rota/ (veri ve /api canlı siteden)
npm run build        # dist/ (yayında site/rota/)
npm run e2e          # E2E testler (önce build)
```

Kurallar, test düzeni ve yayın: [KURALLAR.md](KURALLAR.md).

- `src/motor/` — veri yükleme ve rota planlayıcı (site/index.html'deki hesabın TS karşılığı)
- `src/components/yerli.tsx` — yerli `<dialog>`, kaydırıcı, anahtar, seçim grubu (shadcn görünümünde)
- `src/components/` — YerSec, AracSec, Tercihler, PlanHarita, PlanPanel, Kabuk (üst çubuk + bölüm çubuğu)
- `e2e/` — Playwright testleri ve test sunucusu

Ana sitedeki rota planlamadan farkları: kart/uygulama kampanyaları henüz yok (liste fiyatı + ağın herkese açık indirimi),
yoldan sapma yaklaşık, "kullandığım ağlar" süzgeci ve anlık soket durumu yok.
