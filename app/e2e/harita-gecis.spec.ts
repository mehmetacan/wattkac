// Harita sayfası: ana siteden gelen eski bağlantılar, son konum ve bölüm çubuğu. Konum İstanbul (Beşiktaş).
import { expect, test } from "@playwright/test"
import { haritaAc as ac, listeDurulsun, listeyiAc } from "./yardimci"

test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

/** Eski tek sayfalık sitenin #g=… bağlantıları ve beklenen yeni adresleri. */
const BAGLANTILAR: [string, RegExp][] = [
  ["/#g=kamp&banka=akbank&bilinmeyen=1", /\/kampanya\/#banka=akbank$/],
  ["/?kaynak=a#g=profil", /\/profil\/\?kaynak=a$/],
  ["/#g=rota", /\/rota\/$/],
  ["/#g=geri&fbs=Zes&fbc=1", /\/geri\/#fbs=Zes&fbc=1$/],
  ["/#g=uydurma&gb=5", /\/harita\/#gb=5$/],
]

test.describe("Ana siteden yönlendirme", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
  })
  test("ana sayfa haritayı açar", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/harita\/$/)
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  })
  test("eski kampanya bağlantısı kampanyayla birlikte geçer", async ({ page }) => {
    await page.goto("/#g=harita&kamp=yok-boyle-bir-kampanya")
    await expect(page).toHaveURL(/\/harita\/#kamp=yok-boyle-bir-kampanya$/)
    await expect(page.locator("#mapmsg")).toContainText("süresi dolmuş")
  })
  for (const [eski, yeni] of BAGLANTILAR)
    test(`${eski} bağlantısı taşıdığı süzgeçlerle yönlenir`, async ({ page }) => {
      await page.goto(eski)
      await expect(page).toHaveURL(yeni)
    })
  test("bölüm çubuğundan Kampanyalar sayfasına geçilir ve haritaya dönülür", async ({ page }) => {
    await page.goto("/harita/")
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }).click()
    await expect(page).toHaveURL(/\/kampanya\/$/)
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
    await expect(page).toHaveURL(/\/harita\/$/)
  })
  test("istasyon detayındaki Hata bildir geri bildirim formunu istasyonla açar", async ({ page }) => {
    await page.goto("/harita/")
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
    await listeyiAc(page)
    await listeDurulsun(page)
    // Liste yük altında yeniden sıralanırsa ilk tıklama boşa gidebilir: detay açılana dek dene
    await expect(async () => {
      await page.locator(".stn").first().click()
      await expect(page.getByRole("link", { name: "Hata bildir" })).toBeVisible({ timeout: 2000 })
    }).toPass()
    await page.getByRole("link", { name: "Hata bildir" }).click()
    await expect(page).toHaveURL(/\/geri\/#fbs=/)
    await expect(page.locator("#fb-ctx")).toContainText("İstasyon:")
    await expect(page.getByRole("button", { name: "İstasyon / konum" })).toHaveAttribute("aria-pressed", "true")
  })
})

test.describe("Son konum ve bölüm çubuğu", () => {
  test("harita son bilinen konumdan açılır (İstanbul'dan değil); güncel konum gelince kaydedilir", async ({
    page,
    context,
  }) => {
    const z13: string[] = []
    page.on("request", r => {
      const m = r.url().match(/tile\.openstreetmap\.org\/(\d+)\/(\d+)\//)
      if (m) z13.push(m[1] + "/" + m[2])
    })
    await context.clearPermissions() // konum izni yok: harita yalnızca kayıtlı son konumdan açılabilir
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.sonKonum", JSON.stringify({ lat: 36.8866, lon: 30.703, t: 1 }))
      } catch {
        /* yok */
      }
    })
    await ac(page)
    // Antalya döşemesi (z13, x≈4794) istenir; İstanbul (x≈4755) istenmez
    await expect(() => expect(z13.some(t => /^13\/479[2-7]$/.test(t))).toBe(true)).toPass()
    expect(z13.some(t => /^1[1-3]\/(475\d|118\d|237\d)$/.test(t))).toBe(false)
  })

  test("konum alınınca son konum olarak saklanır", async ({ page }) => {
    await ac(page)
    await expect(async () => {
      const k = await page.evaluate(() => JSON.parse(localStorage.getItem("wk.sonKonum") || "null"))
      expect(k?.lat).toBeCloseTo(41.043, 2)
    }).toPass()
  })

  test("haritadayken Harita düğmesine ya da logoya basmak sayfayı yenilemez", async ({ page }) => {
    await ac(page)
    await page.evaluate(() => {
      window.__ayni = 1
    })
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
    // Telefonda haritada logo çubuğu yok
    const logo = page.getByRole("link", { name: /WattKaç/ }).first()
    if (await logo.isVisible()) await logo.click()
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => window.__ayni)).toBe(1)
  })
})
