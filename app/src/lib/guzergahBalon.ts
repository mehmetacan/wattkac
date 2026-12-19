// Alternatif güzergâhlar (harita yol üstü ve rota planlama): her güzergâhın üstünde süresini ve uzunluğunu yazan balon (yeri: lib/balonYeri.ts).
// Seçili güzergâhın balonu dolu mavi, diğerleri beyaz; balon güzergâhın öbürlerinden en çok ayrıldığı yere konur,
// böylece ortak yol parçasında balonlar üst üste binmez ve hangi çizginin hangi balona ait olduğu görünür.
import L from "leaflet"
import { adet, sure } from "./bicim"
import type { Guz } from "./balonYeri"

/** Balonun erişilebilir adı. */
export const balonAdi = (g: Guz, secili: boolean) =>
  `${secili ? "Seçili güzergâh" : "Bu güzergâhı seç"}: ${sure(g.dk)}, ${adet(g.km)} km`

/** Balon simgesi: süre kalın, altında km; seçili olan dolu mavi. */
export function balonIkon(g: Guz, secili: boolean) {
  return L.divIcon({
    className: "gbx",
    html: `<span class="gb${secili ? " sec" : ""}"><b>${sure(g.dk)}</b><small>${adet(g.km)} km</small></span>`,
    iconSize: [0, 0],
  })
}

/** Güzergâh çizgileri: seçili mavi (beyaz kenarlı), diğerleri gri ama belirgin (beyaz kenarlı). */
export const GUZ_KENAR: L.PolylineOptions = { color: "#fff", weight: 10, opacity: 1 }
export const GUZ_ALT: L.PolylineOptions = { color: "#8B95A7", weight: 6, opacity: 1 }
