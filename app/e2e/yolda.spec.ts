import { expect, test } from "@playwright/test"
import { durakAc, durumYanitla, mobil, plan, planla, profilliAc } from "./yardimci"

// Duraklarda anlık durum (ağın sistemi / EPDK, /api/durum/*) ve "Yoldayım: kalan yolu yeniden planla"

const AD = "Yoldayım: kalan yolu yeniden planla"

test.describe("Anlık durum", () => {
  test("duraklarda planlama anındaki soket durumu yazılır", async ({ page }) => {
    // Her istasyonda bütün soketler şarjda: "dolu"
    await durumYanitla(page, "sarj")
    await page.route("**/*.electroop.io/**", r => r.fulfill({ json: { data: [] } }))
    await profilliAc(page)
    await planla(page)
    await expect((await durakAc(page)).getByText("Şu an tüm soketler dolu (planlama anı)")).toBeVisible()
  })

  test("durum hizmeti yanıt vermezse uyarı gösterilmez, plan kalır", async ({ page }) => {
    await page.route("**/api/durum/**", r => r.fulfill({ status: 503, json: { ok: false } }))
    await page.route("**/*.electroop.io/**", r => r.abort())
    await profilliAc(page)
    await planla(page)
    await expect(plan(page).locator("[data-durak]").first()).toBeVisible()
    await page.waitForTimeout(500)
    await expect(plan(page).getByText(/planlama anı/)).toHaveCount(0)
  })
})

test.describe("Yoldayım", () => {
  test("bulunduğun yerden girilen şarjla kalan yol planlanır", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    // Yolun ortasına (Eskişehir yakını) gelindi. Tarayıcı 15 sn'den yeni konumu önbellekten verebildiği için konum doğrudan verilir.
    await page.evaluate(() => {
      navigator.geolocation.getCurrentPosition = ok =>
        ok({
          coords: { latitude: 39.8932, longitude: 30.0846, accuracy: 10 },
          timestamp: Date.now(),
        } as GeolocationPosition)
    })
    // Yazısız simge plan ekranının üstünde, paneli kaydırmadan görünür (23 Aralık 2026, kullanıcı isteği)
    const ac = page.getByRole("button", { name: AD })
    await expect(ac).toBeInViewport({ ratio: 1 })
    await expect(ac).toHaveText("")
    await ac.click()
    const pencere = page.getByRole("dialog", { name: "Yoldayım" })
    await expect(pencere).toBeVisible()
    const sarj = pencere.getByRole("slider", { name: "Şu anki şarjım" })
    await sarj.focus()
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowLeft")
    await expect(sarj).toHaveAttribute("aria-valuetext", "%40")
    await pencere.getByRole("button", { name: "Kalan yolu planla" }).click()
    await expect(pencere).toBeHidden()
    await expect(plan(page).getByText(/^Çıkış .* · %40 şarj/)).toBeVisible()
    await expect(plan(page).getByRole("heading", { name: "Konumum" })).toBeVisible()
    // Yol kısaldı: İstanbul kaydının ikinci yarısı
    await expect(plan(page).getByText("759 km")).toHaveCount(0)
  })

  test("konum izni yoksa açıklayıcı hata", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    // İzin sonradan reddedildi (tarayıcıdan bağımsız: konum isteği "izin yok" hatasıyla döner)
    await page.evaluate(() => {
      navigator.geolocation.getCurrentPosition = (_ok, hata) =>
        hata?.({ code: 1, message: "izin yok" } as GeolocationPositionError)
    })
    await page.getByRole("button", { name: AD }).click()
    await page.getByRole("button", { name: "Kalan yolu planla" }).click()
    await expect(page.getByRole("alert").filter({ hasText: "kalan yol için konum izni gerekiyor" })).toBeVisible()
  })
})

test("Google Haritalar'da başlat: kaydırmadan görünür, telefonda panel küçükken de", async ({ page }) => {
  await profilliAc(page)
  await planla(page)
  const b = plan(page).getByRole("link", { name: "Google Haritalar'da başlat" })
  await expect(b).toBeInViewport({ ratio: 1 })
  if (!mobil(page)) return
  await page.getByRole("button", { name: "Paneli büyüt" }).click()
  await page.getByRole("button", { name: "Paneli küçült" }).first().click()
  await expect(page.getByRole("button", { name: "Paneli büyüt" })).toBeVisible()
  await expect(b).toBeInViewport({ ratio: 1 })
})
