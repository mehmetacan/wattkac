// 28 Aralık 2026: yılbaşına özel aktif şarj kampanyaları, tek tabloda (post 1080x1350 + hikâye 1080x1920). DC fiyatına göre sıralı.
// Kullanım: node tools/ozel/aralik_2026_12_yilbasi_tablo.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const L = f =>
  `data:image/${f.endsWith(".svg") ? "svg+xml" : "png"};base64,` +
  fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${s === "latin" ? "U+0000-00FF,U+2000-206F,U+2190-21FF,U+2248" : "U+0100-02FF"}}`
  })
  .join("")
// [logo | ad, DC, eski DC, AC, eski AC, son gün, nerede]
const S = [
  ["ksarj.svg", "9,90", "11,65", "8,15", "9,15", "31 Aralık", "Kayseri'deki ağ"],
  ["=GIO EV", "10,99", "13,73", "", "", "31 Aralık", "Tüm DC istasyonları"],
  ["otowatt.svg", "10,99", "13,99", "", "", "3 Ocak", "Tüm DC istasyonları"],
  ["=Oncharge", "11,00", "13,50", "8,00", "9,99", "2 Ocak", "Yalnızca Florentia Village, İstanbul"],
  ["enyakit.png", "≈11,75", "14,90", "", "", "15 Ocak", "850 kWh'lik paket: 9.990 TL"],
  ["asplus.svg", "11,82", "13,90", "8,07", "9,49", "3 Ocak", "%15 indirim · çoğu Diyarbakır'da"],
]
const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:#fff}
.s{position:relative;text-align:center;background:radial-gradient(760px 460px at 50% 0,rgba(255,212,0,.22),transparent 70%),radial-gradient(600px 420px at 0 100%,rgba(14,116,144,.07),transparent 70%),#fff}
.wk{display:flex;align-items:center;justify-content:center;gap:6px;font-size:30px;font-weight:800;letter-spacing:-.5px}.wk b{color:#E5A800}
h1{font-size:78px;font-weight:800;letter-spacing:-3px;line-height:1.1;margin-top:18px}h1 span{background:#FFD400;border-radius:18px;padding:0 18px 6px}
.alt2{font-size:27px;font-weight:600;color:#475569;margin-top:16px}
table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:2px solid #E3E8F0;border-radius:32px;overflow:hidden;box-shadow:0 18px 50px rgba(15,27,61,.08);table-layout:fixed}
th{background:#0F1B3D;color:#fff;font-size:25px;font-weight:700;height:66px}
td{border-top:2px solid #EEF1F6;vertical-align:middle;padding:0 8px}tr:first-child td{border-top:0}
td img{max-width:212px;max-height:62px;object-fit:contain;display:block;margin:0 auto}
.ad{font-size:40px;font-weight:800;letter-spacing:-1px}
.f{font-size:46px;font-weight:800;letter-spacing:-1.5px;line-height:1.05;white-space:nowrap}
.e{font-size:23px;font-weight:600;color:#64748B;text-decoration:line-through}
.yok{font-size:23px;font-weight:600;color:#64748B}
.g{font-size:30px;font-weight:800;white-space:nowrap}.n{font-size:21px;font-weight:600;color:#475569;line-height:1.25;margin-top:4px}
.ilk td{background:#FFFAE0}
.not{color:#475569;font-weight:600;font-size:23px;line-height:1.45;margin-top:26px}
.kay{position:absolute;left:56px;right:56px;font-size:18px;line-height:1.4;color:#64748B;font-weight:500}`
const satir = ([l, dc, ed, ac, ea, son, n], i, h) =>
  `<tr${i ? "" : ' class="ilk"'} style="height:${h}px"><td>${l[0] === "=" ? `<div class="ad">${l.slice(1)}</div>` : `<img src="${L(l)}">`}</td>
<td><div class="f">${dc}</div><div class="e">${ed}</div></td>
<td>${ac ? `<div class="f">${ac}</div><div class="e">${ea}</div>` : `<div class="yok">kampanya<br>yok</div>`}</td>
<td><div class="g">${son}</div><div class="n">${n}</div></td></tr>`
const sayfa = (H, ust, h, hik) => `<div class="s" style="width:1080px;height:${H}px;padding:${ust}px 48px 0">
<div class="wk"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>
<h1><span>Yılbaşı</span> şarj kampanyaları</h1>
<div class="alt2">Şu an geçerli 6 kampanya · kWh başına TL · ucuzdan pahalıya</div>
<table style="margin-top:${hik ? 40 : 30}px"><colgroup><col style="width:27%"><col style="width:20%"><col style="width:18%"><col style="width:35%"></colgroup>
<thead><tr><th>Şarj ağı</th><th>DC</th><th>AC</th><th>Son gün</th></tr></thead><tbody>${S.map((x, i) => satir(x, i, h)).join("")}</tbody></table>
<div class="not">Üstü çizili fiyat: ağın liste fiyatı. Şarjdan önce fiyatı ağın uygulamasından kontrol et.</div>
${hik ? `<div style="position:absolute;left:0;right:0;bottom:250px;font-size:32px;font-weight:800">Detaylar gönderide 👆 <span style="color:#0E7490">@wattkac</span></div>` : `<div class="kay" style="bottom:30px">Kaynak: ağların resmi siteleri, uygulamaları ve Instagram hesapları · 28 Aralık 2026 · <b>Reklam veya iş birliği değildir.</b> @wattkac</div>`}</div>`
const b = await chromium.launch()
for (const [H, ad, govde] of [
  [1350, "post", sayfa(1350, 50, 132, false)],
  [1920, "hikaye", sayfa(1920, 240, 142, true)],
]) {
  const p = await b.newPage({ viewport: { width: 1080, height: H } })
  await p.setContent(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${govde}</body></html>`, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  const y = await p.evaluate(() => ({
    not: document.querySelector(".not").getBoundingClientRect().bottom,
    kay: document.querySelector(".kay")?.getBoundingClientRect().top,
    td: [...document.querySelectorAll("tbody tr")].map(r => Math.round(r.getBoundingClientRect().top + r.offsetHeight / 2)),
    tasan: [...document.querySelectorAll("td>div")].filter(e => e.scrollWidth > e.parentElement.clientWidth).map(e => e.textContent),
  }))
  console.log(ad, JSON.stringify(y))
  fs.mkdirSync(path.join(cikti, "tablo"), { recursive: true })
  await p.screenshot({ path: path.join(cikti, `tablo/${ad}.jpg`), type: "jpeg", quality: 93 })
}
await b.close()
