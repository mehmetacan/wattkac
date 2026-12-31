// Araç görseli eşleştirme birim testleri: çizim dosyaları, özel modeller ve kasa tipi yedekleri.
import { describe, expect, test } from "vitest"
import katalog from "../../../site/araclar.json"
import { CIZIMLER, OZEL_ARACLAR, aracGorselYolu, kasaTipi } from "./aracGorsel"

const DOSYALAR = Object.keys(import.meta.glob("../../../site/arac-gorsel/*.webp")).map(y =>
  y.replace(/^.*\/|\.webp$/g, ""),
)
const GENEL = ["genel-suv", "genel-sedan", "genel-hatchback", "genel-ticari", "genel-spor", "genel-pikap"]

describe("aracGorsel", () => {
  test("çizim listesi klasördeki dosyalarla birebir aynıdır", () => {
    expect([...CIZIMLER].toSorted()).toEqual(DOSYALAR.toSorted())
  })

  test("her çizimin adı bir modele ya da kasa tipine bağlıdır", () => {
    const bilinen = new Set([...Object.values(OZEL_ARACLAR), ...GENEL])
    expect([...CIZIMLER].filter(x => !bilinen.has(x))).toEqual([])
  })

  test("çizimi olan model kendi dosyasına eşlenir (Türkçe harf ve büyük/küçük harf duyarsız)", () => {
    expect(aracGorselYolu({ marka: "Togg", model: "T10X" })).toBe("/arac-gorsel/togg-t10x.webp")
    expect(aracGorselYolu({ marka: "KGM", model: "Torres EVX" })).toBe("/arac-gorsel/kgm-torres-evx.webp")
    expect(aracGorselYolu({ marka: "Citroën", model: "ë-C3 Aircross" })).toBe("/arac-gorsel/citroen-e-c3-aircross.webp")
    expect(aracGorselYolu({ marka: "Hyundai", model: "IONIQ 3" })).toBe("/arac-gorsel/hyundai-ioniq-3.webp")
  })

  test("katalogdaki her model ve farklı kasa nesli kendi çizimine gider", () => {
    const modeller = new Map<string, string>()
    for (const arac of katalog.araclar) {
      const yol = aracGorselYolu(arac)
      let nesil = arac.surum?.includes("Juniper") ? "Juniper" : ""
      if (arac.model === "IONIQ 6" && arac.yil[0] >= 2026) nesil = "2026"
      const anahtar = [arac.marka, arac.model, nesil].join("|")
      if (!yol || yol.startsWith("/arac-gorsel/genel-")) throw new Error(anahtar)
      expect(modeller.get(anahtar) ?? yol).toBe(yol)
      modeller.set(anahtar, yol)
    }
    expect(new Set(modeller.values()).size).toBe(modeller.size)
  })

  test("önceden yedek kullanan araçlar kendi çizimlerini gösterir", () => {
    expect(aracGorselYolu({ marka: "Volvo", model: "EX30" })).toBe("/arac-gorsel/volvo-ex30.webp")
    expect(aracGorselYolu({ marka: "Tesla", model: "Model 3" })).toBe("/arac-gorsel/tesla-model-3.webp")
    expect(aracGorselYolu({ marka: "Ford", model: "E-Transit" })).toBe("/arac-gorsel/ford-e-transit.webp")
  })

  test("çizimi olmayan model kasa tipine düşer; o da hazır değilse dosya istenmez", () => {
    for (const [marka, model, kasa] of [
      ["Örnek", "SUV", "genel-suv"],
      ["Örnek", "Sedan", "genel-sedan"],
      ["Örnek", "Van", "genel-ticari"],
    ])
      expect(aracGorselYolu({ marka, model })).toBe(CIZIMLER.has(kasa) ? `/arac-gorsel/${kasa}.webp` : null)
  })
})

describe("araç nesilleri", () => {
  test("Model Y Juniper ayrı çizilir, Legacy ve nesli belirsiz sürümler korunur", () => {
    const tesla = { marka: "Tesla", model: "Model Y" }
    const yeni = "/arac-gorsel/tesla-model-y-juniper.webp"
    const eski = "/arac-gorsel/tesla-model-y.webp"
    expect(aracGorselYolu({ ...tesla, surum: "Standart Menzil (Juniper)" })).toBe(yeni)
    expect(aracGorselYolu({ ...tesla, surum: "JUNIPER" })).toBe(yeni)
    expect(aracGorselYolu({ ...tesla, surum: "Standart Menzil (2024, Legacy)" })).toBe(eski)
    expect(aracGorselYolu({ ...tesla, surum: "Long Range AWD" })).toBe(eski)
    expect(aracGorselYolu(tesla)).toBe(eski)
  })

  test("IONIQ 6 makyajlı kasa yalnızca 63 ve 84 kWh sürümlerinde gösterilir", () => {
    const model = { marka: "Hyundai", model: "IONIQ 6" }
    for (const kwh of [63, 84]) {
      expect(aracGorselYolu({ ...model, kwh })).toBe("/arac-gorsel/hyundai-ioniq-6-2026.webp")
    }
    for (const kwh of [50, 53, 72.6, 77.4, undefined]) {
      expect(aracGorselYolu({ ...model, kwh })).toBe("/arac-gorsel/hyundai-ioniq-6.webp")
    }
    expect(aracGorselYolu({ ...model, model: "IONIQ 5", kwh: 84 })).toBe("/arac-gorsel/hyundai-ioniq-5.webp")
  })

  test("IONIQ 3 ve 5 farklı dosyalar kullanır", () => {
    expect(aracGorselYolu({ marka: "Hyundai", model: "IONIQ 5" })).toBe("/arac-gorsel/hyundai-ioniq-5.webp")
    expect(aracGorselYolu({ marka: "Hyundai", model: "IONIQ 3" })).toBe("/arac-gorsel/hyundai-ioniq-3.webp")
  })
})

describe("kasaTipi", () => {
  test.each([
    ["genel-pikap", ["KGM Musso EV"]],
    ["genel-spor", ["Porsche 718 Cayman", "Ferrari 296 GTB", "MG Motor Cyberster"]],
    ["genel-ticari", ["Ford E-Transit", "Nissan Townstar EV", "Volkswagen ID. Buzz", "Mercedes-Benz eSprinter"]],
    [
      "genel-sedan",
      [
        "Porsche Taycan",
        "Lucid Air",
        "Volkswagen ID.7",
        "Tesla Model 3",
        "BYD Seal",
        "Lexus ES 350e",
        "DS N°8",
        "Togg T10F",
      ],
    ],
    [
      "genel-hatchback",
      ["Cupra Born", "Renault 5 E-Tech", "Peugeot e-208", "Citroën ë-C3", "Volkswagen ID.3", "Hyundai IONIQ 3"],
    ],
    [
      "genel-suv",
      ["Škoda Enyaq iV", "BYD Seal U", "Mercedes-Benz EQE SUV", "Mini Countryman", "Citroën ë-C3 Aircross"],
    ],
  ])("%s kasası", (kasa, adlar) => {
    for (const ad of adlar) {
      const [marka, ...model] = ad.split(" ")
      expect([ad, kasaTipi({ marka, model: model.join(" ") })]).toEqual([ad, kasa])
    }
  })
})
