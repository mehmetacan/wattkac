import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { kesin, kutu, mobil, planla, profilliAc } from "./yardimci"

// Kayıtlı yerler (Ev, İşyeri, Okul…): yalnızca bu cihazda (localStorage "wk.yerlerim").
// Photon (OSM) taklit: ters aramada adres, aramada tek bir yer döner.
const EV = {
  id: "ev",
  tur: "ev",
  ad: "Ev",
  alt: "Yeni Doğan, Kepez, Antalya",
  lat: 36.93,
  lon: 30.7,
}

async function photon(page: Page) {
  await page.route(/photon\.komoot\.io\/reverse/, r =>
    r.fulfill({
      json: {
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [30.6, 37.03] },
            properties: {
              name: "Çamlıbel",
              district: "Kepez",
              city: "Antalya",
              state: "Antalya",
              countrycode: "TR",
              osm_key: "place",
              osm_value: "suburb",
            },
          },
        ],
      },
    }),
  )
  await page.route(/photon\.komoot\.io\/api/, r =>
    r.fulfill({
      json: {
        features: [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: [30.71, 36.89] },
            properties: {
              name: "Muratpaşa Belediyesi",
              street: "Atatürk Caddesi",
              city: "Antalya",
              countrycode: "TR",
              osm_key: "amenity",
              osm_value: "townhall",
            },
          },
        ],
      },
    }),
  )
}
const kayitli = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("wk.yerlerim") || "[]"))

/** Plan haritasında 2. durağın üstünde fare tekerleğiyle, istasyon adları görünene dek yakınlaşır. */
async function yakinlas(page: Page) {
  await expect(async () => {
    const k = await kutu(page.locator(".wk-durak").nth(1))
    await page.mouse.move(k.x + 14, k.y + 14)
    await page.mouse.wheel(0, -120)
    await page.waitForTimeout(450)
    expect(await page.locator(".wk-nad .lb").count()).toBeGreaterThan(0)
  }).toPass({ timeout: 30_000 })
}

test.describe("Harita", () => {
  test.use({ geolocation: { latitude: 37.03, longitude: 30.6 } })
  test("konum noktasına dokununca Ev olarak kaydedilir; adres bulunur, aramada en üstte çıkar", async ({ page }) => {
    await photon(page)
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
    await page.goto("/harita/")
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
    await page.getByRole("button", { name: "Konumum: bu konumu kaydet" }).click()
    const d = page.getByRole("dialog", { name: "Bu konumu kaydet" })
    await expect(d).toBeVisible()
    await expect(d.getByRole("button", { name: /^İşyeri/ })).toBeVisible()
    await d.getByRole("button", { name: /^Ev/ }).click()
    await expect(d).toBeHidden()
    await expect(page.getByText("Ev kaydedildi.", { exact: false })).toBeVisible()
    await expect.poll(async () => (await kayitli(page))[0]?.alt).toBe("Çamlıbel, Kepez, Antalya")
    const k = (await kayitli(page))[0]
    expect([k.ad, k.lat, k.lon]).toEqual(["Ev", 37.03, 30.6])
    // Arama kutusu boşken "Kayıtlı yerlerim"; "ev" yazınca da ilk sonuç
    await page.getByRole("combobox", { name: /^Yer ara/ }).click()
    const r = page.getByRole("region", { name: "Arama sonuçları" })
    await expect(r.getByText("Kayıtlı yerlerim")).toBeVisible()
    await expect(r.getByRole("button", { name: /^Ev, Çamlıbel/ })).toBeVisible()
    await page.getByRole("combobox", { name: /^Yer ara/ }).fill("ev")
    await expect(r.getByRole("button").first()).toHaveAccessibleName(/^Ev, Çamlıbel/)
    // Başka adla kaydetme
    await page.keyboard.press("Escape")
    await page.getByRole("button", { name: "Konumum: bu konumu kaydet" }).click()
    await d.getByRole("textbox", { name: "Başka bir adla kaydet" }).fill("Annem")
    await d.getByRole("button", { name: "Kaydet" }).click()
    await expect.poll(async () => (await kayitli(page)).map((x: { ad: string }) => x.ad)).toEqual(["Ev", "Annem"])
  })
})

test.describe("Profilim", () => {
  test("Kayıtlı yerlerim: Ev görünür ve silinir, İşyeri aranarak eklenir", async ({ page }) => {
    await photon(page)
    await page.addInitScript(ev => {
      try {
        if (!sessionStorage.getItem("ilk")) {
          sessionStorage.setItem("ilk", "1")
          localStorage.setItem("wk.yerlerim", JSON.stringify([ev]))
        }
      } catch {
        /* yok */
      }
    }, EV)
    await page.goto("/profil/")
    const b = page.locator("#p-yerler")
    await expect(b.getByRole("heading", { name: "Kayıtlı yerlerim" })).toBeVisible()
    await expect(
      b.getByRole("button", {
        name: "Ev · Yeni Doğan, Kepez, Antalya",
        exact: true,
      }),
    ).toBeVisible()
    await b.getByRole("button", { name: "İşyeri seçilmedi", exact: true }).click()
    const d = page.getByRole("dialog", { name: "İşyeri" })
    await d.getByRole("combobox").fill("Muratpaşa Belediyesi")
    await d.getByRole("option", { name: /Muratpaşa Belediyesi/ }).click()
    await expect(
      b.getByRole("button", {
        name: /^İşyeri · Muratpaşa Belediyesi(?!.*kaldır)/,
      }),
    ).toBeVisible()
    await b.getByRole("button", { name: "Ev · Yeni Doğan, Kepez, Antalya kaldır" }).click()
    await expect(b.getByRole("button", { name: "Ev seçilmedi", exact: true })).toBeVisible()
    expect((await kayitli(page)).map((x: { ad: string }) => x.ad)).toEqual(["İşyeri"])
    await page.reload()
    await expect(
      b.getByRole("button", {
        name: /^İşyeri · Muratpaşa Belediyesi(?!.*kaldır)/,
      }),
    ).toBeVisible()
  })
})

test.describe("Rota", () => {
  test("Nereye? penceresinde Kayıtlı yerlerim en üstte; Ev seçilir", async ({ page }) => {
    await page.addInitScript(ev => {
      try {
        localStorage.setItem("wk.yerlerim", JSON.stringify([ev]))
      } catch {
        /* yok */
      }
    }, EV)
    await profilliAc(page)
    await page.getByRole("button", { name: /^Nereye\?/ }).click()
    const d = page.getByRole("dialog", { name: "Nereye?" })
    await expect(d.getByText("Kayıtlı yerlerim")).toBeVisible()
    await d.getByRole("option", { name: /^Ev/ }).click()
    await expect(page.getByRole("button", { name: "Nereye? Ev" })).toBeVisible()
  })

  test("plan haritası: uzaktayken yalnızca nokta; yakınlaşınca ana haritadaki gibi ağ renginde iğne", async ({
    page,
  }) => {
    yalnizcaBurada(mobil(page), "telefondaAltPanel")
    await profilliAc(page)
    await planla(page)
    await expect(page.locator(".wk-durak").nth(1)).toBeVisible()
    await expect(page.locator(".wk-nad .lb")).toHaveCount(0)
    await yakinlas(page)
    await page.waitForTimeout(600)
    // Ekranda (yan panelin altında kalmayan) ilk ada dokununca noktanın penceresi açılır
    const nokta = await page.evaluate(() => {
      for (const el of document.querySelectorAll(".wk-nad .lb")) {
        const r = el.getBoundingClientRect(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        if (el.contains(document.elementFromPoint(x, y))) return { x, y, ad: el.textContent }
      }
      return null
    })
    expect(nokta?.ad).toMatch(/\S/)
    // Ana haritadaki iğne: ağın renginde zemin (beyaz değil)
    const zemin = await page
      .locator(".wk-nad .lb")
      .first()
      .evaluate(el => getComputedStyle(el).backgroundColor)
    expect(zemin).not.toBe("rgb(255, 255, 255)")
    const n = kesin(nokta, "konum noktası")
    await page.mouse.click(n.x, n.y)
    await expect(page.locator(".wk-nokta")).toBeVisible()
  })

  test("plan haritası: gerçek sapmalar yakınlaştırmadan sonra gelince harita geri sığdırılmaz", async ({ page }) => {
    yalnizcaBurada(mobil(page), "telefondaAltPanel")
    const { promise: bekle, resolve: bitir } = Promise.withResolvers<void>()
    await page.route("**/api/sapma", async r => {
      const l: number[][] = r.request().postDataJSON().l
      await bekle
      await r.fulfill({ json: { ok: true, l: l.map(() => [600, 50]) } })
    })
    await profilliAc(page)
    await planla(page)
    const durum = page.getByRole("status").filter({ hasText: "gerçek sapmalar hesaplanıyor" })
    await expect(durum).toBeVisible()
    await expect(page.locator(".wk-nad .lb")).toHaveCount(0)
    await yakinlas(page)
    bitir()
    await expect(durum).toHaveCount(0)
    // Plan yeniden hesaplandı ama yol aynı: yakınlaştırma korunur (adlar yerinde kalır)
    await page.waitForTimeout(500)
    expect(await page.locator(".wk-nad .lb").count()).toBeGreaterThan(0)
  })
})
