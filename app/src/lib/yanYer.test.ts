import { expect, test } from "vitest"
import { birikimliUzunluk, type Cizgi } from "./konum"
import { icindeki, yanYer, yani } from "./yanYer"

/** 39. enlemden kuzeye giden yol: doğu sağda kalır. */
const p: Cizgi = [
  [39, 32],
  [39.1, 32],
]
const kuzey = { p, kum: birikimliUzunluk(p) }
const guney = { p: p.toReversed(), kum: kuzey.kum }
const ist = (dLon: number, name = "") => ({ lat: 39.05, lon: 32 + dLon, name })
const POS = 5560

test("istasyonun yanı gidiş yönüne göredir; yola çok yakında yan söylenmez", () => {
  expect(yani(kuzey, ist(0.001), POS)).toBe("sağda")
  expect(yani(kuzey, ist(-0.001), POS)).toBe("solda")
  expect(yani(guney, ist(0.001), POS)).toBe("solda")
  expect(yani(kuzey, ist(0.0002), POS)).toBe("")
})

test.each([
  ["Shell Bozüyük Giriş", "Shell istasyonunda"],
  ["Bulvar 216 AVM", "AVM'de"],
  ["Güngören Kale Outlet Center", "AVM'de"],
  ["PO Büyükçekmece - Mimaroba", "Petrol Ofisi istasyonunda"],
  ["06-Malkara Dinlenme Tesisi Çanakkale Yönü", "dinlenme tesisinde"],
  ["Cengiz Petrol, Balışeyh", "akaryakıt istasyonunda"],
  ["EKABLKSRDC1", ""],
])("neyin içinde olduğu adından: %s", (name, yer) => expect(icindeki({ name })).toBe(yer))

test("okunan yazı", () => {
  expect(yanYer(kuzey, ist(0.001, "Shell Tuşba"), POS)).toBe("Sağda, Shell istasyonunda")
  expect(yanYer(kuzey, ist(-0.001, "Forum AVM"), POS)).toBe("Solda, karşı yönde olabilir, AVM'de")
  expect(yanYer(kuzey, ist(0, "X"), POS)).toBe("")
})
