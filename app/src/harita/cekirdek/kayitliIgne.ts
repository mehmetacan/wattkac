// Kayıtlı yerler (Ev, İşyeri, Okul, adı verilen yerler) haritada türünün simgesiyle yuvarlak işaret ve yanında adı olarak
// görünür; dokununca o yer açılır (listenin üstünde kart: rota planla, yol üstü istasyonlar).
import { kayitliOku, type KYer } from "@/lib/kayitliYer"
import { KatmanGrubu, type VektorHarita } from "@/lib/vektorHarita"
import { M } from "./depo"
import { yerAc } from "./yer"

let katman: KatmanGrubu | null = null

const kacis = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c)

function igne(map: VektorHarita, k: KYer) {
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#k-${k.tur}"/></svg>`
  return map.isaretEkle([k.lat, k.lon], {
    icon: {
      className: "kypin",
      html: `<span class="kyp-i">${svg}</span><span class="kyp-a">${kacis(k.ad)}</span>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    },
    title: `${k.ad}${k.alt ? " · " + k.alt : ""}`,
    onClick: () => yerAc({ ad: k.ad, alt: k.alt, lat: k.lat, lon: k.lon, kay: k.tur }),
  })
}

/** Kayıtlı yer işaretlerini yeniden çizer (açılışta ve kayıtlı yerler her değiştiğinde). */
export function kayitliIgneler() {
  const map = M.map
  if (!map) return
  katman ??= new KatmanGrubu()
  katman.clear()
  for (const k of kayitliOku()) katman.add(igne(map, k))
}
