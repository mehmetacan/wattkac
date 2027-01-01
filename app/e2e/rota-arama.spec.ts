// Rota: haritadan rota planlama, ara durak araması ve plan haritasındaki yol yakını istasyonlar.
import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { altlikGercek, kesin, plan, planla, profilliAc, yerSec } from "./yardimci"

/** Photon yanıtında bir havalimanı sonucu. */
const havalimani = (ad: string, lat: number, lon: number, il: string) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: {
    name: ad,
    osm_key: "aeroway",
    osm_value: "aerodrome",
    city: il,
    countrycode: "TR",
  },
})

/** Tuvaldeki yeşil (istasyon) noktalardan üstünde başka öğe olmayan birinin ekran konumu; tarayıcıda çalışır. */
function yesilNokta() {
  const c = document.querySelector<HTMLCanvasElement>(".maplibregl-canvas")
  const gl = c?.getContext("webgl2") ?? c?.getContext("webgl")
  if (!c || !gl) return null
  const r = c.getBoundingClientRect()
  const d = new Uint8Array(c.width * c.height * 4)
  gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d)
  const yesil = (i: number) => Math.abs(d[i] - 22) < 12 && Math.abs(d[i + 1] - 163) < 12 && Math.abs(d[i + 2] - 74) < 12
  const bos = (x: number, y: number) => document.elementFromPoint(x, y) === c && y > 140 && y < innerHeight * 0.45
  for (let y = 0; y < c.height; y += 2)
    for (let x = 0; x < c.width; x += 2) {
      const px = r.left + (x * r.width) / c.width
      const py = r.bottom - (y * r.height) / c.height
      if (yesil((y * c.width + x) * 4) && bos(px, py)) return { x: px, y: py }
    }
  return null
}

/** Yeşil noktalardan birine dokunur; açılan istasyon balonunu döndürür. */
async function noktayaDokun(page: Page) {
  const pop = page.locator(".wk-nokta")
  await expect(async () => {
    const n = kesin(await page.evaluate(yesilNokta), "nokta")
    await page.mouse.click(n.x, n.y)
    await expect(pop).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 12000 })
  return pop
}

test.describe("Haritadan rota ve yol boyu arama", () => {
  test("haritadan gelen varış noktası dolu gelir, adres çubuğu temizlenir", async ({ page }) => {
    await profilliAc(page, "/rota/#b=41.21100,28.49600&bad=%C4%B0stanbul+Havaliman%C4%B1&btur=Havaliman%C4%B1")
    await expect(page.getByRole("button", { name: "Nereye? İstanbul Havalimanı" })).toBeVisible()
    await expect(page).toHaveURL(/\/rota\/$/)
    await page.getByRole("button", { name: "Planla" }).click()
    await expect(
      page.getByRole("region", { name: "Plan" }).or(page.getByRole("complementary", { name: "Plan" })),
    ).toBeVisible()
  })

  test("ara durakta her yer aranır; yalnızca tür yazınca yoldan uzak sonuçlar çıkmaz", async ({ page }) => {
    const istek: string[] = []
    await page.route(/photon\.komoot\.io/, r => {
      istek.push(r.request().url())
      const metro = {
        type: "Feature",
        geometry: { type: "Point", coordinates: [30.62, 36.95] },
        properties: {
          name: "Havalimanı Caddesi",
          osm_key: "highway",
          osm_value: "primary",
          type: "street",
          city: "Antalya",
          countrycode: "TR",
        },
      }
      return r.fulfill({
        json: {
          features: [
            metro,
            havalimani("Mardin Havalimanı", 37.223, 40.638, "Mardin"),
            havalimani("Isparta Süleyman Demirel Havalimanı", 37.855, 30.368, "Isparta"),
            havalimani("Sabiha Gökçen Havalimanı", 40.898, 29.309, "İstanbul"),
          ],
        },
      })
    })
    await profilliAc(page)
    await yerSec(page, "Nereden?", "Antalya")
    await yerSec(page, "Nereye?", "İstanbul")
    await page.getByRole("button", { name: "Ara durak ekle" }).click()
    const d = page.getByRole("dialog", { name: "Ara durak" })
    await d.getByRole("combobox").fill("havalimanı")
    await expect(d.getByRole("option", { name: /^Isparta Süleyman Demirel Havalimanı/ })).toBeVisible()
    await expect(d.getByRole("option", { name: /^Sabiha Gökçen/ })).toBeVisible()
    await expect(d.getByRole("option", { name: /Mardin/ })).toHaveCount(0)
    // Havalimanları yoldaki caddeden önce
    await expect(d.getByRole("option").first()).toContainText("Havalimanı ·")
    // Arama yolun çevresiyle sınırlı (Antalya–İstanbul kutusu; Mardin dışarıda)
    // ("Antalya"/"İstanbul" yazılırken giden yol boyu olmayan aramalar sayılmaz)
    const hv = istek.map(u => new URL(u)).filter(u => /havaliman/i.test(u.searchParams.get("q") || ""))
    expect(hv.length).toBeGreaterThan(0)
    const bb = kesin(hv[0].searchParams.get("bbox"), "bbox").split(",").map(Number)
    expect(bb[2]).toBeLessThan(32)
    await d.getByRole("option", { name: /^Isparta/ }).click()
    await expect(
      page.getByRole("button", {
        name: /^Ara durak Isparta Süleyman Demirel Havalimanı/,
      }),
    ).toBeVisible()
  })

  test("plan haritasında kaynak yazısı görünür, panelin altında kalmaz", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const atif = page.locator(".maplibregl-ctrl-attrib")
    await expect(atif).toBeVisible()
    const ustte = () =>
      atif.evaluate(e => {
        const r = e.getBoundingClientRect()
        return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })
    await expect.poll(ustte).toBe(true)
  })

  test("plan haritasında yol yakınındaki istasyonlar küçük nokta; dokununca durak olarak eklenir", async ({ page }) => {
    await profilliAc(page)
    await planla(page)
    const tuval = page.locator(".maplibregl-canvas")
    await expect(tuval).toHaveCount(1)
    // Tuvaldeki yeşil noktalardan, üstünde başka öğe olmayan birine dokun (harita sığdırma kaydırması bitmeden tıklama boşa gidebilir: yeniden dene)
    const pop = await noktayaDokun(page)
    const ad = (await pop.locator("div").first().innerText()).split(" · ").slice(1).join(" · ")
    await pop.getByRole("button", { name: "Durak olarak ekle" }).click()
    await expect(pop).toHaveCount(0)
    await expect(plan(page)).toContainText(ad)
  })

  test("plan türü değişince ve harita yeniden yüklenince de küçük noktalara dokunulur", async ({
    page,
    isMobile,
    browserName,
  }) => {
    yalnizcaBurada(isMobile && browserName === "webkit", "mobilWebkitKaydirma")
    await profilliAc(page, "/rota/", {}, altlikGercek)
    await planla(page)
    const pop = await noktayaDokun(page)
    await page.keyboard.press("Escape")
    // Boş yere dokunma dinleyicisi noktalarınkinden sonra kurulur: açılan balonu kapatmamalı
    await page.getByRole("radio", { name: "En hızlı" }).check({ force: true })
    await noktayaDokun(page)
    await page.locator(".maplibregl-popup-close-button").click()
    await expect(pop).toHaveCount(0)
    // İnternet gidip gelince harita stili yeniden yüklenir: noktalar geri gelmeli, dokunma iki kez sayılmamalı
    const uyari = page.locator(".wk-harita-hata")
    await page.context().setOffline(true)
    const { x, y } = kesin(await page.evaluate(yesilNokta), "nokta")
    await page.mouse.move(x, y)
    // Bellekteki döşemeler bitene dek yaklaşılır
    await expect(async () => {
      await page.mouse.wheel(0, -900)
      await expect(uyari).toBeVisible({ timeout: 1500 })
    }).toPass({ timeout: 20000 })
    await page.context().setOffline(false)
    await expect(uyari).toBeHidden({ timeout: 15000 })
    await page.mouse.wheel(0, 2500)
    await noktayaDokun(page)
  })
})
