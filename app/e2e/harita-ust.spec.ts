import { expect, test, type Page } from "@playwright/test"
import { haritaAc as ac, kutu, mobil } from "./yardimci"

// Haritanın üstü: telefonda logo çubuğu yok, arama kutusunda sesle arama, sağ altta konum ve altında yardım.
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

/** Tarayıcının ses tanımasının yerine geçer: başlayınca verilen sonucu ya da hatayı döndürür. */
const sesKoy = (page: Page, yanit: { soz?: string; hata?: string }) =>
  page.addInitScript(({ soz, hata }) => {
    class Ses extends EventTarget {
      olay = (tur: string, ek = {}) => this.dispatchEvent(Object.assign(new Event(tur), ek))
      start() {
        setTimeout(() => {
          if (soz) this.olay("result", { results: [[{ transcript: soz }]] })
          if (hata) this.olay("error", { error: hata })
          this.olay("end")
        }, 600)
      }
      abort() {
        this.olay("end")
      }
    }
    Object.assign(window, { SpeechRecognition: Ses, webkitSpeechRecognition: Ses })
  }, yanit)

test("harita telefonda ekranın en üstünden başlar, masaüstünde üst çubuk durur", async ({ page }) => {
  await ac(page)
  const m = await kutu(page.locator("#map"))
  if (mobil(page)) {
    expect(m.y).toBe(0)
    await expect(page.locator("header a[href='/harita/']")).toBeHidden()
  } else {
    expect(m.y).toBeGreaterThan(50)
    await expect(page.locator("header a[href='/harita/']")).toBeVisible()
  }
})

test("yardım konum düğmesinin altında, üst üste binmez", async ({ page }) => {
  await ac(page)
  const k = await kutu(page.getByRole("button", { name: "Konumuma git" }))
  const y = await kutu(page.getByRole("button", { name: /^Yardım/ }))
  expect(y.x).toBe(k.x)
  expect(y.y).toBeGreaterThanOrEqual(k.y + k.height)
})

test("sesle arama: söylenen yer kutuya yazılır, sonuçlar açılır", async ({ page }) => {
  await sesKoy(page, { soz: "Kadıköy" })
  await ac(page)
  const d = page.getByRole("button", { name: "Sesle ara" })
  await d.click()
  await expect(d).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#mq")).toHaveAttribute("placeholder", "Dinliyorum…")
  await expect(page.locator("#mq")).toHaveValue("Kadıköy")
  await expect(
    page
      .locator("#mqr")
      .getByRole("button", { name: /^Kadıköy/ })
      .first(),
  ).toBeVisible()
  await expect(d).toHaveCount(0)
})

test("sesle arama: mikrofon izni yoksa söylenir", async ({ page }) => {
  await sesKoy(page, { hata: "not-allowed" })
  await ac(page)
  await page.getByRole("button", { name: "Sesle ara" }).click()
  await expect(page.locator("#mq")).toHaveAttribute("placeholder", "Mikrofon izni kapalı")
})

test("ses tanıma olmayan tarayıcıda mikrofon görünmez", async ({ page }) => {
  await page.addInitScript(() =>
    Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined }),
  )
  await ac(page)
  await expect(page.locator("#mq")).toBeVisible()
  await expect(page.getByRole("button", { name: "Sesle ara" })).toHaveCount(0)
})
