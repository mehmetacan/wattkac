// Harita matematiği ve kamera sığdırma regresyon testleri: uzun rotalar (Antalya → Van vb.) ve 9 ekran boyutu.
import { describe, expect, test } from "vitest"
import { guvenliBosluk, kesikli, merProj, merUnproj, sinirKutusu, sinirZoom, turkceAd } from "./haritaMat"

const EKRANLAR: [number, number][] = [
  [320, 568],
  [360, 800],
  [375, 812],
  [390, 844],
  [412, 915],
  [430, 932],
  [768, 1024],
  [1366, 768],
  [1920, 1080],
  [844, 390], // yatay telefon
]

const UZUN_ROTALAR: [string, [number, number], [number, number]][] = [
  ["Antalya → Van", [36.889, 30.705], [38.5012, 43.373]],
  ["Antalya → Hakkâri", [36.889, 30.705], [37.5767, 43.7378]],
  ["İstanbul → Kars", [41.0082, 28.9784], [40.6013, 43.0975]],
  ["İzmir → Erzurum", [38.4237, 27.1428], [39.9043, 41.2679]],
  ["Edirne → Hakkâri", [41.6771, 26.5557], [37.5767, 43.7378]],
]

describe("haritaMat — uzun rota sığdırma ve izdüşüm doğruluğu", () => {
  test("tüm uzun Türkiye rotaları 9 ekran boyutunda PlanHarita minZoom=3 (MapLibre 2) ile ekrana sığar", () => {
    for (const [w, h] of EKRANLAR) {
      const genis = w >= 768
      const rawPad = genis
        ? {
            paddingTopLeft: [440, 110] as [number, number],
            paddingBottomRight: [40, 40] as [number, number],
          }
        : {
            paddingTopLeft: [24, 120] as [number, number],
            paddingBottomRight: [24, Math.round(h * 0.48) + 16] as [number, number],
          }
      const pad = guvenliBosluk(rawPad, w, h)
      expect(pad.left + pad.right).toBeLessThanOrEqual(w * 0.8 + 1)
      expect(pad.top + pad.bottom).toBeLessThanOrEqual(h * 0.8 + 1)

      for (const [, bas, son] of UZUN_ROTALAR) {
        const s = sinirKutusu([bas, son])
        const z = sinirZoom(s, [w, h], pad, 16)
        // PlanHarita minZoom=3 (MapLibre 2) sığdırmayı kırpmamalı
        expect(z).toBeGreaterThanOrEqual(3)

        // Hesaplanan zoom ile başlangıç ve varış noktaları kullanılabilir piksel aralığına sığmalı
        const pBas = merProj(bas, z)
        const pSon = merProj(son, z)
        const genislik = Math.abs(pSon.x - pBas.x)
        const yukseklik = Math.abs(pSon.y - pBas.y)
        expect(genislik).toBeLessThanOrEqual(w - pad.left - pad.right + 0.5)
        expect(yukseklik).toBeLessThanOrEqual(h - pad.top - pad.bottom + 0.5)
      }
    }
  })

  test("Antalya → Van 390x844 ekranda eski minZoom=6 (MapLibre 5) ile taşarken minZoom=3 ile sığar", () => {
    const s = sinirKutusu([
      [36.889, 30.705],
      [38.5012, 43.373],
    ])
    const pad = guvenliBosluk({ paddingTopLeft: [24, 120], paddingBottomRight: [24, 421] }, 390, 844)
    const gerekenZ = sinirZoom(s, [390, 844], pad, 16)
    expect(gerekenZ).toBeLessThan(6) // Eski minZoom=6'nın kırptığını kanıtlar
    expect(gerekenZ).toBeGreaterThanOrEqual(4) // Hem PlanHarita (minZoom=3) hem ana harita (minZoom=4) sığdırır
  })

  test("Web Mercator ileri-geri dönüşümü WGS84 doğruluğunu 1e-6 derece altında korur", () => {
    const noktalar: [number, number][] = [
      [36.889, 30.705],
      [41.0082, 28.9784],
      [38.5012, 43.373],
    ]
    for (const [lat, lng] of noktalar) {
      const geri = merUnproj(merProj([lat, lng], 15), 15)
      expect(Math.abs(geri.lat - lat)).toBeLessThan(1e-6)
      expect(Math.abs(geri.lng - lng)).toBeLessThan(1e-6)
    }
  })
})

test("kesikli çizgi: piksel deseni çizgi kalınlığına bölünür", () => {
  expect(kesikli("8 10", 5)).toEqual([1.6, 2])
})

describe("yer adları", () => {
  test("yer adı yazan katman önce Türkçe adı kullanır", () => {
    const k = turkceAd({ id: "yer", layout: { "text-size": 12, "text-field": ["coalesce", ["get", "name_en"]] } })
    expect(k).toEqual({
      id: "yer",
      layout: {
        "text-size": 12,
        "text-field": ["coalesce", ["get", "name:tr"], ["get", "name:latin"], ["get", "name"]],
      },
    })
  })

  test("yol numarası ve yazısız katman değişmez", () => {
    const yol = { id: "yol", layout: { "text-field": ["to-string", ["get", "ref"]] } }
    expect(turkceAd(yol)).toBe(yol)
    const su = { id: "su" }
    expect(turkceAd(su)).toBe(su)
  })
})
