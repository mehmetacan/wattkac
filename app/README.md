# Rota planlama — React + shadcn/ui prototipi

Canlı siteden (`site/`) bağımsız deneme. Canlıya yayımlanmaz.

```bash
cd app && npm install && npm run dev   # http://localhost:5173
```

Veri ve `/api/*` geliştirme sunucusunda wattkac.com'a yönlendirilir (`vite.config.ts`).

Yapı: React 19 + Vite + Tailwind v4 + shadcn/ui (radix), harita react-leaflet.
- `src/motor/` — veri yükleme ve rota planlayıcı (`site/index.html` içindeki hesabın TS karşılığı)
- `src/components/` — YerSec, AracSec, Tercihler, PlanHarita, PlanPanel; `ui/` shadcn bileşenleri

Prototipte eksik: kart/uygulama kampanyaları (yalnızca liste fiyatı + ağın herkese açık indirimi),
gerçek sapma hesabı (yaklaşık), "kullandığım ağlar" süzgeci, anlık soket durumu.
