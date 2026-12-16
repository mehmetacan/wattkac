# React uygulaması: kurallar

`app/` klasörü WattKaç'ın React + shadcn/ui ile yeniden yazılan bölümlerini tutar. Sayfalar canlıya tek tek alınır (16 Aralık 2026, kullanıcı kararı): şu an **Rota planla** (`/rota/`), **Harita** (`/harita/`) ve **Kampanyalar** (`/kampanya/`; `/kampanyalar/` ve `/kampanya/<ad>/` SEO sayfalarıdır, `tools/seo_sayfalar.py` üretir) **Profilim** (`/profil/`; hızlı kurulum ilk ziyarette `/harita/`'da açılır) ve **Geri bildirim** (`/geri/`; haritadaki "Hata bildir" istasyonu `#fbs=…&fbc=…&fbl=…` ile taşır). "Geri bildirimin çözüldü" kartı (`components/GeriBildirimKarti.tsx`, `lib/gb.ts`) bütün React sayfalarında açılışta sorulur; çözüldü bildirimi `/harita/#gb=…` açar. Bütün bölümler taşındı: `site/index.html` yalnızca eski bağlantıları (`#g=harita|kamp|profil|rota|geri`, süzgeçler, `#kamp`, `#ist`, `#gb`, `#fbs`) sayfa yüklenmeden React sayfasına yönlendirir; iki yapı arasındaki geçiş bağlantılarla ve ortak `localStorage` kayıtlarıyla (ör. `wattkac.profil.v1`) olur.

## Temel kılavuz: modern-web-guidance
Arayüz, CSS ve istemci JavaScript'i yazmadan önce Google Chrome ekibinin [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) kılavuzu aranır ve ilgili bölüm okunur:

```bash
npx -y modern-web-guidance@latest search "<2-5 kelimelik İngilizce konu>"
npx -y modern-web-guidance@latest retrieve "<id>"
```

Bu projede uygulanan başlıca kurallar:
- **Pencereler yerli `<dialog>`** (`src/components/yerli.tsx` → `AltPencere`, `AramaPenceresi`): `showModal()`, `closedby="any"`, başlık `h1` + `aria-labelledby`, görünür Kapat düğmesi. Odak tuzağı, `inert`, `role="dialog"`, body'ye `overflow:hidden` yazılmaz; arka plan kaymasını `overscroll-behavior: contain` + `::backdrop { overflow: hidden }` önler. Açılış/kapanış `@starting-style` + `transition-behavior: allow-discrete` (azaltılmış hareket tercihine uyar). (Kullanıcı kararı: shadcn'in Radix Dialog/Sheet/Drawer'ı yerine yerli dialog.)
- **Form denetimleri yerli**: kaydırıcı `<input type="range">` (`Aralik`), anahtar `<input type="checkbox" switch>` (`Anahtar`), tek seçim `fieldset` + `legend` + radyo (`SecimGrubu`). Radix Slider/Switch/ToggleGroup/Tabs kullanılmaz.
- **Formlar** `<form onSubmit>`; gönder düğmesi `type="submit"`, diğer düğmeler `type="button"` (shadcn `Button` varsayılanı `button` yapıldı). Hata iletisi `role="alert"`.
- **Gezinti** `<a href>`, eylem `<button>`. Simge düğmelerinin `aria-label`'ı var, süs simgeleri `aria-hidden`.
- **Dokunma hedefi** en az 24px, dokunmatikte 44px (`--hedef`). **Odak halkası** `:focus-visible` ile her zaman görünür.
- **Güvenli alan** (`env(safe-area-inset-*)`), **dvh** birimleri, giriş yazıları en az 16px (iOS'ta dokununca büyütmeyi önler).
- **Bilgi metinleri** üzerine gelmeye bağlı ipucu (tooltip) yerine dokununca açılan düğmeyle (`aria-expanded`).
- Dizi işlemleri `toSorted`, `with`, `toSpliced`; zaman aşımı `AbortSignal.timeout`.

## Kılavuzdan bilinçli sapma
- **Sayfa yakınlaştırması kapalı** (16 Aralık 2026, kullanıcı kararı): kılavuz "zoom'u kapatma" der; kullanıcı ana sitedeki gibi harita dışında kapalı kalmasını istedi. `index.html` viewport `user-scalable=no`, `main.tsx` iOS için iki parmak / ctrl+tekerlek engeli, `html { touch-action: pan-x pan-y }`. Harita (`.leaflet-container`) yakınlaşır.

## Testler: yalnızca E2E
Birim test yazılmaz; davranış uçtan uca test edilir (kullanıcı kararı). `e2e/` → Playwright.

```bash
npm run build && npx playwright test                       # tüm tarayıcılar
PW_PROJELER=masaustu-chrome,android-chrome npx playwright test   # yalnızca Chromium
```

- Projeler: `masaustu-chrome`, `masaustu-firefox`, `masaustu-safari` (WebKit), `android-chrome` (Pixel 7), `iphone-safari` (iPhone 15, WebKit), `ipad-safari`, `pwa-android` (service worker + çevrimdışı).
- Testler canlı yerleşimin aynısında çalışır (`e2e/sunucu.mjs`: `/rota/`, `/harita/`, `/kampanya/`, `/profil/`, `/geri/` → `dist`, diğerleri → `site/`). `/api/rota` kaydedilmiş yanıtı döner (`e2e/veri/rota/`); dış hizmete gidilmez. Yeni rota testi için yanıt `https://wattkac.com/api/rota?a=…&b=…` ile kaydedilir (koordinatlar 4 basamak). `39.8932,30.0846_41.2110,28.4960.json` (Yoldayım testi) İstanbul kaydının ikinci yarısından türetildi.
- Seçiciler kullanıcının gördüğü şeyle: `getByRole(…, { name })`. Sınıf adıyla seçim yalnızca harita işaretlerinde.
- Yeni hata türü bulununca (Safari, PWA, gizli pencere, izin reddi…) önce onu yakalayan E2E test yazılır.
- GitHub Actions: `.github/workflows/e2e.yml` (Ubuntu'da Chromium/Firefox/WebKit, macOS'ta WebKit). Başarısız olursa rapor ve ekran görüntüleri iş akışı ekinde.

## Yayın
`cloudflare-yayin.yml` her yayında `app/` derler ve `dist/`'i `site/`'ye kopyalar (`site/rota/`, `site/harita/`, `site/kampanya/`, `site/profil/`, `site/geri/`, `site/app-assets/` depoya yazılmaz). `site/sw.js` `/rota/assets/` dosyalarını ilk açılışta saklar (çevrimdışı açılış); `site/` değişince `SURUM` artırılır.

## Kampanya ve fiyat motoru
- `src/motor/kampanya.ts`, ana sitedeki (`site/index.html`) kampanya kurallarının birebir karşılığıdır: marka eşleştirme (ALIAS, KNOWN_EXTRA), saatli tarife, ağ indirimi, kart / uygulama kampanyası, seçili istasyon, Shell–Trugo, profil.
- Ana site tümüyle taşınana kadar iki kopya vardır: `site/index.html`'de bir kural değişirse aynı değişiklik `kampanya.ts`'e de yapılır.
- 16 Aralık 2026'da iki motor 7.727 DC istasyonda boş ve dolu profille karşılaştırıldı; fiyat ve kampanya sahibi bire bir aynı çıktı.
- Testte günlük veriye bağlı kalmamak için kart kampanyası `page.route` ile eklenen örnek bir bankayla denenir (`e2e/kampanya.spec.ts`).

## Safari notu
- macOS/iOS Safari tıklanan düğmeye odak vermez. Pencere açan düğmeler `acan()` ile önce odağı alır, böylece pencere kapanınca odak o düğmeye döner. Bu farkı yalnızca CI'daki macOS işi yakalar; Linux WebKit'te görünmez.

## Anlık durum
- `src/motor/durum.ts` ana sitedeki anlık durum sisteminin karşılığıdır (DURUM_AG, listeDurumIste, ocpiHarita). Harita sayfası taşınınca o da bunu kullanacak.
- Testte `/api/durum/*` ve electroop `page.route` ile yanıtlanır (`e2e/yolda.spec.ts`); dış hizmete gidilmez.
