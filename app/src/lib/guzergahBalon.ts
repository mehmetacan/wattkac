// Alternatif güzergâhlar (harita yol üstü ve rota planlama): her güzergâhın üstünde süresini ve uzunluğunu yazan balon (yeri: lib/balonYeri.ts).
// Seçili güzergâhın balonu dolu mavi, diğerleri beyaz; balon güzergâhın öbürlerinden en çok ayrıldığı yere konur,
// böylece ortak yol parçasında balonlar üst üste binmez ve hangi çizginin hangi balona ait olduğu görünür.
import L from "leaflet"
import { adet, sure } from "./bicim"
import type { Guz, Yon } from "./balonYeri"

/** Balonun erişilebilir adı. */
export const balonAdi = (g: Guz, secili: boolean) =>
  `${secili ? "Seçili güzergâh" : "Bu güzergâhı seç"}: ${sure(g.dk)}, ${adet(g.km)} km`

/** Balon simgesi: süre kalın, altında km; seçili olan dolu mavi. yon: balon noktanın neresinde. */
export function balonIkon(g: Guz, secili: boolean, yon: Yon = "ust") {
  return L.divIcon({
    className: "gbx",
    html: `<span class="gb y-${yon}${secili ? " sec" : ""}"><b>${sure(g.dk)}</b><small>${adet(g.km)} km</small></span>`,
    iconSize: [0, 0],
  })
}

/** Güzergâh çizgileri: seçili mavi (beyaz kenarlı), diğerleri gri ama belirgin (beyaz kenarlı). */
export const GUZ_KENAR: L.PolylineOptions = { color: "#fff", weight: 10, opacity: 1, interactive: false }
export const GUZ_ALT: L.PolylineOptions = { color: "#8B95A7", weight: 6, opacity: 1, interactive: false }

/** Çizgiye bu kadar yakın dokunuş güzergâhı seçer, px. */
const DOKUN_PX = 28

function cizgiPx(map: L.Map, p: Guz["p"], n: L.Point) {
  const l = p.map(q => map.latLngToLayerPoint(q))
  return Math.min(...l.slice(1).map((b, i) => L.LineUtil.pointToSegmentDistance(n, l[i], b)))
}

/** Dokunulan yere en yakın güzergâh, seçili değilse ve yeterince yakınsa; yoksa -1 (ortak yol parçası seçilinindir). */
export function yakinGuzergah(map: L.Map, alt: Guz[] | null | undefined, ai: number | undefined, yer: L.LatLng) {
  if (!alt || alt.length < 2) return -1
  const n = map.latLngToLayerPoint(yer)
  const d = alt.map(a => cizgiPx(map, a.p, n))
  const i = d.indexOf(Math.min(...d))
  return i !== ai && d[i] <= DOKUN_PX && d[i] + 4 < d[ai ?? 0] ? i : -1
}
