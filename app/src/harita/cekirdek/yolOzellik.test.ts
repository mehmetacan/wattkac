// Rastgele yolculuklarla değişmezler (fast-check). fc.assert beklenmeli (await): beklenmezse kalan örnek testi düşürmez.
// Kalan bir örnek çıkarsa rapor seed ve path yazar; aynı örnek
// fc.assert(…, { seed, path }) ile yeniden çalıştırılır.
import * as fc from "fast-check"
import { afterEach, describe, expect, test, vi } from "vitest"
import { M, bosFiltre } from "./depo"
import { oneriBul } from "./oneri"
import { akimUyar } from "./hesap"
import type { Filtre, HIst, Yol } from "./tipler"
import { menzilKalan, menzilKoy, yolGecti, yolHazirla, yolIcinde, yolIlerle, yolKalan, yolOnayla } from "./yolHesap"

vi.mock("./depo", async asil => ({ ...(await asil<object>()), motor: { K: { uygBul: () => null } } }))

const KM = 1 / 111.2
const BOY = 120
type Ist = { km: number; yan: number; sapma: number; hasAc: boolean; hasDc: boolean; kw: number }

/** Kuzeye düz yol; istasyonlar yolun yanında. */
function kur(l: Ist[]): Yol {
  M.all = l.map(
    (x, i) =>
      ({
        id: `i${i}`,
        lat: 39 + x.km * KM,
        lon: 32 + x.yan / 86_400,
        hasAc: x.hasAc,
        hasDc: x.hasDc,
        kw: x.kw,
      }) as HIst,
  )
  const p = Array.from({ length: BOY + 1 }, (_, i): [number, number] => [39 + i * KM, 32])
  M.me = { lat: 39, lon: 32, dog: 5 }
  const yer = { ad: "Varış", lat: p[BOY][0], lon: 32 }
  const y = yolHazirla({ ad: "Varış", yer, duz: false, km: BOY, dk: null, p, kor: 1000, alt: null })
  l.forEach((x, i) => y.sap.set(`i${i}`, [x.sapma, 1]))
  return y
}
/** Metreye yuvarlı km. fc.double değerlerin çoğunu sıfıra yapışık üretir, araç hiç ilerlemezdi. */
const km = (enAz: number, enCok: number) => fc.integer({ min: enAz * 1000, max: enCok * 1000 }).map(m => m / 1000)
const istasyon = fc.record({
  km: km(0, BOY),
  yan: fc.integer({ min: -400, max: 400 }),
  sapma: fc.integer({ min: 0, max: 2000 }),
  hasAc: fc.boolean(),
  hasDc: fc.boolean(),
  kw: fc.integer({ min: 3, max: 400 }),
})
const istasyonlar = fc.array(istasyon, { maxLength: 12 })
/** GPS ölçümü: yer, yana kayma (m), doğruluk (m), öncekinden beri geçen süre (sn). */
const olcum = fc.record({
  km: km(-3, BOY + 3),
  // Çoğu ölçüm yolda ve iyi doğrulukta; arada yoldan uzak ya da kaba
  yan: fc.oneof({ weight: 4, arbitrary: fc.integer({ min: -100, max: 100 }) }, fc.integer({ min: -5000, max: 5000 })),
  dog: fc.oneof({ weight: 4, arbitrary: fc.integer({ min: 5, max: 50 }) }, fc.integer({ min: 50, max: 3000 })),
  sn: fc.integer({ min: 0, max: 600 }),
})
const olcumler = fc.array(olcum, { maxLength: 25 })
const menzil = fc.option(fc.integer({ min: 1, max: 200 }))

type Olcum = { km: number; yan: number; dog: number; sn: number }
/** Ölçümleri sırayla işler; her adımdan sonra yolun hâlini verir. */
function* sur(y: Yol, l: Olcum[]) {
  let t = Date.now()
  for (const o of l) {
    t += o.sn * 1000
    M.me = { lat: 39 + o.km * KM, lon: 32 + o.yan / 86_400, dog: o.dog }
    if (yolIlerle(y, t) && o.sn % 2) yolOnayla(y, t)
    yield y
  }
}
const listede = (y: Yol) => M.all.filter(s => yolIcinde(y, s))
const yerKm = (y: Yol, s: HIst) => (y.m.get(s.id)?.[0] ?? NaN) / 1000

function kalanlarSinirda(l: Ist[], o: Olcum[], sinir: number | null) {
  const y = kur(l)
  menzilKoy(y, sinir)
  for (const a of sur(y, o)) {
    expect(yolKalan(a)).toBeGreaterThanOrEqual(0)
    expect(yolKalan(a)).toBeLessThanOrEqual(BOY + 0.001)
    expect(menzilKalan(a) ?? 0).toBeGreaterThanOrEqual(0)
  }
}

function istasyonUygun(y: Yol, s: HIst) {
  expect(yolGecti(y, s.id)).toBe(false)
  const sapma = y.sap.get(s.id)
  expect(sapma && sapma[0]).toBeLessThanOrEqual(y.kor)
  if (y.menzilSon !== null) expect(yerKm(y, s) * 1000).toBeLessThanOrEqual(y.menzilSon)
}
function listeUygun(l: Ist[], o: Olcum[], sinir: number | null) {
  const y = kur(l)
  menzilKoy(y, sinir)
  for (const a of sur(y, o)) for (const s of listede(a)) istasyonUygun(a, s)
}

type Oynama = { d: number; dog: number }
const oynamalar = (dog: [number, number], d: [number, number], boy = 0) =>
  fc.array(fc.record({ d: fc.integer({ min: d[0], max: d[1] }), dog: fc.integer({ min: dog[0], max: dog[1] }) }), {
    minLength: boy,
    maxLength: 60,
  })
/** Aynı yerde, doğruluğundan az geri oynayan ölçümler. */
function durur(yer: number, l: Oynama[]) {
  const oynak = l.map(({ d, dog }) => ({ km: yer - d / 1000, yan: d, dog, sn: 1 }))
  const gorulen = new Set<number>()
  for (const a of sur(kur([]), [{ km: yer, yan: 0, dog: 5, sn: 7200 }, ...oynak])) gorulen.add(yolKalan(a))
  expect(gorulen.size).toBe(1)
}
/** Saniyede bir ölçüm, sabit hız; d: doğruluğun yüzdesi kadar yanılma. */
function surer(hiz: number, l: Oynama[]) {
  const gidis = l.map(({ d, dog }, i) => {
    const m = Math.round((d / 100) * dog)
    return { km: ((i + 1) * hiz) / 3600 + m / 1000, yan: m, dog, sn: 1 }
  })
  const y = kur([])
  let enAz = yolKalan(y)
  for (const a of sur(y, gidis)) {
    // Zıt yönlü iki ölçüm hatasından (50 + 50 m) büyük geri kayma olmaz
    expect(yolKalan(a)).toBeLessThanOrEqual(enAz + 0.1)
    enAz = Math.min(enAz, yolKalan(a))
  }
  expect(BOY - yolKalan(y)).toBeGreaterThan((l.length * hiz) / 3600 - 0.2)
}

function sirali(l: Ist[]) {
  const y = kur(l)
  for (const [i, x] of l.entries()) expect(yerKm(y, M.all[i])).toBeCloseTo(x.km, 1)
}

afterEach(() => {
  M.me = null
  M.all = []
})

describe("yol değişmezleri", () => {
  test("hangi GPS dizisi gelirse gelsin kalan yol ve menzil eksiye düşmez, yolu aşmaz", async () => {
    await fc.assert(fc.property(istasyonlar, olcumler, menzil, kalanlarSinirda))
  })
  test("listede geçilmiş, menzil dışında ya da sapması sınırı aşan istasyon kalmaz", async () => {
    await fc.assert(fc.property(istasyonlar, olcumler, menzil, listeUygun))
  })
  test("dururken doğruluğu kadar geri oynayan konum kalan yolu değiştirmez", async () => {
    await fc.assert(fc.property(km(5, BOY), oynamalar([50, 200], [0, 49]), durur))
  })
  test("düzgün sürüşte (30, 90, 120 km/sa; 5–50 m oynama) kalan yol hiç artmaz", async () => {
    await fc.assert(fc.property(fc.constantFrom(30, 90, 120), oynamalar([5, 50], [-100, 100], 20), surer))
  })
  test("istasyonların yoldaki sırası gerçek km sırasıdır", async () => {
    await fc.assert(fc.property(istasyonlar, sirali))
  })
})

const secim = fc.record({
  akim: fc.uniqueArray(fc.constantFrom("ac", "dc", "hpc"), { maxLength: 3 }),
  ag: fc.boolean(),
  bana: fc.boolean(),
  cevre: fc.constantFrom(0, 1, 4),
})
type Secim = typeof secim extends fc.Arbitrary<infer T> ? T : never

/** Ağ, profil ve yer koşulu hiçbir istasyonu bırakmaz; akım koşulu gerçekten süzer. */
const dene = (y: Yol) => (f: Filtre) =>
  f.brands.size || f.bana || f.cevre ? [] : listede(y).filter(s => !f.akim.size || akimUyar(f.akim, s))

function oneriUygun(l: Ist[], sinir: number | null, { akim, ag, bana, cevre }: Secim) {
  const f: Filtre = { ...bosFiltre(), akim: new Set(akim), brands: new Set(ag ? ["Tesla"] : []), bana, cevre }
  const y = kur(l)
  menzilKoy(y, sinir)
  const once = structuredClone(f)
  const o = oneriBul(y, f, dene(y))
  expect(f).toEqual(once)
  expect(!!o.dugme).toBe(!!o.f)
  if (!o.f) return
  const cikan = dene(y)(o.f)
  expect(cikan.length).toBeGreaterThan(0)
  // Yalnızca AC isteyene DC, yalnızca DC isteyene AC önerilmez (DC+ isteyene DC gösterilebilir)
  if (akim.length && !akim.includes("ac")) expect(cikan.every(s => s.hasDc)).toBe(true)
  if (akim.join() === "ac") expect(cikan.every(s => s.hasAc)).toBe(true)
}
test("öneri kişinin filtresini değiştirmez; önerilen istasyon menzilde ve araca uygun akımdadır", async () => {
  await fc.assert(fc.property(istasyonlar, menzil, secim, oneriUygun))
})
