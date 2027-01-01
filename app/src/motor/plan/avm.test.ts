import { expect, test } from "vitest"
import { avmKapali, avmTxt } from "./avm"

const ist = (name: string, opening_hours?: string) => ({ name, tesis: "", tags: { opening_hours } })
const an = (saat: string, gun = "2027-01-15") => Date.parse(`${gun}T${saat}:00+03:00`)
const gece = [an("23:30"), an("23:55")] as const

test("AVM'de olmayan istasyon saate bakılmadan kullanılır", () => {
  expect(avmKapali(ist("Yol Petrol", "08:00-18:00"), ...gece)).toBe(false)
  expect(avmTxt(ist("Yol Petrol"), an("12:00"))).toBe("")
})

test("saati bilinmeyen AVM tahmini saatlerinde açıktır", () => {
  const s = ist("Forum AVM")
  expect(avmKapali(s, an("10:00"), an("22:00"))).toBe(false)
  expect(avmKapali(s, an("09:59"), an("10:30"))).toBe(true)
  expect(avmKapali(s, ...gece)).toBe(true)
  expect(avmTxt(s, an("12:00"))).toBe("AVM: 10:00–22:00 açık (tahmini)")
  expect(avmTxt(s, an("12:00", "2027-07-15"))).toBe("AVM: 10:00–23:00 açık (tahmini)")
})

test("istasyonun kendi açılış saati tahminin önüne geçer", () => {
  const acik = ist("Forum AVM", "24/7")
  expect(avmKapali(acik, an("23:50"), an("00:20", "2027-01-16"))).toBe(false)
  expect(avmTxt(acik, an("12:00"))).toBe("AVM: 7/24 açık")
  const sabah = ist("Forum AVM", "Mo-Su 08:00-21:30")
  expect(avmKapali(sabah, an("08:10"), an("08:40"))).toBe(false)
  expect(avmKapali(sabah, an("21:10"), an("21:40"))).toBe(true)
  expect(avmTxt(sabah, an("12:00"))).toBe("AVM: 08:00–21:30 açık")
})

test("gün gün değişen ya da bozuk saatte tahmin kullanılır", () => {
  for (const h of ["Mo-Fr 09:00-18:00", "22:00-02:00", "?"])
    expect(avmTxt(ist("Forum AVM", h), an("12:00"))).toContain("tahmini")
})
