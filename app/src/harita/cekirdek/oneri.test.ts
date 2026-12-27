import { describe, expect, test, vi } from "vitest"
import { bosFiltre } from "./depo"
import { oneriBul } from "./oneri"
import type { Filtre, HIst, Yol } from "./tipler"

vi.mock("./depo", async asil => ({ ...(await asil<object>()), motor: { K: { uygBul: () => null } } }))

const uzak = (id: string) => ({ id }) as HIst
/** Başı 0. km'de, istasyonları verilen km'lerde olan yol. */
const yol = (m: Record<string, number>, ek: Partial<Yol> = {}): Yol => ({
  ad: "Iğdır",
  yer: { ad: "Iğdır", lat: 40, lon: 44 },
  km: 144,
  p: [],
  duz: false,
  dk: null,
  kor: 500,
  menzilSon: null,
  alt: null,
  m: new Map(Object.entries(m).map(([id, km]) => [id, [km * 1000, 0]])),
  kum: [0, 144_000],
  sap: new Map(),
  ...ek,
})
const suz = (ek: Partial<Filtre>): Filtre => ({ ...bosFiltre(), ...ek })

describe("oneriBul", () => {
  test("yalnızca ağ koşulu bırakılır, öbürleri kalır; en yakın istasyonun uzaklığı yazılır", () => {
    const f = suz({ brands: new Set(["Tesla"]), cevre: 1 })
    const o = oneriBul(yol({ a: 93, b: 45 }), f, y => (y.brands.size ? [] : [uzak("a"), uzak("b")]))
    expect(o.metin).toBe("Bu yolda Tesla istasyonu yok. Diğer ağlarda ilk seçenek 45 km ileride.")
    expect(o.f).toEqual({ ...f, brands: new Set() })
    expect(f.brands.size).toBe(1)
  })
  test("ağ bırakmak yetmezse sıradaki tek koşul denenir, ağ koşulu kalır", () => {
    const f = suz({ brands: new Set(["Trugo"]), cevre: 1 })
    const o = oneriBul(yol({ a: 20 }), f, y => (y.cevre ? [] : [uzak("a")]))
    expect(o.dugme).toBe("Yer koşulunu kaldır")
    expect(o.f?.brands).toEqual(new Set(["Trugo"]))
  })
  test("hiçbir seçenek yoksa düğme yoktur; sapma hizmeti yanıtsızsa yaklaşık olduğu yazılır", () => {
    const o = oneriBul(yol({}, { menzilSon: 25_000, sap: new Map([["a", false]]) }), suz({ bana: true }), () => [])
    expect(o.dugme).toBeUndefined()
    expect(o.metin).toContain("Bu yolda 25 km içinde uygun istasyon bulunamadı.")
    expect(o.metin).toContain("sapmalar yaklaşık")
  })
})
