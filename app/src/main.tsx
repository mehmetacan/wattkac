import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"

// Kullanıcı kararı (KURALLAR.md): harita dışında sayfa yakınlaştırması kapalı. iOS Safari viewport'taki user-scalable=no'yu yok saydığı için
// iki parmak hareketi ve ctrl+tekerlek harita dışında engellenir.
const haritaDisi = (e: Event) => !(e.target instanceof Element && e.target.closest(".leaflet-container"))
document.addEventListener("gesturestart", e => { if (haritaDisi(e)) e.preventDefault() }, { passive: false })
document.addEventListener("touchmove", e => { if (e.touches.length > 1 && haritaDisi(e)) e.preventDefault() }, { passive: false })
addEventListener("wheel", e => { if (e.ctrlKey && haritaDisi(e)) e.preventDefault() }, { passive: false })

// Ana siteyle aynı service worker (kapsam: /). Doğrudan /rota/ ile açan da çevrimdışı kabuğu alır.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("/sw.js").catch(() => {})

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)
