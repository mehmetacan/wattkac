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
- **Dokunma hedefi** en az 24px, dokunmatikte 44px (`--hedef`). **Odak halkası** odaklanabilir öğelerde (`:where(a, button, input, select, textarea, summary, [tabindex]):focus-visible`) her zaman görünür.
- **Güvenli alan** (`env(safe-area-inset-*)`), **dvh** birimleri, giriş yazıları en az 16px (iOS'ta dokununca büyütmeyi önler).
- **Bilgi metinleri** üzerine gelmeye bağlı ipucu (tooltip) yerine dokununca açılan düğmeyle (`aria-expanded`).
- Dizi işlemleri `toSorted`, `with`, `toSpliced`; zaman aşımı `AbortSignal.timeout`.

## Kılavuzdan bilinçli sapma

- **Sayfa yakınlaştırması kapalı** (16 Aralık 2026, kullanıcı kararı): kılavuz "zoom'u kapatma" der; kullanıcı ana sitedeki gibi harita dışında kapalı kalmasını istedi. `index.html` viewport `user-scalable=no`, `lib/sayfa.tsx` iOS için iki parmak / ctrl+tekerlek engeli, `html { touch-action: pan-x pan-y }`. Harita (`.leaflet-container`) yakınlaşır.

## Tek sayfa (18 Aralık 2026, kullanıcı kararı)

- Bütün bölüm adresleri (`/harita/`, `/kampanya/`, `/profil/`, `/rota/`, `/geri/`) aynı girişi açar: `src/uygulama/main.tsx`. Bölümler arası bağlantılar sayfayı yenilemez (`uygulama/yol.ts`); adres çubuğu ve geri tuşu korunur.
- Alt çubuktaki bölümler (harita, kampanyalar, profil) ilk açılıştan sonra bellekte kalır (`<Activity>`): gizliyken efektleri durur, görününce yeniden çalışır. Bölüm görünür olunca değişmiş olabilecek şeyi (profil, boyut) efektinde denetler; gizliyken iş (konum izleme gibi) yapmaz. Rota ve geri bildirim her girişte adresteki bilgiyle yeniden kurulur.
- Bütün bölümlerin stilleri aynı belgede birlikte bulunur. Bir bölüme özgü stil dosyası yalnızca o bölümün sarmalayıcısında geçerli olmalı: kurallar `:where(.b-<bölüm>, …) { … }` içine yazılır (bkz. `kampanyalar.css`, `profil.css`). Bölüm çubuğu, yardım kartı ve bilgi kutusu kabukta tek kez çizilir.

## Yol üstünde GPS takibi (26 Aralık 2026)

- Yoldaki yer, istasyonlar ve kalan yol aynı ölçekle (yol hizmetinin verdiği km) ölçülür: `cekirdek/yolHesap.ts`. İstasyon 100 m (ve konumun hata payı, en çok 200 m) geride kalınca öneriden çıkar, gerçek geri dönüşte yeniden gelir; kalıcı geçildi listesi tutulmaz.
- 30 m'den kısa geri kayma ve tek konumluk sıçrama ilerlemeyi değiştirmez; sıçrama 2 saniye içinde yalanlanmazsa kabul edilir. Uzun atlamalı testlerde sonuç bu yüzden yoklanarak okunur.
- Başlangıcı söylenen yol önizlemedir, araçla değişmez. Takip yalnızca "Konumumdan takip et" (ya da "Yolu buradan yenile") ile başlar; konum düğmesi önizlemede yalnızca haritayı ortalar.
- Asistan çıkış şarjını tahmin etmez: yolculukta söylenmediyse sorulur (`worker/asistan/sozler.js`), yanıt önceki cümleye eklenir, son yolculuk hatırlanır. Asistan testleri ilk cümlede bitmez; soru, yanıt ve planın değişmesi sonuna kadar izlenir (`e2e/asistan-sarj.spec.ts`).
- Ekranın altına oturan her denetim telefonun alt tuşları açıkken (48 px güvenli alan, `Emulation.setSafeAreaInsetsOverride`) sınanır.
- Yol üstünde mesafe her yerde (liste, kart, asistan) `istUzaklik` ile yazılır; öndeki istasyon `M.view` sırasından alınır, `M.filtered` veri dosyasının sırasındadır.
- Testler: `yolHesap.test.ts`, `e2e/yol-gps.spec.ts`.

## Filtre, yol ve plan ayrımı (27 Aralık 2026)

- "Filtreleri temizle" (`mTemizle`) yalnızca `M.f`'yi boşaltır; `M.yol` (hedef, ilerleme, menzil, sapma) ancak yol etiketindeki ✕ ya da "rotayı kaldır" ile kapanır. Profil hiçbir temizlikle değişmez.
- `uyg` şarjın başlatıldığı uygulama, `brands` istasyonu işleten ağ, `bana` profildeki ağlardır; biri öbürünün yerine kullanılmaz.
- Yolda sonuç kalmayınca `cekirdek/oneri.ts` aynı yol, menzil ve sapmayla **tek** koşulu bırakıp dener (ağ → yer → güç → hepsi). Filtre yalnızca düğmeyle değişir; menzilin dışındaki istasyon önerilmez. Koşul hiçbir yerde kendiliğinden bırakılmaz.
- Açık plana eklenen istasyon koşulu önce `denenen` ile çözülür; plan çıkmazsa eskisi, koşulu karşılamadığı yazılarak kalır. Haritaya geçiş hedefi taşır (`devret`), taşınamayan koşul varsa geçilmez.
- Testler: `e2e/dogu-rota.spec.ts` (sabit veri: `e2e/veri/dogu.json`, 26 Aralık 2026 istasyonları ve sapmaları).

## Kalite kapısı

`node kalite/kapi.mjs` (ya da `app/` içinde `npm run kalite`) web sitesi kodunu (`app/`, `site/`, `worker/`, `kalite/`) sırayla denetler: susturma yasağı, eşik gevşetme, prettier, tsc strict, oxlint, stylelint, html-validate, jscpd, knip, legacy-scan (modern-web), vitest. `--derle` ayrıca üretim derlemesini ve paket boyutu bütçesini çalıştırır; `--sadece=<ad>` geliştirirken tek adımı çalıştırır (tam geçiş sayılmaz). Kampanya görselleri, videolar ve `tools/` kapsam dışıdır.

- Eşikler yalnızca `kalite/esikler.json`'dadır (karmaşıklık 10, fonksiyon 60 satır, dosya 400 satır, iç içe derinlik 4, parametre 4, iç içe geri çağırma 3, JSX derinliği 8, kopya kod %0, parça başına 80 kB / toplam 260 kB gzip; harita motoru MapLibre ayrı, 410 kB). Eşik yükseltilemez, silinemez; denetim taban sürümle karşılaştırır.
- Kural ihlali düzeltilir, susturulmaz: lint/TypeScript susturma yorumları, `any`, `as unknown as`, `prettier-ignore`, `jscpd:ignore`, `test.skip/only` yasaktır. Ortama bağlı test atlama yalnızca `app/e2e/kosul.ts` üzerinden olur.
- Biçimlendirme: `app/` içinde `npm run bicim -- <dosyalar>`.
- Koruma katmanları: `.claude/settings.json` (ajan kancası `kalite/koruma/ajan.mjs`: kapı dosyalarına yazmayı, susturmayı, git kancalarını atlamayı, zorla push'u ve `core.hooksPath` değişikliğini reddeder; oturum başında `kalite/koruma/oturum.mjs` git kancalarını `.githooks/`'a bağlar), `.githooks/pre-push` (web kodu değiştiyse `kapi.mjs --derle` geçmeden push olmaz), `.github/workflows/kalite.yml` (her push ve PR'da) ve `.github/CODEOWNERS` (kapı dosyaları depo sahibinin onayıyla değişir). Kapı dosyalarında değişiklik gerekiyorsa ajan gerekçesini kullanıcıya yazar; değişikliği kullanıcı yapar.

## Testler

Davranış uçtan uca (`e2e/`, Playwright) test edilir. Kampanya/fiyat motoru, rota planlayıcı ve metin yardımcıları gibi saf işlevlerin birim testleri `src/**/*.test.ts` dosyalarındadır (Vitest; `npx vitest run`). Birim testler günlük veriye bağlanmaz; örnek veriyi test kendisi kurar.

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

`cloudflare-yayin.yml` her yayında `app/` derler ve `dist/`'i `site/`'ye kopyalar (`site/rota/`, `site/harita/`, `site/kampanya/`, `site/profil/`, `site/geri/`, `site/app-assets/` depoya yazılmaz). `site/sw.js` `/app-assets/` dosyalarını ilk açılışta saklar (çevrimdışı açılış); `site/` değişince `SURUM` artırılır. Sayfa (HTML) hep önce ağdan alınır; yavaş bağlantıda eski kopyadan açılan ya da açık kalan uygulama, açılınca ve arka plandan dönünce yeni sürümü `src/lib/surum.ts` ile fark edip bir kez yenilenir (rota planı, yol üstü, açık istasyon ya da pencere, yazılmış metin varken ve açılışta ekrana dokunulduysa yenilenmez).

## Kampanya ve fiyat motoru

- `src/motor/kampanya/` sitenin tek kampanya ve fiyat motorudur: marka eşleştirme (`eslestirme.ts` → ALIAS, KNOWN_EXTRA), saatli tarife, ağ indirimi, kart / uygulama kampanyası, seçili istasyon, Shell–Trugo, profil.
- Testte günlük veriye bağlı kalmamak için kart kampanyası `page.route` ile eklenen örnek bir bankayla denenir (`e2e/kampanya.spec.ts`).

## Safari notu

- macOS/iOS Safari tıklanan düğmeye odak vermez. Pencere açan düğmeler `acan()` ile önce odağı alır, böylece pencere kapanınca odak o düğmeye döner. Bu farkı yalnızca CI'daki macOS işi yakalar; Linux WebKit'te görünmez.
- iOS 27'de ses tanıma uygulama açıldıktan sonra bir kez duyar (WebKit 321436). `src/harita/cekirdek/sesIos.ts` her dinlemeden önce telefona "Dinliyorum" dedirtir ve dinlemeyi yarıda kesmez; WebKit düzelince kaldırılır. Ana ekrandaki uygulamada mikrofon izninin her açılışta yeniden sorulması da WebKit'tendir (327237), sayfadan düzeltilemez.
- Kökte `overscroll-behavior-y` yalnızca dokunmatikte yazılır: Safari 26'da fare tekerleğini durduruyor (e2e: `tek-sayfa`).

## Anlık durum

- `src/motor/durum.ts` anlık soket durumunu okur (DURUM_AG, listeDurumIste, ocpiHarita); harita ve rota sayfaları bunu kullanır.
- Testte `/api/durum/*` ve electroop `page.route` ile yanıtlanır (`e2e/yolda.spec.ts`); dış hizmete gidilmez.

## Yol, ağ ve erişilebilirlik sağlamlığı

- `konumYaz` son ölçümden eski zaman damgalı konumu almaz (2 dakikadan büyük fark saat değişikliği sayılır). E2E'de konum `e2e/sahteGps.ts` ile verilir; ölçümün yaşı da seçilir.
- `site/sw.js` harita sayfasının parçalarını ve istasyon verisini kurulurken saklar: ilk ziyaretten hemen sonra internet kesilirse sayfa açılır (e2e: `pwa`). Yeni bir ilk açılış dosyası eklenirse buraya da eklenir.
- Düğmede görünen yazı erişilebilir adında aynen geçer (WCAG 2.5.3). Ek bilgi `aria-label` yerine `sr-only` metinle verilir (e2e: `veri-yok`).
- Kısa ekranda (yan çevrilmiş telefon, %200 yakınlaştırma) süzgeç satırı listenin üstünü örtmez.
- Rastgele örnekli testler (`yolOzellik.test.ts`, fast-check): `fc.assert` bir söz döndürür, `await` edilmezse test boşuna geçer. Sayı üretirken `fc.double` kullanılmaz; değerlerin çoğu sıfıra yapışır. Hata çıkarsa yazdığı `seed` ile yinelenir.
