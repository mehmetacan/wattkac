// Ocak 2027 Halkbank Paraf gönderisi (beyaz tema, logo büyük ve ortada):
//   halkbank/ → tüm şarj istasyonlarında tek seferde 450 TL+ şarja 75 TL, toplam 450 TL ParafPara (1–31 Ocak 2027)
// Kaynak: https://www.paraf.com.tr/tr/kampanyalar/akaryakit/elektrikli-arac-sarj-istasyonu-harcamalariniza-450-tl-parafpara111.html
// Kullanım: node tools/ozel/ocak_2027_01_halkbank.mjs <çıktı-klasörü>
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

const ADIM = v =>
  `<div style="flex:1;background:#F4F7FB;border:2px solid #E3E8F0;border-radius:20px;padding:16px 4px;text-align:center;font-size:34px;font-weight:800;letter-spacing:-1px">${v}</div>`
const pk = h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;${h ? "padding-top:190px" : ""}">${UST("")}
  <div style="text-align:center;margin-top:${h ? 100 : 50}px"><img src="${logo("halkbank")}" style="height:${h ? 130 : 110}px;max-width:800px"></div>
  <div style="text-align:center;margin-top:${h ? 70 : 44}px"><span class="chip" style="font-size:30px;padding:10px 26px">1–31 Ocak 2027 · Paraf</span></div>
  <div style="text-align:center;font-size:68px;font-weight:800;letter-spacing:-2px;line-height:1.28;margin-top:22px">Tüm şarj istasyonlarında<br><span class="vur" style="padding:0 16px 6px">450 TL</span> ParafPara</div>
  <div style="text-align:center;font-size:30px;color:#334155;margin-top:${h ? 70 : 38}px;font-weight:600">Tek seferde <b style="color:#0F1B3D">450 TL ve üzeri</b> şarja <b style="color:#0F1B3D">75 TL</b>, en fazla 6 kez:</div>
  <div style="display:flex;gap:10px;margin-top:20px">${[1, 2, 3, 4, 5, 6].map(() => ADIM("75 TL")).join("")}</div>
  <div class="mad" style="margin-top:${h ? 70 : 42}px"><i>✓</i><span>Harcamadan önce <b>Paraf Mobil ya da Halkbank Mobil'den "Hemen Katıl"</b></span></div>
  <div class="mad"><i>!</i><span>Aynı gün aynı iş yerinde yalnızca ilk harcama; Paraf Genç, banka ve ticari kartlar hariç</span></div>
  ${h ? `<div style="position:absolute;left:60px;right:60px;bottom:230px;font-size:30px;font-weight:800;text-align:center">Tüm şarj kampanyaları: <span style="color:#0E7490">wattkac.com</span></div>` : ALT("paraf.com.tr kampanya sayfası · 1 Ocak 2027 itibarıyla")}</div>`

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
await cek(1080, 1350, pk(false), path.join(cikti, "halkbank/post.jpg"))
await cek(1080, 1920, pk(true), path.join(cikti, "halkbank/hikaye.jpg"))
await b.close()
console.log("bitti:", cikti)
