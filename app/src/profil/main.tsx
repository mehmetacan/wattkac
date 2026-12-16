import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import "../index.css"
import "../harita/harita.css"
import "../kampanyalar/kampanyalar.css"
import "./profil.css"
import { olayBasla } from "@/lib/olay"
import { motorKur, profilOku } from "@/motor/kampanya"
import type { Motor } from "@/motor/kampanya"
import { Profil } from "./Profil"

// Kullanıcı kararı (KURALLAR.md): sayfa yakınlaştırması kapalı
document.addEventListener("gesturestart", e => e.preventDefault(), { passive: false })
document.addEventListener("touchmove", e => { if (e.touches.length > 1) e.preventDefault() }, { passive: false })
addEventListener("wheel", e => { if (e.ctrlKey) e.preventDefault() }, { passive: false })
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {})
olayBasla()

const jsonAl = (u: string) => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)
function Uygulama() {
  const [v, setV] = useState<{ K: Motor | null; hata: boolean }>({ K: null, hata: false })
  useEffect(() => {
    Promise.all(["/kampanyalar.json", "/tarifeler.json", "/uygulamalar.json"].map(jsonAl)).then(([k, t, u]) =>
      setV(k ? { K: motorKur(k, t, u, profilOku()), hata: false } : { K: null, hata: true }))
  }, [])
  return <Profil K={v.K} hata={v.hata} />
}
createRoot(document.getElementById("root")!).render(<StrictMode><Uygulama /></StrictMode>)
