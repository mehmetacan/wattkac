import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { bugun, istek, ortam, sinirlayici, worker } from "./yardimci.mjs"

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}))
afterEach(() => {
  vi.restoreAllMocks()
})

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
/** Workers AI'nin sahtesi: her çağrıda sıradaki yanıt (metin, nesne ya da fırlatılacak hata). */
function ai(...yanitlar) {
  const cagri = []
  return {
    cagri,
    run: async (model, girdi) => {
      cagri.push({ model, girdi })
      const y = yanitlar[cagri.length - 1]
      if (y instanceof Error) throw y
      return { choices: [{ message: { content: typeof y === "string" ? y : JSON.stringify(y) } }] }
    },
  }
}
const sor = async (AI, ek = {}) =>
  istek(await worker(), ortam({ AI, ...ek }), YOL, { govde: { metin: "Ankara'ya gidiyorum" } })

describe("asistan", () => {
  test("bağlantı yoksa kapalıdır", async () => {
    const w = await worker()
    expect((await istek(w, ortam(), YOL)).j).toEqual({ ok: true, acik: false })
    expect((await istek(w, ortam(), YOL, { govde: { metin: "Ankara'ya git" } })).durum).toBe(503)
    expect((await istek(w, ortam({ AI: ai() }), YOL)).j).toEqual({ ok: true, acik: true })
  })

  test("cümle alanlara ayrılır; modele yalnızca cümle gider", async () => {
    const a = ai("```json\n" + JSON.stringify(TAM) + "\n```")
    expect((await sor(a)).j).toEqual({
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
    expect(a.cagri).toHaveLength(1)
    expect(a.cagri[0].girdi.messages[1]).toEqual({ role: "user", content: "Ankara'ya gidiyorum" })
  })

  test("ilk model yanıt vermezse yedeği denenir; günlük hak bittiyse denenmez", async () => {
    const a = ai(new Error("3040: Capacity temporarily exceeded"), TAM)
    expect((await sor(a)).j.istek.varis).toBe("Ankara")
    expect(new Set(a.cagri.map(c => c.model)).size).toBe(2)
    const d = ai(new Error("3036: you have used up your daily free allocation of 10,000 neurons"), TAM)
    expect((await sor(d)).j).toEqual({ ok: false, hata: "gunluk" })
    expect(d.cagri).toHaveLength(1)
  })

  test("beklenmeyen değerler atılır", async () => {
    const r = await sor(
      ai({
        tur: "sil",
        varis: 5,
        sarj: 300,
        menzil_km: -4,
        bir_durakta: ["restoran", "uzay"],
        her_durakta: ["restoran"],
        tercih: "x",
        yapilamayan: "yok",
        fazla: "<script>",
      }),
    )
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
    const e = ortam({ AI: ai() })
    expect((await istek(w, e, YOL, { govde: { metin: " a " } })).durum).toBe(400)
    expect((await istek(w, e, YOL, { govde: "{" })).durum).toBe(400)
    expect((await istek(w, e, YOL, { yontem: "PUT", govde: {} })).durum).toBe(405)
    expect((await sor(ai("metin", "{bozuk}"))).durum).toBe(502)
    expect((await sor(ai(new Error("x"), new Error("y")))).j).toEqual({ ok: false, hata: "hizmet" })
  })

  test("kişinin dakikalık ve sitenin günlük sınırı", async () => {
    const ek = { ASISTAN_KISI: sinirlayici(1) }
    expect((await sor(ai(TAM), ek)).durum).toBe(200)
    expect((await sor(ai(TAM), ek)).j).toEqual({ ok: false, hata: "sinir" })
    const { DB } = ortam()
    await DB.prepare("INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, 'asistan', '', 1000)").bind(bugun()).run()
    const a = ai(TAM)
    expect((await sor(a, { DB })).j).toEqual({ ok: false, hata: "gunluk" })
    expect(a.cagri).toEqual([])
  })
})
