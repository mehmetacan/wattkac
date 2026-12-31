import { readFileSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"
import { haritaAc, listeyiAc } from "./yardimci"

// Yeni sürüm (22 Aralık 2026, kullanıcı bildirimi: yayından sonra telefonda eski sürüm kalıyordu).
const HTML = readFileSync(new URL("../dist/harita/index.html", import.meta.url), "utf8")
const YENI = HTML.replace(/ortak-[\w-]+\.js/, "ortak-YENI1234.js")

/** Uygulama arka plana gidip öne gelir; sürüm denetimi yanıt alana dek bekler. */
async function oneGel(page: Page) {
  const d = page.waitForResponse(r => new URL(r.url()).pathname === "/harita/" && !r.request().isNavigationRequest())
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
  await d
}
const isaretle = (page: Page) => page.evaluate(() => document.documentElement.setAttribute("data-eski", "1"))
const eskiSayfa = (page: Page) => page.locator("html[data-eski]")

/** Sürüm denetiminin isteğine verilen sayfa (sayfanın kendisi sunucudan gelir). */
const sunucuda = (page: Page, html: string) =>
  page.route(
    u => u.pathname === "/harita/",
    r => (r.request().isNavigationRequest() ? r.fallback() : r.fulfill({ contentType: "text/html", body: html })),
  )

test.describe("Açık kalan uygulama", () => {
  test.use({ serviceWorkers: "block" })

  test("öne gelince yeni sürüm varsa bir kez yenilenir", async ({ page }) => {
    await haritaAc(page)
    await sunucuda(page, YENI)
    await isaretle(page)
    await oneGel(page)
    await expect(eskiSayfa(page)).toHaveCount(0)
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
    // Aynı dakikada ikinci kez yenilenmez
    await isaretle(page)
    await oneGel(page)
    await page.waitForTimeout(500)
    await expect(eskiSayfa(page)).toHaveCount(1)
  })

  test("sürüm aynıysa ya da istasyon açıkken yenilenmez", async ({ page }) => {
    await haritaAc(page)
    await isaretle(page)
    await sunucuda(page, HTML)
    await oneGel(page)
    await listeyiAc(page)
    await page.locator(".stn").first().click()
    await expect(page.locator(".dhead")).toBeVisible()
    await sunucuda(page, YENI)
    await oneGel(page)
    await page.waitForTimeout(500)
    await expect(eskiSayfa(page)).toHaveCount(1)
  })

  test("gece yarısı geçtiyse öne gelince kampanyalar yenilenir; aynı günde yenilenmez", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-24T18:00:00+03:00") })
    await haritaAc(page)
    await isaretle(page)
    await sunucuda(page, HTML)
    await page.clock.setSystemTime(new Date("2026-12-24T23:50:00+03:00"))
    await oneGel(page)
    await expect(eskiSayfa(page)).toHaveCount(1)
    await page.clock.setSystemTime(new Date("2026-12-25T00:05:00+03:00"))
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
    await expect(eskiSayfa(page)).toHaveCount(0)
  })

  test("gizli bölümde açık istasyon varken yeni sürüm yenilenir", async ({ page }) => {
    await haritaAc(page)
    await listeyiAc(page)
    await page.locator(".stn").first().click()
    await expect(page.locator(".dhead")).toBeVisible()
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }).click()
    await expect(page.locator(".ksatir").first()).toBeVisible()
    await isaretle(page)
    await sunucuda(page, YENI)
    await oneGel(page)
    await expect(eskiSayfa(page)).toHaveCount(0)
  })

  for (const { ad, dokun, kalan } of [
    { ad: "yavaş bağlantıda eski kopya açıldıysa kendiliğinden yenilenir", dokun: false, kalan: 0 },
    { ad: "eski kopya açılınca ekrana dokunulduysa yenilenmez", dokun: true, kalan: 1 },
  ])
    test(ad, async ({ page }) => {
      // İlk açılışta eski sayfa gelir (service worker'ın kopyası gibi); denetim ve yenileme yenisini alır
      const ESKI = HTML.replace(/<link[^>]*stil-[^>]*>/, "").replace("<html", '<html data-eski="1"')
      let ilk = true
      const birak = Promise.withResolvers<undefined>()
      await page.route(
        u => u.pathname === "/harita/",
        async r => {
          const eskiMi = ilk
          ilk = false
          if (!eskiMi && !r.request().isNavigationRequest()) await birak.promise
          await r.fulfill({ contentType: "text/html", body: eskiMi ? ESKI : HTML })
        },
      )
      await haritaAc(page)
      await expect(eskiSayfa(page)).toHaveCount(1)
      if (dokun) await page.locator("#sh-h").dispatchEvent("pointerdown")
      const d = page.waitForResponse(r => new URL(r.url()).pathname === "/harita/")
      birak.resolve(undefined)
      await d
      if (dokun) await page.waitForTimeout(800)
      await expect(eskiSayfa(page)).toHaveCount(kalan)
      await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
    })
})
