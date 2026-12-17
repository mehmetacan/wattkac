// Powerşarj Yıl Sonu Şarj Fırsatı — tüm istasyonlarda AC 9,90 / DC 10,90 (post 1080x1350 + hikâye 1080x1920)
// Kullanım: node tools/ozel/aralik_2026_12_powersarj.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const LOGO =
  "data:image/svg+xml;base64," + fs.readFileSync(path.join(KOK, "tools/ozel/logolar/powersarj.svg")).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(
    s =>
      `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")}) format('woff2');font-weight:200 800}`,
  )
  .join("")
const TURKUAZ = "#00AEA0"

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D}
.s{position:relative;background:#F4F6FA;display:flex;flex-direction:column;align-items:center;text-align:center;overflow:hidden}
.s:before{content:"";position:absolute;width:900px;height:900px;border-radius:50%;background:radial-gradient(circle,rgba(0,174,160,.13),rgba(0,174,160,0) 65%);top:-330px;left:90px}
.wk{position:absolute;top:40px;right:48px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:26px}.wk b{color:#E5A800}
.logo img{width:100%;display:block}
.rozet{display:inline-block;background:#0F1B3D;color:#FFD400;font-weight:800;letter-spacing:3px;border-radius:999px}
h1{font-weight:800;letter-spacing:-2px;line-height:1.05}h1 span{display:inline-block;background:#FFD400;border-radius:18px;padding:0 20px 10px;margin-top:10px;transform:rotate(-1.5deg)}
.alt1{font-weight:700;color:#5B6680}
.kartlar{display:flex;width:100%}
.k{flex:1;background:#fff;border-radius:28px;border:3px solid #E6EAF2;border-top:12px solid ${TURKUAZ};display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(15,27,61,.06)}
.tip{font-weight:800;letter-spacing:4px;color:${TURKUAZ}}
.fy{font-weight:800;letter-spacing:-3px;line-height:1}.fy small{display:block;font-size:.26em;letter-spacing:0;margin-top:6px;color:#5B6680}
.eski{font-weight:700;color:#8792A8}.eski s{text-decoration-thickness:3px;text-decoration-color:#E5484D}
.tarih{display:inline-flex;align-items:center;gap:12px;background:#fff;border:3px solid #0F1B3D;border-radius:999px;font-weight:800}
.not{color:#8792A8;font-weight:600;line-height:1.4}`

function sayfa(H, o) {
  const kart = (tip, fiyat, eski) => `<div class="k" style="height:${o.kh}px;gap:${o.kg}px">
    <div class="tip" style="font-size:${o.tp}px">${tip}</div>
    <div class="fy" style="font-size:${o.fy}px">${fiyat}<small>TL/kWh</small></div>
    <div class="eski" style="font-size:${o.es}px">Liste fiyatı <s>${eski}</s></div></div>`
  return `<div class="s" style="width:1080px;height:${H}px;padding:${o.ust}px 64px 0">
    <div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>
    <div class="logo" style="width:${o.lw}px;position:relative">${`<img src="${LOGO}">`}</div>
    <div class="rozet" style="font-size:${o.rz}px;padding:10px 26px;margin-top:${o.rzm}px">TÜM İSTASYONLARDA</div>
    <h1 style="font-size:${o.h1}px;margin-top:${o.h1m}px">Yıl sonuna kadar<br><span>indirimli şarj!</span></h1>
    <div class="alt1" style="font-size:${o.a1}px;margin:${o.a1m}px 0 ${o.km}px">Kod yok, üyelik koşulu yok · fiyat şarjda otomatik</div>
    <div class="kartlar" style="gap:${o.g}px">${kart("AC", "9,90", "11,19")}${kart("DC", "10,90", "13,99")}</div>
    <div class="tarih" style="font-size:${o.tr}px;padding:14px 30px;margin-top:${o.trm}px">10 Aralık 2026 – 1 Ocak 2027</div>
    <div class="not" style="font-size:${o.nt}px;margin-top:${o.ntm}px">Kampanya 2 Ocak 2027 saat 00.00'a kadar · Kaynak: Powerşarj resmi duyurusu ve powersarj.com<br>Reklam veya iş birliği değildir · wattkac.com</div></div>`
}
const POST = {
  ust: 120,
  lw: 560,
  rz: 22,
  rzm: 34,
  h1: 86,
  h1m: 22,
  a1: 26,
  a1m: 20,
  km: 36,
  g: 24,
  kh: 350,
  kg: 10,
  tp: 30,
  fy: 124,
  es: 24,
  tr: 28,
  trm: 34,
  nt: 18,
  ntm: 26,
}
const HIK = {
  ust: 300,
  lw: 680,
  rz: 26,
  rzm: 44,
  h1: 104,
  h1m: 28,
  a1: 30,
  a1m: 24,
  km: 56,
  g: 26,
  kh: 430,
  kg: 14,
  tp: 36,
  fy: 140,
  es: 28,
  tr: 34,
  trm: 48,
  nt: 21,
  ntm: 40,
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
  const t = await p.evaluate(() => document.querySelector(".not").getBoundingClientRect().bottom)
  if (t > H - 30) console.log("UYARI taşma", dosya, t)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, sayfa(1350, POST), path.join(cikti, "powersarj/post.jpg"))
await cek(1080, 1920, sayfa(1920, HIK), path.join(cikti, "powersarj/hikaye.jpg"))
await b.close()
console.log("bitti")
