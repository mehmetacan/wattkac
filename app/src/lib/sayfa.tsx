// Her sayfanın ortak başlangıcı: yakınlaştırma kısıtı, service worker, kullanım sayacı ve React kökü.
import { StrictMode, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { olayBasla } from "./olay"

/** Harita dışında mı (haritada iki parmakla yakınlaştırma açık kalır). */
const haritaDisi = (e: Event) => !(e.target instanceof Element && e.target.closest(".leaflet-container"))

/**
 * Kullanıcı kararı (app/KURALLAR.md): harita dışında sayfa yakınlaştırması kapalı.
 * İki parmak hareketini CSS (touch-action) engeller; iOS Safari onu ve viewport ayarını yok saydığı için
 * gesturestart, masaüstünde ctrl + tekerlek ayrıca durdurulur. touchmove dinlenmez: kaydırmayı yavaşlatır.
 */
function yakinlastirmaKapat() {
  document.addEventListener(
    "gesturestart",
    e => {
      if (haritaDisi(e)) e.preventDefault()
    },
    { passive: false },
  )
  addEventListener(
    "wheel",
    e => {
      if (e.ctrlKey && haritaDisi(e)) e.preventDefault()
    },
    { passive: false },
  )
}

/** Ana siteyle aynı service worker (kapsam: /); çevrimdışı kabuk her sayfadan kurulur. */
function swKaydet() {
  if (!("serviceWorker" in navigator)) return
  if (location.protocol !== "https:" && location.hostname !== "localhost") return
  navigator.serviceWorker.register("/sw.js").catch(() => undefined)
}

/**
 * Yeni sürüm yayımlanınca önbellekten açılan eski sayfa artık sunucuda olmayan bir parçayı isteyebilir:
 * sayfa bir kez yenilenir (aynı dakikada ikinci kez yenilenmez, döngüye girmez).
 */
function parcaHatasi() {
  addEventListener("vite:preloadError", e => {
    const ANAHTAR = "wk.parcaYenile"
    let son = 0
    try {
      son = Number(sessionStorage.getItem(ANAHTAR)) || 0
      if (Date.now() - son < 60_000) return
      sessionStorage.setItem(ANAHTAR, String(Date.now()))
    } catch {
      return
    }
    e.preventDefault()
    location.reload()
  })
}

/** Sık geçilen sayfalar tarayıcı boştayken önceden indirilir; menüden geçiş beklemeden açılır. */
function sayfalariOnceAl() {
  if (!HTMLScriptElement.supports?.("speculationrules")) return
  const s = document.createElement("script")
  s.type = "speculationrules"
  s.textContent = JSON.stringify({
    prefetch: [{ where: { href_matches: "/(harita|kampanya|rota|profil)/*" }, eagerness: "moderate" }],
  })
  document.head.append(s)
}

/** Sayfayı başlatır ve içeriği #root'a çizer. */
export function sayfaAc(icerik: ReactNode) {
  yakinlastirmaKapat()
  parcaHatasi()
  sayfalariOnceAl()
  swKaydet()
  olayBasla()
  const kok = document.getElementById("root")
  if (kok) createRoot(kok).render(<StrictMode>{icerik}</StrictMode>)
}
