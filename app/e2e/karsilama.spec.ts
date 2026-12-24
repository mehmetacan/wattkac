import { expect, test, type Page } from "@playwright/test"
import { sahteGoogle } from "./sahteHesap"
import { haritaAc } from "./yardimci"

const karsilama = (page: Page) => page.getByRole("dialog", { name: "WattKaç'a hoş geldin" })
const kurulum = (page: Page) => page.getByRole("dialog", { name: "Hızlı kurulum" })
const konumSoruldu = (page: Page) => page.evaluate(() => Reflect.get(globalThis, "konumSoruldu") === true)

/** Kurulu uygulama gibi açar (Android uygulaması da navigator.standalone verir); konum isteği kaydedilir. */
async function uygulamaAc(page: Page) {
  await sahteGoogle(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: true, configurable: true })
    const asil = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation)
    navigator.geolocation.getCurrentPosition = (...a) => {
      Reflect.set(globalThis, "konumSoruldu", true)
      asil(...a)
    }
  })
  await haritaAc(page, "/harita/", false)
}
const telefon = (page: Page) => page.evaluate(() => /android|iphone|ipad/i.test(navigator.userAgent))

test("uygulamanın ilk açılışı: misafir devam eder, konum sonra sorulur, ekran bir daha açılmaz", async ({ page }) => {
  await uygulamaAc(page)
  if (!(await telefon(page))) return expect(karsilama(page)).toHaveCount(0)
  await expect(karsilama(page)).toBeVisible()
  // Açılışta hiçbir düğme seçili görünmez; odak başlıktadır
  await expect(karsilama(page).getByRole("heading")).toBeFocused()
  await expect(kurulum(page)).toBeHidden()
  expect(await konumSoruldu(page)).toBe(false)
  await karsilama(page).getByRole("button", { name: "Misafir olarak devam et" }).click()
  await expect(kurulum(page)).toBeVisible()
  await expect.poll(() => konumSoruldu(page)).toBe(true)
  await kurulum(page).getByRole("button", { name: "Atla" }).click()
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await expect(karsilama(page)).toHaveCount(0)
  await expect(kurulum(page)).toBeHidden()
})

test("karşılamada Google ile giriş: hesaptaki seçimler gelir, kurulum sorulmaz", async ({ page }) => {
  await uygulamaAc(page)
  if (!(await telefon(page))) return expect(karsilama(page)).toHaveCount(0)
  await karsilama(page).getByRole("button", { name: "Google ile giriş yap" }).click()
  await expect(karsilama(page)).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem("wattkac.profil.v1"))).toContain("garanti")
  await expect.poll(() => konumSoruldu(page)).toBe(true)
  await expect(kurulum(page)).toBeHidden()
})

test("karşılamada e-posta penceresi açılır; giriş olmazsa uyarılır ve misafir devam edilebilir", async ({ page }) => {
  await uygulamaAc(page)
  if (!(await telefon(page))) return expect(karsilama(page)).toHaveCount(0)
  await page.route("**/api/hesap/giris", r => r.fulfill({ status: 401, json: { ok: false, hata: "kimlik" } }))
  await karsilama(page).getByRole("button", { name: "Google ile giriş yap" }).click()
  await expect(karsilama(page).getByRole("alert").filter({ hasText: "Giriş yapılamadı" })).toBeVisible()
  await page.route("**/api/hesap/ayar", r => r.fulfill({ json: { google: "", eposta: true } }))
  await page.reload()
  await karsilama(page).getByRole("button", { name: "E-posta ile devam et" }).click()
  const d = page.getByRole("dialog", { name: "E-posta ile devam et" })
  await expect(d.getByRole("textbox", { name: "E-posta adresin" })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await expect(karsilama(page)).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(kurulum(page)).toBeVisible()
})

test("tarayıcıdan gelen ziyaretçiye karşılama gösterilmez", async ({ page }) => {
  await haritaAc(page, "/harita/", false)
  await expect(kurulum(page)).toBeVisible()
  await expect(karsilama(page)).toHaveCount(0)
})
