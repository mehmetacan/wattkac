import { expect, test, type Page } from "@playwright/test"
import { ac, soyle } from "./asistanYardim"
import { durakAc, durumYanitla, plan } from "./yardimci"

// Asistan rota planı ekranında ve haritada "başka bul": cümle → gerçek yerel komut motoru → ekrandaki sonuç. Dış hizmete gidilmez.

const pencere = (page: Page) => page.getByRole("dialog", { name: "Asistan" })
const adlar = async (page: Page) => {
  await expect(plan(page).getByText("Gerçek sapmalar hesaplanıyor…")).toHaveCount(0)
  return plan(page).locator("[data-durak] h3").allInnerTexts()
}
async function planAc(page: Page, cumle = "Antalya'dan Ankara'ya rota planla, şarjım %50") {
  await durumYanitla(page, "bos")
  await ac(page)
  await soyle(pencere(page), cumle)
  await expect(plan(page).locator("[data-durak]").first()).toBeVisible({ timeout: 20_000 })
  return adlar(page)
}

test("durak değiştirilir ve geri alınır; ne yapıldığı planda yazar", async ({ page }) => {
  const once = await planAc(page)
  await soyle(pencere(page), "ilk durağı değiştir")
  await expect(pencere(page)).toBeHidden()
  await expect(plan(page).getByText(/ yerine .*%\d+ şarjla varırsın\. Şu an müsait\./)).toBeVisible()
  expect((await adlar(page))[0]).not.toBe(once[0])
  await soyle(pencere(page), "geri al")
  await expect(plan(page).getByText("Son değişiklik geri alındı.")).toBeVisible()
  expect(await adlar(page)).toEqual(once)
  await soyle(pencere(page), "geri al")
  await expect(pencere(page)).toContainText("Geri alınacak bir değişiklik yok.")
})

test("durak değişirken dolu istasyon önerilmez; bilinmeyen müsaitlik yazılır", async ({ page }) => {
  // İstasyonların yarısı anlık durum bildirmez: yakında hem dolu hem bilinmeyen seçenek olur, günlük veriye bağlı kalınmaz
  type Kayit = { eid?: number; cih?: unknown }
  const veri: { istasyonlar: Kayit[] } = await (await page.request.get("/istasyonlar.json")).json()
  for (const [i, s] of veri.istasyonlar.entries())
    if (i % 2) {
      delete s.eid
      delete s.cih
    }
  await page.route("**/istasyonlar.json*", r => r.fulfill({ json: veri }))
  // Tarife ve seçenekler saate göre değişir: gündüz denenir
  await page.clock.setFixedTime(new Date("2026-12-26T12:00:00+03:00"))
  await planAc(page)
  await page.unroute("**/api/durum/**")
  await durumYanitla(page, "sarj")
  await soyle(pencere(page), "ilk durağı değiştir")
  await expect(plan(page).getByText(/ yerine .*Müsait olduğu bilinmiyor\./)).toBeVisible()
  await adlar(page)
  await expect((await durakAc(page)).getByText(/tüm soketler dolu/)).toHaveCount(0)
})

test("durak çıkarılır", async ({ page }) => {
  const once = await planAc(page)
  await soyle(pencere(page), "ilk durağı çıkar")
  await expect(plan(page).getByText(/ plandan çıkarıldı\./)).toBeVisible()
  expect(await adlar(page)).not.toContain(once[0])
})

test("yoldayım: söylenen şarjla kalan yol planlanır", async ({ page }) => {
  await planAc(page)
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = ok =>
      ok({
        coords: { latitude: 38.7569, longitude: 30.5387, accuracy: 10 },
        timestamp: Date.now(),
      } as GeolocationPosition)
  })
  await soyle(pencere(page), "şarjım %34 kaldı")
  await expect(pencere(page)).toBeHidden()
  await expect(plan(page).getByText("Kalan yol %34 şarjla yeniden planlandı.")).toBeVisible()
  await expect(plan(page).getByText(/^Çıkış .* · %34 şarj/)).toBeVisible()
  await expect(plan(page).getByRole("heading", { name: "Konumum" })).toBeVisible()
})

test("ağ ve tercih yalnızca bu plana uygulanır, kayıtlı tercih değişmez", async ({ page }) => {
  await planAc(page)
  const kayit = () => page.evaluate(() => localStorage.getItem("wk.rota.ayar"))
  const once = await kayit()
  await soyle(pencere(page), "Trugo ve ZES olmasın")
  await expect(plan(page).getByText("Plan güncellendi.")).toBeVisible()
  for (const t of await adlar(page)) expect(t).not.toMatch(/trugo|\bzes\b/i)
  await soyle(pencere(page), "varışta %40 kalsın")
  await expect(
    plan(page)
      .getByText(/%(4\d|[5-9]\d) ile varış|Varış.*%(4\d|[5-9]\d)/)
      .first(),
  ).toBeVisible()
  expect(await kayit()).toBe(once)
})

test("plan ekranının işi olmayan cümle sorulur, haritada çalışır", async ({ page }) => {
  await planAc(page)
  await soyle(pencere(page), "yakınımdaki DC istasyonlar")
  await expect(pencere(page)).toContainText("Bunu haritada yapabilirim; açık plan kapanır.")
  await expect(plan(page)).toBeVisible()
  await pencere(page).getByRole("button", { name: "Haritada yap" }).click()
  await expect(page).toHaveURL(/\/harita\/$/)
  await expect(page.locator("#mapmsg")).toContainText(/\d+ istasyon var/)
  await expect(pencere(page)).toBeHidden()
})

test("mola saati koşulu planda yazar", async ({ page }) => {
  await planAc(page, "Antalya'dan Ankara'ya giderken saat 13:00 civarı mola verelim, şarjım %60")
  await expect(plan(page).getByRole("button", { name: /^Mola: 13\.00 civarı/ })).toBeVisible()
})

test("başka bul: açık istasyonun yerine çevresindeki bir başkası açılır, öncekine dönülmez", async ({ page }) => {
  await durumYanitla(page, "bos")
  await ac(page)
  await soyle(pencere(page), "burası dolu, başka bul")
  await expect(pencere(page).getByText(/.+/).first()).toBeVisible()
  await page.keyboard.press("Escape")
  await soyle(pencere(page), "en yakın istasyonu göster")
  const baslik = page.locator(".dhead")
  await expect(baslik).toBeVisible()
  const secili = () => page.evaluate(() => document.querySelector(".dhead")?.textContent)
  const ilk = await secili()
  await soyle(pencere(page), "burası dolu, başka bul")
  await expect(page.locator("#mapmsg")).toContainText(/ yerine .* ötede\. Şu an müsait\./)
  await expect.poll(secili).not.toBe(ilk)
  const ikinci = await secili()
  await soyle(pencere(page), "başka bul")
  await expect.poll(secili).not.toBe(ikinci)
  expect(await secili()).not.toBe(ilk)
})

test("uygulama, şarjın yettiği yer ve kesirli kWh", async ({ page }) => {
  await ac(page)
  await soyle(pencere(page), "Trugo uygulamamla kullanabildiğim istasyonları göster")
  await expect(page.locator("#mapmsg")).toContainText(/\d+ istasyon var/)
  await expect(page.locator("#v-harita .stn").first()).toBeVisible()
  await soyle(pencere(page), "şarjım %30, şarjımın yeteceği en ucuz yer")
  await expect(pencere(page).locator(".as-son")).toContainText(/Şarjın yaklaşık \d+ km götürür/)
  await expect(page.locator(".dhead")).toBeAttached()
  await soyle(pencere(page), "ZES DC'de 17,5 kWh kaç TL")
  await expect(pencere(page).locator(".as-yanit p")).toContainText(/^ZES, 17,5 kWh:.* TL/)
})

for (const { ad, alinan, sure } of [
  { ad: "konum alındıysa çevre aramasında yenisi en çok 3 sn beklenir", alinan: true, sure: 3000 },
  { ad: "hiç konum alınmadıysa çevre aramasında 7 sn beklenir", alinan: false, sure: 7000 },
])
  test(ad, async ({ page }) => {
    // İlk istek (açılış) isteğe göre yanıtlanır, sonrakiler süre dolmuş gibi biter
    await page.addInitScript(ilkGelir => {
      const sureler: number[] = []
      Object.assign(globalThis, { konumSureleri: sureler })
      navigator.geolocation.watchPosition = () => 1
      navigator.geolocation.getCurrentPosition = (tamam, hata, o) => {
        sureler.push(o?.timeout ?? 0)
        const coords = { latitude: 41.0151, longitude: 28.9795, heading: null, speed: null } as GeolocationCoordinates
        if (ilkGelir && sureler.length === 1) tamam({ coords, timestamp: Date.now() } as GeolocationPosition)
        else hata?.({ code: 3 } as GeolocationPositionError)
      }
    }, alinan)
    await ac(page)
    await soyle(pencere(page), "yakınımdaki DC istasyonlar")
    if (alinan) await expect(page.locator("#mapmsg")).toContainText(/\d+ istasyon var/)
    const sureler = () => page.evaluate(() => (globalThis as { konumSureleri?: number[] }).konumSureleri?.at(-1))
    await expect.poll(sureler).toBe(sure)
  })
