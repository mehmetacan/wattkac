import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { motorKur, type Hesap } from "./index"

const KAMP = {
  bankalar: [
    { id: "garanti", name: "Garanti BBVA", offers: [] },
    { id: "akbank", name: "Akbank", offers: [] },
  ],
  uygulamalar: [
    {
      id: "shellrecharge",
      name: "Shell Recharge",
      offers: [
        {
          big: "%50 bonus",
          det: "500 TL+ şarjda",
          st: ["Shell Recharge"],
          kart: "garanti",
          link: "https://www.shell.com.tr/",
        },
      ],
    },
  ],
  istasyonlar: [],
}
const ist = (name: string): Hesap => ({
  brand: "Trugo",
  name,
  addr: "",
  hasAc: false,
  hasDc: true,
  pr: null,
  sk: [],
  tz: [],
  ts: null,
  camp: [],
  mode: "dc",
  price: { v: 14.98, max: 14.98, kind: "dc" },
})
const teklif = (name: string, banka: string[]) => {
  const K = motorKur(KAMP, null, null, { v: 1, banka })
  const s = ist(name)
  K.enrich(s)
  return K.bestDeal(s)
}

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-24T09:00:00Z") }))
afterEach(() => vi.useRealTimers())

test("Shell sahasındaki Trugo: Garanti kartıyla Shell Recharge kampanyası fiyata girer", () => {
  expect(teklif("Shell Yeniköy", ["garanti"])?.v).toBeCloseTo(7.49)
})

test("Shell dışındaki Trugo'da ve başka kartla girmez", () => {
  expect(teklif("Mark Antalya", ["garanti"])).toBeNull()
  expect(teklif("Shell Yeniköy", ["akbank"])).toBeNull()
})

const YOK: ReadonlySet<string> = new Set()
const kampanya = (profil: Record<string, unknown>, acik = YOK) => {
  const K = motorKur(KAMP, null, null, { v: 1, ...profil })
  const s = ist("Shell Yeniköy")
  K.enrich(s)
  return { var: K.bestDeal(s, acik)?.v ?? null, yok: K.appDeal(s, acik)?.v ?? null }
}

test("kartlı uygulama kampanyası uygulama da seçiliyse sayılır; değilse yalnızca öneridir", () => {
  expect(kampanya({ banka: ["garanti"] })).toEqual({ var: null, yok: 7.49 })
  expect(kampanya({ banka: ["garanti"], uyg: ["shellrecharge"] })).toEqual({ var: 7.49, yok: null })
  // Haritada seçilen uygulama da sayılır
  expect(kampanya({ banka: ["garanti"] }, new Set(["shellrecharge"]))).toEqual({ var: 7.49, yok: null })
})

test("kart başkaysa uygulamayı yüklemek de önerilmez", () => {
  expect(kampanya({ banka: ["akbank"] })).toEqual({ var: null, yok: null })
})

const TARIFE = { aglar: { Enyakıt: { dc: 10, adlar: ["EN YAKIT"] }, ZES: { dc: 12 } } }
const banka = (st: string[], ek = {}) => ({
  ...KAMP,
  bankalar: [{ id: "isbank", name: "İş Bankası", offers: [{ big: "%20 iade", st, link: "https://i", ...ek }] }],
  uygulamalar: [],
})
const motor = (kamp: ReturnType<typeof banka>, ag: string[] = []) =>
  motorKur(kamp, TARIFE, null, { v: 1, banka: ["isbank"], ag })

describe("ağ adının farklı yazımları", () => {
  test("kampanyadaki 'En Yakıt', haritadaki 'Enyakıt' istasyonuna ve profildeki ağa bağlanır", () => {
    const K = motor(banka(["En Yakıt"]), ["Enyakıt"])
    const s = { ...ist("Mola"), brand: "Enyakıt" }
    K.enrich(s)
    expect(s.camp.map(c => c.kurum)).toEqual(["İş Bankası"])
    expect(K.kampUyar(K.kampanyalar[0])).toBe(true)
    expect(motor(banka(["En Yakıt"]), ["ZES"]).kampUyar(K.kampanyalar[0])).toBe(false)
  })

  test("rota fiyatı durağa varılan gün ve saatin kurallarına göredir", () => {
    const s = { ...ist("Mola"), brand: "Enyakıt" }
    const sali = motor(banka(["Enyakıt"], { gunler: ["sali"], bit: "2027-01-05" }))
    const v = (gun: string) => sali.rotaFiyat(s, +new Date(`${gun}T12:00:00+03:00`))?.v
    // 24 Aralık 2026 perşembe; salı kampanyası 5 Ocak'ta biter
    expect(v("2026-12-24")).toBe(10)
    expect(v("2026-12-29")).toBe(8)
    expect(v("2027-01-05")).toBe(8)
    expect(v("2027-01-12")).toBe(10)

    const gece = [
      { bas: "22:00", bit: "05:00", v: 6 },
      { bas: "05:00", bit: "22:00", v: 11 },
    ]
    const K = motorKur(KAMP, { aglar: { Enyakıt: { dc: { saatli: gece } } } }, null, null)
    expect(K.rotaFiyat(s, +new Date("2026-12-24T23:30:00+03:00"))?.v).toBe(6)
    expect(K.rotaFiyat(s, +new Date("2026-12-24T12:00:00+03:00"))?.v).toBe(11)
  })

  test("uygulama açıkken biten kampanya istasyona bağlanmaz", () => {
    const K = motor(banka(["Enyakıt"], { bit: "2026-12-24" }))
    const s = { ...ist("Mola"), brand: "Enyakıt" }
    K.enrich(s)
    expect(s.camp).toHaveLength(1)
    vi.setSystemTime(new Date("2026-12-24T21:01:00Z"))
    K.enrich(s)
    expect(s.camp).toHaveLength(0)
  })
})
