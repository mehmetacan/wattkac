import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import {
  akimOk,
  birlesir,
  birlesmez,
  campRate,
  gunOk,
  gunTxt,
  hazir,
  kampIdleri,
  kampanyalariDuzlestir,
  modeOk,
  sabitFiyat,
  saatli,
  seciliKamp,
  todayIst,
} from "./kural"
import type { Hesap, Kamp } from "./tipler"

const kamp = (o: Partial<Kamp> = {}): Kamp => ({ kid: "ornek", kurum: "Örnek", tip: "banka", st: [], ...o })
const hesap = (mode: Hesap["mode"]): Hesap => ({
  brand: "",
  name: "",
  addr: "",
  hasAc: true,
  hasDc: true,
  pr: null,
  sk: [],
  tz: [],
  ts: null,
  camp: [],
  mode,
  price: null,
})

/** 2026-12-15 Salı, Türkiye saatiyle 12:00. */
const SALI = new Date("2026-12-15T09:00:00Z")

beforeEach(() => vi.useFakeTimers({ now: SALI }))
afterEach(() => vi.useRealTimers())

describe("campRate", () => {
  test("yüzde indirimi oran olarak verir", () => {
    expect(campRate(kamp({ big: "%20 indirim" }))).toBe(0.2)
    expect(campRate(kamp({ big: "% 12,5 indirim" }))).toBe(0.125)
  })

  test("TL bonusu eşiğe böler; birden çok eşik varsa eşik sayısına da böler", () => {
    expect(campRate(kamp({ big: "75 TL bonus", det: "350 TL+ şarjda" }))).toBeCloseTo(75 / 350)
    expect(campRate(kamp({ big: "100 TL bonus", det: "Şarj tutarı: 250 + 250 TL ve 250 TL+ harcamada" }))).toBeCloseTo(
      100 / 500,
    )
  })

  test("mil, kWh fiyatı ve %90 ve üstü oran için null", () => {
    expect(campRate(kamp({ big: "500 mil", det: "1.000 TL+ şarjda" }))).toBeNull()
    expect(campRate(kamp({ big: "10,90 TL/kWh" }))).toBeNull()
    expect(campRate(kamp({ big: "%95 indirim" }))).toBeNull()
  })
})

describe("sabitFiyat", () => {
  test("akım türüne göre fiyatı okur", () => {
    const c = kamp({ big: "AC 8,99 / DC 10,90 TL/kWh", det: "AC 8,99 TL/kWh, DC 10,90 TL/kWh" })
    expect(sabitFiyat(c, "ac")).toBe(8.99)
    expect(sabitFiyat(c, "dc")).toBe(10.9)
  })

  test("başlık yalnızca fiyatsa akım türünden bağımsız o fiyattır", () => {
    expect(sabitFiyat(kamp({ big: "10,90 TL/kWh" }), null)).toBe(10.9)
    expect(sabitFiyat(kamp({ big: "%20 indirim" }), "dc")).toBeNull()
  })
})

describe("gün kuralları", () => {
  test("haftanın günleri okunur yazılır ve bugüne göre denetlenir", () => {
    const c = kamp({ gunler: ["sali", "persembe"] })
    expect(gunTxt(c)).toBe("Her salı ve perşembe")
    expect(gunOk(c)).toBe(true)
    expect(gunOk(kamp({ gunler: ["carsamba"] }))).toBe(false)
  })

  test("her gün geçerli kampanyada gün metni boştur", () => {
    expect(gunTxt(kamp())).toBe("")
    expect(gunOk(kamp())).toBe(true)
  })

  test("ayın son günü kuralı yalnızca son gün geçerlidir", () => {
    const c = kamp({ ayin_son_gunu: true })
    expect(gunTxt(c)).toBe("Her ayın son günü")
    expect(gunOk(c)).toBe(false)
    vi.setSystemTime(new Date("2026-12-31T09:00:00Z"))
    expect(gunOk(c)).toBe(true)
  })

  test("Türkiye saatiyle gece yarısından sonra bugün bir sonraki gündür", () => {
    vi.setSystemTime(new Date("2026-12-15T21:30:00Z"))
    expect(todayIst()).toBe("2026-12-16")
  })
})

test("hazir: doğrulanmamış ya da başlamamış kampanya hazır değildir", () => {
  expect(hazir(kamp({ bas: "2026-12-01" }))).toBe(true)
  expect(hazir(kamp({ bas: "2026-12-16" }))).toBe(false)
  expect(hazir(kamp({ kontrol: true }))).toBe(false)
})

test("saatli: saat aralığı ya da gece tarifesi", () => {
  expect(saatli(kamp({ kisa: "22:00–04:59" }))).toBe(true)
  expect(saatli(kamp({ big: "Gece tarifesi" }))).toBe(true)
  expect(saatli(kamp({ big: "%20 indirim" }))).toBe(false)
})

describe("akım türü", () => {
  test("yalnızca DC geçen kampanya yalnızca DC'de geçerlidir", () => {
    const c = kamp({ big: "DC şarjda %20" })
    expect(modeOk(c, hesap("dc"))).toBe(true)
    expect(modeOk(c, hesap("ac"))).toBe(false)
    expect(akimOk(c, { hasAc: true, hasDc: false })).toBe(false)
  })

  test("iki akım da geçiyorsa ya da hiçbiri geçmiyorsa her akımda geçerlidir", () => {
    expect(modeOk(kamp({ big: "AC ve DC %10" }), hesap("ac"))).toBe(true)
    expect(akimOk(kamp({ big: "%10" }), { hasAc: false, hasDc: true })).toBe(true)
  })
})

test("birleşme koşulu kampanya metninden okunur", () => {
  expect(birlesmez(kamp({ det: "Başka indirimlerle birleşmez." }))).toBe(true)
  expect(birlesir(kamp({ kosul: "Ağın kendi indirimiyle birlikte kullanılabilir." }))).toBe(true)
  expect(birlesir(kamp({ det: "Tüm istasyonlarda." }))).toBe(false)
})

test("seciliKamp yalnızca ağın seçili istasyon kampanyasıdır", () => {
  expect(seciliKamp(kamp({ tip: "ag", kisa: "Seçili istasyonlarda" }))).toBe(true)
  expect(seciliKamp(kamp({ tip: "banka", kisa: "Seçili istasyonlarda" }))).toBe(false)
})

test("kampIdleri: id yoksa kurum ve başlıktan üretir, tekrarda sıra ekler", () => {
  const a = kamp({ kid: "garanti", big: "%20 İndirim!" })
  const b = kamp({ kid: "garanti", big: "%20 indirim" })
  const c = kamp({ id: "ozel" })
  const k = kampIdleri([a, b, c])
  expect([k.get(a), k.get(b), k.get(c)]).toEqual(["garanti-20-indirim", "garanti-20-indirim-2", "ozel"])
})

const teklif = (big: string, link: string, bit = "2026-12-31") => ({ big, link, bit, st: [] })

test("kampanyalariDuzlestir süresi dolan ve derleme sitesine bağlanan kampanyaları atar", () => {
  const l = kampanyalariDuzlestir({
    bankalar: [
      {
        id: "b",
        name: "Banka",
        sub: "Kredi kartı",
        offers: [
          teklif("geçerli", "https://banka.com.tr/k"),
          teklif("bitti", "https://banka.com.tr/k", "2026-12-14"),
          teklif("derleme", "https://sarjkampanya.com/k"),
        ],
      },
    ],
    istasyonlar: [{ id: "ag", name: "Ağ", own: [{ big: "%10", link: "https://ag.com/k", kosul: "Uygulamada" }] }],
    uygulamalar: [{ id: "u", name: "Uyg", offers: [{ big: "%5", link: "https://u.com/k", kart: "b" }] }],
  })
  expect(l.map(c => [c.tip, c.big, c.alt])).toEqual([
    ["banka", "geçerli", "Kredi kartı"],
    ["ag", "%10", "Kendi uygulamasıyla şarjda"],
    ["uygulama", "%5", "Uygulama kampanyası · Banka kartıyla"],
  ])
  expect(l.every(c => c.resmi)).toBe(true)
  expect(l[1].st).toEqual(["Ağ"])
})
