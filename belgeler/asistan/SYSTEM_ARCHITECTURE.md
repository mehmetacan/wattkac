# WattKaç sistem mimarisi

| Bölüm | Yer | Not |
|---|---|---|
| Arayüz | `app/src/` (React 19, TypeScript, Vite, Leaflet) | `/harita/`, `/rota/`, `/kampanya/`, `/profil/`, `/geri/` |
| Sunucu | `worker/` (tek Cloudflare Worker) | Yalnızca `/api/*` için çalışır; sayfalar statiktir |
| Veritabanı | Cloudflare D1 (`DB`) | Geri bildirim, hesap, kimliksiz günlük sayaçlar (`analiz`) |
| İstasyon, fiyat, kampanya | `site/istasyonlar.json`, `site/tarifeler.json`, `data/kampanyalar.json` | Tarayıcı indirir; hesap `app/src/motor/` içindedir |
| Yol | `/api/rota`, `/api/sapma` → OSRM | İstek sınırı ve 7 günlük önbellek |
| Anlık durum | `/api/durum/*` ve electroop | `app/src/motor/durum.ts`; bilinmeyen durum `null` |
| Yer arama | `site/yerler.json`, yoksa adres araması | `yerCoz` (`harita/cekirdek/yer.ts`) |
| Android | ayrı depo `wattkac-android` (Capacitor 8) | Canlı siteyi açar; ses tanıma yerli eklentidedir |

Harita durumu tek nesnededir (`harita/cekirdek/depo.ts` → `M`): süzgeçler `M.f`, yol üstü `M.yol`, liste `M.view`.
Süzme `suzme.ts` → `refresh`, yol üstü `yol.ts` → `yolKur`, rota planı `motor/plan/coz.ts` → `coz`.
