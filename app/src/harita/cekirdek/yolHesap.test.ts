import { afterEach, describe, expect, test } from "vitest"
import { M } from "./depo"
import type { HIst, Yol } from "./tipler"
import {
  menzilAktar,
  menzilKalan,
  menzilKoy,
  yolGecti,
  yolHazirla,
  yolIcinde,
  yolIlerle,
  yolKalan,
  yolMesafeTxt,
  yolOnayla,
  yolYonTxt,
} from "./yolHesap"

const KM = 1 / 111.2
/** 39. enlemden kuzeye düz, km uzunluğunda yol. */
function yol(km: number, bas = 0): Yol {
  const p: [number, number][] = Array.from({ length: km + 1 }, (_, i) => [39 + (bas + i) * KM, 32])
  const yer = { ad: "Varış", lat: p[km][0], lon: 32 }
  const bos = { duz: false, dk: null, kor: 500, menzilSon: null, alt: null, m: new Map(), kum: [], sap: new Map() }
  const y: Yol = { ad: "Varış", yer, km, p, ...bos }
  yolHazirla(y)
  return y
}
const git = (km: number, yanKm = 0, dog = 5) => {
  M.me = { lat: 39 + km * KM, lon: 32 + (yanKm * KM) / Math.cos((39 * Math.PI) / 180), dog }
}
const saat = { t: 0 }
/** km'ye sn saniyede varır (söylenmezse bir saatte: sıçrama sayılmaz); ilerleme beklemeye alındıysa true. */
function ulas(y: Yol, km: number, sn = 3600, dog = 5) {
  saat.t = Math.max(saat.t, Date.now()) + sn * 1000
  git(km, 0, dog)
  return yolIlerle(y, saat.t)
}

afterEach(() => {
  M.me = null
  M.yol = null
  M.all = []
})

describe("yol üstü menzil", () => {
  test("ilerledikçe gidilen yol kadar azalır, sıfırın altına inmez", () => {
    git(0)
    const y = yol(200)
    menzilKoy(y, 50)
    ulas(y, 20)
    expect(menzilKalan(y)).toBeCloseTo(30, 0)
    ulas(y, 80)
    expect(menzilKalan(y)).toBe(0)
  })

  test("yolda seçilen menzil o noktadan sayılır; varışa yetiyorsa sınır yoktur", () => {
    git(100)
    const y = yol(200)
    menzilKoy(y, 60)
    expect(menzilKalan(y)).toBeCloseTo(60, 5)
    menzilKoy(y, 150)
    expect(menzilKalan(y)).toBeNull()
    menzilKoy(y, null)
    expect(menzilKalan(y)).toBeNull()
  })

  test("yol yeniden hesaplanınca kalan menzil geçer; yoldan çıkılarak gidilen de düşülür", () => {
    git(0)
    const y = yol(200)
    menzilKoy(y, 50)
    ulas(y, 20)
    const yeni = yol(150, 20)
    menzilAktar(y, yeni)
    expect(menzilKalan(yeni)).toBeCloseTo(30, 0)
    git(20, 10)
    yolIlerle(y)
    menzilAktar(y, yeni)
    expect(menzilKalan(yeni)).toBeLessThan(21)
  })
})

/** Yolun 50. km'sinde, yola 40 m uzakta istasyon. */
const ISTASYON = { id: "s", lat: 39 + 50 * KM, lon: 32.0004 } as HIst
function istasyonluYol() {
  M.all = [ISTASYON]
  git(0)
  const y = yol(100)
  y.sap.set("s", [80, 10])
  return y
}

describe("yol üstü ilerleme", () => {
  test.each([
    [249, true],
    [250, true],
    [251, false],
  ])("250 m sınırında %i m sapma: %s", (m, icinde) => {
    const y = istasyonluYol()
    y.kor = 250
    y.sap.set("s", [m, 10])
    expect(yolIcinde(y, ISTASYON)).toBe(icinde)
  })

  test("geçilen istasyon öneriden çıkar, gerçek geri dönüşte yeniden gelir", () => {
    const y = istasyonluYol()
    ulas(y, 49.1)
    expect(yolIcinde(y, ISTASYON)).toBe(true)
    // Yanında ve GPS payı içinde: hâlâ listede
    ulas(y, 50.05, 60)
    expect(yolIcinde(y, ISTASYON)).toBe(true)
    ulas(y, 50.7, 60)
    expect(yolIcinde(y, ISTASYON)).toBe(false)
    expect(yolGecti(y, "s")).toBe(true)
    ulas(y, 49.5, 90)
    expect(yolIcinde(y, ISTASYON)).toBe(true)
  })

  test("istasyonun ve geçilme sınırının çevresinde ±5 m oynama listeyi değiştirmez", () => {
    const y = istasyonluYol()
    for (const m of [50, 50.105]) {
      ulas(y, m + 0.005, 60)
      const ilk = yolIcinde(y, ISTASYON)
      const hepsi = [-5, 5, -3, 4, -5].map(d => {
        ulas(y, m + d / 1000, 1)
        return yolIcinde(y, ISTASYON)
      })
      expect(new Set(hepsi)).toEqual(new Set([ilk]))
    }
  })
})

describe("yol üstü konum hataları", () => {
  test("tek konumluk sıçrama ilerletmez; yalanlanmazsa kabul edilir", () => {
    const y = istasyonluYol()
    ulas(y, 40)
    expect(ulas(y, 55, 1)).toBe(true)
    expect(yolKalan(y)).toBeCloseTo(60, 0)
    // Sıradaki konum eski yerde: sıçrama yok sayılır
    expect(ulas(y, 40.03, 1)).toBe(false)
    yolOnayla(y, saat.t)
    expect(yolKalan(y)).toBeCloseTo(60, 0)
    // Yeni yerden konum gelmeye devam ederse ya da başka konum gelmezse süre dolunca kabul edilir
    ulas(y, 69.97, 1)
    ulas(y, 70, 1)
    yolOnayla(y, saat.t)
    expect(yolKalan(y)).toBeCloseTo(30, 0)
  })

  test("kaba konum kendi hatası kadar ilerletmez", () => {
    const y = istasyonluYol()
    ulas(y, 40)
    ulas(y, 41, 60, 1500)
    expect(yolKalan(y)).toBeCloseTo(60, 1)
  })

  test("yol aynı yerden ikinci kez geçiyorsa ilerleme öbür parçaya atlamaz", () => {
    // 20 km kuzeye, 20 m yandan geri
    const yan = 32.00023
    const p: [number, number][] = [
      ...Array.from({ length: 21 }, (_, i): [number, number] => [39 + i * KM, 32]),
      ...Array.from({ length: 21 }, (_, i): [number, number] => [39 + (20 - i) * KM, yan]),
    ]
    git(0)
    const y: Yol = { ...yol(40), p }
    yolHazirla(y)
    for (const km of [1, 2, 3, 4, 5]) {
      ulas(y, km, 60)
      M.me = { lat: 39 + km * KM, lon: yan, dog: 20 }
      yolIlerle(y, saat.t + 1000)
    }
    expect(yolKalan(y)).toBeCloseTo(35, 0)
  })
})

describe("yol üstü mesafe", () => {
  test("kalan yol hizmetin verdiği uzunlukla başlar, varışta sıfırdır", () => {
    git(0)
    const p = yol(100).p
    const y = { ...yol(100), p, km: 100.4 }
    yolHazirla(y)
    expect(yolKalan(y)).toBeCloseTo(100.4, 5)
    ulas(y, 100)
    expect(yolKalan(y)).toBeCloseTo(0, 1)
  })

  test("mesafe yazısı yönü tek biçimde söyler", () => {
    M.yol = istasyonluYol()
    expect([12_000, 700, 20, -100, -710].map(yolYonTxt)).toEqual([
      "12 km ileride",
      "700 m ileride",
      "Yanında",
      "Yanında",
      "710 m geride",
    ])
    expect(yolMesafeTxt(12_000)).toBe("12 km")
    M.yol.bas = M.yol.yer
    expect([12_000, 20].map(yolYonTxt)).toEqual(["Başlangıçtan 12 km", "Başlangıçta"])
  })
})
