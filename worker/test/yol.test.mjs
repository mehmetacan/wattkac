import { afterEach, describe, expect, test, vi } from "vitest"
import { baglam, istek, ortam, sahteAg, sahteOnbellek, sinirlayici, worker } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

/** Düz bir çizgi üzerinde n nokta (boylam, enlem) ve aradaki süreler. */
function osrmYolu(n, km = 100) {
  const coordinates = Array.from({ length: n }, (_, i) => [32 + i * 0.01, 39 + (i % 2) * 0.001])
  return {
    distance: km * 1000,
    duration: 3600,
    geometry: { coordinates },
    legs: [{ annotation: { duration: Array.from({ length: n - 1 }, () => 10) } }],
  }
}

describe("rota", () => {
  test("nokta doğrulaması", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), "/api/rota?a=39.9,32.8&b=50,32")).j).toEqual({ ok: false, hata: "nokta" })
    expect((await istek(w, ortam(), "/api/rota?a=39.9,32.8")).durum).toBe(400)
    expect((await istek(w, ortam(), "/api/rota?a=1,2&b=3,4", { govde: {} })).durum).toBe(405)
  })

  test("güzergâhları sadeleştirir, süreleri biriktirir, önbelleğe yazar", async () => {
    const w = await worker()
    const depo = sahteOnbellek()
    const ag = sahteAg([
      [
        /route\/v1/,
        () =>
          Response.json({
            code: "Ok",
            routes: [osrmYolu(5, 123.456), osrmYolu(2), { geometry: { coordinates: [[1, 2]] } }],
          }),
      ],
    ])
    const b = baglam()
    const r = await w.fetch(new Request("https://wattkac.com/api/rota?a=39.92345,32.85432&b=41.0,29.0"), ortam(), b)
    await b.bitir()
    const j = await r.json()
    expect(ag[0].url).toBe(
      "https://router.project-osrm.org/route/v1/driving/32.854,39.923;29,41?overview=full&geometries=geojson&steps=false&alternatives=3&annotations=duration",
    )
    expect(j).toEqual({
      ok: true,
      km: 123.5,
      dk: 60,
      p: [
        [39, 32],
        [39.001, 32.01],
        [39, 32.02],
        [39.001, 32.03],
        [39, 32.04],
      ],
      t: [0, 10, 20, 30, 40],
      alt: [
        { km: 123.5, dk: 60, p: j.p, t: j.t },
        {
          km: 100,
          dk: 60,
          p: [
            [39, 32],
            [39.001, 32.01],
          ],
          t: [0, 10],
        },
      ],
    })
    expect(r.headers.get("cache-control")).toBe("public, max-age=604800")
    expect([...depo.keys()]).toEqual(["https://wattkac.com/__rota3/39.923,32.854/41,29"])
    await istek(w, ortam(), "/api/rota?a=39.92345,32.85432&b=41.0,29.0")
    expect(ag).toHaveLength(1)
  })

  test("düz yolda ara noktalar atılır", async () => {
    const w = await worker()
    const duz = {
      distance: 1000,
      duration: 60,
      geometry: {
        coordinates: [
          [32, 39],
          [32.001, 39],
          [32.002, 39],
          [32.003, 39],
        ],
      },
      legs: [],
    }
    sahteAg([[/route/, () => Response.json({ code: "Ok", routes: [duz] })]])
    const j = (await istek(w, ortam(), "/api/rota?a=39,32&b=39,32.003")).j
    expect(j.p).toEqual([
      [39, 32],
      [39, 32.003],
    ])
    expect(j.t).toBeUndefined()
  })

  test("hizmet hatası 502, yol yoksa 404", async () => {
    const w = await worker()
    sahteAg([[/route/, () => new Response("", { status: 500 })]])
    expect((await istek(w, ortam(), "/api/rota?a=39,32&b=40,33")).j).toEqual({ ok: false, hata: "yol hizmeti" })
    sahteAg([[/route/, () => Response.json({ code: "NoRoute" })]])
    expect((await istek(w, ortam(), "/api/rota?a=39,32&b=40,33")).durum).toBe(404)
    sahteAg([])
    expect((await istek(w, ortam(), "/api/rota?a=39,32&b=40,33")).durum).toBe(502)
  })
})

describe("sapma", () => {
  const nokta = [39.5, 32.5, 39.4, 32.4, 370, 39.6, 32.6, -10]
  test("istek doğrulaması", async () => {
    const w = await worker()
    const gonder = govde => istek(w, ortam(), "/api/sapma", { govde })
    expect((await istek(w, ortam(), "/api/sapma")).durum).toBe(405)
    expect((await gonder({ l: [] })).j).toEqual({ ok: false, hata: "istek" })
    expect((await gonder({ l: [[1, 2]] })).j).toEqual({ ok: false, hata: "istek" })
    expect((await gonder({ l: [[1, 2, 3, 4, 5, 6, 7, 8]] })).j).toEqual({ ok: false, hata: "nokta" })
    expect((await gonder({ l: Array.from({ length: 41 }, () => nokta) })).durum).toBe(400)
  })

  test("A→S + S→B − A→B; yarıçaplı istek düşerse yarıçapsız denenir", async () => {
    const w = await worker()
    const ag = sahteAg([
      [/radiuses/, () => Response.json({ code: "NoSegment" })],
      [
        /table\/v1/,
        () =>
          Response.json({
            code: "Ok",
            distances: [
              [1000, 0, 1500, 0],
              [0, 0, 0, 0],
              [0, 0, 900, 0],
              [0, 0, 0, 0],
            ],
            durations: [
              [60, 0, 90, 0],
              [0, 0, 0, 0],
              [0, 0, 50, 0],
              [0, 0, 0, 0],
            ],
          }),
      ],
    ])
    const r = await istek(w, ortam(), "/api/sapma", {
      govde: { l: [nokta, [39.5, 32.5, 39.4, 32.4, 0, 39.6, 32.6, 0]] },
    })
    expect(r.j).toEqual({
      ok: true,
      l: [
        [400, 20],
        [0, 0],
      ],
    })
    expect(ag).toHaveLength(2)
    expect(ag[0].url).toBe(
      "https://router.project-osrm.org/table/v1/driving/32.4,39.4;32.4,39.4;32.5,39.5;32.5,39.5;32.6,39.6;32.6,39.6" +
        "?sources=0;1;2;3&destinations=2;3;4;5&annotations=distance,duration&bearings=10,45;0,45;;;350,45;0,45" +
        "&radiuses=100;100;unlimited;unlimited;100;100",
    )
    expect(ag[1].url).not.toContain("radiuses")
  })

  test("eksik hücre null, hizmet yoksa 502", async () => {
    const w = await worker()
    sahteAg([
      [
        /table/,
        () =>
          Response.json({
            code: "Ok",
            distances: [
              [1, null],
              [2, 3],
            ],
            durations: [
              [1, 2],
              [3, 4],
            ],
          }),
      ],
    ])
    expect((await istek(w, ortam(), "/api/sapma", { govde: { l: [nokta] } })).j).toEqual({ ok: true, l: [null] })
    sahteAg([])
    expect((await istek(w, ortam(), "/api/sapma", { govde: { l: [nokta] } })).j).toEqual({
      ok: false,
      hata: "yol hizmeti",
    })
  })
})

const yer = (ad, [lon, lat], ek = {}) => ({
  properties: { name: ad, countrycode: "TR", ...ek },
  geometry: { coordinates: [lon, lat] },
})

describe("yer arama", () => {
  test("sorgu doğrulaması", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), "/api/yer?q=a")).j).toEqual({ ok: false, hata: "sorgu" })
    sahteAg([])
    expect((await istek(w, ortam(), "/api/yer?q=kızılay")).j).toEqual({ ok: false, hata: "yer hizmeti" })
  })

  test("sonuçları biçimler, yinelenenleri ve yurt dışını atar", async () => {
    const w = await worker()
    const ag = sahteAg([
      [
        /photon/,
        () =>
          Response.json({
            features: [
              yer("Kızılay", [32.854, 39.92], {
                osm_value: "suburb",
                city: "Ankara",
                district: "Çankaya",
                state: "Ankara",
              }),
              yer("Kızılay", [32.855, 39.921], { osm_value: "suburb" }),
              yer("Atatürk Blv", [32.86, 39.93], { type: "street", city: "Ankara" }),
              yer("Atatürk Blv", [32.87, 39.94], { type: "street" }),
              yer("Yurt dışı", [32.8, 39.9], { countrycode: "DE" }),
              yer("", [32.8, 39.9], { street: "Gazi Cd", housenumber: "5", type: "house" }),
              yer("Uzak", [10, 10]),
            ],
          }),
      ],
    ])
    const r = await istek(w, ortam(), "/api/yer?q=%20%20k%C4%B1z%C4%B1lay%20%20&lat=39.93&lon=32.86")
    expect(r.j).toEqual({
      ok: true,
      l: [
        { ad: "Kızılay", alt: "Çankaya, Ankara", tur: "Mahalle", lat: 39.92, lon: 32.854 },
        { ad: "Atatürk Blv", alt: "Ankara", tur: "Yol", lat: 39.93, lon: 32.86 },
        { ad: "Gazi Cd No:5", alt: "", tur: "Adres", lat: 39.9, lon: 32.8 },
      ],
    })
    expect(r.baslik.get("cache-control")).toBe("public, max-age=86400")
    expect(ag.map(x => x.url)).toEqual([
      "https://photon.komoot.io/api/?q=k%C4%B1z%C4%B1lay&lang=default&limit=12&bbox=25.5,35.5,45,42.5&lat=39.9&lon=32.9&location_bias_scale=0.3",
    ])
  })

  test("tür sözcüğünde OSM türüyle de arar, yakın olanı öne alır", async () => {
    const w = await worker()
    const ag = sahteAg([
      [
        /osm_tag.*bbox=32\.1/,
        () => Response.json({ features: [yer("AŞTİ", [32.81, 39.92]), yer("Polatlı Otogarı", [32.15, 39.58])] }),
      ],
      [/osm_tag/, () => Response.json({ features: [yer("Kırıkkale Otogarı", [33.5, 39.85])] })],
      [/photon/, () => new Response("", { status: 500 })],
    ])
    const r = await istek(w, ortam(), "/api/yer?q=otogar&lat=39.9&lon=32.9")
    expect(r.j.l.map(x => x.ad)).toEqual(["AŞTİ", "Kırıkkale Otogarı", "Polatlı Otogarı"])
    expect(r.j.l[0].tur).toBe("Yer")
    expect(r.baslik.get("cache-control")).toBe("public, max-age=300")
    expect(ag.filter(x => !x.url.includes("osm_tag"))).toHaveLength(2)
    expect(ag.filter(x => x.url.includes("q=terminal"))).toHaveLength(1)
  })

  test("başka sözcük varsa yalnızca Türkiye geneli tür araması", async () => {
    const w = await worker()
    const ag = sahteAg([[/photon/, () => Response.json({ features: [] })]])
    expect((await istek(w, ortam(), "/api/yer?q=bursa%20otogar&lat=39.9&lon=32.9")).j).toEqual({ ok: true, l: [] })
    expect(ag.map(x => x.url.includes("osm_tag=amenity:bus_station"))).toEqual([false, true])
  })
})

const rotaIste = (w, env, ip, b = "41.0,29.0") =>
  istek(w, env, `/api/rota?a=39.9,32.8&b=${b}`, { baslik: { "cf-connecting-ip": ip } })
const osrmSahte = () => sahteAg([[/route\/v1/, () => Response.json({ code: "Ok", routes: [osrmYolu(3)] })]])

describe("OSRM istek sınırı", () => {
  test("kişi sınırı aşılınca 429 ve OSRM'e istek gitmez; başka IP etkilenmez", async () => {
    const w = await worker()
    const ag = osrmSahte()
    const env = ortam({ OSRM_KISI: sinirlayici(1), OSRM_GENEL: sinirlayici(100) })
    expect((await rotaIste(w, env, "1.1.1.1")).durum).toBe(200)
    const r = await rotaIste(w, env, "1.1.1.1")
    expect(r).toMatchObject({ durum: 429, j: { ok: false, hata: "Çok fazla istek, bir dakika sonra tekrar dene." } })
    expect(r.baslik.get("retry-after")).toBe("60")
    expect((await rotaIste(w, env, "2.2.2.2")).durum).toBe(200)
    expect(ag).toHaveLength(2)
  })

  test("site sınırı ve sapma ucu", async () => {
    const w = await worker()
    osrmSahte()
    const env = ortam({ OSRM_KISI: sinirlayici(100), OSRM_GENEL: sinirlayici(0) })
    expect((await rotaIste(w, env, "1.1.1.1")).durum).toBe(429)
    const govde = { l: [[39.9, 32.8, 39.8, 32.7, 10, 40, 32.9, 10]] }
    expect((await istek(w, env, "/api/sapma", { govde })).durum).toBe(429)
  })

  test("önbellekteki yanıt sınıra takılmaz; sınırlayıcı hata verirse istek geçer", async () => {
    const w = await worker()
    sahteOnbellek()
    osrmSahte()
    const env = ortam({ OSRM_KISI: sinirlayici(1) })
    const b = baglam()
    const u = "https://wattkac.com/api/rota?a=39.9,32.8&b=41.0,29.0"
    await w.fetch(new Request(u), env, b)
    await b.bitir()
    expect((await w.fetch(new Request(u), env, baglam())).status).toBe(200)
    const bozuk = { limit: () => Promise.reject(new Error("x")) }
    expect((await rotaIste(w, ortam({ OSRM_KISI: bozuk }), "1.1.1.1", "40.0,30.0")).durum).toBe(200)
  })
})
