// Araç görseli eşleştirme birim testleri: özel modeller ve kasa tipi yedekleri.
import { describe, expect, test } from "vitest"
import { OZEL_ARACLAR, aracGorselYolu, kasaTipi } from "./aracGorsel"

describe("aracGorsel", () => {
  test("popüler özel modeller kendi özel webp yoluna eşlenir (Türkçe harf ve büyük/küçük harf duyarsız)", () => {
    expect(aracGorselYolu({ marka: "Togg", model: "T10X" })).toBe("/arac-gorsel/togg-t10x.webp")
    expect(aracGorselYolu({ marka: "Togg", model: "T10F" })).toBe("/arac-gorsel/togg-t10f.webp")
    expect(aracGorselYolu({ marka: "KGM", model: "Torres EVX" })).toBe("/arac-gorsel/kgm-torres-evx.webp")
    expect(aracGorselYolu({ marka: "Citroën", model: "ë-C3 Aircross" })).toBe("/arac-gorsel/citroen-e-c3-aircross.webp")
    expect(aracGorselYolu({ marka: "Hyundai", model: "IONIQ 3" })).toBe("/arac-gorsel/hyundai-ioniq-3.webp")
    expect(aracGorselYolu({ marka: "Opel", model: "Frontera Elektrik" })).toBe("/arac-gorsel/opel-frontera.webp")
    expect(aracGorselYolu({ marka: "Peugeot", model: "e-3008" })).toBe("/arac-gorsel/peugeot-e-3008.webp")
    expect(aracGorselYolu({ marka: "Fiat", model: "Grande Panda" })).toBe("/arac-gorsel/fiat-grande-panda.webp")
    expect(aracGorselYolu({ marka: "Mini", model: "Countryman" })).toBe("/arac-gorsel/mini-countryman.webp")
    expect(Object.keys(OZEL_ARACLAR).length).toBeGreaterThanOrEqual(40)
  })

  test("özel çizimi olmayan modeller kasa tipine göre doğru genel çizime düşer", () => {
    expect(kasaTipi({ marka: "Ford", model: "E-Transit" })).toBe("genel-ticari")
    expect(kasaTipi({ marka: "Porsche", model: "Taycan" })).toBe("genel-sedan")
    expect(kasaTipi({ marka: "Cupra", model: "Born" })).toBe("genel-hatchback")
    expect(kasaTipi({ marka: "Skoda", model: "Enyaq" })).toBe("genel-suv")
    expect(aracGorselYolu({ marka: "Skoda", model: "Enyaq" })).toBe("/arac-gorsel/genel-suv.webp")
  })
})
