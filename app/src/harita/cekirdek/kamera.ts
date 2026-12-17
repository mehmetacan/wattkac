// Haritayı programla hareket ettirme: kişinin kaydırmasından ayırt edilir; rotayı izleme.
import type L from "leaflet"
import { M, altPanel, degisti, genis } from "./depo"
import { YAN_PANEL } from "./suzme"

/** Harita programla hareket ettiriliyor (kişi kaydırmıyor). */
export const kamera = { oto: false }

/** Hareketi "programla" olarak işaretler; animasyonlu harekette bayrak `sure` ms sonra iner. */
export function otomatik(f: () => void, sure = 0) {
  kamera.oto = true
  f()
  if (sure) setTimeout(() => (kamera.oto = false), sure)
  else kamera.oto = false
}

/** Sınır kutusuna sığdırır; sol panel (masaüstü) ve alt pencere (telefon) payı eklenir. */
export function sigdir(b: L.LatLngBoundsExpression, ust: number, o: L.FitBoundsOptions = {}) {
  const w = genis()
  otomatik(() =>
    M.map?.fitBounds(b, {
      paddingTopLeft: [w ? YAN_PANEL + 20 : 24, ust],
      paddingBottomRight: [40, altPanel() + 24],
      animate: false,
      ...o,
    }),
  )
}

const IZLEME_ANIMASYON_MS = 400
/** Rotayı izlerken konum, alt pencerenin üstünde kalacak biçimde ortalanır. */
export function takipMerkez(yakin: boolean) {
  const map = M.map
  if (!M.me || !map) return
  const z = yakin ? Math.max(map.getZoom(), 15) : map.getZoom()
  const p = map.project([M.me.lat, M.me.lon], z).add([genis() ? -YAN_PANEL / 2 : 0, altPanel() / 2 - 30])
  otomatik(() => map.setView(map.unproject(p, z), z, { animate: true }), IZLEME_ANIMASYON_MS)
}

export function takipBirak() {
  if (!M.takip) return
  M.takip = false
  degisti()
}
