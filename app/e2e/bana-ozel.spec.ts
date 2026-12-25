import { expect, test, type Page } from "@playwright/test"
import { haritaAc, listeyiAc, mobil } from "./yardimci"

// Haritada "Bana özel": yalnızca profilde seçilen şarj ağları (kullanıcı isteği, 25 Aralık 2026).

const dugme = (page: Page) => page.locator(".qf").getByRole("button", { name: /^Bana özel/ })
const profil = (page: Page, p: Record<string, unknown>) =>
  page.addInitScript(
    x => {
      try {
        localStorage.setItem("wattkac.profil.v1", x)
      } catch {
        /* yok */
      }
    },
    JSON.stringify({ v: 1, ...p }),
  )

test.use({ geolocation: { latitude: 41.03, longitude: 28.98 } })

test("profildeki ağların istasyonları kalır; seçim kaldırılınca hepsi geri gelir", async ({ page }) => {
  await profil(page, { ag: ["ZES", "Trugo"] })
  await haritaAc(page)
  await dugme(page).click()
  await expect(dugme(page)).toHaveAttribute("aria-pressed", "true")
  // Haritanın üstünde açıklama çipi çıkmaz (kullanıcı isteği, 25 Aralık 2026)
  await expect(page.locator(".fchip")).toHaveCount(0)
  await listeyiAc(page)
  const adlar = await page.locator(".stn .r1").allTextContents()
  expect(adlar.length).toBeGreaterThan(3)
  for (const a of adlar) expect(a).toMatch(/zes|trugo/i)
  // Alt pencerede de aynı seçim (telefonda haritadaki düğme liste açıkken gizlidir)
  const cip = page.locator(".sbcevre").getByRole("button", { name: /^Bana özel/ })
  await expect(cip).toHaveAttribute("aria-pressed", "true")
  await cip.click()
  await expect(cip).toHaveAttribute("aria-pressed", "false")
  await expect
    .poll(async () => (await page.locator(".stn .r1").allTextContents()).every(a => /zes|trugo/i.test(a)))
    .toBe(false)
})

test("profilde yalnızca çok ağlı uygulama varsa geçtiği istasyonlar kalır", async ({ page }) => {
  await profil(page, { uyg: ["chargemate"] })
  await haritaAc(page)
  await dugme(page).click()
  await expect(dugme(page)).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#sh-h")).toContainText(/[1-9]\d* istasyon/)
})

test("profilde ağ yoksa süzmez, ağ seçmeye götürür", async ({ page }) => {
  await haritaAc(page)
  const once = mobil(page) ? await page.locator("#sh-h").textContent() : ""
  await dugme(page).click()
  await expect(dugme(page)).toHaveAttribute("aria-pressed", "false")
  const ileti = page.locator("#mapmsg")
  await expect(ileti).toContainText("Profilinde seçili şarj ağı yok")
  if (once) await expect(page.locator("#sh-h")).toHaveText(once)
  await ileti.getByRole("link", { name: "Ağlarımı seç" }).click()
  await expect(page).toHaveURL(/\/profil\/$/)
})
