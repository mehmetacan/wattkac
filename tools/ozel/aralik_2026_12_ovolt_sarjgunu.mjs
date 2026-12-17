// Ovolt Şarj Günü — 12 Aralık %12 indirim; 2. sayfa banka kartlarıyla net kWh fiyatı; hikâye en uygun fiyat
// Kullanım: node tools/ozel/aralik_2026_12_ovolt_sarjgunu.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const MIME = { svg: "image/svg+xml", png: "image/png", webp: "image/webp" }
const L = f =>
  `data:${MIME[f.split(".").pop()]};base64,` +
  fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(
    s =>
      `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")}) format('woff2');font-weight:200 800}`,
  )
  .join("")
const MAVI = "#00529B",
  TURUNCU = "#F7941D"

// Ovolt tarife → %12 indirimli (resmi duyuru)
const TARIFE = [
  ["AC", "9,99", "8,79"],
  ["DC", "11,99", "10,55"],
  ["DC · seçili istasyonlar", "14,49", "12,75"],
]
// Banka kartıyla net kWh (puan/bonus/iade sonrası; sabit tutarlıda alt sınır kadar şarj)
const BANKA = [
  {
    logo: "garanti.svg",
    ad: "Garanti BBVA Bonus",
    kos: "350 TL'lik şarjda 75 TL bonus",
    ac: "6,91",
    dc: "8,29",
    sdc: "10,02",
    en: true,
  },
  {
    logo: "halkbank.svg",
    ad: "Paraf (Halkbank)",
    kos: "350 TL'lik şarjda 75 TL ParafPara",
    ac: "6,91",
    dc: "8,29",
    sdc: "10,02",
    en: true,
  },
  { logo: "on.png", ad: "ON Dijital", kos: "%20 iade · toplam 500 TL", ac: "7,03", dc: "8,44", sdc: "10,20" },
  { logo: "qnb.png", ad: "QNB", kos: "750 TL'lik şarjda 50 TL ParaPuan", ac: "8,20", dc: "9,85", sdc: "11,90" },
]

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D}
.s{position:relative;background:#F4F6FA;display:flex;flex-direction:column;align-items:center;text-align:center;overflow:hidden}
.s:before{content:"";position:absolute;width:900px;height:900px;border-radius:50%;background:radial-gradient(circle,rgba(247,148,29,.16),rgba(247,148,29,0) 65%);top:-360px;left:90px}
.wk{position:absolute;top:40px;right:48px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:26px}.wk b{color:#E5A800}
.logo img{width:100%;display:block}
.rozet{display:inline-block;background:#0F1B3D;color:#FFD400;font-weight:800;letter-spacing:3px;border-radius:999px;position:relative}
h1,h2{font-weight:800;letter-spacing:-2px;line-height:1.05;position:relative}h1 span,h2 span{display:inline-block;background:#FFD400;border-radius:18px;padding:0 20px 10px;margin-top:10px;transform:rotate(-1.5deg)}
.alt1{font-weight:700;color:#5B6680;position:relative}
.tb{width:100%;background:#fff;border-radius:28px;border:3px solid #E6EAF2;box-shadow:0 10px 30px rgba(15,27,61,.06);overflow:hidden;position:relative}
.tr{display:grid;align-items:center;border-top:2px solid #EEF1F6}.tr:first-child{border-top:0}
.th{background:${MAVI};color:#fff;font-weight:800;letter-spacing:1px}
.eski{color:#8792A8;font-weight:700}.eski s{text-decoration-thickness:3px;text-decoration-color:#E5484D}
.yeni{font-weight:800;letter-spacing:-1px}.yeni small{font-size:.45em;letter-spacing:0;color:#5B6680;margin-left:4px}
.tip{font-weight:800;text-align:left}
.bk{display:flex;align-items:center;gap:16px;text-align:left}.bk img{object-fit:contain;flex:none}.bk b{display:block;font-weight:800;line-height:1.15}.bk span{display:block;color:#5B6680;font-weight:600;margin-top:4px;line-height:1.2}
.en{background:#FFF7D6}
.fy{font-weight:800}
.not{color:#8792A8;font-weight:600;line-height:1.4;position:relative}
.dev{font-weight:800;letter-spacing:-4px;line-height:.95}`
const wk = `<div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`

/** Fiyat satırı: [soket türü, eski fiyat, yeni fiyat] */
const fiyatSatiri = ([t, e, y]) => `<div class="tr" style="grid-template-columns:1.5fr 1fr 1.2fr;padding:26px 40px">
  <div class="tip" style="font-size:30px">${t}</div><div class="eski" style="font-size:30px"><s>${e}</s></div>
  <div class="yeni" style="font-size:58px;color:${MAVI}">${y}<small>TL/kWh</small></div></div>`

function sayfa1() {
  return `<div class="s" style="width:1080px;height:1350px;padding:110px 64px 0">${wk}
    <div class="logo" style="width:400px;position:relative"><img src="${L("ovolt.svg")}"></div>
    <div class="rozet" style="font-size:22px;padding:10px 26px;margin-top:36px">BUGÜN · 12 ARALIK CUMARTESİ</div>
    <h1 style="font-size:92px;margin-top:22px">Ovolt'ta Şarj Günü:<br><span>%12 indirim!</span></h1>
    <div class="alt1" style="font-size:26px;margin:22px 0 34px">Tüm Ovolt istasyonlarında, sadece 12 Aralık'a özel</div>
    <div class="tb"><div class="tr th" style="grid-template-columns:1.5fr 1fr 1.2fr;padding:18px 40px;font-size:22px"><div style="text-align:left">SOKET</div><div>TARİFE</div><div>12 ARALIK</div></div>${TARIFE.map(fiyatSatiri).join("")}</div>
    <div class="not" style="font-size:20px;margin-top:30px">Banka kartıyla daha da ucuz: kart kart net fiyat 2. sayfada 👉<br>Kaynak: Ovolt resmi duyurusu · Seçili istasyon listesi Ovolt sitesinde · Reklam veya iş birliği değildir</div></div>`
}

function sayfa2() {
  const bankaSatiri =
    b => `<div class="tr${b.en ? " en" : ""}" style="grid-template-columns:2.3fr 1fr 1fr 1fr;padding:22px 30px">
    <div class="bk"><img src="${L(b.logo)}" style="width:92px;height:52px"><div><b style="font-size:25px">${b.ad}</b><span style="font-size:19px">${b.kos}</span></div></div>
    <div class="fy" style="font-size:34px">${b.ac}</div><div class="fy" style="font-size:34px;color:${b.en ? "#C2410C" : "#0F1B3D"}">${b.dc}</div><div class="fy" style="font-size:34px">${b.sdc}</div></div>`
  return `<div class="s" style="width:1080px;height:1350px;padding:100px 56px 0">${wk}
    <div class="logo" style="width:240px;position:relative"><img src="${L("ovolt.svg")}"></div>
    <h2 style="font-size:66px;margin-top:26px">%12 + banka kartı:<br><span>net kWh fiyatı</span></h2>
    <div class="alt1" style="font-size:24px;margin:20px 0 30px">12 Aralık indirimli tarifeye kart puanı/iadesi eklenince (TL/kWh)</div>
    <div class="tb"><div class="tr th" style="grid-template-columns:2.3fr 1fr 1fr 1fr;padding:18px 30px;font-size:21px"><div style="text-align:left">KART · KOŞUL</div><div>AC</div><div>DC</div><div>SEÇİLİ DC</div></div>
      <div class="tr" style="grid-template-columns:2.3fr 1fr 1fr 1fr;padding:18px 30px;background:#F7F9FC"><div class="bk"><div><b style="font-size:24px">Kartsız · %12 indirimle</b></div></div><div class="fy" style="font-size:30px;color:#5B6680">8,79</div><div class="fy" style="font-size:30px;color:#5B6680">10,55</div><div class="fy" style="font-size:30px;color:#5B6680">12,75</div></div>
      ${BANKA.map(bankaSatiri).join("")}</div>
    <div class="not" style="font-size:18px;margin-top:26px;max-width:960px">Net fiyat = %12 indirimli tarife − kartın puan/bonus/iadesi. Sabit tutarlı kampanyalarda alt sınır kadar (350 / 750 TL) şarj varsayıldı; daha büyük şarjda net fiyat yükselir. Garanti günde 1 kez; kampanyalar 1–31 Aralık, katılım koşulları bankada. İş Bankası (başka şarj kampanyasıyla birleşmez), VakıfBank Recycle ve Paraf Doğal hesaba katılmadı. Reklam veya iş birliği değildir · wattkac.com</div></div>`
}

function hikaye() {
  const fiyat = (
    t,
    e,
    y,
    buyuk,
  ) => `<div style="flex:1;text-align:center"><div style="font-weight:800;letter-spacing:3px;color:${MAVI};font-size:${buyuk ? 30 : 24}px">${t}</div>
    <div class="dev" style="font-size:${buyuk ? 150 : 84}px;color:#0F1B3D;margin-top:6px">${y}</div>
    <div class="eski" style="font-size:${buyuk ? 28 : 22}px;margin-top:8px">TL/kWh · <s>${e}</s></div></div>`
  return `<div class="s" style="width:1080px;height:1920px;padding:170px 64px 0">${wk}
    <div class="logo" style="width:400px;position:relative"><img src="${L("ovolt.svg")}"></div>
    <div class="rozet" style="font-size:26px;padding:10px 28px;margin-top:34px">BUGÜN · 12 ARALIK · ŞARJ GÜNÜ</div>
    <h1 style="font-size:100px;margin-top:22px">Tüm Ovolt'larda<br><span>%12 indirim!</span></h1>
    <div class="tb" style="margin-top:44px;padding:40px 36px 36px;border-top:12px solid ${MAVI}">
      ${fiyat("DC", "11,99", "10,55", true)}
      <div style="display:flex;margin-top:30px;padding-top:28px;border-top:2px solid #EEF1F6">${fiyat("AC", "9,99", "8,79")}${fiyat("SEÇİLİ DC", "14,49", "12,75")}</div>
    </div>
    <div class="tb" style="margin-top:34px;padding:30px 36px;background:#FFF7D6;border:4px solid ${TURUNCU}">
      <div style="font-weight:800;letter-spacing:3px;color:#C2410C;font-size:24px">💳 BANKA KARTIYLA DAHA DA UCUZ</div>
      <div style="display:flex;align-items:center;justify-content:center;gap:26px;margin-top:16px">
        <div class="dev" style="font-size:104px;letter-spacing:-3px">DC 8,29</div><div style="text-align:left;font-weight:800;font-size:26px;line-height:1.2">TL/kWh<br><span style="color:#5B6680;font-weight:700;font-size:22px">AC 6,91 · seçili DC 10,02</span></div></div>
      <div style="display:flex;justify-content:center;align-items:center;gap:26px;margin-top:16px">
        <img src="${L("garanti.svg")}" style="height:50px;max-width:200px;object-fit:contain"><b style="font-size:26px;color:#8792A8">veya</b><img src="${L("halkbank.svg")}" style="height:50px;max-width:200px;object-fit:contain"></div>
      <div class="alt1" style="font-size:24px;margin-top:14px">Garanti BBVA Bonus ya da Paraf ile 350 TL'lik şarjda 75 TL bonus/ParafPara</div>
    </div>
    <div class="not" style="font-size:21px;margin-top:26px">Bonus sonrası net fiyat, 350 TL'lik şarj varsayımıyla · Garanti günde 1 kez<br>Diğer kartlar gönderide · Reklam veya iş birliği değildir · wattkac.com</div></div>`
}

const b = await chromium.launch()
async function cek(W, H, govde, dosya) {
  fs.mkdirSync(path.dirname(dosya), { recursive: true })
  const p = await b.newPage({ viewport: { width: W, height: H } })
  await p.setContent(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${govde}</body></html>`,
    { waitUntil: "load" },
  )
  await p.evaluate(() => document.fonts.ready)
  const t = await p.evaluate(() => [...document.querySelectorAll(".not")].pop().getBoundingClientRect().bottom)
  if (t > H - 30) console.log("UYARI taşma", dosya, t)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, sayfa1(), path.join(cikti, "ovolt/post1.jpg"))
await cek(1080, 1350, sayfa2(), path.join(cikti, "ovolt/post2.jpg"))
await cek(1080, 1920, hikaye(), path.join(cikti, "ovolt/hikaye.jpg"))
await b.close()
console.log("bitti")
