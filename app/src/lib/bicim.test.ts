import { expect, test } from "vitest"
import { trZaman, trZamandan } from "@/rota/ayar"
import { saat } from "./bicim"
import { trGunBasi } from "./trSaat"

const an = (x: string) => Date.parse(`${x}:00+03:00`)

test("saat cihazın saat diliminden bağımsız, Türkiye saatiyle yazılır", () => {
  const t0 = an("2026-12-31T23:30")
  expect(saat(t0, t0)).toBe("23:30")
  expect(saat(an("2027-01-01T00:16"), t0)).toBe("yarın 00:16")
  expect(saat(an("2027-01-02T09:05"), t0)).toBe("2 Oca 09:05")
  // Dünya saatinde gün değişse de Türkiye'de aynı gündür
  expect(saat(an("2027-01-01T04:00"), an("2027-01-01T01:00"))).toBe("04:00")
})

test("çıkış alanı Türkiye saatini gösterir ve aynı ana geri okunur", () => {
  const t = an("2027-01-01T00:16")
  expect(trZaman(t)).toBe("2027-01-01T00:16")
  expect(trZamandan("2027-01-01T00:16")).toBe(t)
  expect(trZamandan("")).toBeNaN()
  expect(trGunBasi(t)).toBe(an("2027-01-01T00:00"))
})
