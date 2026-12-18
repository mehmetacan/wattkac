// Filtre penceresindeki uygulama ve marka satırlarının hesapları.
import { fold, trSira } from "@/lib/metin"
import type { Uygulama } from "@/motor/kampanya"
import { M, motor } from "../cekirdek/depo"
import { uygKampVar } from "../cekirdek/kampanya"

export type UygSatiri = {
  id: string
  ad: string
  tamAd: string
  n: number
  secili: boolean
  ilk: Uygulama
}

/** Aynı ağlarda (aynı akım ve ad deseniyle) geçen uygulamaların ortak anahtarı. */
const agAnahtari = (a: Uygulama) =>
  (a.aglar || [])
    .map(x => [x.ag, x.akim || "", x.ad_desen || ""].join("~"))
    .toSorted()
    .join("|") || a.id

function satir(g: Uygulama[], sayi: (id: string) => number): UygSatiri {
  const n = Math.max(...g.map(a => sayi(a.id)))
  const secili = g.find(a => a.id === M.f.uyg)
  const enCok = g.reduce((x, a) => (sayi(a.id) > sayi(x.id) ? a : x))
  return {
    id: (secili || enCok).id,
    ad: g.length > 1 ? g.map(a => a.ad.split(" ")[0]).join(" · ") : g[0].ad,
    tamAd: g.map(a => a.ad).join(", "),
    n,
    secili: !!secili,
    ilk: g[0],
  }
}

/**
 * Uygulama satırları: önce çok ağlı uygulamalar, sonra ağ uygulamaları; aynı ağlarda geçenler tek satırda.
 * Haritadaki alanda istasyonu olmayan (yalnızca uygulama indirimi süzülürken kampanyası olmayan) uygulama gösterilmez.
 */
const sayi = (id: string) => M.uygCnt.get(id) || 0

export function uygSatirlari(): UygSatiri[] {
  const yalnizUyg = M.f.kuy && !M.f.kag && !M.f.kbk
  const gruplar = new Map<string, Uygulama[]>()
  for (const a of motor.K.uygulamalar) {
    const gorunur = sayi(a.id) > 0 && (!yalnizUyg || uygKampVar(a.id))
    if (!gorunur && a.id !== M.f.uyg) continue
    const k = agAnahtari(a)
    gruplar.set(k, [...(gruplar.get(k) || []), a])
  }
  return [...gruplar.values()]
    .map(g => satir(g, sayi))
    .toSorted((a, b) => +(b.ilk.tur === "coklu") - +(a.ilk.tur === "coklu") || b.n - a.n)
}

export type MarkaSatiri = {
  ad: string
  n: number
  secili: boolean
  gorunur: boolean
}
/** Markalar listesinde varsayılan satır sayısı ("Tümünü göster" ile hepsi). */
export const MARKA_ILK = 8

/** Haritadaki alandaki markalar: seçililer üstte, sonra istasyon sayısına göre; aranan ada uymayanlar gizli. */
export function markaSatirlari(): MarkaSatiri[] {
  const sayim = new Map(M.brands)
  for (const b of M.f.brands) if (!sayim.has(b)) sayim.set(b, 0)
  const q = fold(M.mbq.trim())
  return [...sayim]
    .toSorted((x, y) => +M.f.brands.has(y[0]) - +M.f.brands.has(x[0]) || y[1] - x[1] || trSira(x[0], y[0]))
    .map(([ad, n], i) => {
      const secili = M.f.brands.has(ad)
      const gorunur = secili || (q ? fold(ad).includes(q) : M.mbAll || i < MARKA_ILK)
      return { ad, n, secili, gorunur }
    })
}
