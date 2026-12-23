import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, kampanyaliAc, kutu, mobil } from "./yardimci"

// İstasyon detayı (kullanıcı kararı, 20 Aralık 2026): yol tarifi sağda hata bildirin altında; "Kampanyaları göster"
// pencereyi tam açar ve kampanyaları "Kampanyalar" başlığıyla başa getirir. Telefonda yarım pencere bu düğmenin altında biter (yarım öğe yok).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

const goster = (page: Page) => page.getByRole("button", { name: "Kampanyaları göster" })
const baslik = (page: Page) => page.getByRole("heading", { name: "Kampanyalar", exact: true })

test("Kampanyaları göster kampanyaları başa getirir; yol tarifi sağda", async ({ page }) => {
  await kampanyaliAc(page)
  await dursun(page.getByRole("button", { name: "Yol tarifi al" }))
  const y = await kutu(page.getByRole("button", { name: "Yol tarifi al" }))
  const h = await kutu(page.getByRole("link", { name: "Hata bildir" }))
  expect(Math.abs(y.x + y.width - h.x - h.width)).toBeLessThan(2)
  expect(y.y).toBeGreaterThan(h.y)
  // Masaüstünde kampanyalar zaten açıktır: düğme yok, yalnızca başlık. Telefonda düğme açılınca yerini başlığa bırakır
  if (!mobil(page)) {
    await expect(goster(page)).toBeHidden()
    await expect(baslik(page)).toBeVisible()
    return
  }
  await goster(page).click()
  await expect(goster(page)).toBeHidden()
  await expect(baslik(page)).toBeInViewport()
  await expect(baslik(page)).toBeFocused()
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
  await kampanyaliAc(page)
  const dugme = goster(page)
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
