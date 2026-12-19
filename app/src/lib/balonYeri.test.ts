import { describe, expect, it } from "vitest"
import { balonYeri, balonYerleri } from "./balonYeri"

type C = [number, number][]
// Aynı yerden çıkıp aynı yere varan iki güzergâh: biri doğudan (boylam 31), biri batıdan (boylam 29) dolaşır
const ortak: C = [
  [37, 30],
  [37.5, 30],
]
const son: C = [
  [40.5, 30],
  [41, 30],
]
const dogu: C = [...ortak, [38.5, 31], [39.5, 31], ...son]
const bati: C = [...ortak, [38.5, 29], [39.5, 29], ...son]

describe("güzergâh balonu", () => {
  it("tek güzergâhta ortaya konur", () => {
    expect(balonYeri(dogu, [])).toEqual(dogu[3])
  })

  it("ortak parçaya değil, güzergâhın öbüründen ayrıldığı yere konur", () => {
    const [d, b] = balonYerleri([
      { p: dogu, km: 500, dk: 300 },
      { p: bati, km: 520, dk: 320 },
    ])
    expect(d[1]).toBe(31)
    expect(b[1]).toBe(29)
  })
})
