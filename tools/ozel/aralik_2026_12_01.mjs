// 1 Aralık 2026 özel gönderileri (beyaz tema):
//   astor/ → Astor Şarj AC 8,99 · DC 10,90 kampanyası 31 Aralık'a uzatıldı: post + hikâye
//   sali/  → 1 Aralık salı: Rotawatt %20 (25 ağ, fiyat tablosu) + WAT Mobilite %10: kapak + 2 tablo + WAT sayfası + hikâye
// Kullanım: node tools/ozel/aralik_2026_12_01.mjs <çıktı-klasörü>
// Fiyatlar veriden okunur: data/kampanyalar.json (rotawatt fiyatlar.satirlar, astor own) ve site/tarifeler.json (WAT liste fiyatı).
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

const d = JSON.parse(fs.readFileSync(path.join(KOK, "data/kampanyalar.json"), "utf8"))
const tar = JSON.parse(fs.readFileSync(path.join(KOK, "site/tarifeler.json"), "utf8")).aglar
const rw = d.uygulamalar.find(u => u.id === "rotawatt").offers[0]
const satir = rw.fiyatlar.satirlar
const wat = tar["WAT Mobilite"]
const n = v => v.toFixed(2).replace(".", ",")
const yuz = (v, r) => Math.round(v * (1 - r) * 100 + 1e-6) / 100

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

// ---------- Astor ----------
const ASTOR_LOGO = `<div style="display:flex;align-items:center;gap:12px"><img src="${logo("astor")}" style="height:74px"><span style="font-size:34px;font-weight:800;color:#15803D;letter-spacing:-.5px">ASTOR Şarj</span></div>`
const astor =
  h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;${h ? "padding-top:190px" : ""}">${UST(ASTOR_LOGO)}
  <div style="margin-top:${h ? 120 : 60}px"><span class="chip" style="font-size:30px;padding:10px 26px">31 Aralık'a kadar uzatıldı</span></div>
  <div style="font-size:74px;font-weight:800;letter-spacing:-2px;line-height:1.08;margin-top:30px">Astor'da indirimli<br>şarj Aralık'ta da <span class="vur" style="padding:0 16px 6px">devam</span></div>
  <div class="fk" style="margin-top:44px"><div class="t">DC<small>hızlı şarj</small></div><div class="v"><s>13,99</s> → <b>10,90</b> TL/kWh</div></div>
  <div class="fk" style="margin-top:18px"><div class="t">AC<small>normal şarj</small></div><div class="v"><s>9,89</s> → <b>8,99</b> TL/kWh</div></div>
  <div class="mad" style="margin-top:34px"><i>✓</i><span><b>Astor Şarj uygulamasının güncel sürümüyle</b> başlatılan şarjlarda</span></div>
  <div class="mad"><i>✓</i><span>Kod gerekmez, fiyat uygulamada görünür</span></div>
  <div class="mad"><i>✓</i><span><b>31 Aralık 2026</b>'ya kadar</span></div>
  ${h ? `<div style="position:absolute;left:60px;right:60px;bottom:230px;font-size:30px;font-weight:800;text-align:center">Tüm şarj kampanyaları: <span style="color:#0E7490">wattkac.com</span></div>` : ALT("Astor Şarj resmi duyurusu ve uygulaması · 30 Kasım 2026 itibarıyla")}</div>`

// ---------- Salı ----------
const RW = `<img src="${logo("rotawatt")}" style="height:56px">`,
  WAT = `<img src="${logo("wat")}" style="height:76px">`
const watAc = [yuz(wat.ac.min, 0.1), yuz(wat.ac.max, 0.1)],
  watDc = [yuz(wat.dc.min, 0.1), yuz(wat.dc.max, 0.1)]
const salKapak =
  h => `<div class="s" style="width:1080px;height:${h ? 1920 : 1350}px;${h ? "padding-top:190px" : ""}">${UST("")}
  <div style="margin-top:${h ? 110 : 50}px"><span class="chip" style="font-size:30px;padding:10px 26px">1 Aralık Salı</span></div>
  <div style="font-size:76px;font-weight:800;letter-spacing:-2.2px;line-height:1.06;margin-top:26px">Bugün <span class="vur" style="padding:0 16px 6px">salı indirimi</span><br>iki yerde birden</div>
  <div class="kart" style="margin-top:40px"><div class="bs">${RW}<span class="vur" style="font-size:84px;padding:0 20px 8px;letter-spacing:-3px">%20</span></div>
    <div style="font-size:31px;line-height:1.4;color:#334155;margin-top:18px"><b style="color:#0F1B3D">${satir.length} şarj ağında</b>, şarjı <b style="color:#0F1B3D">Rotawatt uygulamasından</b> başlatıp ödeyince</div></div>
  <div class="kart"><div class="bs">${WAT}<span class="vur" style="font-size:84px;padding:0 20px 8px;letter-spacing:-3px">%10</span></div>
    <div style="font-size:31px;line-height:1.4;color:#334155;margin-top:18px"><b style="color:#0F1B3D">WAT Mobilite istasyonlarında</b> AC ve DC, uygulamaya kayıtlı kartla otomatik</div></div>
  <div style="position:absolute;left:60px;right:60px;bottom:${h ? 230 : 112}px;font-size:28px;font-weight:800;text-align:right">${h ? "Ağ ağ salı fiyatları @wattkac gönderisinde" : "Salı fiyatları için kaydır →"}</div>
  ${h ? "" : ALT("Rotawatt uygulaması kampanya sayfası ve resmi Instagram duyurusu; watmobilite.com · 30 Kasım 2026 itibarıyla")}</div>`
const hucre = c => (c ? `<s>${n(c[0])}</s><b>${n(c[1])}</b>` : `<span class="y">–</span>`)
const tablo = (rows, no) => `<div class="s" style="width:1080px;height:1350px">${UST(RW)}
  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:30px"><div style="font-size:48px;font-weight:800;letter-spacing:-1px">Rotawatt ile salı fiyatları</div>
  <div style="font-size:22px;font-weight:700;color:#5B6680">${no}/2</div></div>
  <div style="font-size:21px;color:#5B6680;font-weight:600;margin-top:6px">TL/kWh · liste fiyatı → salı fiyatı (%20 indirimli)</div>
  <table class="tb"><tr><th>Şarj ağı</th><th>AC</th><th>DC</th></tr>${rows.map(r => `<tr><td>${r.ag}</td><td>${hucre(r.ac)}</td><td>${hucre(r.dc)}</td></tr>`).join("")}</table>
  ${ALT("Rotawatt uygulaması kampanya sayfası (fiyatlar 15 Kasım 2026) ve resmi Instagram duyurusu")}</div>`
const watSayfa = `<div class="s" style="width:1080px;height:1350px">${UST(WAT)}
  <div style="margin-top:44px"><span class="chip" style="font-size:28px;padding:10px 24px">Her salı · 29 Aralık'a kadar</span></div>
  <div style="font-size:72px;font-weight:800;letter-spacing:-2px;line-height:1.08;margin-top:26px">WAT Mobilite'de<br>salı <span class="vur" style="padding:0 16px 6px">%10 indirim</span></div>
  <div class="fk" style="margin-top:40px"><div class="t">DC<small>hızlı şarj</small></div><div class="v"><s>${n(wat.dc.min)}–${n(wat.dc.max)}</s> → <b style="font-size:54px">${n(watDc[0])}–${n(watDc[1])}</b></div></div>
  <div class="fk" style="margin-top:18px"><div class="t">AC<small>normal şarj</small></div><div class="v"><s>${n(wat.ac.min)}–${n(wat.ac.max)}</s> → <b style="font-size:54px">${n(watAc[0])}–${n(watAc[1])}</b></div></div>
  <div style="font-size:19px;color:#5B6680;font-weight:600;margin-top:10px;text-align:right">TL/kWh · fiyat istasyona göre değişir</div>
  <div class="mad" style="margin-top:26px"><i>✓</i><span>Salı 00.00–23.59, <b>kod gerekmez</b>; salı başlayan şarj ertesi güne uzasa da indirimli</span></div>
  <div class="mad"><i>✓</i><span>WAT uygulamasına kayıtlı <b>bireysel kullanıcı</b>, uygulamaya kayıtlı kredi kartıyla</span></div>
  <div class="mad"><i>!</i><span>Roaming istasyonları, kurumsal ve filo hesapları hariç; başka indirimle birleşmez</span></div>
  ${ALT("watmobilite.com kampanya sayfası ve fiyat tarifesi")}</div>`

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
    return [...document.querySelectorAll(".mad,.kart,.tb,.fk")].some(
      e => e.getBoundingClientRect().bottom > a.getBoundingClientRect().top - 6,
    )
  })
  if (tas) console.log("UYARI: taşma", dosya)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
const yarim = Math.ceil(satir.length / 2)
await cek(1080, 1350, astor(false), path.join(cikti, "astor/post.jpg"))
await cek(1080, 1920, astor(true), path.join(cikti, "astor/hikaye.jpg"))
await cek(1080, 1350, salKapak(false), path.join(cikti, "sali/1_kapak.jpg"))
await cek(1080, 1350, tablo(satir.slice(0, yarim), 1), path.join(cikti, "sali/2_rotawatt.jpg"))
await cek(1080, 1350, tablo(satir.slice(yarim), 2), path.join(cikti, "sali/3_rotawatt.jpg"))
await cek(1080, 1350, watSayfa, path.join(cikti, "sali/4_wat.jpg"))
await cek(1080, 1920, salKapak(true), path.join(cikti, "sali/hikaye.jpg"))
await b.close()
console.log("bitti:", cikti)
