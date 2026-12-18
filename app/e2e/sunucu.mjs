// E2E test sunucusu: canlıdaki yerleşimi taklit eder.
//   /rota/, /harita/, /app-assets/ → app/dist (React sayfaları; yayında site/ altına kopyalanır)
//   /kampanyalar.json  → data/kampanyalar.json (yayında iş akışı kopyalar)
//   /api/rota          → e2e/veri/rota/<a>_<b>.json (kaydedilmiş yanıt; dış hizmete gidilmez, testler tekrarlanabilir)
//   /api/*             → 404 / hata (yer arama vb.)
//   diğer              → site/ (ana uygulama, veri dosyaları, sw.js, manifest, simgeler)
import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import { extname, join, normalize, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const KOK = resolve(fileURLToPath(import.meta.url), "../../..")
const DIST = join(KOK, "app/dist"),
  SITE = join(KOK, "site"),
  VERI = join(KOK, "app/e2e/veri")
const PORT = Number(process.env.PORT || 4173)
const TUR = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream",
  ".ico": "image/x-icon",
  ".xml": "application/xml",
  ".txt": "text/plain",
}

async function dosya(res, yol, kod = 200) {
  try {
    const st = await stat(yol)
    if (st.isDirectory()) return dosya(res, join(yol, "index.html"), kod)
    res.writeHead(kod, {
      "content-type": TUR[extname(yol)] || "application/octet-stream",
      "cache-control": "no-store",
    })
    res.end(await readFile(yol))
    return true
  } catch {
    return false
  }
}
const json = (res, kod, v) => {
  res.writeHead(kod, { "content-type": "application/json" })
  res.end(JSON.stringify(v))
}
const guvenli = (kok, p) => {
  const y = normalize(join(kok, p))
  return y.startsWith(kok) ? y : null
}

/** /api/* isteklerini yanıtlar. */
async function api(res, p, u) {
  if (p === "/api/rota") {
    const f = guvenli(join(VERI, "rota"), `${u.searchParams.get("a")}_${u.searchParams.get("b")}.json`)
    if (f && (await dosya(res, f))) return
    return json(res, 503, { ok: false, hata: "test verisi yok" })
  }
  if (p === "/api/yer") return json(res, 200, { ok: false, hata: "yer hizmeti" })
  return json(res, 404, { ok: false })
}

const SAYFALAR = ["/rota", "/harita", "/kampanya", "/profil", "/geri"]

/** React sayfaları app/dist'ten: dosya yoksa sayfanın index.html'i, eğik çizgisiz adres yönlendirilir. */
async function sayfa(res, p, kok) {
  if (p === kok) {
    res.writeHead(301, { location: kok + "/" })
    return res.end()
  }
  const f = guvenli(DIST, p.slice(1))
  if (f && (await dosya(res, f))) return true
  return !extname(p) && dosya(res, join(DIST, kok.slice(1), "index.html"))
}

async function yanitla(req, res) {
  const u = new URL(req.url, "http://x")
  const p = decodeURIComponent(u.pathname)
  if (p.startsWith("/api/")) return api(res, p, u)
  if (p === "/kampanyalar.json") return dosya(res, join(KOK, "data/kampanyalar.json"))
  const kok = SAYFALAR.find(x => p === x || p.startsWith(x + "/"))
  if (kok) return sayfa(res, p, kok)
  const f = p.startsWith("/app-assets/") ? guvenli(DIST, p.slice(1)) : guvenli(SITE, p)
  return f ? dosya(res, f) : false
}

createServer(async (req, res) => {
  if ((await yanitla(req, res)) !== false || res.headersSent) return
  res.writeHead(404, { "content-type": "text/plain" })
  res.end("yok")
}).listen(PORT, () => console.log(`E2E sunucusu: http://localhost:${PORT}`))
