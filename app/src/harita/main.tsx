import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "leaflet/dist/leaflet.css"
import "../index.css"
import "./harita.css"
import { olayBasla } from "@/lib/olay"
import { profilOku } from "@/motor/kampanya"
import { lsGet, readHash } from "./motor"
import { Harita } from "./Harita"

// İlk ziyarette hızlı kurulum (kartlar → uygulamalar → araç) henüz ana sitede: oraya gidilir, kurulum kapanınca buraya dönülür.
// Döngüye girmesin diye yalnızca localStorage yazılabiliyorsa ve bu oturumda bir kez.
function kurulumGerek() {
  try {
    if (lsGet("wk.kurulum") || sessionStorage.getItem("wk.obgitti")) return false
    const p = profilOku() || {}
    const bos = !(p.banka || []).length && !(p.ag || []).length && !(p.uyg || []).length && !p.arac && !(p.araclar || []).length
    if (!bos) return false
    localStorage.setItem("wk.lstest", "1"); localStorage.removeItem("wk.lstest")
    sessionStorage.setItem("wk.obgitti", "1")
    return true
  } catch { return false }
}

if (kurulumGerek()) location.replace("/" + (location.hash || "#g=harita"))
else {
  // Kullanıcı kararı (KURALLAR.md): harita dışında sayfa yakınlaştırması kapalı
  const haritaDisi = (e: Event) => !(e.target instanceof Element && e.target.closest(".leaflet-container"))
  document.addEventListener("gesturestart", e => { if (haritaDisi(e)) e.preventDefault() }, { passive: false })
  document.addEventListener("touchmove", e => { if (e.touches.length > 1 && haritaDisi(e)) e.preventDefault() }, { passive: false })
  addEventListener("wheel", e => { if (e.ctrlKey && haritaDisi(e)) e.preventDefault() }, { passive: false })
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {})
  olayBasla()
  readHash()
  createRoot(document.getElementById("root")!).render(<StrictMode><Harita /></StrictMode>)
}
