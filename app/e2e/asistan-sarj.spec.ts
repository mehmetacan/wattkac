// Çıkış şarjı: planlamadan önce sorulur, plan açıkken ve kapandıktan sonra söylenen önceki yolculuğa uygulanır (27 Aralık 2026, kullanıcı bildirimi).
import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { yalnizcaBurada } from "./kosul"
import { durumYanitla, kutu, plan } from "./yardimci"

const SORU = "Yola çıkarken şarjın yüzde kaç olacak?"
const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
/** Planın yazdığı çıkış şarjı ve varış. */
async function planda(page: Page, sarj: number) {
  await expect(pencere(page)).toBeHidden()
  await expect(plan(page).getByText(new RegExp(`^Çıkış .* · %${sarj} şarj`))).toBeAttached({ timeout: 20_000 })
  await expect(plan(page).getByRole("heading", { name: /^İstanbul/ })).toBeAttached()
}
async function sorulur(page: Page) {
  await durumYanitla(page, "bos")
  const d = await ac(page)
  await soyle(d, "İstanbul'a rota planla")
  await expect(d.getByRole("alert")).toHaveText(SORU)
  await expect(d).toContainText("İstanbul'a rota planla")
  await expect(page).toHaveURL(/\/harita\//)
  return d
}

test("şarj söylenmediyse önce sorulur; dokunulan yüzdeyle planlanır", async ({ page }) => {
  const d = await sorulur(page)
  await d.getByRole("button", { name: "%60", exact: true }).click()
  await planda(page, 60)
})

test("sorunun yanıtı yalnızca sayı yazılarak verilir; anlaşılmayan yanıtta soru unutulmaz", async ({ page }) => {
  const d = await sorulur(page)
  await soyle(d, "zxqw prtk")
  await expect(d).toBeVisible()
  await soyle(d, "75")
  await planda(page, 75)
})

test("soru varken başka bir şey istenirse o yapılır", async ({ page }) => {
  const d = await sorulur(page)
  await soyle(d, "yakınımdaki DC istasyonlar")
  await expect(d).toBeHidden()
  await expect(page.locator("#mapmsg")).toContainText(/\d+ istasyon var/)
})

test("bilmiyorum denirse kayıtlı tercihle planlanır, soru yinelenmez", async ({ page }) => {
  const d = await sorulur(page)
  await d.getByRole("button", { name: "Bilmiyorum" }).click()
  await planda(page, 80)
})

test("plan açıkken çıkış şarjı değişir; yüzdesi söylenmediyse sorulur", async ({ page }) => {
  const d = await sorulur(page)
  await soyle(d, "%60")
  await planda(page, 60)
  await soyle(pencere(page), "çıkış şarj yüzdesi 90")
  await planda(page, 90)
  await expect(plan(page).getByText("Plan %90 çıkış şarjıyla yeniden planlandı.")).toBeAttached()
  await soyle(pencere(page), "çıkış şarj yüzdesi")
  await expect(pencere(page).getByRole("alert")).toHaveText(SORU)
  await pencere(page).getByRole("button", { name: "%100" }).click()
  await planda(page, 100)
  await soyle(pencere(page), "geri al")
  await planda(page, 90)
})

test("plan kapandıktan sonra söylenen çıkış şarjı son yolculuğa uygulanır", async ({ page }) => {
  const d = await sorulur(page)
  await soyle(d, "%60")
  await planda(page, 60)
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(/\/harita\//)
  await soyle(pencere(page), "çıkış şarjım yüzde 85")
  await planda(page, 85)
})

test("şarjımın yeteceği istasyonlar sorusuna yüzde yanıtı haritada menzili süzer", async ({ page }) => {
  const d = await ac(page)
  await soyle(d, "şarjımın yeteceği istasyonlar")
  await expect(d.getByRole("alert")).toContainText("Şarjın yüzde kaç")
  await soyle(d, "%30")
  await expect(page.locator(".fchip")).toContainText(/km içinde/)
})

test("telefonun alt tuşları açıkken Google Haritalar düğmesi üstlerinde kalır", async ({
  page,
  browserName,
  isMobile,
}) => {
  yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
  yalnizcaBurada(!isMobile, "yalnizcaTelefon")
  const TUS = 48
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: TUS, bottomMax: TUS } })
  const d = await sorulur(page)
  await soyle(d, "%60")
  await planda(page, 60)
  const git = plan(page).getByRole("link", { name: "Google Haritalar'da başlat" })
  const sinir = (page.viewportSize()?.height ?? 0) - TUS
  const alt = async () => {
    const k = await kutu(git)
    return k.y + k.height
  }
  await expect.poll(alt).toBeLessThanOrEqual(sinir)
  // Yarım → tam → küçük panel (tutamak)
  const tutamak = plan(page).getByRole("button", { name: /^Paneli/ })
  // Tuşların altında hiçbir konumda yazı ya da düğme görünmez
  const altta = () =>
    page.evaluate(
      tus =>
        [40, 120, 200, 300, 380].map(x => document.elementFromPoint(x, innerHeight - tus / 2)?.textContent).join(""),
      TUS,
    )
  await expect.poll(altta).toBe("")
  await tutamak.click()
  await expect.poll(altta).toBe("")
  await tutamak.click()
  await expect.poll(altta).toBe("")
  const ust = async () => (await kutu(plan(page))).y
  await expect.poll(ust).toBeGreaterThan(sinir * 0.7)
  await expect.poll(alt).toBeLessThanOrEqual(sinir)
  // Asistanın notu düğmeyi aşağı iter: küçük panel notun boyu kadar uzar
  await soyle(pencere(page), "çıkış şarj yüzdesi 90")
  await planda(page, 90)
  await expect(plan(page).getByText("Plan %90 çıkış şarjıyla yeniden planlandı.")).toBeInViewport()
  await expect.poll(alt).toBeLessThanOrEqual(sinir)
  expect(await ust()).toBeGreaterThan(sinir * 0.6)
})
