// Ocak 2027 Solarşarj × Mastercard Ticari Kart gönderisi (beyaz tema, logo büyük ve ortada):
//   solarsarj/ → Mastercard Ticari Kart sahiplerine %10 (31 Ocak 2027'ye kadar)
// Kaynak: https://solarsarj.org/mastercardkampanya/ · fiyat: site/tarifeler.json (solarsarj.org/fiyatlar)
// Kullanım: node tools/ozel/ocak_2027_01_solarsarj.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const LDIR = path.join(KOK, "tools/ozel/logolar")
const MIME = { svg: "image/svg+xml", png: "image/png", webp: "image/webp" }
const logo = id => {
  const f = fs.readdirSync(LDIR).find(x => x.split(".")[0] === id)
  return `data:${MIME[f.split(".").pop()]};base64,` + fs.readFileSync(path.join(LDIR, f)).toString("base64")
}
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const f = path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)
    return fs.existsSync(f)
      ? `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format('woff2');font-weight:200 800}`
      : ""
  })
  .join("")

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,'Plus Jakarta Sans',sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;overflow:hidden;padding:58px 60px 0;background:radial-gradient(700px 420px at 100% 0,rgba(255,212,0,.16),transparent 70%),radial-gradient(600px 420px at 0 100%,rgba(14,116,144,.07),transparent 70%),#fff}
.ust{display:flex;align-items:center;justify-content:space-between}
.wk{display:flex;align-items:center;gap:6px;font-size:34px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
.chip{display:inline-block;font-weight:800;background:#0F1B3D;color:#fff;border-radius:999px}
.vur{background:#FFD400;border-radius:22px;display:inline-block;font-weight:800}
.alt{position:absolute;left:60px;right:60px;bottom:44px;font-size:16px;color:#7A869C;line-height:1.45}.alt b{color:#0F1B3D}
.mad{display:flex;gap:16px;align-items:flex-start;font-size:31px;line-height:1.35;color:#334155;margin-top:22px}
.mad i{flex:none;width:40px;height:40px;border-radius:50%;background:#E6F4EA;color:#047857;font-style:normal;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:20px;margin-top:2px}
.mad b{color:#0F1B3D}
.fk{background:#F4F7FB;border:2px solid #E3E8F0;border-radius:28px;padding:34px 36px;display:flex;align-items:center;justify-content:space-between}
.fk .t{font-size:44px;font-weight:800}.fk .t small{display:block;font-size:19px;color:#5B6680;font-weight:700;margin-top:4px}
.fk .v{font-size:34px;font-weight:700;color:#334155;white-space:nowrap}.fk .v s{color:#94A3B8}.fk .v b{color:#047857;font-size:72px;letter-spacing:-1.5px}
.kart{border:2px solid #E3E8F0;border-radius:30px;padding:34px 36px;background:#fff;margin-top:24px}
.kart .bs{display:flex;align-items:center;justify-content:space-between}
.kart img{height:64px}
.tb{width:100%;border-collapse:collapse;margin-top:22px}
.tb th{font-size:22px;color:#5B6680;font-weight:800;text-align:right;padding:0 0 10px;border-bottom:3px solid #0F1B3D;letter-spacing:.3px}
.tb th:first-child{text-align:left}
.tb td{font-size:29px;padding:15px 0;border-bottom:2px solid #EEF1F6;text-align:right;white-space:nowrap}
.tb td:first-child{text-align:left;font-weight:800}
.tb td s{color:#94A3B8;font-size:23px;margin-right:8px}.tb td b{color:#047857;font-weight:800}
.tb td.y{color:#94A3B8}`

const UST = (lg, gen = 46) =>
  `<div class="ust"><div class="wk"><svg viewBox="0 0 24 24" width="38" height="38"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>${lg}</div>`
const ALT = kaynak =>
  `<div class="alt">Kaynak: ${kaynak}. Koşullar değişebilir; <b>şarjdan önce uygulamadan kontrol edin.</b> Reklam veya iş birliği değildir. @wattkac</div>`

const FIYAT = (t, eski, yeni) => `<div class="fk" style="margin-top:16px;padding:26px 36px"><div class="t">${t}<small>TL/kWh · istasyona göre</small></div><div class="v"><s>${eski}</s> <b style="font-size:54px;margin-left:12px">${yeni}</b></div></div>`
const kart = h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;${h ? "padding-top:190px" : ""}">${UST("")}
  <div style="text-align:center;margin-top:${h ? 100 : 40}px"><img src="${logo("solarsarj")}" style="height:${h ? 130 : 110}px;mix-blend-mode:multiply"></div>
  <div style="text-align:center;margin-top:${h ? 70 : 34}px"><span class="chip" style="font-size:30px;padding:10px 26px">31 Ocak 2027'ye kadar · Mastercard Ticari Kart</span></div>
  <div style="text-align:center;font-size:68px;font-weight:800;letter-spacing:-2px;line-height:1.28;margin-top:22px">Solarşarj'da şarja<br><span class="vur" style="padding:0 16px 6px">%10 indirim</span></div>
  <div style="margin-top:${h ? 60 : 30}px">${FIYAT("AC", "9,69–12,99", "8,72–11,69")}${FIYAT("DC", "13,89–16,49", "12,50–14,84")}</div>
  <div class="mad" style="margin-top:${h ? 60 : 30}px"><i>1</i><span><b>MasterKOBİ</b>'den ticari kartınla kampanya kodunu al</span></div>
  <div class="mad"><i>2</i><span><b>solarsarj.org</b>'daki formla kodu üyeliğine tanımlat; sonraki şarjlarda indirim otomatik</span></div>
  <div class="mad"><i>!</i><span>Bireysel kartlar dahil değil; başka indirimle birleşmez</span></div>
  ${h ? `<div style="position:absolute;left:60px;right:60px;bottom:230px;font-size:30px;font-weight:800;text-align:center">Tüm şarj kampanyaları: <span style="color:#0E7490">wattkac.com</span></div>` : ALT("solarsarj.org ve mastercard.com/masterkobi · 1 Ocak 2027. Hesap: solarsarj.org liste fiyatı × 0,90")}</div>`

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
    return [...document.querySelectorAll(".mad,.kart,.fk")].some(
      e => e.getBoundingClientRect().bottom > a.getBoundingClientRect().top - 6,
    )
  })
  if (tas) console.log("UYARI: taşma", dosya)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, kart(false), path.join(cikti, "solarsarj/post.jpg"))
await cek(1080, 1920, kart(true), path.join(cikti, "solarsarj/hikaye.jpg"))
await b.close()
console.log("bitti:", cikti)
