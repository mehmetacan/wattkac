// "Yarın salı, alarmını kur" — Rotawatt %20 + WAT %10 salı indirimleri (2 sayfa post + ağ başına hikâye)
// Kullanım: node tools/ozel/aralik_2026_12_sali.mjs <çıktı-klasörü> <salının ayın kaçı olduğu, ör. 15>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const [cikti, gun] = process.argv.slice(2)
const ROZET = `YARIN · SALI ${gun} ARALIK`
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

const KART = [
  {
    logo: "rotawatt.svg",
    yuzde: "%20",
    ust: "indirim",
    a: "Rotawatt uygulamasından başlatılan şarjda",
    b: "25 anlaşmalı ağda · ödemede otomatik",
    renk: "#F26B1D",
  },
  {
    logo: "wat.svg",
    yuzde: "%10",
    ust: "indirim",
    a: "WAT istasyonlarında, tüm AC ve DC tarifelerde",
    b: "Uygulamaya kayıtlı kartla · kod yok",
    renk: "#0FB5AE",
  },
]

const AGLAR = JSON.parse(fs.readFileSync(path.join(KOK, "data/kampanyalar.json"), "utf8"))
  .uygulamalar.find(u => u.id === "rotawatt")
  .offers[0].st.toSorted((a, b) => a.localeCompare(b, "tr"))

// Zil sesi çizgileriyle çalar saat
const saat = s => `<svg viewBox="0 0 260 250" width="${s}" height="${(s * 250) / 260}">
  <g stroke="#0F1B3D" stroke-width="9" stroke-linecap="round" fill="none">
    <path d="M28 70 Q18 48 30 30"/><path d="M8 78 Q-6 44 14 16"/>
    <path d="M232 70 Q242 48 230 30"/><path d="M252 78 Q266 44 246 16"/>
  </g>
  <circle cx="62" cy="52" r="30" fill="#FFD400" stroke="#0F1B3D" stroke-width="9"/>
  <circle cx="198" cy="52" r="30" fill="#FFD400" stroke="#0F1B3D" stroke-width="9"/>
  <path d="M78 222 L62 244 M182 222 L198 244" stroke="#0F1B3D" stroke-width="10" stroke-linecap="round"/>
  <circle cx="130" cy="138" r="96" fill="#fff" stroke="#0F1B3D" stroke-width="10"/>
  <circle cx="130" cy="138" r="78" fill="#FFF8D6"/>
  <g stroke="#0F1B3D" stroke-width="6" stroke-linecap="round"><path d="M130 72v12M130 192v12M64 138h12M184 138h12"/></g>
  <path d="M130 138V92M130 138l30 18" stroke="#0F1B3D" stroke-width="9" stroke-linecap="round"/>
  <circle cx="130" cy="138" r="9" fill="#0FB5AE"/>
</svg>`

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D}
.s{position:relative;background:#F4F6FA;display:flex;flex-direction:column;align-items:center;text-align:center}
.wk{position:absolute;top:40px;right:48px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:26px}.wk b{color:#E5A800}
.rozet{display:inline-block;background:#0F1B3D;color:#FFD400;font-weight:800;letter-spacing:3px;border-radius:999px}
h1{font-weight:800;letter-spacing:-2px;line-height:1.08}h1 span{display:inline-block;background:#FFD400;border-radius:18px;padding:0 20px 10px;margin-top:10px;transform:rotate(-1.5deg)}
.alt1{font-weight:700;color:#5B6680}
.k{flex:1;background:#fff;border-radius:28px;border:3px solid #E6EAF2;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(15,27,61,.06)}
.lg{display:flex;align-items:center;justify-content:center;flex:none}.lg img{max-width:100%;max-height:100%;object-fit:contain}
.yz{font-weight:800;letter-spacing:-3px;line-height:.9}
.yz small{display:block;font-size:.26em;letter-spacing:0;font-weight:800;color:#0F1B3D;margin-top:4px}
.tx{text-align:center}.tx b{display:block;font-weight:800;line-height:1.2}.tx span{display:block;color:#5B6680;font-weight:600;margin-top:6px;line-height:1.25}
.ag{display:flex;align-items:center;justify-content:center;background:#fff;border:2px solid #E6EAF2;border-radius:16px;font-weight:800;padding:0 10px;line-height:1.1}
h2{font-weight:800;letter-spacing:-1.5px;line-height:1.08}
.ara2{font-weight:800;letter-spacing:3px;color:#94A3B8;text-transform:uppercase;font-size:21px;margin:30px 0 14px}
.not{color:#8792A8;font-weight:600;line-height:1.4}`

function sayfa(H, o) {
  const kart =
    k => `<div class="k" style="height:${o.kh}px;padding:0 ${o.kp}px;gap:${o.kg}px;border-top:10px solid ${k.renk}">
    <div class="lg" style="width:${o.lw}px;height:${o.lh}px"><img src="${L(k.logo)}"></div>
    <div class="yz" style="font-size:${o.yz}px;color:${k.renk}">${k.yuzde}<small>${k.ust}</small></div>
    <div class="tx"><b style="font-size:${o.tb}px">${k.a}</b><span style="font-size:${o.ts}px">${k.b}</span></div></div>`
  return `<div class="s" style="width:1080px;height:${H}px;padding:${o.ust}px 56px 0">
    <div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>
    ${saat(o.saat)}
    <div class="rozet" style="font-size:${o.rz}px;padding:10px 26px;margin-top:${o.rzm}px">${ROZET}</div>
    <h1 style="font-size:${o.h1}px;margin-top:${o.h1m}px">Alarmını kur,<br><span>salı şarj et!</span></h1>
    <div class="alt1" style="font-size:${o.a1}px;margin:${o.a1m}px 0 ${o.km}px">Salı günleri iki indirim birden seni bekliyor</div>
    <div style="display:flex;gap:${o.g}px;width:100%">${KART.map(kart).join("")}</div>
    <div class="not" style="font-size:${o.nt}px;margin-top:${o.ntm}px">Salı 00.00–23.59 arası geçerli · Rotawatt 31 Aralık'a, WAT 29 Aralık'a kadar her salı<br>Koşullar için resmi sayfalara bakın · Reklam veya iş birliği değildir · wattkac.com</div></div>`
}
const ust = `<div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const izgara = (fs_, h, g) =>
  `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:${g}px;width:100%">${AGLAR.map(a => `<div class="ag" style="height:${h}px;font-size:${fs_}px">${a}</div>`).join("")}</div>`

function sayfa2() {
  const k = KART[0]
  return `<div class="s" style="width:1080px;height:1350px;padding:84px 56px 0">${ust}
    <div class="lg" style="width:420px;height:120px"><img src="${L(k.logo)}"></div>
    <h2 style="font-size:58px;margin-top:30px">Salı <span style="color:${k.renk}">%20</span> indirimli<br>${AGLAR.length} anlaşmalı ağ</h2>
    <div class="alt1" style="font-size:25px;margin:16px 0 34px">Bu ağların istasyonlarında şarjı <b style="color:#0F1B3D">Rotawatt uygulamasından</b> başlat</div>
    ${izgara(25, 66, 14)}
    <div class="not" style="font-size:18px;margin-top:30px">İndirim ödeme adımında otomatik düşer · 31 Aralık'a kadar her salı<br>Rotawatt'ın kampanya sayfasındaki liste · Reklam veya iş birliği değildir · wattkac.com</div></div>`
}

/** Hikâye ölçüleri: Rotawatt hikâyesine anlaşmalı ağların ızgarası da sığsın diye öğeleri küçüktür. */
const HIKAYE = [
  { ust: 140, saat: 190, h1: 84, km: 36, kp: 36, lw: 380, lh: 100, yz: 170, tb: 30, ts: 25, ntm: 28 },
  { ust: 260, saat: 260, h1: 100, km: 60, kp: 56, lw: 300, lh: 130, yz: 220, tb: 36, ts: 28, ntm: 50 },
]
const HIKAYE_NOT = [
  "31 Aralık'a kadar her salı",
  "29 Aralık'a kadar her salı · roaming, kurumsal ve filo hariç · başka indirimle birleşmez",
]

function hikaye(i) {
  const k = KART[i],
    o = HIKAYE[i]
  return `<div class="s" style="width:1080px;height:1920px;padding:${o.ust}px 64px 0">${ust}
    ${saat(o.saat)}
    <div class="rozet" style="font-size:26px;padding:10px 28px;margin-top:20px">${ROZET}</div>
    <h1 style="font-size:${o.h1}px;margin-top:22px">Alarmını kur,<br><span>salı şarj et!</span></h1>
    <div class="k" style="flex:none;width:100%;margin-top:${o.km}px;padding:${o.kp}px 40px;gap:14px;border-top:12px solid ${k.renk}">
      <div class="lg" style="width:${o.lw}px;height:${o.lh}px"><img src="${L(k.logo)}"></div>
      <div class="yz" style="font-size:${o.yz}px;color:${k.renk}">${k.yuzde}<small>${k.ust}</small></div>
      <div class="tx"><b style="font-size:${o.tb}px">${k.a}</b><span style="font-size:${o.ts}px">${k.b}</span></div></div>
    ${i === 0 ? `<div class="ara2">Anlaşmalı ağlar</div>${izgara(21, 50, 10)}` : ""}
    <div class="not" style="font-size:22px;margin-top:${o.ntm}px">${HIKAYE_NOT[i]}<br>Reklam veya iş birliği değildir · wattkac.com</div></div>`
}

const POST = {
  ust: 84,
  saat: 210,
  rz: 22,
  rzm: 14,
  h1: 88,
  h1m: 18,
  a1: 28,
  a1m: 22,
  km: 36,
  g: 22,
  kh: 470,
  kp: 28,
  kg: 14,
  lw: 260,
  lh: 80,
  yz: 150,
  tb: 25,
  ts: 21,
  nt: 18,
  ntm: 26,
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
  const t = await p.evaluate(() => document.querySelector(".not").getBoundingClientRect().bottom)
  if (t > H - 30) console.log("UYARI taşma", dosya, t)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, sayfa(1350, POST), path.join(cikti, "sali/post1.jpg"))
await cek(1080, 1350, sayfa2(), path.join(cikti, "sali/post2.jpg"))
await cek(1080, 1920, hikaye(0), path.join(cikti, "sali/hikaye_rotawatt.jpg"))
await cek(1080, 1920, hikaye(1), path.join(cikti, "sali/hikaye_wat.jpg"))
await b.close()
console.log("bitti")
