import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { bugun, istek, ortam, sahteAg, sinirlayici, worker } from "./yardimci.mjs"

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const ADRES = "https://generativelanguage.googleapis.com/"
const YOL = "/api/asistan"
const TAM = {
  tur: "rota",
  baslangic: null,
  varis: "Ankara",
  sarj: 10,
  varis_sarj: null,
  menzil_km: null,
  bir_durakta: ["kofteciyusuf"],
  her_durakta: ["restoran"],
  tercih: "yok",
  yapilamayan: [],
}
const yanit = o =>
  Response.json({
    status: "completed",
    steps: [
      { type: "thought" },
      { type: "model_output", content: [{ type: "text", text: typeof o === "string" ? o : JSON.stringify(o) }] },
    ],
  })
const env = (ek = {}) => ortam({ GEMINI_ANAHTAR: "deneme", ...ek })
const sor = async (e, o) => {
  const ag = sahteAg([[ADRES, () => (o instanceof Response ? o : yanit(o))]])
  return { r: await istek(await worker(), e, YOL, { govde: { metin: "Ankara'ya gidiyorum" } }), ag }
}

describe("asistan", () => {
  test("anahtar yoksa kapalıdır ve dış hizmete gidilmez", async () => {
    const ag = sahteAg([])
    const w = await worker()
    expect((await istek(w, ortam(), YOL)).j).toEqual({ ok: true, acik: false })
    expect((await istek(w, ortam(), YOL, { govde: { metin: "Ankara'ya git" } })).durum).toBe(503)
    expect((await istek(w, env(), YOL)).j).toEqual({ ok: true, acik: true })
    expect(ag).toEqual([])
  })

  test("cümle alanlara ayrılır; anahtar başlıkta gider, kayıt kapalıdır", async () => {
    const { r, ag } = await sor(env(), TAM)
    expect(r.j).toEqual({
      ok: true,
      istek: {
        tur: "rota",
        baslangic: null,
        varis: "Ankara",
        sarj: 10,
        varisSarj: null,
        menzilKm: null,
        birDurakta: ["kofteciyusuf"],
        herDurakta: ["restoran"],
        tercih: null,
        yapilamayan: [],
      },
    })
    expect(ag[0].url).not.toContain("deneme")
    expect(ag[0].init.headers["x-goog-api-key"]).toBe("deneme")
    expect(JSON.parse(ag[0].init.body)).toMatchObject({ store: false, input: "Ankara'ya gidiyorum" })
  })

  test("beklenmeyen değerler atılır", async () => {
    const { r } = await sor(env(), {
      tur: "sil",
      varis: 5,
      sarj: 300,
      menzil_km: -4,
      bir_durakta: ["restoran", "uzay"],
      her_durakta: ["restoran"],
      tercih: "x",
      yapilamayan: "yok",
      fazla: "<script>",
    })
    expect(r.j.istek).toEqual({
      tur: "belirsiz",
      baslangic: null,
      varis: null,
      sarj: null,
      varisSarj: null,
      menzilKm: null,
      birDurakta: [],
      herDurakta: ["restoran"],
      tercih: null,
      yapilamayan: [],
    })
  })

  test("kısa metin, bozuk yanıt ve hizmet hatası", async () => {
    const w = await worker()
    expect((await istek(w, env(), YOL, { govde: { metin: " a " } })).durum).toBe(400)
    expect((await istek(w, env(), YOL, { govde: "{" })).durum).toBe(400)
    expect((await istek(w, env(), YOL, { yontem: "PUT", govde: {} })).durum).toBe(405)
    expect((await sor(env(), "metin")).r.durum).toBe(502)
    expect((await sor(env(), new Response("", { status: 500 }))).r.j).toEqual({ ok: false, hata: "hizmet" })
  })

  test("kişinin dakikalık ve sitenin günlük sınırı", async () => {
    const e = env({ ASISTAN_KISI: sinirlayici(1) })
    expect((await sor(e, TAM)).r.durum).toBe(200)
    expect((await sor(e, TAM)).r.j).toEqual({ ok: false, hata: "sinir" })
    const g = env()
    await g.DB.prepare("INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, 'asistan', '', 1000)")
      .bind(bugun())
      .run()
    const { r, ag } = await sor(g, TAM)
    expect(r.j).toEqual({ ok: false, hata: "gunluk" })
    expect(ag).toEqual([])
  })
})
