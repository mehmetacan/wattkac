import { afterEach, describe, expect, test, vi } from "vitest"
import { istek, ortam, sahteAg, sahteOnbellek, worker } from "./yardimci.mjs"

afterEach(() => vi.unstubAllGlobals())

const ANAHTAR = { EPDK_API_KEY: "k" }
const UUID = "0123abcd-0000-4000-8000-00000000000a"
const cihaz = (w, ag, c, env = ortam(ANAHTAR)) => istek(w, env, `/api/durum/${ag}?c=${c}`)

describe("anlık durum", () => {
  test("geçersiz kimlik ve yöntem reddedilir, bilinmeyen ağ 404", async () => {
    const w = await worker()
    expect((await cihaz(w, "bigstation", "")).durum).toBe(400)
    expect((await cihaz(w, "bigstation", "1,x")).durum).toBe(400)
    expect((await cihaz(w, "bigstation", Array.from({ length: 21 }, (_, i) => i).join(","))).durum).toBe(400)
    expect((await cihaz(w, "astor", "1")).durum).toBe(400)
    expect((await cihaz(w, "uydurma", "1")).durum).toBe(404)
    expect((await istek(w, ortam(), "/api/durum/acropol?c=1", { govde: {} })).durum).toBe(405)
  })

  test("BIG Station sayfalar, ilk kayıt kalır", async () => {
    const w = await worker()
    const sayfa0 = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, liveStatus: "gsmonline", status: "passive" }))
    sayfa0[0] = { id: 1, liveStatus: "wifionline", status: "active" }
    sayfa0[1] = { id: 2, liveStatus: "offline", status: "active" }
    const ag = sahteAg([
      [/offset=0&/, () => Response.json({ stations: sayfa0 })],
      [
        /offset=100&/,
        () =>
          Response.json({
            stations: [
              { id: 1, liveStatus: "gsmonline", status: "passive" },
              { id: 200, liveStatus: "gsmonline", status: "x" },
            ],
          }),
      ],
    ])
    const r = await cihaz(w, "bigstation", "1,2,3,200,999,1")
    expect(r.j).toEqual({
      ok: true,
      zaman: expect.any(String),
      cihazlar: { 1: "sarj", 2: "bilinmiyor", 3: "bos", 200: "bilinmiyor", 999: "bilinmiyor" },
    })
    expect(r.baslik.get("cache-control")).toBe("public, max-age=60")
    expect(ag).toHaveLength(2)
  })

  test("Acropol ve Solinved OCPP durumları", async () => {
    const w = await worker()
    sahteAg([
      [
        /awsapprunner/,
        () =>
          Response.json({
            data: [
              {
                unites: [
                  {
                    sockets: [
                      { id: 59, status: "Available" },
                      { id: 60, status: "Charging" },
                      { id: 61, status: "Faulted" },
                    ],
                  },
                ],
              },
            ],
          }),
      ],
      [
        /doldurapp/,
        () =>
          new Response(
            `<script>const chargePointsData = '${JSON.stringify([{ chargeUnits: [{ connectors: [{ id: 7, lastStatus: "SuspendedEV" }, { id: "x" }] }] }])}';</script>`,
          ),
      ],
    ])
    expect((await cihaz(w, "acropol", "59,60,61")).j.cihazlar).toEqual({ 59: "bos", 60: "sarj", 61: "bilinmiyor" })
    expect((await cihaz(w, "solinved", "7,8")).j.cihazlar).toEqual({ 7: "sarj", 8: "bilinmiyor" })
  })

  test("electroop OCPI metni lokasyonun ilk EVSE durumunu verir", async () => {
    const w = await worker()
    const metin =
      '[{"id":"L1","country_code":"TR","evses":[{"evse_id":"E1","status":"CHARGING"},{"evse_id":"E2","status":"AVAILABLE"}]},' +
      '{"id":"L2","country_code":"TR","evses":[{"evse_id":"E3","status":"OUTOFORDER"}]},{"id":"L3","country_code":"TR"}]'
    const ag = sahteAg([[/nevasarj\.mapcontent/, () => new Response(metin)]])
    expect((await cihaz(w, "neva", "L1,L2,L3")).j.cihazlar).toEqual({ L1: "sarj", L2: "bilinmiyor", L3: "bilinmiyor" })
    expect(ag[0].url).toBe("https://nevasarj.mapcontentpartners.service.electroop.io/2.2/locations")
  })

  test("Ovolt soket oranları", async () => {
    const w = await worker()
    const ag = sahteAg([
      [
        /ovolt/,
        () =>
          Response.json({
            result: {
              stations: [
                { id: 1, ac: { text: "1/2" }, dc: { text: "0/1" } },
                { id: 2, ac: { text: "3/2" }, dc: { text: "0/0" } },
              ],
            },
          }),
      ],
    ])
    expect((await cihaz(w, "ovolt", "1,2")).j.cihazlar).toEqual({ 1: { bos: 1, dolu: 2, toplam: 3 }, 2: "bilinmiyor" })
    expect(ag[0].init).toMatchObject({ method: "POST", body: "[]" })
  })

  test("EPSIS sayıları ve bayatlık", async () => {
    const w = await worker()
    const ozellik = [
      { properties: { id: 183, aa: 1, ad: 1, ta: 2, td: 2, bb: 1 } },
      { properties: { id: 97, aa: 1, ad: 0, ta: 1, td: 0, bb: 0, st: "m" } },
      { properties: { id: 98, aa: 3, ad: 0, ta: 1, td: 0, bb: 0 } },
    ]
    let meta = { stale: false, updated_at: new Date().toISOString() }
    sahteAg([[/epsis/, () => Response.json({ data: { features: ozellik }, meta })]])
    const r = await cihaz(w, "epsis", "183,97,98")
    expect(r.j).toEqual({
      ok: true,
      zaman: expect.any(String),
      guncel: meta.updated_at,
      cihazlar: { 183: { bos: 2, dolu: 1, toplam: 4 }, 97: "bilinmiyor", 98: "bilinmiyor" },
    })

    const w2 = await worker()
    meta = { stale: true, updated_at: new Date().toISOString() }
    expect((await cihaz(w2, "epsis", "183")).j).toEqual({
      ok: true,
      zaman: expect.any(String),
      guncel: null,
      cihazlar: { 183: "bilinmiyor" },
    })
  })

  test("ASTOR ve EPDK toplu listesi anahtarla okunur", async () => {
    const w = await worker()
    const epdk = Array.from(
      { length: 1000 },
      (_, i) => `{"id":${1000000 + i},"lat":1,"available":${i % 2 === 0}}`,
    ).join(",")
    const ag = sahteAg([
      [
        /api\/astor\/stations/,
        () =>
          Response.json({
            stations: [
              {
                location_id: UUID,
                connectors: [
                  { state: "available" },
                  { state: "busy" },
                  { state: "broked" },
                  { maintenance: true, state: "available" },
                ],
              },
            ],
          }),
      ],
      [/api\/stations/, () => new Response(`[${epdk}]`)],
    ])
    expect((await cihaz(w, "astor", UUID)).j.cihazlar).toEqual({ [UUID]: { bos: 1, dolu: 1, ariza: 2, toplam: 4 } })
    expect((await cihaz(w, "epdkt", "1000000,1000001,999999")).j.cihazlar).toEqual({
      1000000: "bos",
      1000001: "sarj",
      999999: "bilinmiyor",
    })
    expect(ag.every(x => x.init.headers["X-API-Key"] === "k")).toBe(true)
    expect((await cihaz(w, "astor", UUID, ortam())).j).toEqual({ ok: false, neden: "durum anahtar yok" })
  })

  test("kaynak hatası kısa nedenle 503 döner", async () => {
    const w = await worker()
    sahteAg([
      [/awsapprunner/, () => new Response("x", { status: 403 })],
      [/epsis/, () => Response.json({ data: { features: [] } })],
      [/ovolt/, () => Response.json({ hata: "uzun bir kaynak iletisi" })],
    ])
    expect(await cihaz(w, "acropol", "1")).toMatchObject({ durum: 503, j: { ok: false, neden: "durum 403" } })
    expect((await cihaz(w, "epsis", "1")).j.neden).toBe("durum boş")
    expect((await cihaz(w, "ovolt", "1")).j.neden).toBe("durum biçim")
    expect((await cihaz(w, "bigstation", "1")).j.neden).toBe("diğer")
  })
})

describe("anlık durum önbelleği", () => {
  test("başarılı liste 60 sn, hata 30 sn tutulur", async () => {
    const w = await worker()
    const depo = sahteOnbellek()
    let hata = true
    const ag = sahteAg([
      [
        /awsapprunner/,
        () =>
          hata
            ? new Response("", { status: 500 })
            : Response.json({ data: [{ unites: [{ sockets: [{ id: 1, status: "Available" }] }] }] }),
      ],
    ])
    expect((await cihaz(w, "acropol", "1")).durum).toBe(503)
    hata = false
    expect((await cihaz(w, "acropol", "1")).durum).toBe(503)
    expect(ag).toHaveLength(1)
    const kayit = depo.get("https://wattkac.com/__durum/acropol")
    expect(kayit.headers.get("cache-control")).toBe("max-age=30")
    const eski = await kayit.json()
    depo.set(
      "https://wattkac.com/__durum/acropol",
      Response.json({ ...eski, zaman: new Date(Date.now() - 31e3).toISOString() }),
    )
    expect((await cihaz(w, "acropol", "1")).j.cihazlar).toEqual({ 1: "bos" })
    expect((await cihaz(w, "acropol", "1,2")).j.cihazlar).toEqual({ 1: "bos", 2: "bilinmiyor" })
    expect(ag).toHaveLength(2)
    expect(depo.get("https://wattkac.com/__durum/acropol").headers.get("cache-control")).toBe("max-age=60")
  })
})

describe("EPDK tek istasyon", () => {
  test("müsaitlik, bulunamayan ve hatalar", async () => {
    const w = await worker()
    const tek = (c, env = ortam(ANAHTAR)) => istek(w, env, `/api/durum/epdk?c=${c}`)
    expect((await tek("12")).durum).toBe(400)
    expect((await tek("1234567", ortam())).j).toEqual({ ok: false, neden: "anahtar yok" })
    sahteAg([
      [/1234567\/availability/, () => Response.json({ available: true })],
      [/7654321\/availability/, () => new Response("", { status: 404 })],
      [/1111111\/availability/, () => Response.json({ available: "evet" })],
      [/2222222\/availability/, () => new Response("", { status: 500 })],
    ])
    expect((await tek("1234567")).j.cihazlar).toEqual({ 1234567: "bos" })
    expect((await tek("7654321")).j.cihazlar).toEqual({ 7654321: "bilinmiyor" })
    expect((await tek("1111111")).j).toEqual({ ok: false, neden: "biçim" })
    expect((await tek("2222222")).j).toEqual({ ok: false, neden: "durum 500" })
    expect((await tek("3333333")).j).toEqual({ ok: false, neden: "erişilemedi" })
  })
})
