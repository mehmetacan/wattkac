import { describe, expect, test } from "vitest"
import type { Kamp } from "@/motor/kampanya"
import { maliyetYaz } from "./maliyet"

const kamp = (big: string, det: string, ek: Partial<Kamp> = {}): Kamp => ({
  tip: "banka",
  kid: "ornek",
  kurum: "Örnek Bank",
  big,
  det,
  st: [],
  ...ek,
})
const yaz = (tutar: number, c: Kamp | null, liste = tutar) => maliyetYaz(tutar, liste, c).join(" ")

describe("asistanın maliyet hesabı", () => {
  test("kampanyasız: yalnızca kasadaki tutar; ağ indirimi varsa liste fiyatı da", () => {
    expect(yaz(400, null)).toBe("Yaklaşık 400 TL.")
    expect(yaz(400, null, 500)).toBe("Kasada yaklaşık 400 TL (ağ indirimsiz 500 TL).")
  })

  test("doğrudan indirim koşullu yazılır", () => {
    expect(yaz(500, kamp("%20 indirim", "Seçili ağlarda"))).toContain("indirim uygulanırsa 400 TL")
  })

  test("bonus ve iade nakit indirim gibi gösterilmez", () => {
    for (const big of ["%20 Jest Lira", "%20 nakit iade"]) {
      const t = yaz(500, kamp(big, "Her ödemede", { join: "Uygulamadan katıl" }))
      expect(t).toContain("100 TL sonradan geri gelir; kasada ödenen değişmez, tahmini etkin maliyet 400 TL")
      expect(t).toContain("Uygulamadan katıl")
      expect(t).toContain("Katıldığın ve kalan sınırın bilinmiyor")
    }
  })

  test("en az tutar ve üst sınır", () => {
    const c = kamp("75 TL bonus", "Tek seferde 350 TL+ şarjda · toplam 750 TL")
    expect(yaz(300, c)).toContain("en az 350 TL harcama gerekir")
    expect(yaz(900, c)).toContain("75 TL sonradan")
    expect(yaz(5000, kamp("%20 indirim", "ayda en fazla 300 TL"))).toContain("uygulanırsa 4.700 TL")
  })

  test("aralık ve işlem başına sınır: İş Bankası", () => {
    const c = kamp(
      "%20 MaxiPuan",
      "TROY logolu kartla 400 TL–3.000 TL altı her şarjda · işlem başına 100 TL, toplam 500 TL",
    )
    expect(yaz(660, c)).toContain("100 TL sonradan geri gelir; kasada ödenen değişmez, tahmini etkin maliyet 560 TL")
    expect(yaz(450, c)).toContain("90 TL sonradan")
    expect(yaz(165, c)).toContain("en az 400 TL harcama gerekir, bu tutarda kazanılmaz")
    expect(yaz(3000, c)).toContain("3.000 TL altındaki harcamada geçerli, bu tutarda kazanılmaz")
    expect(yaz(200, kamp("%20 indirim", "250 TL ve üzeri şarjlarda"))).toContain("en az 250 TL harcama gerekir")
  })

  test("birden çok harcamaya bölünen ödülün yalnızca bir payı sayılır", () => {
    expect(yaz(400, kamp("400 TL puan", "Farklı günlerde 400 TL+ şarj: 100 + 100 + 100 + 100 TL"))).toContain(
      "100 TL sonradan",
    )
  })

  test("tutara çevrilemeyen kampanyada kazanç uydurulmaz", () => {
    expect(yaz(500, kamp("500 mil", "Her şarjda"))).toBe("Yaklaşık 500 TL.")
  })
})
