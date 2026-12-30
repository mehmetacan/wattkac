import { beforeEach, afterEach, describe, expect, test, vi } from "vitest"
import { istek, ortam, worker } from "./yardimci.mjs"

// Konuşmanın devamı önceki en çok beş cümleyle anlaşılır (30 Aralık 2026, kullanıcı bildirimi: "önceki yazılanı baz almıyor").
beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}))
afterEach(() => vi.restoreAllMocks())

const yzYok = { run: async () => ({}) }
const sor = async (metin, once, ek = {}, AI = yzYok) =>
  (await istek(await worker(), ortam({ AI }), "/api/asistan", { govde: { metin, s: 3, once, ...ek } })).j
const UYGUN = "bana uygun en ucuz DC istasyonu bul"
const DC = ["dc", "hpc"]

describe("konuşmanın devamı", () => {
  test.each([
    ["peki AC olsun", [UYGUN], { akim: ["ac"], sira: "kamp", tek: true }],
    ["peki 5 km içinde", [UYGUN], { akim: DC, yakinKm: 5, sira: "kamp", tek: true }],
    ["daha yakını yok mu", [UYGUN], { niyet: "SORT_STATIONS", akim: DC, sira: "yakin", tek: true }],
    ["Trugo olmasın", [UYGUN, "150 kW üstü olsun"], { akim: DC, agHaric: ["Trugo"], tek: true, guc: { enAz: 150 } }],
    [
      "peki 2 km içinde AC olsun",
      [UYGUN, "daha yakını yok mu"],
      { akim: ["ac"], yakinKm: 2, sira: "yakin", tek: true },
    ],
    ["peki ya Konya'da", ["yakınımdaki DC istasyonlar"], { niyet: "SEARCH_LOCATION", yer: "Konya", akim: DC }],
    ["peki ya İzmir'e", ["Ankara'ya rota planla · %80"], { niyet: "PLAN_ROUTE", varis: "İzmir", sarj: 80 }],
  ])("%s", async (metin, once, beklenen) => {
    const j = await sor(metin, once)
    expect(j.komut).toMatchObject(beklenen)
    expect(j.komut.yapilamayan).toEqual([])
    expect(j.soru).toBeUndefined()
  })

  test("yeni arama ve açık olmayan bağ öncekini taşımaz", async () => {
    expect((await sor("yakınımdaki istasyonlar", [UYGUN])).komut).toMatchObject({ akim: null, tek: false })
    expect((await sor("Konya'daki istasyonlar", [UYGUN])).komut).toMatchObject({ akim: null, yer: "Konya" })
    expect((await sor("AC olsun", [UYGUN, "filtreleri temizle"])).komut).toMatchObject({ tek: false, sira: null })
    expect((await sor("AC olsun", [])).komut).toMatchObject({ tek: false })
  })

  test("beş cümleden eskisi okunmaz", async () => {
    const ara = ["yardım", "yardım", "yardım", "yardım"]
    expect((await sor("AC olsun", [UYGUN, ...ara])).komut.tek).toBe(true)
    expect((await sor("AC olsun", [UYGUN, ...ara, "yardım"])).komut.tek).toBe(false)
  })

  test.each([
    ["ikinci seçeneği göster", 2, false],
    ["ikincisini göster", 2, false],
    ["ilkini aç", 1, false],
    ["diğerini göster", 0, false],
    ["diğer seçeneği göster", 0, false],
    ["öbürünü aç", 0, false],
    ["öneriyi göster", 0, false],
    ["diğerine git", 0, true],
  ])("seçenek: %s", async (metin, siraNo, git) => {
    const { komut } = await sor(metin, [UYGUN])
    expect(komut).toMatchObject({ niyet: "STATION_DETAILS", siraNo, git, secenek: true })
  })

  test("gönderme ve planda seçenek", async () => {
    expect((await sor("oraya git", [UYGUN])).komut).toMatchObject({ niyet: "STATION_DETAILS", git: true })
    expect((await sor("ikinci seçeneği ekle", [UYGUN], { plan: true })).komut).toMatchObject({
      secenek: true,
      siraNo: 2,
    })
    expect((await sor("ikinci durağı değiştir", [UYGUN], { plan: true })).komut.secenek).toBeUndefined()
    expect((await sor("öbür yoldan gidelim", [UYGUN], { plan: true })).komut).toMatchObject({ niyet: "PLAN_ROUTE" })
    expect((await sor("diğer güzergahı seç", [UYGUN], { plan: true })).komut).toMatchObject({ niyet: "PLAN_ROUTE" })
  })

  test("yapay zekâya en çok son beş cümle gider; bozuk alan yok sayılır", async () => {
    const run = vi.fn(async () => ({ response: { niyet: "HELP" } }))
    await sor("orası nasıl bir yer acaba kalabalık mı", ["a1", "b2", "c3", "d4", "e5", "f6", 7], {}, { run })
    const [, { messages }] = run.mock.calls[0]
    expect(messages[1].content).toContain("- f6")
    expect(messages[1].content).not.toContain("- b2")
    expect((await sor("AC olsun", "bozuk")).komut).toMatchObject({ akim: ["ac"] })
  })
})
