import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// Geliştirmede veri ve API canlı siteden okunur (aynı yollar, yayında aynı kökenden gelir)
const canli = { target: "https://wattkac.com", changeOrigin: true, secure: true }

export default defineConfig({
  // Canlıda https://wattkac.com/rota/ altında yayımlanır (yayın iş akışı dist/ → site/rota/)
  base: "/rota/",
  build: { target: "es2022" },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: {
    port: 5173,
    proxy: {
      "/api": canli,
      "/istasyonlar.json": canli,
      "/tarifeler.json": canli,
      "/kampanyalar.json": canli,
      "/araclar.json": canli,
      "/yerler.json": canli,
      "/yukseklik": canli,
      "/icons": canli,
      "/manifest.webmanifest": canli,
    },
  },
})
