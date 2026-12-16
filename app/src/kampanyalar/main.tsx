import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import "../index.css"
import "../harita/harita.css"
import "./kampanyalar.css"
import { olayBasla } from "@/lib/olay"
import { motorKur, profilOku } from "@/motor/kampanya"
import type { Motor } from "@/motor/kampanya"
import { Kampanyalar } from "./Kampanyalar"

// Kullanıcı kararı (KURALLAR.md): sayfa yakınlaştırması kapalı
document.addEventListener("gesturestart", e => e.preventDefault(), { passive: false })
document.addEventListener("touchmove", e => { if (e.touches.length > 1) e.preventDefault() }, { passive: false })
addEventListener("wheel", e => { if (e.ctrlKey) e.preventDefault() }, { passive: false })
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {})
olayBasla()

const jsonAl = (u: string) => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)
function Uygulama() {
  const [v, setV] = useState<{ K: Motor | null; D: any }>({ K: null, D: null })
  useEffect(() => {
    Promise.all(["/kampanyalar.json", "/tarifeler.json", "/uygulamalar.json"].map(jsonAl)).then(([k, t, u]) =>
      setV(k ? { K: motorKur(k, t, u, profilOku()), D: k } : { K: null, D: false }))
  }, [])
  return <Kampanyalar K={v.K} D={v.D} />
}
createRoot(document.getElementById("root")!).render(<StrictMode><Uygulama /></StrictMode>)
