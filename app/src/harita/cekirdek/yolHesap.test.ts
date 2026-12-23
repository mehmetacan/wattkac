import { afterEach, describe, expect, test } from "vitest"
import { M } from "./depo"
import type { Yol } from "./tipler"
import { menzilAktar, menzilKalan, menzilKoy, yolHazirla, yolIlerle } from "./yolHesap"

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
const git = (km: number, yanKm = 0) => {
  M.me = { lat: 39 + km * KM, lon: 32 + (yanKm * KM) / Math.cos((39 * Math.PI) / 180) }
}

afterEach(() => {
  M.me = null
})

describe("yol üstü menzil", () => {
  test("ilerledikçe gidilen yol kadar azalır, sıfırın altına inmez", () => {
    git(0)
    const y = yol(200)
    menzilKoy(y, 50)
    git(20)
    yolIlerle(y)
    expect(menzilKalan(y)).toBeCloseTo(30, 0)
    git(80)
    yolIlerle(y)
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
    git(20)
    yolIlerle(y)
    const yeni = yol(150, 20)
    menzilAktar(y, yeni)
    expect(menzilKalan(yeni)).toBeCloseTo(30, 0)
    git(20, 10)
    yolIlerle(y)
    menzilAktar(y, yeni)
    expect(menzilKalan(yeni)).toBeLessThan(21)
  })
})
