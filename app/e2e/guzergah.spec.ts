import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { haritaAc, plan, planla, profilliAc } from "./yardimci"

// Aranan yer ve yol üstü (19 Aralık 2026, kullanıcı isteği): telefonda alt pencere kapalıyken yarım liste görünmez,
// sayaç ve "Listele" yer kartının altında; yol üstünde yalnızca menzil çubuğu. Alternatif güzergâhlar haritada süre/km
// balonlarıyla seçilir (harita yol üstü ve rota planlama). Antalya → İstanbul kaydında iki güzergâh var (e2e/veri/rota/).

test.use({ geolocation: { latitude: 37.03, longitude: 30.6 } })

const dar = (page: Page) => (page.viewportSize()?.width ?? 1000) < 900

async function istanbulAra(page: Page) {
  await haritaAc(page)
  await page.getByRole("combobox", { name: /^Yer ara/ }).fill("İstanbul")
  await page
    .getByRole("region", { name: "Arama sonuçları" })
    .getByRole("button", { name: /^İstanbul/ })
    .first()
    .click()
  await expect(page.locator(".yerk")).toContainText("İstanbul")
}

test("aranan yer: sayaç kartın altında; telefonda liste kapalı, Listele tam açar", async ({ page }) => {
  await istanbulAra(page)
  const say = page.locator("#sh-h")
  await expect(say).toContainText(/\d+ istasyon · İstanbul çevresinde/)
  // Sayaç satırı Rota planla / Yol üstü düğmelerinin altında
  // Panel kayarken de doğru olsun diye iki kutu aynı anda ölçülür
  const altinda = await page.evaluate(() => {
    const k = document.querySelector(".yerk")?.getBoundingClientRect()
    const s = document.querySelector("#sh-h")?.getBoundingClientRect()
    return !!k && !!s && s.top >= k.bottom - 1
  })
  expect(altinda).toBe(true)
  yalnizcaBurada(!dar(page), "yalnizcaTelefon")
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  await expect(page.getByRole("combobox", { name: "Sırala" })).not.toBeInViewport()
  await expect(page.locator(".stn").first()).not.toBeInViewport()
  await say.getByText("Listele").click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toBeInViewport()
  await expect(page.locator(".stn").first()).toBeInViewport()
  await page.locator("#sh-h").getByText("Haritaya dön").click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  await expect(page.locator(".yerk")).toBeInViewport()
})

test("yol üstü: yalnızca menzil çubuğu; alternatif güzergâh haritadaki balonla seçilir", async ({ page }) => {
  await istanbulAra(page)
  await page.getByRole("button", { name: "Yol üstü istasyonlar" }).click()
  await page.getByRole("button", { name: "1 km", exact: true }).click()
  await expect(page.locator("#sh-h")).toContainText("İstanbul yolunda")
  await expect(page.getByRole("slider")).toBeInViewport()
  // Güzergâh çipleri listede değil; her güzergâhın haritada süresini yazan balonu var
  await expect(page.getByRole("group", { name: "Güzergâh" })).toHaveCount(0)
  const balon = page.locator(".gb")
  await expect(balon).toHaveCount(2)
  await expect(page.locator(".gb.sec")).toContainText("9 sa 12 dk")
  if (dar(page)) {
    await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
    await expect(page.locator(".stn").first()).not.toBeInViewport()
  }
  // Harita güzergâhlara sığınca balon ekrana gelir (önceden tıklanırsa Playwright haritayı kaydırmaya çalışır)
  const diger = balon.filter({ hasText: "9 sa 47 dk" })
  await expect(diger).toBeInViewport()
  await diger.click()
  await expect(page.locator(".gb.sec")).toContainText("854 km")
  await expect(page.getByText(/İstanbul yolu · \d+ istasyon/)).toBeVisible()
  if (!dar(page)) return
  await page.locator("#sh-h").getByText("Listele").click()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toHaveValue("yol")
  await expect(page.getByRole("combobox", { name: "Sırala" })).toBeInViewport()
  // Yakındaki yer çipleri araç satırının altında (simgeye gerek kalmadan) görünür
  await expect(page.getByRole("group", { name: "Yakınında" }).getByRole("button").first()).toBeInViewport()
})

test("rota planlama: alternatif güzergâh haritada seçilince plan o yolla yeniden kurulur", async ({ page }) => {
  await profilliAc(page)
  await planla(page)
  const balon = page.locator(".gb")
  await expect(balon).toHaveCount(2)
  await expect(page.getByText("Haritada 2 güzergâh var", { exact: false })).toBeVisible()
  await expect(page.locator(".gb.sec")).toContainText("759 km")
  const diger = balon.filter({ hasText: "854 km" })
  await expect(diger).toBeInViewport()
  await diger.click()
  await expect(page.locator(".gb.sec")).toContainText("854 km")
  // Plan özetindeki mesafe yeni güzergâhınki
  await expect(plan(page).getByText("854 km", { exact: true })).toBeVisible()
})
