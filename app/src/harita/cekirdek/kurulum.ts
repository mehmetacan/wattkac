// Vektör haritanın kurulması ve harita olayları.
import { ilkAbonelik, ilkIzin } from "@/lib/bildirim"
import { karsilamaBitince, karsilamaGerekli } from "@/lib/karsilama"
import { kayitliAbone } from "@/lib/kayitliYer"
import { haritaOlustur } from "@/lib/haritasiz"
import { KatmanGrubu, type VektorHarita } from "@/lib/vektorHarita"
import { basiliTut } from "./basiliTut"
import { kayitliIgneler } from "./kayitliIgne"
import { E, M, VARSAYILAN_MERKEZ, degisti, genis, motor } from "./depo"
import { kamera } from "./kamera"
import { acilis, acilistaKonum, gorunumOku, gorunumYaz, gorunurlukDegisti, sonKonumOku, sonKonumuGoster } from "./konum"
import { hareketBitti, haritaTik } from "./secim"
import { refresh } from "./suzme"
import { loadAll, motorYukle, readHash } from "./veri"
import { takipIptal, yolTik } from "./yol"

const HAREKET_BEKLE_MS = 120

/** İzin pencereleri üst üste binmesin: konum, bildirim sorusu (yalnızca uygulamanın ilk açılışında) yanıtlanınca istenir. */
const konumSor = () => void ilkIzin().then(acilistaKonum)

/** Yol üstündeyken harita hareketinde liste kaydırması korunur. */
function yolHareketi() {
  const y = E.shb?.scrollTop || 0
  refresh()
  requestAnimationFrame(() => {
    if (E.shb) E.shb.scrollTop = y
  })
}

function olaylar(map: VektorHarita) {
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
  const map = haritaOlustur(el, {
    merkez: [merkez.lat, merkez.lon],
    zoom: gor?.z || (son ? 13 : 11),
    minZoom: 4,
    maxZoom: 19,
    zoomDugmesi: genis(),
    atif: false,
  })
  M.map = map
  M.layer = new KatmanGrubu()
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
  if (karsilamaGerekli()) karsilamaBitince(konumSor)
  else konumSor()
  void motorYukle().then(() => ilkAbonelik(motor.K))
  void loadAll()
  setTimeout(() => map.invalidateSize(), 50)
}
