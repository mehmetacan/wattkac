// MapLibre Liberty denetimi E2E regresyon testleri: servis kesintisi, konum referansı ve uzun rota sığdırması.
import { expect, test } from "@playwright/test"
import { planla, profilliAc } from "./yardimci"

test.describe("MapLibre Liberty kararlılık ve doğruluk", () => {
  test("OpenFreeMap stil dosyası 503 döndürünce anlaşılır hata ve Tekrar dene çıkar, istasyon listesi çalışır", async ({
    page,
  }) => {
    await page.route(/tiles\.openfreemap\.org/, r => r.fulfill({ status: 503, body: "Service Unavailable" }))
    await page.addInitScript(() => localStorage.setItem("wk.kurulum", "1"))
    await page.goto("/harita/")
    const uyari = page.locator(".wk-harita-hata")
    await expect(uyari).toBeVisible({ timeout: 15_000 })
    await expect(uyari).toContainText("Harita altlığı şu an yüklenemiyor")
    await expect(uyari.getByRole("button", { name: "Tekrar dene" })).toBeVisible()
    // İstasyon listesi harita altlığı olmadan da çalışmaya devam eder
    await expect(page.locator("#sh-h")).toContainText("istasyon", { timeout: 15_000 })
  })

  test("konum izni yokken listede mesafelerin harita merkezine göre hesaplandığı açıkça yazılır", async ({
    page,
    context,
  }) => {
    await context.clearPermissions()
    await page.addInitScript(() => {
      localStorage.setItem("wk.kurulum", "1")
      localStorage.removeItem("wk.sonKonum")
      Object.defineProperty(navigator, "geolocation", {
        value: {
          getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) =>
            err({ code: 1, message: "denied" }),
          watchPosition: () => 0,
          clearWatch: () => undefined,
        },
        configurable: true,
      })
    })
    await page.goto("/harita/")
    await page.locator("#sh-h").waitFor({ state: "visible", timeout: 15_000 })
    // Telefonda alt pencereyi aç, masaüstünde liste zaten açık
    const listele = page.getByRole("button", { name: /istasyonu listele$/ })
    if (await page.locator("#handle .sh-y").isVisible()) {
      await page.locator("#handle .sh-y").click()
      if (await listele.isVisible()) await listele.click()
    }
    await expect(page.getByText("Konum kapalı: mesafeler haritanın ortasına göre hesaplanıyor.")).toBeVisible({
      timeout: 10_000,
    })
  })

  test("uzun rota (Antalya → Van 1.461 km) mobil ekranda başlangıç ve varış taşmadan sığar", async ({ page }) => {
    await page.route(/\/api\/rota\?/, r =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          km: 1461,
          dk: 1020,
          p: [
            [36.889, 30.705],
            [37.8716, 32.4846],
            [38.7312, 35.4787],
            [38.3552, 38.3095],
            [38.5012, 43.373],
          ],
        }),
      }),
    )
    await profilliAc(page, "/rota/")
    await planla(page, "İstanbul")
    await page.waitForTimeout(800)
    const kutular = await page.evaluate(() => {
      const m = [...document.querySelectorAll<HTMLElement>(".wk-uc")]
      return m.map(el => {
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: innerWidth, h: innerHeight }
      })
    })
    expect(kutular.length).toBeGreaterThanOrEqual(2)
    for (const k of kutular) {
      expect(k.x).toBeGreaterThanOrEqual(0)
      expect(k.x).toBeLessThanOrEqual(k.w)
      expect(k.y).toBeGreaterThanOrEqual(0)
      expect(k.y).toBeLessThanOrEqual(k.h)
    }
  })
})
