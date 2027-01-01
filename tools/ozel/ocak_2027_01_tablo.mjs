// 2 Ocak 2027 itibarıyla devam eden aktif şarj kampanyaları — büyük logolu ve okunaklı liste düzeni (1 Ocak'ta bitenler hariç).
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

// [logo ya da "=Ad", kalın vurgu, detay, bitiş etiketi (opsiyonel)]
const AG = [
  ["otowatt.svg", "DC 10,99 TL/kWh", "Tüm DC istasyonlarında", "3 Ocak"],
  ["asplus.svg", "%15 indirim", "DC 11,82 · AC 8,07 TL/kWh", "3 Ocak"],
  ["ovolt.svg", "50 TL VoltPuan", "Her 400 TL+ şarja · Ovolt27 kodu", "3 Ocak"],
  ["=Oncharge", "DC 11 · AC 8 TL", "Florentia Village (İstanbul)", "2 Ocak"],
  ["enyakit.png", "850 kWh 9.990 TL", "kWh ≈11,75 (15 Oca) · 15 yıldız · TKPAY %5", "15 Ocak"],
  ["astor.webp", "DC 12,49 · AC 9,89", "ASTOR Şarj yeni yıl fiyatı", "Süresiz"],
  ["shellrecharge.png", "Gece tarifesi", "22.00–04.59 arası · DC 10,99–13,99 TL", "Güncel"],
  ["=ChargeSquare", "Her pazar %25", "Zeplin Enerji istasyonlarında", "31 Ocak"],
  ["aksa.svg", "%15 indirim", "Bursa Biçen Plaza DC istasyonu", "21 Ocak"],
  ["solarsarj.png", "%10 indirim", "Mastercard Ticari Kart · MasterKOBİ kodu", "31 Ocak"],
  ["otopriz.svg", "DC %30 · %10 · %20", "Ayın son günü · Favori · Doğum günü", "Sürekli"],
  ["voltrun.svg", "3.000 TL kupon", "Hankook (31 Oca) · Evim+İşyerim AC %15", "31 Ocak"],
  ["zes.svg", "%10 indirim", "Anadolu Sigorta kasko sahiplerine", "31 Mart"],
  ["wat.svg", "KoçAilem %12", "Tüm istasyonlarda · TokenFlex %5 (31 Oca)", "Güncel"],
  ["opet.svg", "200 TL puan", "Opet Mobil Ultraşarj · ayda 1 kez", "31 Ocak"],
]

const BANKA = [
  ["on.png", "%20 iade", "Tüm istasyonlarda · toplam 500 TL", "31 Ocak"],
  ["ziraat.png", "%20 Jest Lira", "19 ağda · 750 TL · Ziraat Katılım 7 Ocak", "31 Ocak"],
  ["=İş Bankası", "%20 MaxiPuan", "TROY kartla 400 TL+ şarja · 500 TL", "4 Ocak"],
  ["garanti.svg", "75 TL · %50 bonus", "Ovolt (750 TL) · Shell Recharge (500 TL)", "31 Ocak"],
  ["halkbank.svg", "75 TL ParafPara", "450 TL+ şarja (450 TL) · Paraf Doğal %10", "31 Ocak"],
  ["kuveytturk.svg", "%10 indirim", "300 TL+ şarja · toplam 750 TL", "31 Ocak"],
]

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}
html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;width:1080px;padding:0 34px;background:radial-gradient(760px 420px at 50% 0,rgba(255,212,0,.22),transparent 70%),#fff}
.bas{display:flex;align-items:center;justify-content:space-between}
h1{font-size:48px;font-weight:800;letter-spacing:-2px;line-height:1.1}
h1 span{background:#FFD400;border-radius:14px;padding:0 12px 4px}
.wk{display:flex;align-items:center;gap:4px;font-size:28px;font-weight:800}
.wk b{color:#E5A800}
.ara{display:flex;align-items:center;gap:10px;font-size:23px;font-weight:800;letter-spacing:-.3px}
.ara small{font-size:17px;font-weight:600;color:#475569;margin-left:2px;letter-spacing:0}
.liste{border-top:2px solid #E2E8F0;border-bottom:2px solid #E2E8F0}
.r{display:flex;align-items:center;gap:16px;padding:0 12px;border-bottom:1.5px solid #E8EDF4;background:#fff}
.r:nth-child(even){background:#F8FAFC}
.r:last-child{border-bottom:none}
.lg{flex:none;width:166px;display:flex;align-items:center;justify-content:flex-start}
.lg img{max-width:154px;object-fit:contain}
.lg i{font-style:normal;font-weight:800;letter-spacing:-.6px;color:#0F1B3D;white-space:nowrap}
.icerik{flex:1;min-width:0;display:flex;align-items:baseline;gap:10px;white-space:nowrap;overflow:hidden}
.icerik b{font-weight:800;letter-spacing:-.5px;color:#0F1B3D;flex:none}
.icerik span{font-weight:600;color:#475569;overflow:hidden;text-overflow:ellipsis}
.son{flex:none;font-weight:700;border-radius:999px;background:#F1F5F9;color:#334155;text-align:center;white-space:nowrap}
.son.yakin{background:#FEF3C7;color:#92400E}
.alt{color:#64748B;font-weight:600;font-size:16.5px;line-height:1.35;text-align:center}`

const YAKIN = new Set(["2 Ocak", "3 Ocak", "4 Ocak"])
const satir = o => ([l, b, d, s]) =>
  `<div class="r" style="height:${o.rh}px">` +
  `<div class="lg">${l[0] === "=" ? `<i style="font-size:${o.lgf}px">${l.slice(1)}</i>` : `<img src="${L(l)}" style="max-height:${o.lgh}px">`}</div>` +
  `<div class="icerik"><b style="font-size:${o.bf}px">${b}</b><span style="font-size:${o.df}px">${d}</span></div>` +
  `<div class="son${YAKIN.has(s) ? " yakin" : ""}" style="font-size:${o.sf}px;padding:${o.sp};min-width:${o.sw}px">${s}</div>` +
  `</div>`

const sayfa = (H, o) => `<div class="s" style="height:${H}px;padding-top:${o.ust}px">
<div class="bas"><h1>Ocak 2027 <span>şarj kampanyaları</span></h1><div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div></div>
<div class="ara" style="margin:${o.m}px 0 ${o.a}px">Şarj ağları ve uygulamalar<small>2 Ocak itibarıyla devam edenler</small></div>
<div class="liste">${AG.map(satir(o)).join("")}</div>
<div class="ara" style="margin:${o.m + 2}px 0 ${o.a}px">Banka kartları</div>
<div class="liste">${BANKA.map(satir(o)).join("")}</div>
<div class="alt" style="margin-top:${o.m}px">Koşulları ve fiyatı şarjdan önce resmi uygulamadan kontrol et · 2 Ocak 2027<br>Kaynak: kurumların resmi kanalları · Reklam veya iş birliği değildir · wattkac.com</div>
</div>`

const b = await chromium.launch()
for (const [H, ad, o] of [
  [1350, "post", { ust: 26, rh: 51, lgh: 38, lgf: 21, bf: 22.5, df: 19, sf: 16, sp: "4px 10px", sw: 84, m: 14, a: 7 }],
  [1920, "hikaye", { ust: 190, rh: 66, lgh: 46, lgf: 22, bf: 25, df: 20.5, sf: 18, sp: "5px 12px", sw: 96, m: 22, a: 10 }],
]) {
  const p = await b.newPage({ viewport: { width: 1080, height: H } })
  await p.setContent(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${sayfa(H, o)}</body></html>`, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  const y = await p.evaluate(() => ({
    alt: Math.round(document.querySelector(".alt").getBoundingClientRect().bottom),
    tasan: [...document.querySelectorAll(".r")].filter(r => {
      const s = r.querySelector(".icerik span")
      return s && s.scrollWidth > s.clientWidth + 1
    }).map(r => r.innerText.replace(/\n/g, " ")),
  }))
  console.log(ad, JSON.stringify(y))
  fs.mkdirSync(path.join(cikti, "tablo"), { recursive: true })
  await p.screenshot({ path: path.join(cikti, `tablo/${ad}.jpg`), type: "jpeg", quality: 94 })
}
await b.close()
