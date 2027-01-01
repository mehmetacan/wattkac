// 2 Ocak 2027 itibarıyla devam eden tüm aktif şarj kampanyaları tek görselde (1 Ocak'ta bitenler hariç).
// Kullanım: PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright node tools/ozel/ocak_2027_01_tablo.mjs <çıktı-klasörü>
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

// [logo ya da "=Ad", kampanya, koşul] — yalnızca 2 Ocak 2027 ve sonrası devam edenler
const AG = [
  ["otowatt.svg", "DC 10,99 TL", "Tüm DC'lerde<br>3 Ocak'a kadar"],
  ["asplus.svg", "%15 indirim", "DC 11,82 · AC 8,07<br>3 Ocak'a kadar"],
  ["ovolt.svg", "50 TL VoltPuan", "400 TL+ · Ovolt27<br>3 Ocak'a kadar"],
  ["=Oncharge", "DC 11 · AC 8 TL", "Florentia Village<br>2 Ocak'a kadar"],
  ["enyakit.png", "850 kWh 9.990 TL", "kWh'si ≈11,75 TL<br>15 Ocak'a kadar"],
  ["astor.webp", "DC 12,49 · AC 9,89", "ASTOR · Yeni yıl fiyatı<br>Tüm istasyonlarda"],
  ["shell.png", "Gece tarifesi", "22.00–04.59 arası<br>DC 10,99–13,99"],
  ["=Charge Square", "Her pazar %25", "Zeplin istasyonları<br>31 Ocak'a kadar"],
  ["aksa.svg", "%15 indirim", "Biçen Plaza (Bursa)<br>21 Ocak'a kadar"],
  ["solarsarj.png", "%10 indirim", "Ticari Mastercard<br>31 Ocak'a kadar"],
  ["otopriz.svg", "DC'de %30 · %10", "Ayın son günü %30<br>Favori %10 · D.günü %20"],
  ["voltrun.svg", "3.000 TL kupon", "Hankook · 31 Ocak<br>Evim+İşyerim AC %15"],
  ["zes.svg", "%10 indirim", "Anadolu Sigorta<br>31 Mart'a kadar"],
  ["wat.svg", "%12 indirim", "KoçAilem koduyla<br>Tüm istasyonlarda"],
  ["opet.svg", "200 TL puan", "Ultraşarj · ayda 1<br>31 Ocak'a kadar"],
  ["enyakit.png", "15 yıldız · %5", "200 kWh Starbucks<br>TKPAY kartla %5"],
  ["shellrecharge.png", "%50 bonus", "Garanti 600 TL+<br>500 TL · 31 Ocak"],
  ["=TokenFlex", "%5 indirim", "WAT'ta her şarjda<br>31 Ocak'a kadar"],
]

const BANKA = [
  ["on.png", "%20 iade", "Tüm istasyonlar · 500 TL<br>31 Ocak'a kadar"],
  ["ziraat.png", "%20 Jest Lira", "19 ağda · 750 TL · 31 Oca<br>Ziraat Katılım 7 Ocak"],
  ["=İş Bankası", "%20 MaxiPuan", "TROY 400 TL+ · 500 TL<br>4 Ocak'a kadar"],
  ["garanti.svg", "75 TL bonus", "Ovolt 350 TL+ · 750 TL<br>31 Ocak'a kadar"],
  ["halkbank.svg", "75 TL ParafPara", "450 TL+ · 450 TL · 31 Oca<br>Paraf Doğal %10"],
  ["kuveytturk.svg", "%10 indirim", "300 TL+ · toplam 750 TL<br>31 Ocak'a kadar"],
]

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;width:1080px;padding:0 28px;background:radial-gradient(760px 420px at 50% 0,rgba(255,212,0,.22),transparent 70%),#fff}
.bas{display:flex;align-items:center;justify-content:space-between}
h1{font-size:48px;font-weight:800;letter-spacing:-2px;line-height:1.1}h1 span{background:#FFD400;border-radius:14px;padding:0 12px 4px}
.wk{display:flex;align-items:center;gap:4px;font-size:28px;font-weight:800}.wk b{color:#E5A800}
.ara{display:flex;align-items:center;gap:8px;font-size:23px;font-weight:800;letter-spacing:-.3px}.ara small{font-size:17px;font-weight:600;color:#475569;margin-left:4px;letter-spacing:0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.k{position:relative;display:flex;align-items:center;gap:10px;padding:0 12px;border:2px solid #E3E8F0;border-radius:18px;background:#fff;min-width:0}
.lg{flex:none;width:82px;display:flex;align-items:center;justify-content:center;text-align:center}
.lg img{max-width:82px;max-height:42px;object-fit:contain}.lg i{font-style:normal;font-weight:800;font-size:18px;line-height:1.05;letter-spacing:-.5px}
.t{min-width:0}.t b{display:block;font-size:21px;font-weight:800;letter-spacing:-.7px;line-height:1.15;white-space:nowrap}
.t span{display:block;font-size:15.5px;color:#475569;font-weight:600;line-height:1.2;margin-top:3px}
.alt{color:#64748B;font-weight:600;font-size:16px;line-height:1.35;text-align:center}`

const kart = h => ([l, b, s]) =>
  `<div class="k" style="height:${h}px"><div class="lg">${l[0] === "=" ? `<i>${l.slice(1)}</i>` : `<img src="${L(l)}">`}</div><div class="t"><b>${b}</b><span>${s}</span></div></div>`

const sayfa = (H, o) => `<div class="s" style="height:${H}px;padding-top:${o.ust}px">
<div class="bas"><h1>Ocak 2027 <span>şarj kampanyaları</span></h1><div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div></div>
<div class="ara" style="margin:${o.m}px 0 ${o.a}px">Şarj ağları ve uygulamalar<small>fiyatlar kWh başına</small></div><div class="grid" style="row-gap:${o.g}px">${AG.map(kart(o.k)).join("")}</div>
<div class="ara" style="margin:${o.m + 4}px 0 ${o.a}px">Banka kartları</div><div class="grid" style="row-gap:${o.g}px">${BANKA.map(kart(o.k)).join("")}</div>
<div class="alt" style="margin-top:${o.m + 4}px">2 Ocak 2027 itibarıyla devam eden kampanyalar · Koşulları ve fiyatı resmi uygulamadan kontrol et<br>Kaynak: kurumların resmi kanalları · Reklam veya iş birliği değildir · wattkac.com</div></div>`

const b = await chromium.launch()
for (const [H, ad, o] of [
  [1350, "post", { ust: 52, k: 114, m: 24, a: 10, g: 10 }],
  [1920, "hikaye", { ust: 220, k: 138, m: 32, a: 14, g: 12 }],
]) {
  const p = await b.newPage({ viewport: { width: 1080, height: H } })
  await p.setContent(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${sayfa(H, o)}</body></html>`, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  const y = await p.evaluate(() => ({
    alt: Math.round(document.querySelector(".alt").getBoundingClientRect().bottom),
    tasan: [...document.querySelectorAll(".k")].filter(k => {
      const r = k.getBoundingClientRect(), t = k.querySelector(".t"), q = t.getBoundingClientRect()
      return t.scrollWidth > t.clientWidth + 1 || q.right > r.right - 4 || q.bottom > r.bottom - 2 || q.top < r.top + 2
    }).map(k => k.innerText.replace(/\n/g, " ")),
  }))
  console.log(ad, JSON.stringify(y))
  fs.mkdirSync(path.join(cikti, "tablo"), { recursive: true })
  await p.screenshot({ path: path.join(cikti, `tablo/${ad}.jpg`), type: "jpeg", quality: 94 })
}
await b.close()
