import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// Geliştirmede veri ve API canlı siteden okunur (aynı yollar, yayında aynı kökenden gelir)
const canli = { target: "https://wattkac.com", changeOrigin: true, secure: true }

const ORTAK =
  /src[\\/](lib[\\/](olay|bicim|metin|depo|surum|sayfa|gb)\.|components[\\/](Kabuk|yerli|simge|GeriBildirimKarti|ipucu)|harita[\\/]semboller|uygulama[\\/](yol|Uygulama)|motor[\\/]kampanya[\\/]profil\.)/

/** Birkaç sayfanın birden yüklediği küçük modüller (profil resmi, giriş, araç ve yer seçimi, sayfa kabuğu, kurulum, bildirim) tek parçada. */
const KUCUK =
  /src[\\/](lib[\\/](kayitliYer|yerAra|bildirim|kurulum|karsilama|veri|marka|medya|sheet)\.|components[\\/](SayfaKabugu|YerSec|AramaListesi)|profil[\\/](ProfilResmi|secenek|degisim|Giris|AracSecici))/

export default defineConfig({
  // Çok sayfalı: her taşınan bölüm kendi adresinde (rota/index.html → /rota/, harita/index.html → /harita/).
  // Yayın iş akışı dist/ içeriğini site/'a kopyalar; ortak dosyalar /app-assets/ altında (site/ ile çakışmaz).
  base: "/",
  build: {
    target: "es2022",
    assetsDir: "app-assets",
    rollupOptions: {
      input: {
        rota: path.resolve(import.meta.dirname, "rota/index.html"),
        harita: path.resolve(import.meta.dirname, "harita/index.html"),
        kampanya: path.resolve(import.meta.dirname, "kampanya/index.html"),
        profil: path.resolve(import.meta.dirname, "profil/index.html"),
        geri: path.resolve(import.meta.dirname, "geri/index.html"),
      },
      // React çalışma zamanı ayrı parçada: sürümler arasında değişmez, tarayıcı önbelleğinde kalır.
      output: {
        // Ortak: beş sayfanın hepsinin yüklediği küçük modüller tek parçada (ayrı parçalar daha kötü sıkışır).
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "ortak", minShareCount: 5, test: ORTAK },
            { name: "kucuk", minShareCount: 2, test: KUCUK },
          ],
        },
      },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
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
