// Aralık 2026: VakıfBank %20 (bireysel kredi kartı 6 ağ / ayda 300 TL · Recycle Card 12 ağ / ayda 500 TL) → vakifbank/post.jpg, hikaye.jpg
// Logo büyük ve ortada. Ağlar data/kampanyalar.json → bankalar.vakifbank'tan okunur.
// Kullanım: node tools/ozel/aralik_2026_12_vakifbank.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const LOGO =
  "data:image/png;base64," + fs.readFileSync(path.join(KOK, "tools/ozel/logolar/vakifbank.png")).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const f = path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)
    return fs.existsSync(f)
      ? `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format('woff2');font-weight:200 800}`
      : ""
  })
  .join("")
const VB = JSON.parse(fs.readFileSync(path.join(KOK, "data/kampanyalar.json"), "utf8")).bankalar.find(
  b => b.id === "vakifbank",
)
const [KK, RC] = VB.offers

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,'Plus Jakarta Sans',sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;overflow:hidden;text-align:center;background:radial-gradient(760px 460px at 50% 0,rgba(255,212,0,.22),transparent 70%),radial-gradient(600px 420px at 0 100%,rgba(14,116,144,.07),transparent 70%),#fff}
.wk{display:flex;align-items:center;justify-content:center;gap:6px;font-size:30px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
.lc{background:#fff;border:2px solid #E3E8F0;border-radius:40px;box-shadow:0 18px 50px rgba(15,27,61,.08);display:flex;align-items:center;justify-content:center;margin:0 auto}
.chip{display:inline-block;font-weight:800;background:#0F1B3D;color:#fff;border-radius:999px}
.kartlar{display:flex;gap:24px;text-align:left}
.kart{flex:1;background:#fff;border:2px solid #E3E8F0;border-radius:30px;padding:26px 26px 22px;box-shadow:0 10px 30px rgba(15,27,61,.06)}
.kart h3{font-size:30px;font-weight:800;letter-spacing:-.5px}
.kart .lim{display:inline-block;margin-top:10px;background:#FFD400;border-radius:14px;padding:4px 14px 6px;font-size:25px;font-weight:800}
.kart .ag{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.kart .ag span{background:#F1F4F9;border-radius:999px;padding:6px 14px;font-size:19px;font-weight:700;color:#1E293B}
.alt{position:absolute;left:70px;right:70px;bottom:38px;font-size:16px;color:#7A869C;line-height:1.45}.alt b{color:#0F1B3D}`

const WK = `<div class="wk"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const kart = (o, ad, lim) =>
  `<div class="kart"><h3>${ad}</h3><span class="lim">ayda en fazla ${lim}</span><div class="ag">${o.st.map(s => `<span>${s}</span>`).join("")}</div></div>`
const KARTLAR = `<div class="kartlar">${kart(KK, "Bireysel kredi kartı", "300 TL")}${kart(RC, "Recycle Card", "500 TL")}</div>`
const KATIL = `VakıfBank Mobil → Kartınla Kazan → <b>Hemen Katıl</b>`
const ALT = `<div class="alt">Kaynak: vakifkart.com.tr kampanya sayfaları · 1–31 Aralık 2026. Ekstre indirimi 6 Ocak 2027'de yansır; 5.000 TL ve üzeri işlemler, mobil temassız ödeme hariç; diğer kampanyalarla birleşmez. <b>Reklam veya iş birliği değildir.</b> @wattkac</div>`

const post = `<div class="s" style="width:1080px;height:1350px;padding:84px 64px 0">${WK}
  <div class="lc" style="margin-top:34px;width:820px;height:250px"><img src="${LOGO}" style="width:620px"></div>
  <div style="margin-top:30px"><span class="chip" style="font-size:27px;padding:9px 26px">Elektrikli şarjda · 31 Aralık'a kadar</span></div>
  <div style="font-size:150px;font-weight:800;letter-spacing:-5px;line-height:1;margin-top:20px">%20 <span style="font-size:72px;letter-spacing:-2px">indirim</span></div>
  <div style="margin-top:38px">${KARTLAR}</div>
  <div style="font-size:25px;color:#334155;font-weight:600;margin-top:24px">${KATIL} · alışverişten önce ya da sonra</div>
  ${ALT}</div>`

const hikaye = `<div class="s" style="width:1080px;height:1920px;padding:240px 64px 0">${WK}
  <div class="lc" style="margin-top:60px;width:880px;height:290px"><img src="${LOGO}" style="width:680px"></div>
  <div style="margin-top:50px"><span class="chip" style="font-size:30px;padding:10px 30px">Elektrikli şarjda · 31 Aralık'a kadar</span></div>
  <div style="font-size:180px;font-weight:800;letter-spacing:-6px;line-height:1;margin-top:26px">%20 <span style="font-size:86px;letter-spacing:-2px">indirim</span></div>
  <div style="margin-top:50px">${KARTLAR}</div>
  <div style="font-size:28px;color:#334155;font-weight:600;margin-top:36px">${KATIL}</div>
  <div style="font-size:25px;color:#5B6680;font-weight:600;margin-top:12px">5.000 TL altı işlemler · indirim 6 Ocak'ta ekstreye yansır</div>
  <div style="position:absolute;left:0;right:0;bottom:250px;font-size:32px;font-weight:800">Detaylar gönderide 👆 <span style="color:#0E7490">@wattkac</span></div></div>`

const b = await chromium.launch()
async function cek(W, H, govde, dosya) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  await p.setContent(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${govde}</body></html>`,
    { waitUntil: "load" },
  )
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, post, path.join(cikti, "vakifbank/post.jpg"))
await cek(1080, 1920, hikaye, path.join(cikti, "vakifbank/hikaye.jpg"))
await b.close()
console.log("bitti")
