// Aralık 2026 güncel şarj kampanyaları: tek sayfa, sade, logolu (post 1080x1350 + hikâye 1080x1920)
// Kullanım: node tools/ozel/aralik_2026_12_toplu.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const MIME = { svg: "image/svg+xml", png: "image/png", webp: "image/webp" }
const L = f =>
  `data:${MIME[f.split(".").pop()]};base64,` +
  fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(
    s =>
      `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")}) format('woff2');font-weight:200 800}`,
  )
  .join("")

const BANKA = [
  ["garanti.svg", "75 TL bonus", "Ovolt'ta 350 TL+ şarjlara"],
  ["yapikredi.svg", "435 TL Worldpuan", "WAT'ta 400 TL+ şarjlara"],
  ["halkbank.svg", "450 TL ParafPara", "350 TL+ şarja 75 TL · Doğal'da %10"],
  ["ziraat.png", "%20 Jest / Bankkart Lira", "Anlaşmalı ağlarda, 750 TL'ye kadar"],
  ["vakifbank.png", "%20 indirim", "Seçili ağlarda · Recycle Card 500 TL"],
  ["qnb.png", "500 TL ParaPuan", "+ Miles&Smiles'ta 1.250 Mil"],
  ["on.png", "%20 iade", "Tüm istasyonlarda, 500 TL'ye kadar"],
  [null, "500 TL MaxiPuan", "TROY kartla 400 TL+ şarjda %20", "İş Bankası"],
  ["shellrecharge.png", "%50 bonus", "Garanti kartıyla 500 TL+ şarja"],
]
const AG = [
  ["astor.webp", "DC 10,90 · AC 8,99", "Tüm istasyonlarda, şartsız", "ASTOR"],
  [null, "DC 9,90 TL/kWh", "Seçili 8 istasyonda", "VARR"],
  ["otopriz.svg", "%30 indirim", "45 ilde 94 seçili istasyonda"],
  ["otowatt.svg", "%25 indirim", "Seçili istasyonlarda · 24 Aralık"],
  ["trugo.png", "%20 indirim", "Togg sahiplerine, DC'de"],
  ["zes.svg", "%10–15 indirim", "Vodafone · TAV · Anadolu Sigorta"],
  ["voltrun.svg", "AC %15 · DC %5", "Evim + İşyerim istasyonlarında"],
  ["wat.svg", "Her salı %10", "Ford sahiplerine %4"],
  ["rotawatt.svg", "Her salı %20", "Uygulamadan, anlaşmalı ağlarda"],
  ["opet.svg", "200 TL market puanı", "Opet Mobil'den şarja, ayda 1"],
  [null, "%20 → %25 → %30", "İlk 3 şarjda · 6 anlaşmalı ağda", "ChargeMate"],
  ["enyakit.png", "15 Starbucks yıldızı", "Her 200 kWh şarja"],
]

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;background:#fff}
.bas{display:flex;align-items:flex-end;justify-content:space-between}
.bas h1{font-weight:800;letter-spacing:-1.5px;line-height:1.05}.bas h1 span{background:#FFD400;border-radius:12px;padding:0 10px 4px}
.wk{display:flex;align-items:center;gap:5px;font-weight:800}.wk b{color:#E5A800}
.ara{font-weight:800;letter-spacing:2px;color:#94A3B8;text-transform:uppercase}
.grid{display:grid;grid-template-columns:1fr 1fr}
.k{display:flex;align-items:center;border:2px solid #EEF1F6;border-radius:20px;background:#fff}
.lg{flex:none;display:flex;align-items:center;justify-content:center}
.lg img{max-width:100%;max-height:100%;object-fit:contain}
.lg i{font-style:normal;font-weight:800;letter-spacing:1px;color:#0F1B3D}
.t b{display:block;font-weight:800;letter-spacing:-.3px;line-height:1.15}
.t span{display:block;color:#5B6680;font-weight:600;line-height:1.25;margin-top:3px}
.alt{color:#94A3B8;font-weight:600;line-height:1.4;text-align:center}`

/** Logo yanındaki yazı küçük; logosuz uzun ad biraz küçültülür. */
function yaziBoyu(ly, logo, yazi) {
  if (logo) return ly * 0.75
  return yazi.length > 6 ? ly * 0.68 : ly
}

function sayfa(H, o) {
  const kart = ([logo, b, s, yazi]) => `<div class="k" style="height:${o.kh}px;padding:0 ${o.pad}px;gap:${o.gap}px">
    <div class="lg" style="width:${o.lw}px;height:${o.lh}px;gap:6px">${logo ? `<img src="${L(logo)}"${yazi ? ` style="max-width:45%"` : ""}>` : ""}${yazi ? `<i style="font-size:${yaziBoyu(o.ly, logo, yazi)}px;color:${logo ? "#0B7A55" : "#0F1B3D"}">${yazi}</i>` : ""}</div>
    <div class="t"><b style="font-size:${o.b}px">${b}</b><span style="font-size:${o.sp}px">${s}</span></div></div>`
  return `<div class="s" style="width:1080px;height:${H}px;padding:${o.ust}px 48px 0">
    <div class="bas"><h1 style="font-size:${o.h1}px">Aralık'ın <span>şarj kampanyaları</span></h1>
      <div class="wk" style="font-size:${o.wk}px"><svg viewBox="0 0 24 24" width="${o.wk + 4}" height="${o.wk + 4}"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div></div>
    <div class="ara" style="font-size:${o.ar}px;margin:${o.arm}px 0 12px">Banka kartları</div>
    <div class="grid" style="gap:${o.g}px">${BANKA.map(kart).join("")}</div>
    <div class="ara" style="font-size:${o.ar}px;margin:${o.arm}px 0 12px">Şarj ağları ve uygulamalar</div>
    <div class="grid" style="gap:${o.g}px">${AG.map(kart).join("")}</div>
    <div class="alt" style="font-size:${o.alt}px;margin-top:${o.altm}px">Katılım koşulları ve tarihler için kurumların resmi sayfalarına bakın · 6 Aralık 2026 · Reklam veya iş birliği değildir · wattkac.com</div></div>`
}
const POST = {
  ust: 58,
  h1: 54,
  wk: 26,
  ar: 17,
  arm: 24,
  g: 11,
  kh: 82,
  pad: 14,
  gap: 14,
  lw: 108,
  lh: 42,
  ly: 24,
  b: 23,
  sp: 16,
  alt: 14,
  altm: 22,
}
const HIK = {
  ust: 230,
  h1: 58,
  wk: 28,
  ar: 20,
  arm: 30,
  g: 12,
  kh: 96,
  pad: 16,
  gap: 16,
  lw: 128,
  lh: 52,
  ly: 28,
  b: 25,
  sp: 18,
  alt: 17,
  altm: 26,
}

const b = await chromium.launch()
async function cek(W, H, govde, dosya) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  await p.setContent(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${govde}</body></html>`,
    { waitUntil: "load" },
  )
  await p.evaluate(() => document.fonts.ready)
  const t = await p.evaluate(() => document.querySelector(".alt").getBoundingClientRect().bottom)
  if (t > H) console.log("UYARI taşma", dosya, t)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, sayfa(1350, POST), path.join(cikti, "toplu/post.jpg"))
await cek(1080, 1920, sayfa(1920, HIK), path.join(cikti, "toplu/hikaye.jpg"))
await b.close()
console.log("bitti")
