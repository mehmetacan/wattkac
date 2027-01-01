import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { gpsKur, olc } from "./sahteGps"
import { haritaAc, kutu } from "./yardimci"

// 30 Aralık 2026 hata raporu: 250 m sapma, yolu kapatma, konum beklemesi, vazgeçme ve ekran boyuna göre üst üste binen düğmeler.
const ANTALYA = { latitude: 36.8866, longitude: 30.703, accuracy: 5 }
test.use({ geolocation: ANTALYA })

const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
const yolCipi = (page: Page) => page.locator("#fchips")
const sayi = async (page: Page) => (await page.locator(".sh-y b").innerText()).trim()
/** Listenin sonuna dek inilir; istasyon kimlikleri. */
const kimlikler = (page: Page) =>
  page.locator("#v-harita .stn").evaluateAll(l => l.map(e => (e as HTMLElement).dataset.sid))

test("en fazla 250 metre sapma her söylenişte elle seçilenle aynı istasyonları verir", async ({ page }) => {
  await ac(page)
  const sonuc: Record<string, unknown> = {}
  for (const uzaklik of ["250 metre", "0,25 km"]) {
    await soyle(pencere(page), `Ankara'ya giderken yol üstünde en fazla ${uzaklik} sapmayla istasyonları göster`)
    await expect(yolCipi(page)).toContainText("250 m")
    await expect(page.locator(".sh-y")).not.toContainText("hesaplanıyor")
    sonuc[uzaklik] = { n: await sayi(page), l: await kimlikler(page) }
    await soyle(pencere(page), "Yol üstü aramayı kapat")
    await expect(yolCipi(page)).not.toContainText("250 m")
  }
  await page.getByRole("combobox", { name: /^Yer ara/ }).fill("Ankara")
  await page
    .getByRole("region", { name: "Arama sonuçları" })
    .getByRole("button", { name: /^Ankara/ })
    .first()
    .click()
  await page.getByRole("button", { name: "Yol üstü istasyonlar" }).click()
  await page
    .getByRole("group", { name: /ne kadar sapabilirsin/ })
    .getByRole("button", { name: "250 m" })
    .click()
  await expect(yolCipi(page)).toContainText("250 m")
  await expect(page.locator(".sh-y")).not.toContainText("hesaplanıyor")
  const elle = { n: await sayi(page), l: await kimlikler(page) }
  expect(elle.l.length).toBeGreaterThan(0)
  expect(sonuc).toEqual({ "250 metre": elle, "0,25 km": elle })
})

test("yol üstü kapatılınca süzgeçler kalır", async ({ page }) => {
  await ac(page)
  await soyle(pencere(page), "Ankara yolunda DC istasyonlar")
  await expect(yolCipi(page)).toContainText("Ankara")
  const dc = page.getByRole("button", { name: /^DC: / }).first()
  await expect(dc).toHaveAttribute("aria-pressed", "true")
  await soyle(pencere(page), "Yol üstü modundan çık")
  await expect(yolCipi(page)).not.toContainText("Ankara")
  await expect(dc).toHaveAttribute("aria-pressed", "true")
})

/** Açılışta konum alınmıştır; sonraki istekler `sure` ms yanıtsız kalır. */
async function gecGps(page: Page, sure: number) {
  await gpsKur(page, ANTALYA)
  await ac(page)
  await expect.poll(() => page.evaluate(() => window.__gps.dinleyen())).toBeGreaterThan(0)
  await page.evaluate(ms => {
    const g = navigator.geolocation
    const al = g.getCurrentPosition.bind(g)
    g.getCurrentPosition = (...a) => void setTimeout(() => al(...a), ms)
  }, sure)
}

test("taze konum gecikince yol son konumla kurulur", async ({ page }) => {
  await gecGps(page, 60_000)
  await soyle(pencere(page), "Ankara yolundaki istasyonlar")
  await expect(yolCipi(page)).toContainText("Ankara")
})

/** Yanıtı testin bırakacağı ana dek tutar. */
function bekletici() {
  const olay = new EventTarget()
  const kapi = new Promise<void>(ok => olay.addEventListener("birak", () => ok(), { once: true }))
  return { kapi, birak: () => olay.dispatchEvent(new Event("birak")) }
}

test("vazgeçilen cümlenin geç gelen yanıtı haritayı değiştirmez", async ({ page }) => {
  await ac(page)
  const { kapi, birak } = bekletici()
  await page.route("**/api/asistan", async r => {
    if (r.request().method() === "POST") await kapi
    await r.fallback()
  })
  await page.getByRole("button", { name: "Asistan: ne istediğini söyle" }).first().click()
  const d = pencere(page)
  await d.getByRole("textbox", { name: "Ne istiyorsun?" }).fill("Ankara yolundaki istasyonlar")
  await d.getByRole("button", { name: "Gönder" }).click()
  await expect(d.getByText("Cümleni anlamaya çalışıyorum…")).toBeVisible()
  await d.getByRole("button", { name: "Vazgeç" }).click()
  const yanit = page.waitForResponse("**/api/asistan")
  birak()
  await yanit
  await expect(d.getByRole("button", { name: "Gönder" })).toBeEnabled()
  await expect(yolCipi(page)).not.toContainText("Ankara")
})

test("yer kartı kapatılınca hesaplanan yoldan vazgeçilir", async ({ page }) => {
  await ac(page)
  const { kapi, birak } = bekletici()
  await page.route("**/api/rota?**", async r => {
    await kapi
    await r.fallback()
  })
  await soyle(pencere(page), "Ankara yolundaki istasyonlar")
  await expect(page.locator("#yk-m")).toHaveText("Yol hesaplanıyor…")
  await page.getByRole("button", { name: "Yeri kapat" }).click()
  const yanit = page.waitForResponse("**/api/rota?**")
  birak()
  await yanit
  await expect(page.locator(".sh-y")).not.toContainText("Ankara")
  await expect(yolCipi(page)).not.toContainText("Ankara")
})

test("harita kişiyi izlerken bütün yol yeniden gösterilebilir", async ({ page }) => {
  await gpsKur(page, ANTALYA)
  await ac(page)
  await soyle(pencere(page), "Ankara yolundaki istasyonlar")
  await expect(yolCipi(page)).toContainText("Ankara")
  await page
    .getByRole("button", { name: /^Konumuma git|izle/ })
    .first()
    .click()
  const tum = page.getByRole("button", { name: "Tüm rotayı göster" })
  await tum.click()
  await expect(tum).toBeHidden()
  // Yeni ölçüm haritayı kişiye geri götürmez
  await olc(page, { ...ANTALYA, latitude: 36.8876 })
  await expect(tum).toBeHidden()
})

test("kampanya dosyası açılışta bir kez istenir", async ({ page }) => {
  let n = 0
  await page.route("**/kampanyalar.json", r => {
    n++
    return r.fallback()
  })
  await haritaAc(page)
  await expect(page.locator(".sh-y b")).toBeVisible()
  expect(n).toBe(1)
})

/** Düğmenin ortası ve köşelerine dokunulunca o düğme bulunur. */
const acikta = (page: Page, ad: RegExp) =>
  page
    .getByRole("button", { name: ad })
    .first()
    .evaluate(e => {
      const r = e.getBoundingClientRect()
      const pay = 8
      return [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + pay, r.top + pay],
        [r.right - pay, r.top + pay],
        [r.left + pay, r.bottom - pay],
        [r.right - pay, r.bottom - pay],
      ].every(([x, y]) => e.contains(document.elementFromPoint(x, y)))
    })

for (const [width, height] of [
  [320, 568],
  [667, 375],
  [768, 1024],
  [820, 1180],
  [844, 390],
  [899, 800],
  [900, 800],
])
  test(`düğmeler üst üste binmez: ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto("/rota/")
    await expect(page.getByRole("button", { name: "Planla" })).toBeEnabled()
    expect(await acikta(page, /^Planla$/)).toBe(true)
    await ac(page)
    for (const ad of [/^Bana özel/, /^Konumuma git/, /^Yardım/, /^AC: /])
      await expect.poll(() => acikta(page, ad), { message: String(ad) }).toBe(true)
    if (width >= 900) expect(await acikta(page, /^Yaklaştır$/)).toBe(true)
    await page.getByRole("button", { name: "Asistan: ne istediğini söyle" }).first().click()
    const metin = pencere(page).getByRole("textbox", { name: "Ne istiyorsun?" })
    // WebKit öğenin yerini ekran pikselinin altında yuvarlar: 1 yerine 0,9996 ölçülür
    await expect(metin).toBeInViewport({ ratio: 0.999 })
    const pen = await kutu(pencere(page))
    for (const o of await pencere(page)
      .getByRole("button", { name: /istasyon|planla/ })
      .all()) {
      const k = await kutu(o)
      expect(k.x).toBeGreaterThanOrEqual(pen.x)
      expect(k.x + k.width).toBeLessThanOrEqual(pen.x + pen.width)
    }
  })
