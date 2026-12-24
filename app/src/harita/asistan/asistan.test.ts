import { describe, expect, test } from "vitest"
import type { Ayar } from "@/motor/plan/tipler"
import type { Arac } from "@/motor/veri"
import { menzilBul, planGucu, sarjBul } from "./menzil"

const ARAC: Arac = { id: "t", marka: "Test", model: "EV", surum: "", kwh: 60, wh: 160 }
const ay = (hz: number, tarih = "2026-05-15T12:00:00+03:00"): Ayar => ({
  s0: 80,
  sv: 15,
  si: 15,
  sx: 30,
  sa: 65,
  sm: 85,
  es: true,
  guc: 100,
  sap: 1,
  hz,
  tk: null,
  t0: new Date(tarih).getTime(),
  ag: false,
})

const sarjla = (sarj: number, a: Ayar) => menzilBul({ sarj, menzilKm: null }, ARAC, a).km ?? 0

describe("asistanın menzil hesabı", () => {
  test("şarj yüzdesi, WLTP menzilinden belirgin biçimde kısa bir yola çevrilir", () => {
    const wltp = (60 * 0.1) / 0.16
    expect(sarjla(10, ay(110))).toBeGreaterThan(10)
    expect(sarjla(10, ay(110))).toBeLessThan(wltp * 0.8)
  })

  test("hız ve soğuk hava menzili kısaltır; şarjla orantılıdır", () => {
    expect(sarjla(50, ay(130))).toBeLessThan(sarjla(50, ay(100)))
    expect(sarjla(50, ay(110, "2026-01-15T12:00:00+03:00"))).toBeLessThan(sarjla(50, ay(110)))
    expect(sarjla(80, ay(110))).toBeGreaterThan(1.9 * sarjla(40, ay(110)))
    expect(sarjla(0, ay(110))).toBe(1)
  })

  test("söylenen kilometre yüzdeden önce gelir ve payı düşülür", () => {
    expect(menzilBul({ sarj: 90, menzilKm: 50 }, ARAC, ay(110)).km).toBe(45)
  })

  test("araç bilinmiyorsa kilometre uydurulmaz, sorulur", () => {
    const m = menzilBul({ sarj: 10, menzilKm: null }, null, ay(110))
    expect(m.km).toBeNull()
    expect(m.not).toContain("kaç km gidebileceğini söyle")
    expect(menzilBul({ sarj: null, menzilKm: null }, ARAC, ay(110)).km).toBeNull()
  })

  test("rotanın başlangıç şarjı: yüzde, kilometre, kayıtlı tercih sırasıyla", () => {
    expect(sarjBul({ sarj: 12, menzilKm: 300 }, ARAC, ay(110))).toBe(12)
    expect(sarjBul({ sarj: null, menzilKm: 5000 }, ARAC, ay(110))).toBe(100)
    expect(sarjBul({ sarj: null, menzilKm: 100 }, ARAC, ay(110))).toBeLessThan(60)
    expect(sarjBul({ sarj: null, menzilKm: 100 }, null, ay(110))).toBe(80)
    expect(sarjBul({ sarj: null, menzilKm: null }, ARAC, ay(110))).toBe(80)
  })
})

const g = (akim: string[] | null, enAz: number | null = null, enCok: number | null = null) =>
  planGucu({ akim, guc: enAz === null && enCok === null ? null : { enAz, enCok, dahil: true } }, ay(110))
test("planın en düşük gücü yalnızca söylenen koşul gerektirirse iner", () => {
  expect(g(["dc"], 50)).toBe(50)
  expect(g(["dc"], null, 120)).toBe(50)
  expect(g(["dc"], null, 50)).toBe(0)
  expect(g(["dc", "hpc"])).toBeUndefined()
  expect(g(["hpc"], 150)).toBeUndefined()
  expect(g(["dc", "hpc"], 100, 200)).toBeUndefined()
})
