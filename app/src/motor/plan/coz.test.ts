import { describe, expect, test, vi } from "vitest"
import type { Arac } from "../veri"
import { sapmaAl } from "./aday"
import { avmEngeli, coz, molaDisi } from "./coz"
import { enerji } from "./enerji"
import { testIstasyon, testYol } from "./testYardimci"
import type { Aday, Ayar, Durum, Yol } from "./tipler"

const ARAC: Arac = {
  id: "test",
  marka: "Test",
  model: "EV",
  surum: "60",
  kwh: 60,
  wh: 160,
  dc: 100,
}
const AYAR: Ayar = {
  s0: 90,
  sv: 10,
  si: 10,
  sx: 80,
  sa: 20,
  sm: 80,
  es: false,
  guc: 50,
  sap: 10,
  hz: 110,
  tk: null,
  // İlkbahar öğlesi: sıcaklık çarpanı 1'e yakın
  t0: new Date("2026-05-15T12:00:00+03:00").getTime(),
  ag: false,
}

/** Düz, otoyol hızında (saatte 100 km) km uzunluğunda yol. */
const duzYol = (km: number) => testYol(km)

const istasyon = (id: string) => testIstasyon(id, { lat: 39, lon: 32, brand: "Test Ağı", kw: 150 })

/** km. kilometrede, verilen kWh fiyatıyla aday istasyon. */
const aday = (id: string, km: number, tl: number, kw = 150): Aday => ({
  s: istasyon(id),
  pos: km * 1000,
  off: 0,
  f: { v: tl, liste: tl, c: null },
  kw,
  kwYok: false,
  det: 0,
  detDk: 0,
  v: tl,
  gercek: true,
})

/** Yakınında verilen yerler (cevre bitleri) olan aday. */
const yerli = (id: string, km: number, tl: number, y: number): Aday => {
  const x = aday(id, km, tl)
  return { ...x, s: { ...x.s, y } }
}

function durum(km: number, ad: Aday[], ek: Partial<Durum> = {}): Durum {
  const y = duzYol(km)
  return {
    a: ARAC,
    y,
    en: enerji(ARAC, y, AYAR),
    ad,
    ay: AYAR,
    zorla: new Set(),
    haric: new Set(),
    ...ek,
  }
}

describe("enerji", () => {
  test("düz yolda tüketim mesafeyle (gün içi sıcaklık değişimi kadar sapmayla) doğrusal artar", () => {
    const en = enerji(ARAC, duzYol(100), AYAR)
    expect(en.E).toHaveLength(101)
    expect(en.yuks).toBe(0)
    expect(Math.abs(en.E[100] - 2 * en.E[50]) / en.E[100]).toBeLessThan(0.01)
    // 110 km/s otoyol hızında WLTP değerinden fazla tüketir
    expect(en.ort).toBeGreaterThan(ARAC.wh / 1000)
  })
})

/** Köfteci (256) istenen 300 km'lik yolda durulanlar. */
const molalar = (ad: Aday[], ...zorla: string[]) =>
  coz(durum(300, ad, { bir: 256, zorla: new Set(zorla) }), "ucuz")?.dur.map(d => d.x.s.id)

test("istenen yer yolun hemen başındaysa mola sayılmaz; kişinin kendi eklediği sayılır", () => {
  const basta = yerli("basta", 5, 5, 256)
  expect(molalar([basta, yerli("yolda", 160, 15, 256)])).toEqual(["yolda"])
  expect(molalar([basta, aday("ara", 160, 9)])).toBeUndefined()
  expect(molalar([basta, aday("ara", 160, 9)], "basta")).toContain("basta")
})

describe("coz", () => {
  test("menzil yetiyorsa durak yoktur", () => {
    const pl = coz(durum(100, [aday("a", 50, 10)]), "ucuz")
    expect(pl?.dur).toEqual([])
    expect(pl?.varis).toBeGreaterThanOrEqual(AYAR.sv)
  })

  test("menzil yetmiyor ve istasyon yoksa plan çıkmaz", () => {
    expect(coz(durum(300, []), "ucuz")).toBeNull()
  })

  test("ucuz planda ucuz istasyonda durulur, varış şarjı sınırın üstündedir", () => {
    const D = durum(300, [aday("pahali", 120, 15), aday("ucuz", 150, 9)])
    const pl = coz(D, "ucuz")
    expect(pl?.dur.map(d => d.x.s.id)).toEqual(["ucuz"])
    expect(pl?.varis).toBeGreaterThanOrEqual(AYAR.sv)
    expect(pl?.dur[0].var).toBeGreaterThanOrEqual(AYAR.si)
    expect(pl?.dur[0].cik).toBeLessThanOrEqual(AYAR.sm)
  })

  test("hızlı planda güçlü istasyon yeğlenir", () => {
    const D = durum(300, [aday("yavas", 150, 9, 50), aday("guclu", 150, 15, 300)])
    expect(coz(D, "hizli")?.dur.map(d => d.x.s.id)).toEqual(["guclu"])
  })

  test("istenen yer bir durağın yakınında olur; varışa duraksız yetiyorsa bile uğranır", () => {
    const l = [yerli("ucuz", 150, 9, 0), yerli("kofteci", 160, 15, 256 | 4), yerli("kafe", 230, 15, 8)]
    const kimler = (km: number, bir: number) => coz(durum(km, l, { bir }), "ucuz")?.dur.map(d => d.x.s.id)
    expect(kimler(300, 0)).toEqual(["ucuz"])
    expect(kimler(300, 256)).toEqual(["kofteci"])
    expect(kimler(300, 256 | 8)).toEqual(["kofteci", "kafe"])
    expect(kimler(180, 256)).toEqual(["kofteci"])
    // Yolda böyle bir yer yoksa plan çıkmaz (çağıran, koşulsuz planı uyarıyla gösterir)
    expect(coz(durum(300, l, { bir: 64 }), "ucuz")).toBeNull()
  })

  test("mola yerine %10–40 şarjla varılır; erken gelen yerine uygun olanı seçilir", () => {
    const l = [yerli("erken", 40, 5, 256), aday("ara", 150, 9), yerli("uygun", 200, 15, 256), aday("son", 330, 9)]
    const pl = coz(durum(450, l, { bir: 256 }), "ucuz")
    const z = pl?.dur.find(d => d.x.s.y & 256 && d.x.s.id === "uygun")
    expect(z?.var).toBeGreaterThanOrEqual(10)
    expect(z?.var).toBeLessThanOrEqual(40)
    expect(molaDisi(pl?.dur ?? [], { bir: 256 })).toBeUndefined()
  })

  test("mola söylenen yerde olur: daha ucuz ve aynı koşula uyan başka durak onun yerine geçmez", () => {
    const yerinde = (id: string, km: number, tl: number, y: number) => {
      const x = yerli(id, km, tl, y)
      return { ...x, s: { ...x.s, lat: 38.75, lon: 30.54 } }
    }
    const l = [yerli("baska", 120, 5, 4), yerinde("yemeksiz", 180, 6, 0), yerinde("yemekli", 190, 15, 4)]
    const mola = { ad: "Afyonkarahisar", tur: "İl", lat: 38.757, lon: 30.539 }
    const kimler = (bir: number) => coz(durum(300, l, { bir, mola }), "ucuz")?.dur.map(d => d.x.s.id)
    expect(kimler(4)).toContain("yemekli")
    expect(kimler(0)).toContain("yemeksiz")
    // O yerde böyle bir istasyon yoksa plan çıkmaz (koşulsuz plan uyarıyla gösterilir)
    expect(kimler(8)).toBeUndefined()
  })

  test("aralıkta denk gelinmiyorsa yine uğranır ve bildirilir", () => {
    const pl = coz(durum(100, [yerli("yakin", 40, 9, 256)], { bir: 256 }), "ucuz")
    expect(pl?.dur.map(d => d.x.s.id)).toEqual(["yakin"])
    expect(molaDisi(pl?.dur ?? [], { bir: 256 })?.x.s.id).toBe("yakin")
  })

  test("plandan çıkarılan istasyon kullanılmaz", () => {
    const D = durum(300, [aday("pahali", 120, 15), aday("ucuz", 150, 9)], { haric: new Set(["ucuz"]) })
    expect(coz(D, "ucuz")?.dur.map(d => d.x.s.id)).toEqual(["pahali"])
  })
})

describe("mola saati", () => {
  test("mola saati: o saate denk gelen durak seçilir; denk gelmiyorsa plan yine çıkar ve bildirilir", () => {
    const l = [aday("erken", 80, 9), aday("gec", 190, 12)]
    const D = (dk: number) => durum(250, l, { saat: AYAR.t0 + dk * 60_000 })
    const pl = coz(D(125), "ucuz")
    expect(pl?.dur.map(d => d.x.s.id)).toContain("gec")
    expect(pl?.saatsiz).toBeFalsy()
    expect(coz(D(600), "ucuz")?.saatsiz).toBe(true)
  })
})

describe("sapmaAl", () => {
  test("AbortSignal.any olmayan eski tarayıcıda da sapmayı hesaplar", async () => {
    const eskiAny = AbortSignal.any
    Object.defineProperty(AbortSignal, "any", {
      value: undefined,
      configurable: true,
    })
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, l: [[1.2, 2]] }),
      }),
    )
    const yol: Yol = {
      p: [
        [39, 32],
        [39.1, 32.1],
      ],
      km: 14,
      dk: 10,
      t: null,
      nok: [],
      ara: [],
      kum: [0, 14_000],
      m: new Map([["s1", [1000, 200]]]),
      L: 14_000,
      pr: { pos: [0, 14_000], h: [0, 0], ts: [0, 600], yk: false },
    }
    const sapC = new Map<string, [number, number] | false>()
    try {
      await sapmaAl(yol, [istasyon("s1")], {
        sap: 5,
        istenen: {},
        sapC,
        haber: () => {},
        sinyal: new AbortController().signal,
      })
    } finally {
      Object.defineProperty(AbortSignal, "any", {
        value: eskiAny,
        configurable: true,
      })
      vi.unstubAllGlobals()
    }
    expect(sapC.get("s1")).toEqual([1.2, 2])
  })
})

test("istenen yer yalnızca kapalı AVM'deyse nedeni ayırt edilir", () => {
  const avm = yerli("a", 200, 10, 1)
  const ad = [{ ...avm, s: { ...avm.s, name: "Forum AVM" } }]
  const at = (saat: string) => {
    const ay = { ...AYAR, t0: new Date(`2026-05-15T${saat}:00+03:00`).getTime() }
    return durum(400, ad, { ay, bir: 1 })
  }
  expect(coz(at("12:00"), "ucuz")?.dur.map(z => z.x.s.id)).toEqual(["a"])
  expect(coz(at("21:00"), "ucuz")).toBeNull()
  expect(avmEngeli(at("21:00"), "ucuz")).toBe(true)
  // Koşula uyan istasyon hiç yoksa engel saat değildir
  expect(avmEngeli(durum(400, [aday("b", 200, 10)], { bir: 1 }), "ucuz")).toBe(false)
})

test("yolda çok sayıda kapalı AVM varken de kapalı AVM'de durulmaz", () => {
  const avm = Array.from({ length: 12 }, (_, i) => {
    const x = yerli(`avm${i}`, 190 + i, 10, 1)
    return { ...x, s: { ...x.s, name: "Forum AVM" } }
  })
  const ay = { ...AYAR, t0: new Date("2026-05-15T21:00:00+03:00").getTime() }
  const ad = [...avm, aday("petrol", 210, 20)]
  expect(coz(durum(400, ad, { ay }), "ucuz")?.dur.map(z => z.x.s.id)).toEqual(["petrol"])
  expect(coz(durum(400, ad, { ay, bir: 1 }), "ucuz")).toBeNull()
})

test("şarj molasıyla kayan varış saatinde tarife değiştiyse durağın ve planın tutarı o saatin fiyatıyla yazılır", () => {
  const D = durum(400, [aday("a", 200, 10)])
  const once = coz(D, "ucuz")
  const p = coz({ ...D, andaki: () => ({ v: 15, liste: 15, c: null }) }, "ucuz")
  expect(p?.dur[0].x.f?.v).toBe(15)
  expect(p?.dur[0].tl).toBeCloseTo((once?.dur[0].kwh ?? 0) * 15)
  expect(p?.tl).toBeCloseTo((once?.tl ?? 0) * 1.5)
})
