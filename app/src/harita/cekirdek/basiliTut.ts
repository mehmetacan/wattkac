// Haritada boş bir yere basılı tutunca (masaüstünde sağ tıkla) o noktaya iğne düşer ve "Seçilen nokta" penceresi açılır:
// oraya gidilebilir ya da kaydedilebilir. İstasyon iğnesinde, açılır pencerede ve düğmelerde başlamaz; parmak kayarsa
// ya da harita oynarsa iptal olur. Android'in uzun basışta ve Leaflet'in iOS'ta ürettiği contextmenu, pencere zaten
// açıksa yok sayılır.
import type { EnBoy, HaritaIsareti, IkonAyar, VektorHarita } from "@/lib/vektorHarita"
import { M, degisti } from "./depo"

const SURE_MS = 550
const OYNAMA_PX = 10
const HARIC = ".maplibregl-marker, .maplibregl-popup, .maplibregl-ctrl"

const haric = (t: EventTarget | null) => t instanceof Element && !!t.closest(HARIC)

let igne: HaritaIsareti | null = null
const IKON: IkonAyar = {
  className: "yerpin",
  html: `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#s-pin"/></svg>`,
  iconSize: [40, 40],
  iconAnchor: [20, 38],
}

function noktaAc(ll: EnBoy) {
  if (M.nokta || !M.map) return
  M.nokta = { lat: +ll.lat.toFixed(6), lon: +ll.lng.toFixed(6) }
  igne = M.map.isaretEkle(ll, { interactive: false, zIndexOffset: 2000, icon: IKON })
  navigator.vibrate?.(15)
  degisti()
}

/** Pencere kapanınca noktanın iğnesi de kalkar. */
export function noktaKapat() {
  M.nokta = null
  igne?.remove()
  igne = null
  degisti()
}

/** Dokunmatik ekranda basılı tutma. */
function dokunma(map: VektorHarita) {
  const el = map.getContainer()
  let zaman = 0
  let bas: { x: number; y: number } | null = null
  const birak = () => {
    clearTimeout(zaman)
    bas = null
  }
  el.addEventListener("pointerdown", e => {
    birak()
    if (!e.isPrimary || e.pointerType === "mouse" || haric(e.target)) return
    const b = { x: e.clientX, y: e.clientY }
    bas = b
    zaman = window.setTimeout(() => {
      bas = null
      const r = el.getBoundingClientRect()
      noktaAc(map.containerPointToLatLng([b.x - r.left, b.y - r.top]))
    }, SURE_MS)
  })
  el.addEventListener("pointermove", e => {
    if (bas && Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > OYNAMA_PX) birak()
  })
  el.addEventListener("pointerup", birak)
  el.addEventListener("pointercancel", birak)
  map.on("movestart zoomstart", birak)
}

/** Basılı tutma ve sağ tık dinleyicilerini haritaya bağlar (bir kez). */
export function basiliTut(map: VektorHarita) {
  dokunma(map)
  map.on("contextmenu", e => {
    if (!haric(e.originalEvent.target)) noktaAc(e.latlng)
  })
}
