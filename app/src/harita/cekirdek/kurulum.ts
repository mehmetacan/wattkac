// Leaflet haritasının kurulması ve harita olayları.
import L from "leaflet"
import { karsilamaBitince, karsilamaGerekli } from "@/lib/karsilama"
import { kayitliAbone } from "@/lib/kayitliYer"
import { basiliTut } from "./basiliTut"
import { kayitliIgneler } from "./kayitliIgne"
import { E, M, VARSAYILAN_MERKEZ, degisti, genis } from "./depo"
import { kamera } from "./kamera"
import { acilis, acilistaKonum, gorunumOku, gorunumYaz, gorunurlukDegisti, sonKonumOku, sonKonumuGoster } from "./konum"
import { hareketBitti, haritaTik } from "./secim"
import { refresh } from "./suzme"
import { loadAll, readHash } from "./veri"
import { takipIptal, yolTik } from "./yol"

const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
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
      gorunumYaz(map)
      const c = map.getCenter()
      M.center = { lat: c.lat, lon: c.lng }
      if (M.yol) yolHareketi()
      else hareketBitti(refresh)
    }, HAREKET_BEKLE_MS)
  })
  map.on("click", e => yolTik(e.latlng) || haritaTik())
  basiliTut(map)
}

/** Haritayı kurar, veriyi yükler ve konumu ister (bir kez). */
export function haritaKur(el: HTMLElement) {
  if (M.map) return
  // Bölümün kodu önceden inmiş olabilir: bağlantıdaki kampanya ("haritada gör") o sırada adreste yoktu
  readHash()
  // Sayfalar arasında dönüşte harita kaldığı görünümden açılır (konum gelince oraya atlamaz); yoksa son konumdan
  const gor = gorunumOku()
  const son = gor ?? sonKonumOku()
  acilis.k = son
  acilis.oynadi = !!gor
  const merkez = son ?? VARSAYILAN_MERKEZ
  const map = L.map(el, {
    zoomControl: genis(),
    // Atıf haritanın kendi köşesinde değil, alt pencerenin üstünde (Harita.tsx → Atif): telefonda harita pencerenin altına uzanıyor
    attributionControl: false,
    minZoom: 6,
    zoomSnap: 1,
    wheelPxPerZoomLevel: 90,
  })
  map.setView([merkez.lat, merkez.lon], gor?.z || (son ? 13 : 11))
  M.map = map
  L.tileLayer(TILE, {
    maxZoom: 19,
    updateWhenIdle: false,
    updateWhenZooming: false,
    updateInterval: 120,
    keepBuffer: 4,
  }).addTo(map)
  M.layer = L.layerGroup().addTo(map)
  M.center = { ...merkez }
  olaylar(map)
  document.addEventListener("visibilitychange", gorunurlukDegisti)
  // Başka sayfaya geçerken görünüm kaydedilir (harita hiç kaydırılmadıysa da dönüşte aynı yerden açılsın)
  addEventListener("pagehide", () => gorunumYaz(map))
  kayitliIgneler()
  kayitliAbone(() => {
    kayitliIgneler()
    degisti()
  })
  // Konum veriyi beklemez: son konum hemen çizilir, taze konum istenirken istasyonlar paralel yüklenir
  sonKonumuGoster()
  // Karşılama ekranı açıkken telefonun konum izni penceresi üstüne binmesin
  if (karsilamaGerekli()) karsilamaBitince(() => void acilistaKonum())
  else void acilistaKonum()
  void loadAll()
  setTimeout(() => map.invalidateSize(), 50)
}
