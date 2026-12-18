import { afterEach, describe, expect, test, vi } from "vitest"
import { priceFor, stationPrice, tarifeDizini } from "./fiyat"
import type { KIst, Tarife } from "./tipler"

const TARIFELER: Record<string, Tarife> = {
  "ASTOR Şarj": { ac: 8.99, dc: { min: 10.9, max: 12.5 }, adlar: ["Astor Enerji"] },
  Gece: {
    ac: 9,
    dc: {
      min: 13,
      saatli: [
        { bas: "22:00", bit: "05:00", v: 10.99 },
        { bas: "05:00", bit: "22:00", v: 13.99 },
      ],
    },
  },
  Liste: { dc: { min: 13, saatli: [{ bas: "00:00", bit: "23:59", v: 9 }], saatli_liste: "gece" } },
  YalnizAc: { ac: 7.5 },
}
const bul = tarifeDizini(TARIFELER)

const ist = (o: Partial<KIst> = {}): KIst => ({
  brand: "ASTOR Şarj",
  name: "",
  addr: "",
  hasAc: true,
  hasDc: true,
  pr: null,
  sk: [],
  tz: [],
  ts: null,
  camp: [],
  ...o,
})

/** Türkiye saatiyle verilen saatte sabitler. */
const saat = (s: string) => vi.useFakeTimers({ now: new Date(`2026-12-15T${s}:00+03:00`) })
afterEach(() => vi.useRealTimers())

describe("tarifeDizini", () => {
  test("ağı adıyla, farklı yazımıyla ve tarifedeki diğer adlarıyla bulur", () => {
    expect(bul("ASTOR Şarj")).toBe(TARIFELER["ASTOR Şarj"])
    expect(bul("astor sarj")).toBe(TARIFELER["ASTOR Şarj"])
    expect(bul("Astor Enerji")).toBe(TARIFELER["ASTOR Şarj"])
    expect(bul("Bilinmeyen")).toBeNull()
    expect(bul("")).toBeNull()
  })
})

describe("priceFor", () => {
  test("aralıklı fiyatta üst değer gösterilir", () => {
    expect(priceFor(bul, "ASTOR Şarj", "dc")).toEqual({ v: 12.5, max: 12.5, min: 10.9, kind: "dc", range: true })
  })

  test("akım türü verilmezse pahalı olan akım", () => {
    expect(priceFor(bul, "ASTOR Şarj", null)?.kind).toBe("dc")
    expect(priceFor(bul, "YalnizAc", null)?.v).toBe(7.5)
    expect(priceFor(bul, "YalnizAc", "dc")).toBeNull()
  })

  test("saatli tarifede şu anki aralık; gece yarısını aşan aralık da tutar", () => {
    saat("23:30")
    expect(priceFor(bul, "Gece", "dc")?.v).toBe(10.99)
    saat("03:00")
    expect(priceFor(bul, "Gece", "dc")?.v).toBe(10.99)
    saat("12:00")
    expect(priceFor(bul, "Gece", "dc")?.v).toBe(13.99)
  })

  test("listeye bağlı saatli tarife yalnızca listedeki istasyonda geçerlidir", () => {
    saat("12:00")
    expect(priceFor(bul, "Liste", "dc", ist())?.v).toBe(13)
    expect(priceFor(bul, "Liste", "dc", ist({ tz: ["gece"] }))?.v).toBe(9)
  })

  test("istasyona özel saatli fiyat ağın tarifesinin yerine geçer", () => {
    saat("23:00")
    const s = ist({ ts: { dc: [{ bas: "22:00", bit: "05:00", v: 11.49 }] } })
    expect(priceFor(bul, "ASTOR Şarj", "dc", s)?.v).toBe(11.49)
  })
})

describe("stationPrice", () => {
  test("istasyonun kendi fiyatı varsa o kullanılır", () => {
    expect(stationPrice(bul, ist({ pr: { dc: 11.2 } }), "dc")).toEqual({ v: 11.2, max: 11.2, kind: "dc", own: true })
    expect(stationPrice(bul, ist({ pr: { ac: 8 } }), null)).toMatchObject({ v: 8, kind: "ac", own: true })
  })

  test("kendi fiyatı yoksa ağın liste fiyatı", () => {
    expect(stationPrice(bul, ist({ pr: { ac: 8 } }), "dc")?.v).toBe(12.5)
  })
})
