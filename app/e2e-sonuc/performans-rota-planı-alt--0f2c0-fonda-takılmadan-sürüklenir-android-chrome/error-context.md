# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: performans.spec.ts >> rota planı alt penceresi yavaş telefonda takılmadan sürüklenir
- Location: e2e\performans.spec.ts:87:1

# Error details

```
Error: expect(received).toBeLessThan(expected)

Expected: < 120
Received:   986.6000000238419
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [ref=e4]:
    - banner [ref=e5]:
      - link "WattKaç · Harita" [ref=e6] [cursor=pointer]:
        - /url: /harita/
        - generic [ref=e9]: WattKaç
        - generic [ref=e10]: · Harita
    - generic [ref=e11]:
      - generic [ref=e12]:
        - generic:
          - generic:
            - img:
              - generic:
                - generic [ref=e13] [cursor=pointer]
                - generic [ref=e14] [cursor=pointer]
          - generic:
            - generic [ref=e15] [cursor=pointer]
            - generic [ref=e17] [cursor=pointer]
            - button "9 sa 47 dk 854 km":
              - generic [ref=e19] [cursor=pointer]:
                - generic [ref=e20]: 9 sa 47 dk
                - generic [ref=e21]: 854 km
            - button "1" [ref=e22] [cursor=pointer]
            - button "2" [ref=e24] [cursor=pointer]
            - button "3" [ref=e26] [cursor=pointer]
          - generic:
            - img:
              - generic:
                - generic [ref=e28] [cursor=pointer]
                - generic [ref=e29] [cursor=pointer]
        - generic [ref=e31]:
          - link "Leaflet" [ref=e32] [cursor=pointer]:
            - /url: https://leafletjs.com
          - text: "| ©"
          - link "OpenStreetMap" [ref=e37] [cursor=pointer]:
            - /url: https://www.openstreetmap.org/copyright
      - generic:
        - button "Düzenle" [ref=e38] [cursor=pointer]
        - group "Plan türü" [ref=e39]:
          - generic [ref=e41]:
            - generic [ref=e42]:
              - radio "En ucuz" [checked] [ref=e43] [cursor=pointer]
              - generic [ref=e44]: En ucuz
            - generic [ref=e45]:
              - radio "En hızlı" [ref=e46] [cursor=pointer]
              - generic [ref=e47]: En hızlı
        - button "Tercihler" [ref=e48] [cursor=pointer]
        - 'button "Yoldayım: kalan yolu yeniden planla" [ref=e49] [cursor=pointer]'
      - region "Plan" [ref=e50]:
        - button "Paneli büyüt" [active] [ref=e51]
        - generic [ref=e54]:
          - generic [ref=e55]:
            - generic [ref=e56]:
              - generic [ref=e57]: 759 km
              - generic [ref=e58]: Mesafe
            - generic [ref=e59]:
              - generic [ref=e60]: 10 sa 10 dk
              - generic [ref=e61]: Varış 23:38
            - generic [ref=e62]:
              - generic [ref=e63]: 1 sa 42 dk
              - generic [ref=e64]: 3 şarj durağı
            - generic [ref=e65]:
              - generic [ref=e66]: 2.056 TL
              - generic [ref=e67]: Şarj maliyeti
          - paragraph [ref=e69]:
            - text: Ortalama
            - generic [ref=e70]: 27,0 kWh/100 km
            - button "Hesap hakkında bilgi" [ref=e71] [cursor=pointer]
          - generic [ref=e74]:
            - img "Yükseklik profili" [ref=e75]:
              - generic [ref=e78]: "1"
              - generic [ref=e80]: "2"
              - generic [ref=e82]: "3"
            - generic [ref=e84]:
              - generic [ref=e85]: "Yükseklik: en düşük 18 m"
              - generic [ref=e86]: en yüksek 1.287 m
          - list [ref=e87]:
            - listitem [ref=e88]:
              - generic [ref=e90]:
                - heading "Konumum" [level=3] [ref=e91]
                - paragraph [ref=e92]: Çıkış 13:28 · %80 şarj · Togg T10X
            - listitem [ref=e93]:
              - generic [ref=e94]: "1"
              - generic [ref=e96]:
                - heading [level=3] [ref=e97]:
                  - button "RST Charge Point · Dalyan Petrol, Kızılören" [ref=e98] [cursor=pointer]
                - generic [ref=e99]:
                  - generic "Varışta şarj %20" [ref=e100]: "%20"
                  - generic "Çıkışta şarj %85" [ref=e104]: "%85"
                - 'img "Yakınında: Market, Akaryakıt istasyonu" [ref=e105]': 🛒 ⛽
            - listitem [ref=e106]:
              - generic [ref=e107]: "2"
              - generic [ref=e109]:
                - heading [level=3] [ref=e110]:
                  - button "ASTOR Şarj · Bozüyük Sarar Outlet Eskişehir Yönü" [ref=e111] [cursor=pointer]
                - generic [ref=e112]:
                  - generic "Varışta şarj %18" [ref=e113]: "%18"
                  - generic "Çıkışta şarj %85" [ref=e117]: "%85"
                - generic [ref=e118]: Yakınında Starbucks
                - 'img "Yakınında: Restoran, AVM" [ref=e119]': 🍲 🏬
            - listitem [ref=e120]:
              - generic [ref=e121]: "3"
              - generic [ref=e123]:
                - heading [level=3] [ref=e124]:
                  - button "Oncharge · Sevindikli Kuzey OHT" [ref=e125] [cursor=pointer]
                - generic [ref=e126]:
                  - generic "Varışta şarj %23" [ref=e127]: "%23"
                  - generic "Çıkışta şarj %70" [ref=e131]: "%70"
                - 'img "Yakınında: Market, Restoran, Kafe, Akaryakıt istasyonu" [ref=e132]': 🛒 🍲 ☕ ⛽
            - listitem [ref=e133]:
              - generic [ref=e135]:
                - heading "İstanbul" [level=3] [ref=e136]
                - paragraph [ref=e137]: Varış 23:38 · ~%19 şarj · sürüş 8 sa 28 dk
                - paragraph [ref=e138]: Önceki noktadan 137 km · 31,5 kWh/100 km
          - link "Google Haritalar'da başlat" [ref=e140] [cursor=pointer]:
            - /url: https://www.google.com/maps/dir/?api=1&origin=37.03000,30.60000&destination=41.00640,28.97590&waypoints=38.30200%2C30.19217%7C39.91833%2C30.01305%7C40.89013%2C29.71308&travelmode=driving
  - navigation "Bölümler" [ref=e141]:
    - link "Harita" [ref=e142] [cursor=pointer]:
      - /url: /harita/
    - link "Kampanyalar" [ref=e145] [cursor=pointer]:
      - /url: /kampanya/
```

# Test source

```ts
  1   | // Alt pencere performansı (harita ve rota planı): orta seviye bir telefonu taklit etmek için işlemci 4 kat yavaşlatılır,
  2   | // alt pencere tutamaktan defalarca sürüklenir ve uzun animasyon kareleri (Long Animation Frames) ölçülür.
  3   | import { expect, test, type Locator, type Page } from "@playwright/test"
  4   | import { yalnizcaBurada } from "./kosul"
  5   | import { plan, planla, profilliAc } from "./yardimci"
  6   | 
  7   | /** İşlemci yavaşlatma katı (Chrome DevTools'taki "4x slowdown"). */
  8   | const YAVASLATMA = 4
  9   | /** Sürükleme sırasında 50 ms'yi aşan karelerin en uzunu (yavaşlatılmış işlemcide). */
  10  | const EN_UZUN_KARE_MS = 120
  11  | /** Sürükleme sırasında 50 ms'yi aşan kare sayısı. */
  12  | const EN_COK_UZUN_KARE = 6
  13  | 
  14  | test.beforeEach(({ browserName, isMobile }) => {
  15  |   yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
  16  |   yalnizcaBurada(!isMobile, "yalnizcaTelefon")
  17  | })
  18  | 
  19  | const karoYok = (page: Page) => page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  20  | 
  21  | async function haritaAc(page: Page) {
  22  |   await karoYok(page)
  23  |   await page.addInitScript(() => {
  24  |     try {
  25  |       localStorage.setItem("wk.kurulum", "1")
  26  |     } catch {
  27  |       /* depolama kapalı */
  28  |     }
  29  |   })
  30  |   await page.goto("/harita/")
  31  |   await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  32  |   // Açılıştaki konum ve liste hesapları bitsin; ölçülen yalnızca sürükleme olsun
  33  |   await page.waitForTimeout(1500)
  34  | }
  35  | 
  36  | /** Ölçümü başlatır: bundan sonraki uzun animasyon karelerinin süreleri window.__kareler'e yazılır. */
  37  | const olcumBaslat = (page: Page) =>
  38  |   page.evaluate(() => {
  39  |     const l: number[] = []
  40  |     window.__kareler = l
  41  |     new PerformanceObserver(g => {
  42  |       for (const e of g.getEntries()) l.push(e.duration)
  43  |     }).observe({ type: "long-animation-frame" })
  44  |   })
  45  | const kareler = (page: Page) => page.evaluate(() => window.__kareler ?? [])
  46  | 
  47  | /** Tutamağı tutup verilen yüksekliğe sürükler (adım adım, parmak hareketi gibi). */
  48  | async function surukle(page: Page, hedefY: number, tutamak: Locator = page.locator("#handle")) {
  49  |   const b = await tutamak.boundingBox()
  50  |   if (!b) throw new Error("tutamak yok")
  51  |   await page.mouse.move(b.x + b.width / 2, b.y + 12)
  52  |   await page.mouse.down()
  53  |   await page.mouse.move(b.x + b.width / 2, hedefY, { steps: 20 })
  54  |   await page.mouse.up()
  55  |   await page.waitForTimeout(300)
  56  | }
  57  | 
  58  | async function yavaslat(page: Page) {
  59  |   const cdp = await page.context().newCDPSession(page)
  60  |   await cdp.send("Emulation.setCPUThrottlingRate", { rate: YAVASLATMA })
  61  |   await olcumBaslat(page)
  62  | }
  63  | 
  64  | async function karelerUygun(page: Page) {
  65  |   const l = await kareler(page)
  66  |   console.log(`uzun kareler (ms): ${l.map(Math.round).join(", ") || "yok"}`)
> 67  |   expect(Math.max(0, ...l)).toBeLessThan(EN_UZUN_KARE_MS)
      |                             ^ Error: expect(received).toBeLessThan(expected)
  68  |   expect(l.length).toBeLessThanOrEqual(EN_COK_UZUN_KARE)
  69  | }
  70  | 
  71  | test("alt pencere yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  72  |   await haritaAc(page)
  73  |   await yavaslat(page)
  74  |   const v = await page.locator("#v-harita").boundingBox()
  75  |   if (!v) throw new Error("harita yok")
  76  |   for (let i = 0; i < 3; i++) {
  77  |     await surukle(page, v.y + v.height * 0.2)
  78  |     await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  79  |     await surukle(page, v.y + v.height * 0.5)
  80  |     await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "half")
  81  |     await surukle(page, v.y + v.height - 20)
  82  |     await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  83  |   }
  84  |   await karelerUygun(page)
  85  | })
  86  | 
  87  | test("rota planı alt penceresi yavaş telefonda takılmadan sürüklenir", async ({ page }) => {
  88  |   await karoYok(page)
  89  |   await profilliAc(page)
  90  |   await planla(page)
  91  |   await page.waitForTimeout(1500)
  92  |   await yavaslat(page)
  93  |   const p = plan(page)
  94  |   const tutamak = p.getByRole("button", { name: /^Paneli (büyüt|küçült)$/ })
  95  |   const H = page.viewportSize()?.height ?? 0
  96  |   /** Panelin ekranda görünen yüksekliğinin ekrana oranı. */
  97  |   const oran = async () => (H - ((await p.boundingBox())?.y ?? H)) / H
  98  |   for (let i = 0; i < 3; i++) {
  99  |     await surukle(page, H * 0.1, tutamak)
  100 |     await expect.poll(oran).toBeGreaterThan(0.8)
  101 |     await surukle(page, H * 0.5, tutamak)
  102 |     await expect.poll(oran).toBeLessThan(0.6)
  103 |     await expect.poll(oran).toBeGreaterThan(0.35)
  104 |     await surukle(page, H - 20, tutamak)
  105 |     await expect.poll(oran).toBeLessThan(0.3)
  106 |   }
  107 |   await karelerUygun(page)
  108 | })
  109 | 
```