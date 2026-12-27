// Kayıtlı yerler (Ev, İşyeri, Okul, adı verilen yerler) haritada türünün simgesiyle yuvarlak işaret ve yanında adı olarak
// görünür; dokununca o yer açılır (listenin üstünde kart: rota planla, yol üstü istasyonlar).
import L from "leaflet"
import { kayitliOku, type KYer } from "@/lib/kayitliYer"
import { M } from "./depo"
import { yerAc } from "./yer"

let katman: L.LayerGroup | null = null

const kacis = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c)

function igne(k: KYer) {
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#k-${k.tur}"/></svg>`
  const icon = L.divIcon({
    className: "kypin",
    html: `<span class="kyp-i">${svg}</span><span class="kyp-a">${kacis(k.ad)}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  })
  return L.marker([k.lat, k.lon], { icon, keyboard: false, title: `${k.ad}${k.alt ? " · " + k.alt : ""}` }).on(
    "click",
    () => yerAc({ ad: k.ad, alt: k.alt, lat: k.lat, lon: k.lon, kay: k.tur }),
  )
}

/** Kayıtlı yer işaretlerini yeniden çizer (açılışta ve kayıtlı yerler her değiştiğinde). */
export function kayitliIgneler() {
  const map = M.map
  if (!map) return
  katman ??= L.layerGroup().addTo(map)
  katman.clearLayers()
  for (const k of kayitliOku()) katman.addLayer(igne(k))
}
