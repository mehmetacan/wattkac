import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, haritaAc, kutu, listeDurulsun, listeyiAc, mobil } from "./yardimci"

// İstasyon detayı (kullanıcı kararı, 20 Aralık 2026): yol tarifi sağda hata bildirin altında; "Kampanyaları göster"
// pencereyi tam açar ve kampanyaları başa getirir. Telefonda yarım pencere bu düğmenin altında biter (yarım öğe yok).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

/** Listeden kampanyası olan ilk istasyonu açar. */
async function kampanyaliAc(page: Page) {
  await haritaAc(page)
  await listeyiAc(page)
  await listeDurulsun(page)
  const dugme = page.getByRole("button", { name: "Kampanyaları göster" })
  const n = await page.locator(".stn").count()
  for (let i = 0; i < n; i++) {
    await page.locator(".stn").nth(i).click()
    await expect(page.locator(".dhead")).toBeVisible()
    if (await dugme.count()) return dugme
    await page.getByRole("button", { name: "Listeye dön" }).click()
  }
  throw new Error("kampanyalı istasyon yok")
}

test("Kampanyaları göster kampanyaları başa getirir; yol tarifi sağda", async ({ page }) => {
  const dugme = await kampanyaliAc(page)
  await dursun(page.getByRole("button", { name: "Yol tarifi al" }))
  const y = await kutu(page.getByRole("button", { name: "Yol tarifi al" }))
  const h = await kutu(page.getByRole("link", { name: "Hata bildir" }))
  expect(Math.abs(y.x + y.width - h.x - h.width)).toBeLessThan(2)
  expect(y.y).toBeGreaterThan(h.y)
  await dugme.click()
  await expect(async () => {
    const t = await page.evaluate(() => {
      const k = document.getElementById("dkamp")?.getBoundingClientRect().top ?? -1
      return Math.abs(k - (document.getElementById("sh-b")?.getBoundingClientRect().top ?? 0))
    })
    expect(t).toBeLessThan(2)
  }).toPass()
  await expect(page.getByText("Banka kartıyla").or(page.getByText("Şarj uygulamasıyla")).first()).toBeInViewport()
})

test("telefonda yarım detay Kampanyaları göster düğmesinin altında biter", async ({ page }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  const dugme = await kampanyaliAc(page)
  await expect(page.locator(".mapview")).toHaveAttribute("data-s", "half")
  await expect(dugme).toBeInViewport({ ratio: 1 })
  // Düğmenin altındaki ilk bölümün (uygulama seçimi ya da "Banka kartıyla") hiçbir pikseli görünmez
  await expect(async () => {
    const [alt, ekran] = await page.evaluate(() => [
      document.querySelector("#dkamp > *")?.getBoundingClientRect().top ?? 0,
      document.getElementById("sheet")?.parentElement?.getBoundingClientRect().bottom ?? 0,
    ])
    expect(alt).toBeGreaterThanOrEqual(ekran - 0.5)
  }).toPass()
})
