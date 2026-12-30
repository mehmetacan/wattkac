// Sapma: istasyona uğrayıp aynı yola dönmek yolu ne kadar uzatır (/api/sapma). Sonuçlar geldikçe liste yenilenir.
import { uzaklik } from "@/lib/bicim"
import { M } from "./depo"
import { refresh } from "./suzme"
import type { HIst, Yol } from "./tipler"
import { yolAday, yolNokta } from "./yolHesap"

const SAPMA_PAY = 5000
const SAPMA_GRUP = 40
const SAPMA_ESZAMANLI = 3
const yuvarla5 = (v: number) => Math.round(v * 1e5) / 1e5

/** Açık yolun istekleri; yol değişince ya da kapanınca süren istekler bırakılır. */
let istek: { y: Yol; k: AbortController } | null = null
export function sapmaBirak() {
  istek?.k.abort()
  istek = null
}
function istekSinyali(y: Yol) {
  if (istek?.y !== y) {
    sapmaBirak()
    istek = { y, k: new AbortController() }
  }
  return istek.k.signal
}

async function sapmaGrubu(y: Yol, grup: HIst[], yenile: () => void) {
  const l = grup.map(s => {
    const k = y.m.get(s.id)?.[0] ?? 0
    return [s.lat, s.lon, ...yolNokta(y, k - SAPMA_PAY), ...yolNokta(y, k + SAPMA_PAY)].map(yuvarla5)
  })
  const j = (await fetch("/api/sapma", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ l }),
    signal: istekSinyali(y),
  })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)) as { ok?: boolean; l?: unknown[] } | null
  if (M.yol !== y) return false
  grup.forEach((s, n) => {
    const x = j?.ok && Array.isArray(j.l) ? j.l[n] : null
    y.sap.set(s.id, Array.isArray(x) ? (x as [number, number]) : false)
  })
  y.bek = (y.bek || 0) - grup.length
  yenile()
  return true
}
/** Sınırın bütün adaylarının sapması (40'arlı, en çok 3 istek aynı anda); sonuçlar geldikçe liste yenilenir. */
export function sapmaTumu() {
  const y = M.yol
  if (!y || y.duz) return
  istekSinyali(y)
  const iste = M.all.filter(s => {
    const r = y.m.get(s.id)
    return r && yolAday(r, y.kor) && !y.sap.has(s.id)
  })
  for (const s of iste) y.sap.set(s.id, null)
  y.bek = (y.bek || 0) + iste.length
  y.top = (y.top || 0) + iste.length
  let t = 0
  const yenile = () => {
    clearTimeout(t)
    t = window.setTimeout(() => {
      if (M.yol === y) refresh()
    }, 250)
  }
  const gruplar: HIst[][] = []
  for (let i = 0; i < iste.length; i += SAPMA_GRUP) gruplar.push(iste.slice(i, i + SAPMA_GRUP))
  /** Sıradaki grubu ister; yol değişmediyse bir sonrakine geçer. */
  const isle = async (): Promise<void> => {
    const g = gruplar.shift()
    if (g && (await sapmaGrubu(y, g, yenile))) return isle()
  }
  for (let i = 0; i < SAPMA_ESZAMANLI; i++) void isle()
  if (!iste.length) yenile()
}

/** Sapma bilinmiyorsa istasyonun yola kuş uçuşu uzaklığı. */
function yolaUzaklik(s: HIst) {
  if (s.ys === null) return ""
  return s.ys < 150 ? "Yolun hemen yanında" : `Yola ${uzaklik(s.ys)}`
}

/** [ek metre, ek saniye] sapmanın yazısı; 50 m'den kısa ek yol sapma sayılmaz. */
function sapmaSonucu(r: [number, number]) {
  if (r[0] < 50) return r[1] >= 90 ? `Yol uzamıyor · +${Math.round(r[1] / 60)} dk` : "Sapma yok"
  return `+${uzaklik(r[0])} · +${Math.max(1, Math.round(r[1] / 60))} dk sapma`
}

/** Listedeki sapma yazısı. */
export function sapmaTxt(s: HIst) {
  const y = M.yol
  const r = y?.sap.get(s.id)
  if (!y || y.duz || r === false || r === undefined) return yolaUzaklik(s)
  return r === null ? "Sapma hesaplanıyor…" : sapmaSonucu(r)
}
