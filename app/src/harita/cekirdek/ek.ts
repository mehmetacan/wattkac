// Asistanla söylenen, süzgeç panelinde karşılığı olmayan koşullar: güç sınırı, istenmeyen ağlar, uzaklık, sapma süresi, müsaitlik.
// Etkinken haritada tek çip olarak yazılır ve ✕ ile hepsi kalkar.
import { uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { M } from "./depo"
import type { Istasyon } from "@/motor/veri"
import type { Ek } from "./tipler"

/** "150 kW altı": sınırın kendisi uymaz. */
const altinda = (e: Ek) => !e.dahil && e.enAz === null

/** Gücü bilinmeyen istasyon hiçbir güç koşuluna uymaz. */
function gucDisi(e: Ek, kw: number) {
  if (e.enAz !== null && (e.dahil ? kw < e.enAz : kw <= e.enAz)) return true
  if (e.enCok === null) return false
  return !kw || kw > e.enCok || (altinda(e) && kw === e.enCok)
}

/** Yol üstünde gerçek sapma süresi sınırı aşıyor mu; süresi alınamayan da sayılmaz. */
function sapmaDisi(dk: number | null, s: Istasyon) {
  if (dk === null || !M.yol) return false
  const sp = M.yol.sap.get(s.id)
  return !Array.isArray(sp) || sp[1] > dk * 60
}

export const ekDisi = (e: Ek, s: Istasyon) =>
  gucDisi(e, s.kw || 0) ||
  e.haric.has(s.brand) ||
  (e.yakin !== null && mesafe(M.yer || M.me || M.center, s) > e.yakin) ||
  (e.musait !== null && !e.musait.has(s.id)) ||
  sapmaDisi(e.sapDk, s)

const ustSinir = (e: Ek) => (altinda(e) ? `${e.enCok} kW altı` : `en fazla ${e.enCok} kW`)
const gucAdi = (e: Ek) => [
  e.enAz === null ? "" : `${e.enAz} kW${e.dahil ? " ve üstü" : " üstü"}`,
  e.enCok === null ? "" : ustSinir(e),
]
/** Koşulların okunur hâli: "180 kW ve üstü · Trugo hariç". */
export const ekAd = (e: Ek) =>
  [
    ...gucAdi(e),
    e.haricAd ? `${e.haricAd} hariç` : "",
    e.yakin === null ? "" : `${uzaklik(e.yakin)} içinde`,
    e.sapDk === null ? "" : `sapma en fazla ${e.sapDk} dk`,
    e.musait ? "sorulduğunda müsait" : "",
  ]
    .filter(Boolean)
    .join(" · ")
