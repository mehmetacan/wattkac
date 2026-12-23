import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { dursun, kampanyaliAc, kutu, mobil } from "./yardimci"

// Tam ekran istasyon detayı çentiğin (durum çubuğu) altında kalır ve herhangi bir yerinden aşağı çekilerek küçülür
// (kullanıcı isteği, 23 Aralık 2026: tutamak çentikteyken aşağı çekince telefonun bildirim paneli açılıyordu).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })
test.beforeEach(({ page, browserName }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  yalnizcaBurada(browserName !== "chromium", "yalnizcaChromium")
})

const CENTIK = 40
/** Çentiğin altındaki pay: Android'in bildirim panelini açan bölgesi durum çubuğundan biraz aşağı iner. */
const UST = CENTIK + 14
const durum = (page: Page) => page.locator("#v-harita")
const icerik = (page: Page) => page.locator("#sh-b")
const kaydirma = (page: Page) => icerik(page).evaluate(e => e.scrollTop)

/** Gerçek parmak hareketi: (x, y0) noktasından y1'e adım adım. */
async function cek(page: Page, x: number, y0: number, y1: number) {
  const cdp = await page.context().newCDPSession(page)
  const nokta = (y: number) => [{ x, y }]
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: nokta(y0) })
  const ADIM = 12
  for (let i = 1; i <= ADIM; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: nokta(y0 + ((y1 - y0) * i) / ADIM) })
    await page.waitForTimeout(20)
  }
  // Fırlatma sayılmasın: bırakmadan önce parmak durur
  await page.waitForTimeout(100)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: nokta(y1 + 1) })
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}

async function tamAc(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: CENTIK } })
  await kampanyaliAc(page)
  await expect(durum(page)).toHaveAttribute("data-s", "half")
  await dursun(page.locator("#sheet"))
}

test("yarım detay içeriğinden yukarı çekilince tam açılır ve çentiğin altında kalır", async ({ page }) => {
  await tamAc(page)
  const b = await kutu(icerik(page))
  await cek(page, 200, b.y + 40, 70)
  await expect(durum(page)).toHaveAttribute("data-s", "full")
  await expect.poll(async () => (await kutu(page.locator("#sheet"))).y).toBeCloseTo(UST, 0)
})

test("tam ekran detay içeriğinden aşağı çekilince küçülür", async ({ page }) => {
  await tamAc(page)
  const yarim = (await kutu(page.locator("#sheet"))).y
  await cek(page, 200, (await kutu(icerik(page))).y + 40, 60)
  await expect(durum(page)).toHaveAttribute("data-s", "full")
  await dursun(page.locator("#sheet"))
  await cek(page, 200, 300, 300 + yarim - UST)
  await expect(durum(page)).toHaveAttribute("data-s", "half")
  await expect.poll(async () => (await kutu(page.locator("#sheet"))).y).toBeCloseTo(yarim, 0)
})

for (const yer of ["#handle", ".dhead .dtx"])
  test(`tam ekran detay ${yer} öğesinden parmakla çekilince küçülür`, async ({ page }) => {
    await tamAc(page)
    await page.getByRole("button", { name: "Kampanyaları göster" }).click()
    await expect(durum(page)).toHaveAttribute("data-s", "full")
    await dursun(page.locator("#sheet"))
    const b = await kutu(page.locator(yer))
    await cek(page, b.x + b.width / 2, b.y + b.height / 2, 560)
    await expect(durum(page)).toHaveAttribute("data-s", "half")
  })

test("kampanyalar kaydırılmışken önce içerik kayar; başa gelince çekmeye devam edilirse küçülür", async ({ page }) => {
  await tamAc(page)
  await page.getByRole("button", { name: "Kampanyaları göster" }).click()
  await expect.poll(() => kaydirma(page)).toBeGreaterThan(100)
  await page.waitForTimeout(600)
  const once = await kaydirma(page)
  // Kısa çekme yalnızca içeriği kaydırır
  await cek(page, 200, 300, 360)
  await expect.poll(() => kaydirma(page)).toBeLessThan(once)
  await expect(durum(page)).toHaveAttribute("data-s", "full")
  // Uzun çekme başa gelir ve pencereyi yarıma indirir
  await cek(page, 200, 200, 780)
  await expect(durum(page)).toHaveAttribute("data-s", "half")
  await expect(page.getByRole("button", { name: "Kampanyaları göster" })).toBeInViewport({ ratio: 1 })
})
