// Aralık 2026 banka gönderileri (beyaz tema, kurum logolarıyla):
//   garanti/   → Garanti BBVA Bonus: Ovolt 75 TL bonus + Shell Recharge %50 bonus (tek post + hikâye)
//   yapikredi/ → Yapı Kredi World: WAT Mobilite'de 435 TL Worldpuan (post + hikâye)
// Kullanım: node tools/ozel/aralik_2026_12_banka.mjs <çıktı-klasörü>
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

const KAR = (
  lg,
  big,
  metin,
) => `<div class="kart"><div class="bs">${lg}<span class="vur" style="font-size:72px;padding:0 20px 8px;letter-spacing:-2.5px">${big}</span></div>
  <div style="font-size:30px;line-height:1.4;color:#334155;margin-top:18px">${metin}</div></div>`
const SON = (h, metin) =>
  h
    ? `<div style="position:absolute;left:60px;right:60px;bottom:230px;font-size:30px;font-weight:800;text-align:center">Tüm şarj kampanyaları: <span style="color:#0E7490">wattkac.com</span></div>`
    : ALT(metin)
const BF = `<img src="${logo("bonusflas")}" style="height:128px;margin:-34px 0 -30px 0">`
const garanti =
  h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;${h ? "padding-top:190px" : ""}">${UST(BF)}
  <div style="margin-top:${h ? 110 : 34}px"><span class="chip" style="font-size:30px;padding:10px 26px">1–31 Aralık · Garanti BBVA Bonus</span></div>
  <div style="font-size:68px;font-weight:800;letter-spacing:-2px;line-height:1.08;margin-top:24px">Şarja <span class="vur" style="padding:0 16px 6px">bonus</span> Aralık'ta<br>da devam</div>
  ${KAR(`<img src="${logo("ovoltlogo")}" style="height:70px">`, "75 TL", 'Ovolt\'ta tek seferde <b style="color:#0F1B3D">350 TL ve üzeri</b> şarja, günde 1 kez · toplam <b style="color:#0F1B3D">750 TL</b>')}
  ${KAR(`<img src="${logo("shellrecharge")}" style="height:78px">`, "%50", '<b style="color:#0F1B3D">Shell Recharge uygulamasıyla</b> tek seferde 500 TL ve üzeri şarja · toplam <b style="color:#0F1B3D">750 TL</b>')}
  <div class="mad" style="margin-top:28px"><i>✓</i><span>Harcamadan önce <b>BonusFlaş'tan "Hemen Katıl"</b></span></div>
  <div class="mad"><i>!</i><span>Garanti BBVA POS ile ödeme; Altın Bonus hariç</span></div>
  ${SON(h, "bonus.com.tr kampanya sayfaları · 1 Aralık 2026 itibarıyla")}</div>`
const ADIM = (
  t,
  v,
  son,
) => `<div style="flex:1;background:${son ? "#FFD400" : "#F4F7FB"};border:2px solid ${son ? "#FFD400" : "#E3E8F0"};border-radius:24px;padding:22px 10px;text-align:center">
  <div style="font-size:21px;font-weight:700;color:#5B6680">${t}</div><div style="font-size:50px;font-weight:800;letter-spacing:-1.5px;margin-top:4px">${v}<span style="font-size:24px"> TL</span></div></div>`
const LG2 = `<div style="display:flex;align-items:center;gap:26px"><img src="${logo("yapikredi")}" style="height:40px"><span style="width:2px;height:54px;background:#E3E8F0"></span><img src="${logo("wat")}" style="height:70px"></div>`
const yk =
  h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;${h ? "padding-top:190px" : ""}">${UST(LG2)}
  <div style="margin-top:${h ? 120 : 56}px"><span class="chip" style="font-size:30px;padding:10px 26px">1–31 Aralık · Yapı Kredi World</span></div>
  <div style="font-size:68px;font-weight:800;letter-spacing:-2px;line-height:1.08;margin-top:24px">WAT Mobilite'de<br><span class="vur" style="padding:0 16px 6px">435 TL</span> Worldpuan</div>
  <div style="font-size:28px;color:#334155;margin-top:34px;font-weight:600">Farklı günlerde tek seferde <b style="color:#0F1B3D">400 TL ve üzeri</b> her şarja:</div>
  <div style="display:flex;gap:14px;margin-top:20px">${ADIM("1. şarj", 100)}${ADIM("2. şarj", 100)}${ADIM("3. şarj", 100)}${ADIM("4. şarj", 135, true)}</div>
  <div class="mad" style="margin-top:32px"><i>✓</i><span>Harcamadan önce <b>World Mobil'den "Hemen Katıl"</b></span></div>
  <div class="mad"><i>✓</i><span>Yapı Kredi bireysel kredi kartı ve TLcard; WAT uygulamasıyla şarj da dahil</span></div>
  <div class="mad"><i>✓</i><span>Puanlar <b>7 Ocak 2027</b>'de yüklenir</span></div>
  ${SON(h, "watmobilite.com kampanya sayfası · 1 Aralık 2026 itibarıyla")}</div>`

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
await cek(1080, 1350, garanti(false), path.join(cikti, "garanti/post.jpg"))
await cek(1080, 1920, garanti(true), path.join(cikti, "garanti/hikaye.jpg"))
await cek(1080, 1350, yk(false), path.join(cikti, "yapikredi/post.jpg"))
await cek(1080, 1920, yk(true), path.join(cikti, "yapikredi/hikaye.jpg"))
await b.close()
console.log("bitti:", cikti)
