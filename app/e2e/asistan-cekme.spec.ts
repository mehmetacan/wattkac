import { expect, test, type Page } from "@playwright/test"
import { ac, soyle, type Pencere } from "./asistanYardim"
import { yalnizcaBurada } from "./kosul"
import { cek } from "./parmak"
import { dursun, durumYanitla, kutu, mobil } from "./yardimci"

// Asistan penceresi aşağı çekilerek kapanır ve öneri haritada görünür (kullanıcı isteği, 31 Aralık 2026).
test.use({ geolocation: { latitude: 36.9134, longitude: 30.65705 } })
test.beforeEach(({ page, browserName }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
})

const DUGME = "Asistan: ne istediğini söyle"
async function sor(page: Page) {
  await durumYanitla(page, "bos")
  const d = await ac(page)
  await soyle(d, "bana en uygun istasyonu bul")
  await expect(d.locator(".as-yolda > li")).toHaveCount(2)
  await dursun(d)
  return d
}
const govde = (d: Pencere) => d.locator(".wk-alt-ic > div").last()
const kaydirma = (d: Pencere) => govde(d).evaluate(e => e.scrollTop)

for (const yer of [".wk-tutamak", "h1", ".as-soz p"])
  test(`asistan penceresi ${yer} öğesinden aşağı çekilince kapanır, istasyon haritada görünür`, async ({ page }) => {
    const d = await sor(page)
    await govde(d).evaluate(e => e.scrollTo(0, 0))
    const b = await kutu(d.locator(yer).first())
    await cek(page, 200, b.y + b.height / 2, b.y + 300)
    await expect(d).toBeHidden()
    await expect(page.locator(".dhead")).toBeInViewport()
    // Konuşma durur, pencere yerine tam açılır
    await page.getByRole("button", { name: DUGME }).first().click()
    await expect(d.locator(".as-yolda > li")).toHaveCount(2)
    await dursun(d)
    const s = await kutu(d)
    expect(s.y + s.height).toBeCloseTo(page.viewportSize()?.height ?? 0, 0)
  })

test("az çekilen pencere yerine döner, yazı kutusundan çekmek kapatmaz", async ({ page }) => {
  const d = await sor(page)
  const once = (await kutu(d)).y
  await cek(page, 200, once + 14, once + 34)
  await dursun(d)
  expect((await kutu(d)).y).toBeCloseTo(once, 0)
  const y = await kutu(d.getByRole("textbox"))
  await cek(page, y.x + 40, y.y + 10, y.y + 60)
  await expect(d).toBeVisible()
})

test("konuşma yukarı okunurken pencere kapanmaz", async ({ page }) => {
  const d = await sor(page)
  await soyle(d, "daha yakını yok mu")
  await soyle(d, "peki 5 km içinde AC olsun")
  await dursun(d)
  await expect.poll(() => kaydirma(d)).toBeGreaterThan(20)
  const b = await kutu(govde(d))
  await cek(page, 200, b.y + 20, b.y + 420)
  await expect.poll(() => kaydirma(d)).toBe(0)
  await expect(d).toBeVisible()
})

test("öneriyi göster, haritada zaten açık istasyonu da gösterir", async ({ page }) => {
  const d = await sor(page)
  await d
    .getByRole("button", { name: /öneriyi göster$/ })
    .first()
    .click()
  await expect(d).toBeHidden()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "half")
  await expect(page.locator(".dhead")).toBeInViewport()
})
