import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { altlikBos, haritaAc, listeDurulsun, listeyiAc } from "./yardimci"

// Tek sayfa: bölümler arasında sayfa yenilenmez; alt çubuktaki bölümler bırakıldığı gibi kalır, geri tuşu çalışır.

test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

/** Kampanyalar bölümünü açar (ilk kurulum penceresi atlanır). */
async function kampanyaAc(page: Page) {
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await page.goto("/kampanya/")
  await expect(page.locator(".ksatir").first()).toBeVisible()
}
const bolumler = (page: Page) => page.getByRole("navigation", { name: "Bölümler" })
/** Sayfa yeniden yüklenirse kaybolan işaret. */
const isaretle = (page: Page) => page.evaluate(() => Object.assign(window, { __yenilenmedi: true }))
const yenilenmedi = (page: Page) => page.evaluate(() => (window as { __yenilenmedi?: boolean }).__yenilenmedi === true)

test("bölüm çubuğuyla geçişte sayfa yenilenmez; harita bırakıldığı yerden döner", async ({ page }) => {
  await haritaAc(page)
  await listeyiAc(page)
  const imza = await listeDurulsun(page)
  const once = await imza()
  const durum = await page.locator("#v-harita").getAttribute("data-s")
  await isaretle(page)
  await bolumler(page).getByRole("link", { name: "Kampanyalar" }).click()
  await expect(page).toHaveURL(/\/kampanya\/$/)
  await expect(page).toHaveTitle(/Şarj kampanyaları/)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Şarj kampanyaları")
  await bolumler(page).getByRole("link", { name: "Harita" }).click()
  await expect(page).toHaveURL(/\/harita\/$/)
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", String(durum))
  expect(await imza()).toBe(once)
  expect(await yenilenmedi(page)).toBe(true)
})

test("geri tuşu önceki bölüme döner, sayfa yenilenmez", async ({ page }) => {
  await haritaAc(page)
  await isaretle(page)
  await page.getByRole("link", { name: "Profilim", exact: true }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Profilim")
  await page.goBack()
  await expect(page).toHaveURL(/\/harita\/$/)
  await expect(bolumler(page).getByRole("link", { name: "Harita" })).toHaveAttribute("aria-current", "page")
  await expect(page.locator("#v-harita")).toBeVisible()
  expect(await yenilenmedi(page)).toBe(true)
})

async function kartSec(page: Page, ad: string) {
  await page.getByRole("link", { name: "Profilim", exact: true }).click()
  await page.getByRole("button", { name: "Kartlarım", exact: true }).click()
  const d = page.getByRole("dialog", { name: "Kartlarım" })
  await d.getByRole("checkbox", { name: ad }).click()
  await d.getByRole("button", { name: "Tamam" }).click()
}

test("Profilim'de seçilen kart, açık kalan Kampanyalar bölümüne yansır", async ({ page }) => {
  await kampanyaAc(page)
  await expect(page.locator("#q-setup")).toBeVisible()
  await kartSec(page, "Garanti BBVA")
  await bolumler(page).getByRole("link", { name: "Kampanyalar" }).click()
  await expect(page.locator("#q-setup")).toHaveCount(0)
})

test("kampanya kartındaki haritada gör bağlantısı açık kalan haritada kampanyayı seçer", async ({ page }) => {
  await haritaAc(page)
  await bolumler(page).getByRole("link", { name: "Kampanyalar" }).click()
  await page.locator(".ksatir").first().getByRole("button").click()
  const k = page
    .locator(".card")
    .first()
    .getByRole("link", { name: /haritada gör$/ })
  const kurum = ((await k.getAttribute("aria-label")) ?? "").replace(" kampanyasını haritada gör", "")
  await isaretle(page)
  await k.click()
  await expect(page).toHaveURL(/\/harita\/#kamp=[\w-]+$/)
  await expect(page.locator(".fchip")).toContainText(kurum)
  expect(await yenilenmedi(page)).toBe(true)
})

test("haritadan geçilen Kampanyalar ve Profilim bölümleri kaydırılır; harita kaymaz", async ({
  page,
  isMobile,
  browserName,
}) => {
  yalnizcaBurada(isMobile && browserName === "webkit", "mobilWebkitKaydirma")
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await haritaAc(page)
  // Bölüm içeriği geç gelebilir: kaydırma, sayfa kayana dek yinelenir
  const kaydir = () =>
    expect(async () => {
      await page.mouse.move(200, 300)
      await page.mouse.wheel(0, 600)
      expect(await page.locator(".wk-govde:visible").evaluate(e => e.scrollTop)).toBeGreaterThan(0)
    }).toPass({ timeout: 5000 })
  await bolumler(page).getByRole("link", { name: "Kampanyalar" }).click()
  await expect(page.locator(".ksatir").first()).toBeVisible()
  await kaydir()
  await page.getByRole("link", { name: "Profilim", exact: true }).click()
  await expect(page).toHaveURL(/\/profil\/$/)
  await kaydir()
  await bolumler(page).getByRole("link", { name: "Harita" }).click()
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden")
})

// 29 Aralık 2026, kullanıcı bildirimi: sayfanın sonunda kaydırmaya devam edince alttaki simgeler yamuluyordu.
for (const [adres, ad] of [
  ["/kampanya/", "Kampanyalar"],
  ["/profil/", "Profilim"],
]) {
  test(`${ad}: üst ve alt çubuk yerinde durur, yalnızca içerik kayar`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
    await page.goto(adres)
    await expect(page.locator(".sec, .ksatir").first()).toBeVisible()
    const ust = page.locator("header:visible")
    const yer = async () => [await ust.boundingBox(), await bolumler(page).boundingBox()]
    const once = await yer()
    const govde = page.locator(".wk-govde:visible")
    await govde.evaluate(e => e.scrollTo(0, e.scrollHeight))
    expect(await govde.evaluate(e => e.scrollTop)).toBeGreaterThan(0)
    expect(await yer()).toEqual(once)
    // Sayfanın kendisi kaymaz: Android'in esnetmesi çubuklara ulaşamaz
    await page.evaluate(() => scrollTo(0, 500))
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await expect(govde).toHaveCSS("overscroll-behavior-y", "none")
  })
}

test("bölüme dönünce içerik bırakıldığı yerde açılır", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await page.goto("/kampanya/")
  await expect(page.locator(".ksatir").first()).toBeVisible()
  const govde = page.locator(".b-kampanya .wk-govde")
  await govde.evaluate(e => e.scrollTo(0, 150))
  await page.getByRole("link", { name: "Profilim", exact: true }).click()
  await expect(page.locator(".b-profil .sec").first()).toBeVisible()
  await bolumler(page).getByRole("link", { name: "Kampanyalar" }).click()
  await expect(govde).toBeVisible()
  await expect.poll(() => govde.evaluate(e => e.scrollTop)).toBe(150)
})

// 22 Aralık 2026, kullanıcı bildirimi: başka bölümden dönünce haritada bazen "0 istasyon" kalıyordu.
const isaretler = (page: Page) => page.locator("#map .mk")

test("istasyonlar başka bölümdeyken yüklenirse dönüşte haritada görünür", async ({ page }) => {
  const izin = Promise.withResolvers<void>()
  await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
  await altlikBos(page)
  await page.route("**/istasyonlar.json*", async r => {
    await izin.promise
    await r.continue()
  })
  await page.goto("/harita/")
  await expect(page.locator("#handle")).toBeVisible()
  await bolumler(page).getByRole("link", { name: "Kampanyalar" }).click()
  await expect(page.locator(".ksatir").first()).toBeVisible()
  const geldi = page.waitForResponse(/istasyonlar\.json/)
  izin.resolve()
  await (await geldi).finished()
  await page.waitForTimeout(1500)
  await bolumler(page).getByRole("link", { name: "Harita" }).click()
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon/)
  await expect.poll(() => isaretler(page).count()).toBeGreaterThan(5)
})

test("harita oynatılır oynatılmaz bölüm değişirse dönüşte istasyonlar yerinde", async ({ page }) => {
  await haritaAc(page)
  await expect.poll(() => isaretler(page).count()).toBeGreaterThan(5)
  await page.locator("#map").focus()
  await page.keyboard.press("ArrowRight")
  await page.waitForTimeout(230)
  await bolumler(page)
    .getByRole("link", { name: "Kampanyalar" })
    .evaluate((a: HTMLElement) => a.click())
  await expect(page.locator(".ksatir").first()).toBeVisible()
  await page.waitForTimeout(600)
  await bolumler(page).getByRole("link", { name: "Harita" }).click()
  await page.waitForTimeout(600)
  expect(await isaretler(page).count()).toBeGreaterThan(5)
})

test("Profilim'den #bana=1 bağlantısı açık kalan Kampanyalar'da süzgeci korur", async ({ page }) => {
  await kampanyaAc(page)
  await kartSec(page, "Garanti BBVA")
  await page.locator("#p-go").click()
  await expect(page).toHaveURL(/\/kampanya\/#bana=1$/)
  await expect(page.getByRole("button", { name: /Bana uyan/ })).toHaveAttribute("aria-pressed", "true")
})

test("açık pencere başka bölüme geçince kapanır", async ({ page }) => {
  await haritaAc(page)
  await page.getByRole("link", { name: "Profilim", exact: true }).click()
  await page.getByRole("button", { name: "Kartlarım", exact: true }).click()
  await expect(page.getByRole("dialog", { name: "Kartlarım" })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/harita\/$/)
  expect(await page.evaluate(() => document.querySelectorAll("dialog[open]").length)).toBe(0)
})

test("başka sayfaya geçilirken yarıda kesilen parça, geçişi iptal eden yenileme yapmaz", async ({ page }) => {
  await haritaAc(page)
  await page.route("**/gizlilik.html", async r => {
    await new Promise(t => setTimeout(t, 800))
    await r.continue()
  })
  await page.evaluate(() => {
    location.href = "/gizlilik.html"
    // Safari ve Firefox, sayfa değişirken süren indirmeleri keser; Vite bunu parça hatası diye bildirir
    setTimeout(() => dispatchEvent(new Event("vite:preloadError", { cancelable: true })), 100)
  })
  await expect(page).toHaveURL(/gizlilik/)
})
