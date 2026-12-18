// Leaflet haritasının kurulması ve harita olayları.
import L from "leaflet"
import { kayitliAbone } from "@/lib/kayitliYer"
import { basiliTut } from "./basiliTut"
import { kayitliIgneler } from "./kayitliIgne"
import { E, M, VARSAYILAN_MERKEZ, degisti, genis } from "./depo"
import { kamera } from "./kamera"
import { acilis, gorunurlukDegisti, locate, sonKonumOku } from "./konum"
import { hareketBitti, haritaTik } from "./secim"
import { refresh } from "./suzme"
import { loadAll } from "./veri"
import { takipIptal } from "./yol"

const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
const TILE_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
const HAREKET_BEKLE_MS = 120

/** Yol üstündeyken harita hareketinde liste kaydırması korunur. */
function yolHareketi() {
  const y = E.shb?.scrollTop || 0
  refresh()
  requestAnimationFrame(() => {
    if (E.shb) E.shb.scrollTop = y
  })
}

function olaylar(map: L.Map) {
  map.on("dragstart zoomstart", () => {
    if (acilis.k && !kamera.oto) acilis.oynadi = true
  })
  map.on("dragstart", takipIptal)
  // Liste, sayılar ve işaretler hareket bitince (kısa bir beklemeyle) yeniden hesaplanır
  let t = 0
  map.on("moveend zoomend", () => {
    clearTimeout(t)
    t = window.setTimeout(() => {
      const c = map.getCenter()
      M.center = { lat: c.lat, lon: c.lng }
      if (M.yol) yolHareketi()
      else hareketBitti(refresh)
    }, HAREKET_BEKLE_MS)
  })
  map.on("click", haritaTik)
  basiliTut(map)
}

/** Haritayı kurar, veriyi yükler ve konumu ister (bir kez). */
export function haritaKur(el: HTMLElement) {
  if (M.map) return
  const son = sonKonumOku()
  acilis.k = son
  const merkez = son ?? VARSAYILAN_MERKEZ
  const map = L.map(el, {
    zoomControl: genis(),
    attributionControl: true,
    minZoom: 6,
    zoomSnap: 1,
    wheelPxPerZoomLevel: 90,
  })
  map.setView([merkez.lat, merkez.lon], son ? 13 : 11)
  M.map = map
  L.tileLayer(TILE, {
    maxZoom: 19,
    attribution: TILE_ATTR,
    updateWhenIdle: false,
    updateWhenZooming: false,
    updateInterval: 120,
    keepBuffer: 4,
  }).addTo(map)
  M.layer = L.layerGroup().addTo(map)
  M.center = { ...merkez }
  olaylar(map)
  document.addEventListener("visibilitychange", gorunurlukDegisti)
  kayitliIgneler()
  kayitliAbone(() => {
    kayitliIgneler()
    degisti()
  })
  void loadAll().then(() => locate(true))
  setTimeout(() => map.invalidateSize(), 50)
}
