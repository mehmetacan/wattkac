#!/usr/bin/env node
// ASTOR Şarj'ın istasyon listesini (konum, soket, fiyat, arızalı soketler) kendi haritasından (https://astorsarj.com.tr/harita/) okur ve
// data/aglar/astor_ham.json olarak kaydeder; tools/ag_istasyonlari.py (astor) bu dosyadan data/aglar/astor.json üretir.
//
// Neden tarayıcı: haritanın kullandığı servis (map-api.echargo.com/api/app/list) sunucudan yapılan doğrudan isteklere 404
// veriyor. Kullanıcı kararıyla (10 Aralık 2026) harita sayfası, herhangi bir ziyaretçinin tarayıcısı gibi günde bir kez açılır
// ve sayfanın kendi yaptığı liste isteğinin yanıtı okunur. Ek istek atılmaz, başlık değiştirilmez; giriş, anahtar, oturum yok.
//
// Günde bir: bugün zaten çekildiyse hiçbir şey yapılmaz (--zorla ile her zaman).
// Okunamazsa ya da liste beklenenden kısaysa dosyaya dokunulmaz (önceki kopya korunur) ve çıkış kodu 1 olur.
import { createRequire } from "node:module"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const SAYFA = "https://astorsarj.com.tr/harita/"
const OUT = "data/aglar/astor_ham.json"
const UA = "WattKac/1.0 (+https://wattkac.com; gunluk istasyon listesi)"
const EN_AZ = 200 // cihaz (ünite) sayısı; 10 Aralık 2026'da 554

const bugun = new Date().toISOString().slice(0, 10)
if (!process.argv.includes("--zorla")) {
  try {
    const onceki = JSON.parse(readFileSync(OUT, "utf8")).cekildi
    if (onceki === bugun) {
      console.log(`astor: liste bugün (${onceki}) zaten çekildi`)
      process.exit(0)
    }
  } catch {
    /* dosya yok: çek */
  }
}

const browser = await chromium.launch()
let ham = null,
  durum = null
try {
  const page = await browser.newPage({ userAgent: UA, locale: "tr-TR" })
  // Harita döşemeleri, görseller ve yazı tipleri gereksiz
  await page.route("**/*", r =>
    ["image", "font", "media"].includes(r.request().resourceType()) ||
    /openfreemap|google|gstatic/.test(r.request().url())
      ? r.abort()
      : r.continue(),
  )
  const yanit = page.waitForResponse(r => r.url().includes("/api/app/list"), { timeout: 60000 })
  await page.goto(SAYFA, { waitUntil: "domcontentloaded", timeout: 60000 })
  const r = await yanit
  durum = r.status()
  ham = await r.json()
} catch (e) {
  console.error("astor: sayfa okunamadı:", e.message)
} finally {
  await browser.close()
}

const items = ham && ham.state === 0 && ham.result && Array.isArray(ham.result.items) ? ham.result.items : null
if (!items || items.length < EN_AZ) {
  console.error(
    `astor: liste alınamadı (HTTP ${durum}, ${items ? items.length : 0} kayıt; beklenen ≥${EN_AZ}); önceki kopya korunuyor`,
  )
  process.exit(1)
}
const sayi = v => (typeof v === "number" && Number.isFinite(v) ? v : null)
// Yalnızca istasyon bilgisi tutulur (rezervasyon, işlem, bariyer QR vb. alınmaz). durum: 1 arızalı ("broked"), 2 dolu, 3 boşta
// (çekim anındaki durum; sitede yalnızca arıza kullanılır), bakim: soket bakımda.
const kayitlar = items.map(s => ({
  id: s.id,
  locationId: s.locationId,
  locationName: s.locationName || "",
  displayName: s.displayName || "",
  address: s.address || "",
  latitude: sayi(s.latitude),
  longitude: sayi(s.longitude),
  isPublic: s.isPublic,
  connectors: (s.connectors || []).map(c => ({
    type: c.type,
    power: sayi(c.power),
    energyPrice: sayi(c.tariff && c.tariff.energyPrice),
    durum: c.connectorChargingState,
    bakim: !!c.isUnderMaintenance,
  })),
}))
mkdirSync("data/aglar", { recursive: true })
writeFileSync(OUT, JSON.stringify({ kaynak: SAYFA, cekildi: bugun, sayi: kayitlar.length, items: kayitlar }))
console.log(`astor: ${kayitlar.length} ünite → ${OUT}`)
