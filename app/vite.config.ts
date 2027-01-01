import path from "node:path"
import { cn as cnTablo } from "cn/vite"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// Geliştirmede veri ve API canlı siteden okunur (aynı yollar, yayında aynı kökenden gelir)
const canli = { target: "https://wattkac.com", changeOrigin: true, secure: true }

const ORTAK =
  /src[\\/](lib[\\/](olay|bicim|metin|depo|surum|sayfa|gb)\.|components[\\/](Kabuk|yerli|simge|GeriBildirimKarti|HataSiniri|ipucu)|harita[\\/]semboller|uygulama[\\/](yol|Uygulama|baslat)|motor[\\/]kampanya[\\/]profil\.)|vite[\\/](preload-helper|modulepreload-polyfill)/

/** Birkaç sayfanın birden yüklediği küçük modüller (profil resmi, giriş, araç ve yer seçimi, sayfa kabuğu, kurulum, bildirim) tek parçada. */
const KUCUK =
  /src[\\/](lib[\\/](kayitliYer|yerAra|bildirim|kurulum|karsilama|veri|marka|medya|sheet)\.|components[\\/](SayfaKabugu|YerSec|AramaListesi)|profil[\\/](ProfilResmi|secenek|degisim|Giris|AracSecici))/

/** Haritanın çekirdeği ve ekranı: asistan rota planından da açıldığı için bölünmesin, tek parçada daha iyi sıkışır. */
const HARITA = /src[\\/]harita[\\/](?!asistan|semboller)/

/** Planlayıcı: rota planı ve asistan yükler, harita açılırken indirilmez. */
const PLAN = /src[\\/](motor[\\/]plan|rota[\\/](ayar|metin)\.|lib[\\/]rotaIstegi\.)/

/** Haritanın ve rota planının ortak parçası: anlık durum, konum. */
const MOTOR =
  /src[\\/](motor[\\/]durum|lib[\\/](haritalar|guzergahBalon|balonYeri|cevre|konumIzni|vektorHarita|haritasiz)\.)/

/** Vektör harita motoru (MapLibre GL): yalnızca harita ve rota planında yüklenir, önbellekte kalır. */
const MAPLIBRE = /node_modules[\\/]maplibre-gl/

/** Sınıf birleştirme tabloları yalnızca sitede geçen sınıflarla kurulur (cn build); içe aktarmalar değişmez. */
const TABLO = path.resolve(import.meta.dirname, "node_modules/.cache/cn-tablo.js")
const kucukTablo: Plugin = {
  name: "wk-cn-tablo",
  apply: "build",
  enforce: "pre",
  resolveId: (id, kim) => (id === "./tables.js" && kim && /[\\/]cn[\\/]dist[\\/]index/.test(kim) ? TABLO : null),
}

/** Küçültme sonrası parçalarda kalan "empty css" ve "@__PURE__" açıklamaları silinir (tarayıcı için anlamsız). */
const aciklamasiz: Plugin = {
  name: "wk-aciklamasiz",
  apply: "build",
  enforce: "post",
  generateBundle(_, paket) {
    for (const d of Object.values(paket))
      if (d.type === "chunk") d.code = d.code.replaceAll(/\/\* (?:empty css|@__PURE__) *\*\//g, "")
  },
}

const nitelik = (html: string, desen: RegExp) => desen.exec(html)?.[1] ?? ""
/** Paylaşılan bağlantının önizlemesi: her bölümün kendi başlığı, açıklaması ve adresiyle. */
const onizleme: Plugin = {
  name: "wk-onizleme",
  transformIndexHtml(html) {
    const og = {
      type: "website",
      site_name: "WattKaç",
      locale: "tr_TR",
      url: nitelik(html, /rel="canonical" href="([^"]+)"/),
      title: nitelik(html, /<title>([^<]+)</),
      description: nitelik(html, /name="description" content="([^"]+)"/),
      image: "https://wattkac.com/og.png",
      "image:width": "1200",
      "image:height": "630",
    }
    return [
      ...Object.entries(og).map(([ad, content]) => ({ tag: "meta", attrs: { property: `og:${ad}`, content } })),
      { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" } },
    ]
  },
}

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
            // Başta durur: onu yükleyen parçanın içine alınmasın
            { name: "harita-motor", test: MAPLIBRE },
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "ortak", minShareCount: 5, test: ORTAK },
            { name: "kucuk", minShareCount: 2, test: KUCUK },
            // Bölümlerin ortak stili ayrı: harita parçasına bağlanırsa öbür sayfalar haritayı da baştan indirir
            { name: "stil", test: /harita[\\/]harita\.css$/ },
            { name: "plan", minShareCount: 2, test: PLAN },
            { name: "motor", minShareCount: 2, test: MOTOR },
            { name: "harita", test: HARITA },
          ],
        },
      },
    },
  },
  plugins: [
    cnTablo({ content: ["src/**/*.{ts,tsx}"], out: TABLO }),
    kucukTablo,
    react(),
    tailwindcss(),
    aciklamasiz,
    onizleme,
  ],
  worker: { plugins: () => [aciklamasiz] },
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
