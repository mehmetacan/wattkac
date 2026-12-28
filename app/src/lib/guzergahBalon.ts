// Alternatif güzergâhlar (harita yol üstü ve rota planlama): seçili olmayan güzergâhın üstünde süresini ve uzunluğunu
// yazan balon (yeri: lib/balonYeri.ts). Seçili güzergâhın balonu yoktur (23 Aralık 2026, kullanıcı kararı): yolundaki istasyonları örtüyordu.
// Balon güzergâhın öbürlerinden en çok ayrıldığı yere konur,
// böylece ortak yol parçasında balonlar üst üste binmez ve hangi çizginin hangi balona ait olduğu görünür.
import { adet, sure } from "./bicim"
import type { Guz, Yon } from "./balonYeri"
import {
  parcaMesafesi,
  type CizgiAyar,
  type EnBoy,
  type IkonAyar,
  type Piksel,
  type VektorHarita,
} from "./vektorHarita"

/** Balonun erişilebilir adı. */
export const balonAdi = (g: Guz) => `Bu güzergâhı seç: ${sure(g.dk)}, ${adet(g.km)} km`

/** Balon simgesi: süre kalın, altında km. yon: balon noktanın neresinde. */
export function balonIkon(g: Guz, yon: Yon = "ust"): IkonAyar {
  return {
    className: "gbx",
    html: `<span class="gb y-${yon}"><b>${sure(g.dk)}</b><small>${adet(g.km)} km</small></span>`,
    iconSize: [0, 0],
  }
}

/** Güzergâh çizgileri: seçili mavi (beyaz kenarlı), diğerleri gri ama belirgin (beyaz kenarlı). */
export const GUZ_KENAR: CizgiAyar = { color: "#fff", weight: 10, opacity: 1 }
export const GUZ_ALT: CizgiAyar = { color: "#8B95A7", weight: 6, opacity: 1 }

/** Çizgiye bu kadar yakın dokunuş güzergâhı seçer, px. */
const DOKUN_PX = 28

function cizgiPx(map: VektorHarita, p: Guz["p"], n: Piksel) {
  const l = p.map(q => map.latLngToLayerPoint(q))
  return Math.min(...l.slice(1).map((b, i) => parcaMesafesi(n, l[i], b)))
}

/** Dokunulan yere en yakın güzergâh, seçili değilse ve yeterince yakınsa; yoksa -1 (ortak yol parçası seçilinindir). */
export function yakinGuzergah(map: VektorHarita, alt: Guz[] | null | undefined, ai: number | undefined, yer: EnBoy) {
  if (!alt || alt.length < 2) return -1
  const n = map.latLngToLayerPoint(yer)
  const d = alt.map(a => cizgiPx(map, a.p, n))
  const i = d.indexOf(Math.min(...d))
  return i !== ai && d[i] <= DOKUN_PX && d[i] + 4 < d[ai ?? 0] ? i : -1
}
