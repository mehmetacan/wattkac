import { describe, expect, test } from "vitest"
import { agDesenleri, markaBul } from "./eslestirme"
import { ALL } from "./kural"
import type { Kamp } from "./tipler"

const kamp = (st: string[]): Kamp => ({ kid: "k", kurum: "K", tip: "banka", st })
const desenler = agDesenleri(["Eşarj", "WAT Mobilite", "KES"], [kamp([ALL, "Trugo", "Rotawatt uygulaması"])])

describe("markaBul", () => {
  test("marka, işletmeci ve ağ alanlarında bilinen ağı bulur", () => {
    expect(markaBul(desenler, { operator: "Enerjisa Üretim" })).toEqual({ name: "Eşarj", known: true })
    expect(markaBul(desenler, { brand: "TRUGO" })).toEqual({ name: "Trugo", known: true })
  })

  test("kısa adlar sözcük sınırıyla eşleşir", () => {
    expect(markaBul(desenler, { brand: "WAT" }).name).toBe("WAT Mobilite")
    expect(markaBul(desenler, { brand: "Watson Enerji" }).known).toBe(false)
    expect(markaBul(desenler, { brand: "KES" }).name).toBe("KES")
    expect(markaBul(desenler, { brand: "Kestane AVM" }).known).toBe(false)
  })

  test("alanlarda yoksa istasyon adına bakar", () => {
    expect(markaBul(desenler, { brand: "Bilinmez", name: "ZES Kadıköy" })).toEqual({ name: "ZES", known: true })
  })

  test("Sharz.net istasyonları Ovolt sayılır", () => {
    expect(markaBul(desenler, { operator: "Sharz.net" }).name).toBe("Ovolt")
  })

  test("bilinmeyen ağda markanın kendi yazımı (28 karaktere kadar) döner", () => {
    expect(markaBul(desenler, { brand: "  Çok Uzun Adlı Yerel Şarj İşletmesi A.Ş.  " })).toEqual({
      name: "Çok Uzun Adlı Yerel Şarj İşl",
      known: false,
    })
  })

  test("kampanyalardaki uygulama adları ağ sayılmaz", () => {
    expect(desenler.map(([ad]) => ad)).not.toContain("Rotawatt uygulaması")
  })
})
