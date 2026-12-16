import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "leaflet/dist/leaflet.css"
import "../index.css"
import "./harita.css"
import { olayBasla } from "@/lib/olay"
import { readHash } from "./motor"
import { Harita } from "./Harita"

// Kullanıcı kararı (KURALLAR.md): harita dışında sayfa yakınlaştırması kapalı
const haritaDisi = (e: Event) => !(e.target instanceof Element && e.target.closest(".leaflet-container"))
document.addEventListener("gesturestart", e => { if (haritaDisi(e)) e.preventDefault() }, { passive: false })
document.addEventListener("touchmove", e => { if (e.touches.length > 1 && haritaDisi(e)) e.preventDefault() }, { passive: false })
addEventListener("wheel", e => { if (e.ctrlKey && haritaDisi(e)) e.preventDefault() }, { passive: false })
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {})
olayBasla()
readHash()
createRoot(document.getElementById("root")!).render(<StrictMode><Harita /></StrictMode>)
