// 3 Ocak 2027 Pazar: ChargeSquare × Zeplin, her pazar %25 (31 Ocak'a kadar) hatırlatması.
// Kullanım: node tools/ozel/ocak_2027_01_pazar.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const L = f =>
  (f.endsWith(".png") ? "data:image/png;base64," : "data:image/svg+xml;base64,") +
  fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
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
.s{position:relative;overflow:hidden;text-align:center;background:radial-gradient(760px 460px at 50% 0,rgba(255,212,0,.22),transparent 70%),radial-gradient(600px 420px at 0 100%,rgba(14,116,144,.07),transparent 70%),#fff}
.wk{display:flex;align-items:center;justify-content:center;gap:6px;font-size:30px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
.lc{background:#fff;border:2px solid #E3E8F0;border-radius:40px;box-shadow:0 18px 50px rgba(15,27,61,.08);display:flex;align-items:center;justify-content:center;gap:36px;margin:0 auto}
.lc .x{font-size:56px;font-weight:300;color:#94A3B8}
.chip{display:inline-block;font-weight:800;background:#0F1B3D;color:#fff;border-radius:999px}
.big{font-weight:800;letter-spacing:-5px;line-height:1}
.alt2{font-weight:800;letter-spacing:-1px}
.vur{background:#FFD400;border-radius:18px;padding:0 16px 6px}
.kutular{display:flex;gap:18px;justify-content:center}
.kutu{flex:1;background:#fff;border:2px solid #E3E8F0;border-radius:26px;padding:20px 16px;box-shadow:0 10px 30px rgba(15,27,61,.05)}
.kutu b{display:block;font-size:31px;font-weight:800;letter-spacing:-.5px}.kutu span{display:block;font-size:20px;color:#5B6680;font-weight:600;margin-top:6px;line-height:1.3}
.kutu s{color:#94A3B8;font-weight:600;font-size:24px}.tkv{display:flex;gap:14px;justify-content:center}.g{width:150px;border:2px solid #E3E8F0;border-radius:22px;background:#fff;padding:10px 0 12px}.g b{display:block;font-size:44px;font-weight:800;line-height:1.05}.g small{display:block;font-size:18px;font-weight:700;color:#5B6680}.g.bu{background:#0F1B3D;border-color:#0F1B3D;color:#fff}.g.bu small{color:#FFD400}
.katil{font-size:24px;color:#334155;font-weight:600;line-height:1.45}.katil b{color:#0F1B3D}
.alt{position:absolute;left:70px;right:70px;bottom:38px;font-size:16px;color:#7A869C;line-height:1.45}.alt b{color:#0F1B3D}`
const WK = `<div class="wk"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const kutular = k =>
  `<div class="kutular">${k.map(([b, s]) => `<div class="kutu"><b>${b}</b><span>${s}</span></div>`).join("")}</div>`

const gun = (n, b) => `<div class="g${b ? " bu" : ""}"><small>${b ? "BUGÜN" : "PAZAR"}</small><b>${n}</b><small>Ocak</small></div>`
const TAKVIM = `<div class="tkv">${gun(3, true)}${[10, 17, 24, 31].map(n => gun(n)).join("")}</div>`
const G = [
  {
    ad: "chargesquare",
    logo: `<img src="${L("chargesquare_ikon.svg")}" style="height:140px"><span style="font-size:92px;font-weight:800;letter-spacing:-2.5px;color:#0408D4">ChargeSquare</span>`,
    chip: "Zeplin Enerji istasyonlarında",
    buyuk: `<span style="white-space:nowrap">Pazara özel</span><br><span class="vur" style="display:inline-block;margin-top:12px;padding:0 26px 10px;border-radius:28px;white-space:nowrap">%25 indirim</span>`,
    kutu: [
      ["<s>12,00</s> 9,00 TL", "DC şarj<br>kWh başına"],
      ["<s>9,50</s> 7,13 TL", "AC şarj<br>kWh başına"],
      ["150 TL cebinde", "50 kWh DC şarjda<br>600 yerine 450 TL"],
    ],
    katil: `<b>ChargeSquare uygulamasında</b> şarja başlamadan önce <b>kuponu aktif et</b>.<br>Kullanım sayısı ve indirim tutarında üst sınır yok.`,
    kaynak: "ChargeSquare resmi Instagram duyurusu (@chargesquare, 18 Aralık 2026). Fiyatlar zeplinenerji.com liste fiyatına (1 Ocak 2027) %25 uygulanarak hesaplandı.",
  },
]

const post = g => `<div class="s" style="width:1080px;height:1350px;padding:58px 64px 0">${WK}
  <div class="lc" style="margin-top:30px;width:880px;height:220px">${g.logo}</div>
  <div style="margin-top:32px"><span class="chip" style="font-size:27px;padding:9px 26px">${g.chip}</span></div>
  <div class="big" style="font-size:112px;margin-top:22px">${g.buyuk}</div>
  <div style="margin-top:36px">${kutular(g.kutu)}</div>
  <div style="margin-top:28px">${TAKVIM}</div>
  <div class="katil" style="margin-top:28px;font-size:26px">${g.katil}</div>
  <div class="alt">Kaynak: ${g.kaynak} <b>Reklam veya iş birliği değildir.</b> @wattkac</div></div>`
const hikaye = g => `<div class="s" style="width:1080px;height:1920px;padding:225px 64px 0">${WK}
  <div class="lc" style="margin-top:44px;width:900px;height:250px">${g.logo}</div>
  <div style="margin-top:50px"><span class="chip" style="font-size:30px;padding:10px 30px">${g.chip}</span></div>
  <div class="big" style="font-size:122px;margin-top:26px">${g.buyuk}</div>
  <div style="margin-top:46px">${kutular(g.kutu)}</div>
  <div style="margin-top:36px">${TAKVIM}</div>
  <div class="katil" style="margin-top:40px;font-size:27px">${g.katil}</div>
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
  const tas = await p.evaluate(() => {
    const a = document.querySelector(".alt")
    const k = document.querySelector(".katil")
    return a && k ? k.getBoundingClientRect().bottom > a.getBoundingClientRect().top - 8 : false
  })
  if (tas) console.log("UYARI: taşma", dosya)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
for (const g of G) {
  await cek(1080, 1350, post(g), path.join(cikti, g.ad, "post.jpg"))
  await cek(1080, 1920, hikaye(g), path.join(cikti, g.ad, "hikaye.jpg"))
}
await b.close()
console.log("bitti")
