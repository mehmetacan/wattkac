// Rota planlama ve enerji optimizasyonu matris testleri: farklı mesafeler, batarya kapasiteleri, başlangıç/varış şarjları.
import { describe, expect, test } from "vitest"
import type { Arac } from "../veri"
import { coz } from "./coz"
import { enerji } from "./enerji"
import { testAday, testYol } from "./testYardimci"
import type { Aday, Ayar, Durum, Plan } from "./tipler"

const ARACLAR: Arac[] = [
  {
    id: "kucuk",
    marka: "Test",
    model: "Şehir",
    surum: "45",
    kwh: 45,
    wh: 150,
    dc: 100,
  },
  {
    id: "orta",
    marka: "Test",
    model: "Orta",
    surum: "64",
    kwh: 64,
    wh: 165,
    dc: 135,
  },
  {
    id: "togg",
    marka: "Togg",
    model: "T10X",
    surum: "V2 Uzun Menzil",
    kwh: 89.6,
    wh: 170,
    dc: 180,
  },
  {
    id: "buyuk",
    marka: "Test",
    model: "Uzun",
    surum: "100",
    kwh: 100,
    wh: 185,
    dc: 220,
  },
]

const BAZ_AYAR: Ayar = {
  s0: 80,
  sv: 15,
  si: 15,
  sx: 35,
  sa: 50,
  sm: 85,
  es: true,
  guc: 100,
  sap: 2,
  hz: 110,
  tk: null,
  t0: new Date("2026-05-15T12:00:00+03:00").getTime(),
  ag: false,
}

function duzenliAdaylar(km: number, aralik = 40): Aday[] {
  const out: Aday[] = []
  for (let p = 5; p < km - 5; p += aralik)
    out.push(testAday(`s-${p}`, p, { kw: p % 80 === 5 ? 180 : 120 }, p % 80 === 5 ? 13.5 : 11.5))
  return out
}

function planDenetle(pl: Plan | null, sv: number) {
  if (!pl) return
  expect(pl.varis).toBeGreaterThanOrEqual(sv - 0.01)
  for (const d of pl.dur) {
    expect(d.var).toBeGreaterThan(0)
    expect(d.cik).toBeGreaterThan(d.var)
    expect(d.cik).toBeLessThanOrEqual(100)
    expect(d.sarjDk).toBeGreaterThan(0)
    expect(d.kwh).toBeGreaterThan(0)
  }
}

function matrisDenetle(arac: Arac, km: number) {
  const y = testYol(km)
  const ad = duzenliAdaylar(km, km > 500 ? 60 : 25)
  for (const s0 of [5, 10, 20, 35, 50, 80, 100]) {
    for (const sv of [5, 15, 20, 30]) {
      const ay: Ayar = { ...BAZ_AYAR, s0, sv }
      const D: Durum = {
        a: arac,
        y,
        en: enerji(arac, y, ay),
        ad,
        ay,
        zorla: new Set(),
        haric: new Set(),
      }
      planDenetle(coz(D, "hizli"), sv)
      planDenetle(coz(D, "ucuz"), sv)
    }
  }
}

describe("rota planlama ve enerji matrisi", () => {
  test("aynı başlangıç ve varış (0 km) duraksız ve başlangıç şarjıyla biter", () => {
    const y = testYol(0)
    const D: Durum = {
      a: ARACLAR[2],
      y,
      en: enerji(ARACLAR[2], y, BAZ_AYAR),
      ad: [],
      ay: BAZ_AYAR,
      zorla: new Set(),
      haric: new Set(),
    }
    const pl = coz(D, "hizli")
    expect(pl?.dur).toHaveLength(0)
    expect(pl?.varis).toBeCloseTo(80, 1)
  })

  test("fiziksel olarak ulaşılamayan istasyon (s0=%5, ilk istasyon 80 km ötede) asla ulaşılabilir önerilmez", () => {
    const y = testYol(200)
    const ay: Ayar = { ...BAZ_AYAR, s0: 5 }
    const D: Durum = {
      a: ARACLAR[2],
      y,
      en: enerji(ARACLAR[2], y, ay),
      ad: [testAday("uzak", 80, { kw: 180 }, 12)],
      ay,
      zorla: new Set(),
      haric: new Set(),
    }
    expect(coz(D, "hizli")).toBeNull()
    expect(coz(D, "ucuz")).toBeNull()
  })

  test("başlangıç şarjı %5–%100 ve varış şarjı %5–%30 matrisinde hiçbir durak fiziksel sınırı ihlal etmez", () => {
    for (const arac of ARACLAR) for (const km of [15, 135, 532, 1461]) matrisDenetle(arac, km)
  })
})
