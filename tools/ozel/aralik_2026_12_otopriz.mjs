// Aralık 2026: Otopriz seçili 94 istasyonda %30 (AC+DC) → otopriz/post1..4.jpg, otopriz/hikaye.jpg
// Logo büyük ve ortada (köşedeki logo Instagram profil ızgarasında kırpılıyor).
// Liste: data/secili_istasyonlar.json → otopriz
// Kullanım: node tools/ozel/aralik_2026_12_otopriz.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const LOGO =
  "data:image/svg+xml;base64," + fs.readFileSync(path.join(KOK, "tools/ozel/logolar/otopriz.svg")).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const f = path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)
    return fs.existsSync(f)
      ? `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format('woff2');font-weight:200 800}`
      : ""
  })
  .join("")
const IST = JSON.parse(fs.readFileSync(path.join(KOK, "data/secili_istasyonlar.json"), "utf8")).otopriz.istasyonlar
const IL = []
for (const s of IST) {
  let g = IL.find(x => x.il === s.il)
  if (!g) IL.push((g = { il: s.il, l: [] }))
  g.l.push(s)
}
const NI = IST.length,
  NIL = IL.length

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,'Plus Jakarta Sans',sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;overflow:hidden;background:radial-gradient(700px 420px at 100% 0,rgba(255,212,0,.16),transparent 70%),radial-gradient(600px 420px at 0 100%,rgba(14,116,144,.07),transparent 70%),#fff}
.wk{display:flex;align-items:center;justify-content:center;gap:6px;font-size:32px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
.chip{display:inline-block;font-weight:800;background:#0F1B3D;color:#fff;border-radius:999px}
.vur{background:#FFD400;border-radius:22px;display:inline-block;font-weight:800}
.alt{position:absolute;left:70px;right:70px;bottom:40px;font-size:16px;color:#7A869C;line-height:1.45;text-align:center}.alt b{color:#0F1B3D}
.lc{background:#fff;border:2px solid #E3E8F0;border-radius:40px;box-shadow:0 18px 50px rgba(15,27,61,.08);display:flex;align-items:center;justify-content:center}
.cols{column-count:2;column-gap:44px}
.ilb{break-inside:avoid;margin-bottom:16px}
.ilb h4{font-size:23px;font-weight:800;border-bottom:3px solid #0F1B3D;padding-bottom:4px;margin-bottom:4px;display:flex;justify-content:space-between}
.ilb h4 span{color:#047857;font-size:18px}
.ilb div{font-size:19.5px;line-height:1.5;display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #EEF1F6}
.ilb div b{font-weight:700}.ilb div i{font-style:normal;color:#5B6680;white-space:nowrap}`

const WK = `<div class="wk"><svg viewBox="0 0 24 24" width="36" height="36"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const ALT = `<div class="alt">Kaynak: otopriz.com.tr kampanya detayları · 1 Aralık 2026 itibarıyla. Diğer indirimlerle birleşmez; <b>şarjdan önce uygulamadan kontrol edin.</b> Reklam veya iş birliği değildir. @wattkac</div>`

// Kapak: logo büyük, ortada
const kapak =
  h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;padding:${h ? 200 : 130}px 70px 0;text-align:center">${WK}
  <div class="lc" style="margin:${h ? 120 : 64}px auto 0;width:860px;height:${h ? 330 : 290}px"><img src="${LOGO}" style="width:700px"></div>
  <div style="margin-top:${h ? 80 : 50}px"><span class="chip" style="font-size:30px;padding:10px 28px">Aralık boyunca · 31 Aralık'a kadar</span></div>
  <div style="font-size:${h ? 190 : 170}px;font-weight:800;letter-spacing:-6px;line-height:1;margin-top:26px">%30 <span style="font-size:${h ? 92 : 82}px;letter-spacing:-2px">indirim</span></div>
  <div style="font-size:44px;font-weight:800;letter-spacing:-1px;margin-top:18px"><span class="vur" style="padding:2px 18px 8px">${NIL} ilde ${NI} seçili istasyonda</span></div>
  <div style="font-size:31px;color:#334155;font-weight:600;margin-top:26px;line-height:1.45">AC ve DC şarjda · kod gerekmez<br>İndirim faturaya otomatik yansır</div>
  ${
    h
      ? `<div style="margin-top:110px;font-size:34px;font-weight:800">Tüm liste gönderide 👇<br><span style="color:#0E7490">wattkac.com</span> haritasında “seçili” etiketiyle</div>`
      : `<div style="margin-top:34px;font-size:27px;font-weight:800;color:#0E7490">İstasyon listesi için kaydır →</div>${ALT}`
  }</div>`

// Liste sayfaları: il gruplarını satır sayısına göre 3 sayfaya böl
const SAY = 3,
  top = IL.reduce((a, g) => a + g.l.length + 1.6, 0)
const sayfalar = [[]]
let acc = 0
for (const g of IL) {
  const w = g.l.length + 1.6
  if (acc + w / 2 > (top / SAY) * sayfalar.length && sayfalar.length < SAY) sayfalar.push([])
  sayfalar.at(-1).push(g)
  acc += w
}
const liste = (gr, i) => `<div class="s" style="width:1080px;height:1350px;padding:52px 64px 0">
  <div style="display:flex;align-items:center;justify-content:center;gap:22px"><img src="${LOGO}" style="height:58px"><span style="font-size:30px;font-weight:800">%30 · seçili istasyonlar</span></div>
  <div style="text-align:center;margin:14px 0 26px;font-size:22px;color:#5B6680;font-weight:700">${gr[0].il} – ${gr.at(-1).il} · ${i + 1}/${sayfalar.length}</div>
  <div class="cols">${gr.map(g => `<div class="ilb"><h4>${g.il}<span>${g.l.length}</span></h4>${g.l.map(s => `<div><b>${s.ad}</b><i>${s.ilce}</i></div>`).join("")}</div>`).join("")}</div>
  ${ALT}</div>`

const b = await chromium.launch()
async function cek(W, H, govde, dosya) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  await p.setContent(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${govde}</body></html>`,
    { waitUntil: "load" },
  )
  await p.evaluate(() => document.fonts.ready)
  const tas = await p.evaluate(() => {
    const a = document.querySelector(".alt")
    if (!a) return false
    const els = [...document.querySelectorAll(".s *")].filter(e => !a.contains(e) && e !== a)
    const c = document.querySelector(".cols")
    if (c && c.scrollWidth > c.clientWidth + 2) return true
    return Math.max(...els.map(e => e.getBoundingClientRect().bottom)) > a.getBoundingClientRect().top - 6
  })
  if (tas) console.log("UYARI: taşma", dosya)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, kapak(false), path.join(cikti, "otopriz/post1.jpg"))
for (const [i, gr] of sayfalar.entries())
  await cek(1080, 1350, liste(gr, i), path.join(cikti, `otopriz/post${i + 2}.jpg`))
await cek(1080, 1920, kapak(true), path.join(cikti, "otopriz/hikaye.jpg"))
await b.close()
console.log(
  "bitti:",
  cikti,
  sayfalar.map(s => s.length),
)
