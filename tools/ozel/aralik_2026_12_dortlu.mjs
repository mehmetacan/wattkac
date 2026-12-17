// Aralık 2026 tekil gönderiler: ZES × Anadolu Sigorta, Opet Ultraşarj, Voltrun Evim + İşyerim, Otopriz × Obilet
// → <ad>/post.jpg + <ad>/hikaye.jpg. Logo büyük ve ortada (CLAUDE.md Görsel tema).
// Kullanım: node tools/ozel/aralik_2026_12_dortlu.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const L = f =>
  "data:image/svg+xml;base64," + fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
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
.katil{font-size:24px;color:#334155;font-weight:600;line-height:1.45}.katil b{color:#0F1B3D}
.alt{position:absolute;left:70px;right:70px;bottom:38px;font-size:16px;color:#7A869C;line-height:1.45}.alt b{color:#0F1B3D}`
const WK = `<div class="wk"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const kutular = k =>
  `<div class="kutular">${k.map(([b, s]) => `<div class="kutu"><b>${b}</b><span>${s}</span></div>`).join("")}</div>`

const G = [
  {
    ad: "zes_anadolu",
    logo: `<img src="${L("zes.svg")}" style="height:150px"><span class="x">×</span><img src="${L("anadolusigorta.svg")}" style="height:112px">`,
    chip: "Anadolu Sigorta kaskolulara",
    buyuk: `%10 <span style="font-size:72px;letter-spacing:-2px">indirim</span>`,
    alt2: `ZES'te <span class="vur">AC ve DC şarjda</span>`,
    kutu: [
      ["Ayda 1 kod", "tek kullanımlık"],
      ["Tüm ZES", "halka açık istasyonları"],
      ["31 Mart 2027", "'ye kadar"],
    ],
    katil: `Sigortam Cepte → Kampanyaları Keşfet → <b>Kampanyaya Katıl</b><br>Kodu ZES uygulamasında Profil → Kampanyalar'a ekle`,
    kaynak:
      "anadolusigorta.com.tr kampanya sayfası. Yürürlükte kaskosu olan bireysel müşteriler; güncel tarife üzerinden; pazarlama izni gerekir; diğer kampanyalarla birleşmez.",
  },
  {
    ad: "opet_ultrasarj",
    logo: `<img src="${L("opet.svg")}" style="height:150px">`,
    chip: "Opet Mobil'den Ultraşarj ile şarja",
    buyuk: `200 TL`,
    alt2: `<span class="vur">market puanı</span> hediye`,
    kutu: [
      ["Ayda 1 kez", "her ay yeniden"],
      ["350 TL+", "Ultramarket alışverişinde"],
      ["15 gün", "içinde kullan"],
    ],
    katil: `Opet Mobil'den <b>Ultraşarj ile şarjı başlat</b> · puan kayıtlı numaraya anında yüklenir<br>31 Aralık'a kadar`,
    kaynak:
      "opet.com.tr kampanya sayfası (18 Eylül–31 Aralık 2026). Puan Opet Ultramarket'lerde, ödemede cep telefonu numarası verilerek kullanılır; başka kampanyalarla birleşmez.",
  },
  {
    ad: "voltrun_evim",
    logo: `<img src="${L("voltrun.svg")}" style="height:104px">`,
    chip: "Evim + İşyerim",
    buyuk: `%15 <span style="font-size:72px;letter-spacing:-2px">AC'de</span>`,
    alt2: `<s style="color:#94A3B8;text-decoration-thickness:4px">10,90</s> → <span class="vur">9,27 TL/kWh</span>`,
    kutu: [
      ["Seçtiğin 2", "istasyonda"],
      ["DC'de %5", "indirim de var"],
      ["Süresiz", "3 ayda bir değiştir"],
    ],
    katil: `Voltrun uygulaması → Puanlarım & İndirimlerim → <b>İndirimlerim</b><br>Evim ve İşyerim istasyonlarını seç, indirim her şarjda kendiliğinden`,
    kaynak:
      "voltrun.com Evim + İşyerim sayfası. Yalnızca Voltrun üyeleri; seçilen istasyonlar 3 ay değiştirilemez; başka kampanyalarla birleşmez.",
  },
  {
    ad: "otopriz_obilet",
    logo: `<img src="${L("otopriz.svg")}" style="height:150px">`,
    chip: "× Obilet · 31 Aralık'a kadar",
    buyuk: `<span style="font-size:96px;letter-spacing:-3px">Şarj et,</span>`,
    alt2: `<span class="vur">Obilet'te indirim</span> kazan`,
    kutu: [
      ["100 TL", "uçak biletinde, alt limitsiz"],
      ["4.500 TL'ye", "varan otel indirimi"],
      ["600 TL'ye", "varan araç kiralama"],
    ],
    katil: `Otopriz uygulamasında <b>Kampanyaya Katıl</b> → tek seferde <b>500 TL+ şarj</b>, aynı gün öde<br>Obilet kodu ertesi gün SMS ile gelir`,
    kaynak:
      "otopriz.com.tr kampanya sayfası (18 Eylül–31 Aralık 2026). Kod Obilet mobil uygulamasında seçili uçak, otel ve araç kiralamada, 31 Aralık'a kadar; tek kullanımlık, başka kampanyayla birleşmez.",
  },
]

const post = g => `<div class="s" style="width:1080px;height:1350px;padding:100px 64px 0">${WK}
  <div class="lc" style="margin-top:40px;width:880px;height:270px">${g.logo}</div>
  <div style="margin-top:42px"><span class="chip" style="font-size:27px;padding:9px 26px">${g.chip}</span></div>
  <div class="big" style="font-size:156px;margin-top:28px">${g.buyuk}</div>
  <div class="alt2" style="font-size:46px;margin-top:20px">${g.alt2}</div>
  <div style="margin-top:48px">${kutular(g.kutu)}</div>
  <div class="katil" style="margin-top:38px">${g.katil}</div>
  <div class="alt">Kaynak: ${g.kaynak} <b>Reklam veya iş birliği değildir.</b> @wattkac</div></div>`
const hikaye = g => `<div class="s" style="width:1080px;height:1920px;padding:250px 64px 0">${WK}
  <div class="lc" style="margin-top:56px;width:900px;height:290px">${g.logo}</div>
  <div style="margin-top:50px"><span class="chip" style="font-size:30px;padding:10px 30px">${g.chip}</span></div>
  <div class="big" style="font-size:176px;margin-top:28px">${g.buyuk}</div>
  <div class="alt2" style="font-size:52px;margin-top:24px">${g.alt2}</div>
  <div style="margin-top:56px">${kutular(g.kutu)}</div>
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
