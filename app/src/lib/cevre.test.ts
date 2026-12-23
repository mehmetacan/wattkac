import { describe, expect, it } from "vitest"
import { cevreUygun } from "./cevre"

const MARKET = 1
const STARBUCKS = 128
const KOFTECI = 256
const ist = (y: number, ...z: string[]) => ({ y, z: z.map((k): [string, number] => [k, 100]) })
const secim = (cevre: number, ...zincir: string[]) => ({ cevre, zincir: new Set(zincir) })

describe("yakındaki yer süzgeci", () => {
  it("seçim yoksa her istasyon uyar", () => {
    expect(cevreUygun({ y: 0, z: null }, secim(0))).toBe(true)
  })

  it("tesislerin hepsi aranır", () => {
    expect(cevreUygun(ist(MARKET), secim(MARKET | 8))).toBe(false)
    expect(cevreUygun(ist(MARKET | 8), secim(MARKET | 8))).toBe(true)
  })

  it("zincirlerden en az biri yeter; kısayollar ve öbürleri aynı bölümdür", () => {
    expect(cevreUygun(ist(4, "burgerking"), secim(0, "burgerking", "mado"))).toBe(true)
    expect(cevreUygun(ist(4, "kfc"), secim(0, "burgerking", "mado"))).toBe(false)
    expect(cevreUygun(ist(STARBUCKS, "starbucks"), secim(STARBUCKS, "mado"))).toBe(true)
    expect(cevreUygun(ist(4, "mado"), secim(STARBUCKS, "mado"))).toBe(true)
    expect(cevreUygun(ist(STARBUCKS, "starbucks"), secim(STARBUCKS | KOFTECI))).toBe(true)
  })

  it("tesis ve zincir birlikte seçilirse ikisi de aranır", () => {
    expect(cevreUygun(ist(4, "mado"), secim(MARKET, "mado"))).toBe(false)
    expect(cevreUygun(ist(MARKET | 4, "mado"), secim(MARKET, "mado"))).toBe(true)
  })
})
