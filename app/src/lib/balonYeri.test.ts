import { describe, expect, it } from "vitest"
import { balonAdaylari, balonDiz, balonYerleri } from "./balonYeri"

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

// Bir derece 100 px; ekran güzergâhlardan geniş
const OLCU = { px: (q: [number, number]) => ({ x: q[1] * 100, y: -q[0] * 100 }), ekran: { x: 800, y: 800 } }
const DURAK = { x0: -18, x1: 18, y0: -18, y1: 18 }

describe("güzergâh balonu", () => {
  it("tek güzergâhta ortaya konur", () => {
    expect(balonYerleri([{ p: dogu, km: 500, dk: 300 }])).toEqual([dogu[3]])
  })

  it("ortak parçaya değil, güzergâhın öbüründen ayrıldığı yere konur", () => {
    const [d, b] = balonYerleri([
      { p: dogu, km: 500, dk: 300 },
      { p: bati, km: 520, dk: 320 },
    ])
    expect(d[1]).toBe(31)
    expect(b[1]).toBe(29)
  })

  const ikisi = balonAdaylari([
    { p: dogu, km: 500, dk: 300 },
    { p: bati, km: 520, dk: 320 },
  ])

  it("şarj durağını örtmez: durak balonun altında kalacaksa balon yana açılır", () => {
    const [ilk] = balonDiz(ikisi, [], OLCU)
    expect(ilk.yon).toBe("ust")
    const ustunde: [number, number] = [ilk.yer[0] + 0.45, ilk.yer[1]]
    const [d, b] = balonDiz(ikisi, [{ yer: ustunde, alan: DURAK }], OLCU)
    expect(d).toEqual({ yer: ilk.yer, yon: "sag" })
    expect(b.yer[1]).toBe(29)
  })

  it("durak en iyi noktanın kendisindeyse balon yolun başka noktasına kayar", () => {
    const [ilk] = balonDiz(ikisi, [], OLCU)
    const [d] = balonDiz(ikisi, [{ yer: ilk.yer, alan: DURAK }], OLCU)
    expect(d.yer).not.toEqual(ilk.yer)
    expect(dogu).toContainEqual(d.yer)
  })

  it("ekrandan taşacak yana açılmaz", () => {
    const [ilk] = balonDiz(ikisi, [], OLCU)
    const ustunde: [number, number] = [ilk.yer[0] + 0.45, ilk.yer[1]]
    const [d] = balonDiz(ikisi, [{ yer: ustunde, alan: DURAK }], { ...OLCU, ekran: { x: 300, y: 800 } })
    expect(d).toEqual({ yer: ilk.yer, yon: "sol" })
  })

  it("öbür balon tek boş yeri kaparsa yer bulamayan öne alınır", () => {
    // Birincinin iki, ikincinin yalnızca bir uygun noktası var ve o nokta birincinin en iyi yeri
    const ortadaki: [number, number] = [39, 31]
    const uzak: [number, number] = [36, 31]
    const [a, b] = balonDiz([[ortadaki, uzak], [ortadaki]], [], { ...OLCU, ekran: { x: 110, y: 0 } })
    expect(b.yer).toEqual(ortadaki)
    expect(a.yer).toEqual(uzak)
  })

  it("hafif işaretlerden kaçar; yer kalmazsa yalnızca onları örter", () => {
    const [ilk] = balonDiz(ikisi, [], OLCU)
    const ustunde: [number, number] = [ilk.yer[0] + 0.45, ilk.yer[1]]
    const [d] = balonDiz(ikisi, [{ yer: ustunde, alan: DURAK, hafif: true }], OLCU)
    expect(d).toEqual({ yer: ilk.yer, yon: "sag" })
    const her = [...dogu, ...bati].map(yer => ({ yer, alan: { x0: -200, x1: 200, y0: -200, y1: 200 }, hafif: true }))
    const [e] = balonDiz(ikisi, [...her, { yer: ustunde, alan: DURAK }], OLCU)
    expect(e).toEqual({ yer: ilk.yer, yon: "sag" })
  })

  it("her yer doluysa en iyi yerin üstünde kalır", () => {
    const l = balonAdaylari([{ p: dogu, km: 500, dk: 300 }])
    const hepsi = dogu.map(yer => ({ yer, alan: DURAK }))
    expect(balonDiz(l, hepsi, OLCU)).toEqual([{ yer: dogu[3], yon: "ust" }])
  })
})
