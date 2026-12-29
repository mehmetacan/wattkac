// 30 Aralık 2026: tüm aktif şarj kampanyaları tek görselde; yılbaşına özel 9 kampanya üstte, çam ağacı ve "Yılbaşı kampanyası" etiketiyle.
// Kullanım: node tools/ozel/aralik_2026_12_yilbasi_tablo_30.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const MIME = { svg: "svg+xml", png: "png", webp: "webp" }
const L = f =>
  `data:image/${MIME[f.split(".").pop()]};base64,` +
  fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${s === "latin" ? "U+0000-00FF,U+2000-206F,U+2190-21FF,U+2248" : "U+0100-02FF"}}`
  })
  .join("")
// [logo ya da "=Ad", kampanya, koşul]
const YILBASI = [
  ["varr.svg", "DC 9,90 TL", "Tüm istasyonlar<br>31 Ara – 1 Oca"],
  ["ksarj.svg", "DC 9,90 · AC 8,15", "Kayseri<br>31 Aralık'a kadar"],
  ["=GIO EV", "DC 10,99 TL", "Tüm DC'ler<br>31 Aralık'a kadar"],
  ["otowatt.svg", "DC 10,99 TL", "Tüm DC'ler<br>3 Ocak'a kadar"],
  ["aksa.svg", "%25 indirim", "Halka açık istasyon<br>Yalnızca 31 Aralık"],
  ["=Oncharge", "DC 11 · AC 8 TL", "Florentia Village<br>2 Ocak'a kadar"],
  ["enyakit.png", "850 kWh 9.990 TL", "kWh'si ≈11,75 TL<br>15 Ocak'a kadar"],
  ["asplus.svg", "%15 indirim", "DC 11,82 · AC 8,07<br>3 Ocak'a kadar"],
  ["ovolt.svg", "50 TL VoltPuan", "400 TL+ · Ovolt27<br>3 Ocak'a kadar"],
]
const AG = [
  ["astor.webp", "DC 10,90 · AC 8,99", "ASTOR · güncel uygulama"],
  ["powersarj.svg", "DC 10,90 · AC 9,90", "Tüm istasyonlar · 1 Oca"],
  ["=Mercury", "10,99 TL", "Bursa'da 2 istasyonda"],
  ["aos.svg", "DC 11,90 · AC 9,50", "Tüm istasyonlarda"],
  ["shell.png", "Gece tarifesi", "22.00–04.59 arası<br>DC 10,99–13,99"],
  ["otopriz.svg", "%30 indirim", "94 istasyon · 31 Ara tüm DC"],
  ["rotawatt.svg", "Her salı %20", "Uygulamadan, anlaşmalı ağ"],
  ["=Charge Square", "Her pazar %25", "Zeplin istasyonlarında"],
  ["=Charge Mate", "%20 → %25 → %30", "İlk 3 şarjda, 6 ağda"],
  ["trugo.png", "%20 indirim", "Togg'a, DC şarjda"],
  ["zes.svg", "%10–15 indirim", "Vodafone, TAV, Anadolu Sig."],
  ["voltrun.svg", "AC %15 · DC %5", "Seçtiğin 2 istasyonda"],
  ["wat.svg", "Ford %4 · %12", "Ford'a %4 · KoçAilem %12"],
  ["=Lumicle", "DC'de %10", "Tak-Başlat ile"],
  ["esarj_kirp.png", "%10 Eşarj Puan", "Allianz kaskolulara"],
  ["shellrecharge.png", "%50 bonus", "Garanti kartıyla 500 TL+"],
  ["opet.svg", "200 TL puan", "Opet Mobil'den, ayda 1"],
  ["enyakit.png", "15 yıldız · %5", "200 kWh · TKPAY kartla %5"],
]
const BANKA = [
  ["yapikredi.svg", "435 TL Worldpuan", "WAT'ta 400 TL+ şarjlara"],
  ["garanti.svg", "75 TL bonus", "Ovolt'ta 350 TL+ · 750 TL"],
  ["halkbank.svg", "75 TL ParafPara", "350 TL+ · Paraf Doğal %10"],
  ["ziraat.png", "%20 Jest Lira", "750 TL · Ziraat Katılım da"],
  ["vakifbank.png", "%20 indirim", "Seçili ağlarda, ayda 300 TL"],
  ["on.png", "%20 iade", "Tüm istasyonlarda, 500 TL"],
  ["qnb.png", "50 TL ParaPuan", "Her 750 TL+ · toplam 500 TL"],
  ["=İş Bankası", "%20 MaxiPuan", "TROY kartla 400 TL+ şarja"],
  ["=TokenFlex", "%5 indirim", "WAT'ta her şarjda"],
]
const AGAC = b => `<svg viewBox="0 0 40 48" width="${b * 0.84}" height="${b}" style="flex:none"><rect x="17" y="38" width="6" height="8" rx="1.5" fill="#8A5A2B"/><path d="M20 5 31 19H26L34 29H28L37 40H3L12 29H6L14 19H9Z" fill="#15803D"/><path d="M20 0l1.8 3.7 4 .6-2.9 2.8.7 4L20 9.2l-3.6 1.9.7-4L14.200 4.300l4-.6Z" fill="#FFC400"/><circle cx="16" cy="20" r="2" fill="#EF4444"/><circle cx="23" cy="25" r="2" fill="#FFD400"/><circle cx="14" cy="33" r="2.200" fill="#FFD400"/><circle cx="25" cy="34" r="2.200" fill="#EF4444"/></svg>`
const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;width:1080px;padding:0 28px;background:radial-gradient(760px 420px at 50% 0,rgba(255,212,0,.2),transparent 70%),#fff}
.bas{display:flex;align-items:center;justify-content:space-between}
h1{font-size:48px;font-weight:800;letter-spacing:-2px;line-height:1.1}h1 span{background:#FFD400;border-radius:14px;padding:0 12px 4px}
.wk{display:flex;align-items:center;gap:4px;font-size:28px;font-weight:800}.wk b{color:#E5A800}
.ara{display:flex;align-items:center;gap:8px;font-size:22px;font-weight:800;letter-spacing:-.3px}.ara small{font-size:17px;font-weight:600;color:#475569;margin-left:4px;letter-spacing:0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.k{position:relative;display:flex;align-items:center;gap:9px;padding:0 10px;border:2px solid #E3E8F0;border-radius:16px;background:#fff;min-width:0}
.lg{flex:none;width:82px;display:flex;align-items:center;justify-content:center;text-align:center}
.lg img{max-width:82px;max-height:40px;object-fit:contain}.lg i{font-style:normal;font-weight:800;font-size:18px;line-height:1.05;letter-spacing:-.5px}
.t{min-width:0}.t b{display:block;font-size:21px;font-weight:800;letter-spacing:-.8px;line-height:1.1;white-space:nowrap}
.t span{display:block;font-size:15.5px;color:#475569;font-weight:600;line-height:1.15;margin-top:2px}
.y{border:3px solid #C81E2B;background:#FFF6F5;padding-top:24px}
.y .t b{font-size:22px}
.et{position:absolute;left:0;top:0;right:0;height:25px;background:#C81E2B;color:#fff;border-radius:12px 12px 0 0;display:flex;align-items:center;justify-content:center;font-size:15.5px;font-weight:700}
.y .agac{position:absolute;right:7px;top:-11px;filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff)}
.alt{color:#64748B;font-weight:600;font-size:15.5px;line-height:1.3;text-align:center}`
const kart = (yb, h) => ([l, b, s]) =>
  `<div class="k${yb ? " y" : ""}" style="height:${h}px">${yb ? `<div class="et">Yılbaşı kampanyası</div><div class="agac">${AGAC(44)}</div>` : ""}<div class="lg">${l[0] === "=" ? `<i>${l.slice(1)}</i>` : `<img src="${L(l)}">`}</div><div class="t"><b>${b}</b><span>${s}</span></div></div>`
const sayfa = (H, o) => `<div class="s" style="height:${H}px;padding-top:${o.ust}px">
<div class="bas"><h1>Güncel <span>şarj kampanyaları</span></h1><div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div></div>
<div class="ara" style="margin:${o.m}px 0 ${o.a + 3}px">${AGAC(30)}Yılbaşına özel 9 kampanya<small>fiyatlar kWh başına</small></div><div class="grid" style="row-gap:${o.yg}px">${YILBASI.map(kart(true, o.y)).join("")}</div>
<div class="ara" style="margin:${o.m}px 0 ${o.a}px">Şarj ağları ve uygulamalar</div><div class="grid">${AG.map(kart(false, o.k)).join("")}</div>
<div class="ara" style="margin:${o.m}px 0 ${o.a}px">Banka kartları</div><div class="grid">${BANKA.map(kart(false, o.k)).join("")}</div>
<div class="alt" style="margin-top:${o.m}px">Koşulları ve fiyatı şarjdan önce resmi uygulamadan kontrol et · 30 Aralık 2026<br>Kaynak: kurumların resmi kanalları · Reklam veya iş birliği değildir · wattkac.com</div></div>`
const b = await chromium.launch()
for (const [H, ad, o] of [
  [1350, "post", { ust: 24, y: 104, k: 73, m: 14, a: 6, yg: 12 }],
  [1920, "hikaye", { ust: 220, y: 128, k: 86, m: 24, a: 9, yg: 14 }],
]) {
  const p = await b.newPage({ viewport: { width: 1080, height: H } })
  await p.setContent(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${sayfa(H, o)}</body></html>`, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  const y = await p.evaluate(() => ({
    alt: document.querySelector(".alt").getBoundingClientRect().bottom,
    tasan: [...document.querySelectorAll(".k")].filter(k => { const r = k.getBoundingClientRect(), t = k.querySelector(".t"), q = t.getBoundingClientRect(); return t.scrollWidth > t.clientWidth + 1 || q.right > r.right - 4 || q.bottom > r.bottom - 2 || q.top < r.top + (k.classList.contains("y") ? 24 : 2) }).map(k => k.innerText.replace(/\n/g, " ")),
    yk: [...document.querySelectorAll(".y .lg")].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }),
  }))
  console.log(ad, JSON.stringify(y))
  fs.mkdirSync(path.join(cikti, "tablo"), { recursive: true })
  await p.screenshot({ path: path.join(cikti, `tablo/${ad}.jpg`), type: "jpeg", quality: 94 })
}
await b.close()
