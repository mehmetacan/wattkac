// Kayıtlı yerler (Ev, İşyeri, Okul, adı verilen yerler) haritada türünün simgesiyle yuvarlak işaret ve yanında adı olarak
// görünür; dokununca o yer açılır (listenin üstünde kart: rota planla, yol üstü istasyonlar).
import L from "leaflet"
import { kayitliOku, type KTur, type KYer } from "@/lib/kayitliYer"
import { M } from "./depo"
import { yerAc } from "./yer"

/** Lucide simgeleri (ISC): Profilim ve aramadaki kayıtlı yer simgeleriyle aynı (components/YerSec → KAY_IKON). */
const SIMGE: Record<KTur, string> = {
  ev: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  is: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  okul: '<path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M18 4.933V21"/><path d="m4 6 7.106-3.79a2 2 0 0 1 1.788 0L20 6"/><path d="m6 11-3.52 2.147a1 1 0 0 0-.48.854V19a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a1 1 0 0 0-.48-.853L18 11"/><path d="M6 4.933V21"/><circle cx="12" cy="9" r="2"/>',
  diger:
    '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
}

let katman: L.LayerGroup | null = null

const kacis = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c)

function igne(k: KYer) {
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIMGE[k.tur]}</svg>`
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
