// Her sayfanın ortak başlangıcı: yakınlaştırma kısıtı, service worker, kullanım sayacı ve React kökü.
import { StrictMode, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { HataSiniri } from "@/components/HataSiniri"
import { olayBasla } from "./olay"
import { birKezYenile, surumIzle } from "./surum"

/** Harita dışında mı (haritada iki parmakla yakınlaştırma açık kalır). */
const haritaDisi = (e: Event) => !(e.target instanceof Element && e.target.closest(".maplibregl-map"))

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
    if (birKezYenile()) e.preventDefault()
  })
}

/** Sayfayı başlatır ve içeriği #root'a çizer. */
export function sayfaAc(icerik: ReactNode) {
  yakinlastirmaKapat()
  parcaHatasi()
  swKaydet()
  surumIzle()
  olayBasla()
  const kok = document.getElementById("root")
  if (kok)
    createRoot(kok).render(
      <StrictMode>
        <HataSiniri>{icerik}</HataSiniri>
      </StrictMode>,
    )
}
