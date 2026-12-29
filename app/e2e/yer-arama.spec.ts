import { expect, test, type Page, type Route } from "@playwright/test"
import { haritaAc as ac, planla, profilliAc } from "./yardimci"

// Yer arama: il / ilçe şehir merkezine gider; "Antalya otogar" gibi tür + yer aramasında o yerin otogarı bulunur.
// Photon (OSM) dış hizmet olduğu için gerçeğe benzeyen bir taklitle yanıtlanır: etiket (osm_tag) ve kutu (bbox) süzgeci uygulanır,
// adla eşleşme Photon'daki gibi sözcük bazlıdır ("otogar" → "Antalya Şehirlerarası Terminali" bulunmaz, "terminal" bulur).

type Yer = {
  ad: string
  lat: number
  lon: number
  key: string
  value: string
  il: string
  ara: string[]
}
const YERLER: Yer[] = [
  {
    ad: "Antalya",
    lat: 36.8866,
    lon: 30.703,
    key: "place",
    value: "city",
    il: "Antalya",
    ara: ["antalya"],
  },
  {
    ad: "Isparta",
    lat: 37.7637,
    lon: 30.5551,
    key: "place",
    value: "city",
    il: "Isparta",
    ara: ["isparta"],
  },
  // il alanı: noktası sınırın ortası (Eğirdir Gölü kıyısı) — aramada gösterilmemeli
  {
    ad: "Isparta",
    lat: 37.947,
    lon: 30.96,
    key: "place",
    value: "province",
    il: "Isparta",
    ara: ["isparta"],
  },
  {
    ad: "Antalya Şehirlerarası Terminali",
    lat: 36.922,
    lon: 30.666,
    key: "amenity",
    value: "bus_station",
    il: "Antalya",
    ara: ["terminal", "terminali", "antalya otogar"],
  },
  {
    ad: "Antalya İlçeler Terminali",
    lat: 36.921,
    lon: 30.665,
    key: "amenity",
    value: "bus_station",
    il: "Antalya",
    ara: ["terminal", "terminali"],
  },
  {
    ad: "Otogar Depolama",
    lat: 36.918,
    lon: 30.666,
    key: "amenity",
    value: "bus_station",
    il: "Antalya",
    ara: ["otogar", "antalya otogar"],
  },
  {
    ad: "Otogar",
    lat: 36.924,
    lon: 30.668,
    key: "railway",
    value: "tram_stop",
    il: "Antalya",
    ara: ["otogar", "antalya otogar"],
  },
  {
    ad: "Isparta Otogarı",
    lat: 37.81,
    lon: 30.538,
    key: "amenity",
    value: "bus_station",
    il: "Isparta",
    ara: ["otogar", "otogari"],
  },
  {
    ad: "Corendon Airlines Park",
    lat: 36.888,
    lon: 30.668,
    key: "leisure",
    value: "stadium",
    il: "Antalya",
    ara: ["stadyum"],
  },
  {
    ad: "Uğur Mumcu Stadı",
    lat: 36.884,
    lon: 30.732,
    key: "leisure",
    value: "stadium",
    il: "Antalya",
    ara: ["stadi"],
  },
  // Denizli'de adı yalnızca "Ankara" olan yol: "Ankara" aranınca il yerine bunun çıkmaması gerekir
  {
    ad: "Ankara",
    lat: 37.789,
    lon: 29.106,
    key: "highway",
    value: "secondary",
    il: "Denizli",
    ara: ["ankara"],
  },
]
const fold = (s: string) =>
  s
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()

async function photonTaklit(page: Page, istek: URL[] = []) {
  await page.route(/photon\.komoot\.io/, (r: Route) => {
    const u = new URL(r.request().url())
    istek.push(u)
    const q = fold(u.searchParams.get("q") || ""),
      tag = u.searchParams.getAll("osm_tag"),
      bb = (u.searchParams.get("bbox") || "").split(",").map(Number)
    const l = YERLER.filter(
      y =>
        y.ara.some(a => a === q || a.startsWith(q + " ") || (q === a.split(" ")[0] && y.key === "place")) &&
        (!tag.length || tag.includes(`${y.key}:${y.value}`)) &&
        (bb.length !== 4 || (y.lon >= bb[0] && y.lat >= bb[1] && y.lon <= bb[2] && y.lat <= bb[3])),
    )
    return r.fulfill({
      json: {
        features: l.map(y => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [y.lon, y.lat] },
          properties: {
            name: y.ad,
            osm_key: y.key,
            osm_value: y.value,
            city: y.il,
            countrycode: "TR",
          },
        })),
      },
    })
  })
}

test.describe("Rota: yer seçimi", () => {
  test("il seçilince rota il sınırının ortasına değil şehir merkezine gider (Burdur, İstanbul)", async ({ page }) => {
    // Şehir, yerel il listesinden seçilir; dış adres araması karışmaz
    await page.route(/photon\.komoot\.io/, r => r.abort())
    const rota: URL[] = []
    page.on("request", q => {
      if (q.url().includes("/api/rota")) rota.push(new URL(q.url()))
    })
    await profilliAc(page)
    await planla(page, "Burdur")
    expect(rota.at(-1)?.searchParams.get("b")).toBe("37.7248,30.2887")
    await page.goto("/rota/")
    await planla(page, "İstanbul")
    expect(rota.at(-1)?.searchParams.get("b")).toBe("41.0064,28.9759")
  })

  test('"Antalya otogar" şehirlerarası terminali, "Antalyaspor stadyum" Antalya\'daki stadyumları bulur', async ({
    page,
  }) => {
    const istek: URL[] = []
    await photonTaklit(page, istek)
    await profilliAc(page)
    await page.getByRole("button", { name: /^Nereye\?/ }).click()
    const d = page.getByRole("dialog", { name: "Nereye?" })
    await d.getByRole("combobox").fill("Antalya otogar")
    await expect(d.getByRole("option").first()).toContainText("Antalya Şehirlerarası Terminali")
    await expect(d.getByRole("option", { name: /İlçeler Terminali/ })).toBeVisible()
    // Otogar türü, Antalya'nın çevresinde eş anlamlılarla aranır
    const kutu = istek
      .filter(u => u.searchParams.get("osm_tag") === "amenity:bus_station")
      .map(u => u.searchParams.get("q"))
    expect(kutu).toEqual(expect.arrayContaining(["terminal", "otogar"]))
    await d.getByRole("combobox").fill("Antalyaspor stadyum")
    await expect(d.getByRole("option", { name: /Corendon Airlines Park/ })).toBeVisible()
    await expect(d.getByRole("option", { name: /Uğur Mumcu Stadı/ })).toBeVisible()
    // Yazarken yarım sözcükte de bulunur ("Antalyaspor stad" — tam "stadyum" yazılmasını beklemez)
    await d.getByRole("combobox").fill("Antalyaspor stad")
    await expect(d.getByRole("option", { name: /Corendon Airlines Park/ })).toBeVisible()
    await expect(d.getByText("Yer bulunamadı")).toHaveCount(0)
    await d.getByRole("option", { name: /Corendon Airlines Park/ }).click()
    await expect(page.getByRole("button", { name: /^Nereye\? Corendon Airlines Park/ })).toBeVisible()
  })
})

test.describe("Harita: yer arama", () => {
  test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })
  test("\"Antalya otogar\" ilk sonuç şehirlerarası terminal; konum İstanbul'dayken de Antalya'da aranır", async ({
    page,
  }) => {
    await photonTaklit(page)
    await ac(page)
    await page.getByRole("combobox", { name: /^Yer ara/ }).fill("Antalya otogar")
    const r = page.getByRole("region", { name: "Arama sonuçları" })
    await expect(r.getByRole("button").first()).toContainText("Antalya Şehirlerarası Terminali")
    await r.getByRole("button").first().click()
    await expect(page.locator(".yerk")).toContainText("Antalya Şehirlerarası Terminali")
  })

  test('"Isparta" aramasında il alanının ortası (göl kıyısı) değil yalnızca şehir çıkar', async ({ page }) => {
    await photonTaklit(page)
    await ac(page)
    await page.getByRole("combobox", { name: /^Yer ara/ }).fill("Isparta")
    const r = page.getByRole("region", { name: "Arama sonuçları" })
    await expect(r.getByRole("button", { name: /^Isparta/ }).first()).toBeVisible()
    // uzak arama bitsin
    await expect(r).not.toContainText(/aranıyor/i)
    await page.waitForTimeout(600)
    await expect(r.getByRole("button", { name: /^Isparta/ })).toHaveCount(1)
  })

  test('"Ankara" ilini seçince harita il alanının ortasına değil şehir merkezine gider; başka ildeki "Ankara" yolu çıkmaz', async ({
    page,
  }) => {
    await photonTaklit(page)
    await ac(page)
    await page.getByRole("combobox", { name: /^Yer ara/ }).fill("Ankara")
    const r = page.getByRole("region", { name: "Arama sonuçları" })
    await expect(r.getByRole("button", { name: /^Ankara/ }).first()).toBeVisible()
    await expect(r).not.toContainText(/aranıyor/i)
    await page.waitForTimeout(600)
    await expect(r.getByRole("button", { name: /^Ankara/ })).toHaveCount(1)
    await expect(r).not.toContainText("Denizli")
    await r.getByRole("button", { name: /^Ankara/ }).click()
    // Harita Kızılay çevresinde (alt pencere / yan panel payı kadar kaymış), şehir ölçeğinde (il sınırına sığdırılınca merkez Polatlı yakınına, yakınlık 8'e düşüyordu)
    const gorunum = () =>
      page.evaluate(
        () =>
          JSON.parse(sessionStorage.getItem("wk.haritaGorunum") || "null") as {
            lat: number
            lon: number
            z: number
          } | null,
      )
    await expect
      .poll(async () => {
        const g = await gorunum()
        return !!g && Math.abs(g.lat - 39.92) < 0.15 && Math.abs(g.lon - 32.854) < 0.1 && g.z >= 10
      })
      .toBe(true)
  })
})
