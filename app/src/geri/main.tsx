import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "../index.css"
import "../harita/harita.css"
import "../kampanyalar/kampanyalar.css"
import "../profil/profil.css"
import "./geri.css"
import { olayBasla } from "@/lib/olay"
import { Geri } from "./Geri"

// Kullanıcı kararı (KURALLAR.md): sayfa yakınlaştırması kapalı
document.addEventListener("gesturestart", e => e.preventDefault(), { passive: false })
document.addEventListener("touchmove", e => { if (e.touches.length > 1) e.preventDefault() }, { passive: false })
addEventListener("wheel", e => { if (e.ctrlKey) e.preventDefault() }, { passive: false })
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {})
olayBasla()
createRoot(document.getElementById("root")!).render(<StrictMode><Geri /></StrictMode>)
