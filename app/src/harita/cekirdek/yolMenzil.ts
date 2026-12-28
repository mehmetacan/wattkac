// Yol üstü menzil: yalnızca şarjın yettiği kadar ilerideki istasyonlar; menzilin bittiği nokta haritada işaretlenir.
import { adet } from "@/lib/bicim"
import { an } from "@/lib/olay"
import type { HaritaIsareti, SinirGirdi } from "@/lib/vektorHarita"
import { M, PAGE, YMZ, degisti } from "./depo"
import { sigdir, takipBirak } from "./kamera"
import { refresh } from "./suzme"
import type { Yol } from "./tipler"
import { menzilKalan, menzilKoy, yolKalan, yolNokta } from "./yolHesap"

const mz = { isaret: null as HaritaIsareti | null }

const MENZIL_KM = [25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 700, 800, 1000, 1200, 1500]
export const menzilAdim = (y: Yol) => MENZIL_KM.filter(k => k < yolKalan(y) - 10)
/** Metre yuvarlaması: seçilen 50 km, 49,99999 görünmesin. */
const YUVARLAMA_KM = 0.01
/** Kalan menzilin kaydırıcıdaki yeri; en sağ "varışa kadar". */
export function menzilIndeks(y: Yol) {
  const a = menzilAdim(y)
  const km = menzilKalan(y)
  if (km === null) return a.length
  const i = a.findIndex(k => k >= km - YUVARLAMA_KM)
  return i >= 0 ? i : Math.max(0, a.length - 1)
}
/** Menzilin yazısı; yolda ilerledikçe azalır. */
export function menzilYazi(y: Yol) {
  const km = menzilKalan(y)
  if (km === null) return `Varışa kadar · ${adet(yolKalan(y))} km`
  const tam = Math.floor(km + YUVARLAMA_KM)
  return tam > 0 ? `${tam} km'ye kadar` : "Km doldu, yeniden seç"
}
const MENZIL_BEKLE_MS = 180
export function menzilSec(i: number, son: boolean) {
  const y = M.yol
  if (!y) return
  const a = menzilAdim(y)
  menzilKoy(y, i >= a.length ? null : a[i])
  YMZ.surukle = !son
  YMZ.ts = Date.now()
  degisti()
  clearTimeout(YMZ.t)
  YMZ.t = window.setTimeout(
    () => {
      M.shown = PAGE
      refresh()
      menzilOdak()
    },
    son ? 0 : MENZIL_BEKLE_MS,
  )
  if (son) an("filtre", "yol ustu menzil")
}

/** Bulunulan noktadan menzilin son noktasına (seçilmemişse varışa) kadar olan yol parçası; isteğe bağlı oraya sığdırılır. */
export function menzilOdak(sigsin = true) {
  mz.isaret?.remove()
  mz.isaret = null
  const y = M.yol
  if (!y || !M.map) return
  const bas = y.ilk || 0
  const sonM = y.kum[y.kum.length - 1]
  const son = Math.min(y.menzilSon ?? sonM, sonM)
  const u = yolNokta(y, son)
  const p: number[][] = [yolNokta(y, bas), ...y.p.filter((_, i) => y.kum[i] > bas && y.kum[i] < son), u]
  if (menzilKalan(y) !== null)
    mz.isaret = M.map.daireEkle([u[0], u[1]], {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#F59E0B",
      fillOpacity: 1,
      interactive: false,
    })
  if (!sigsin) return
  takipBirak()
  sigdir(sinir(p), 175, { maxZoom: 14 })
}
export const sinir = (p: number[][]): SinirGirdi => {
  const la = p.map(x => x[0])
  const lo = p.map(x => x[1])
  return [
    [Math.min(...la), Math.min(...lo)],
    [Math.max(...la), Math.max(...lo)],
  ]
}
