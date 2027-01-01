// 2 Ocak 2027 itibarıyla devam eden aktif şarj kampanyaları — iki sütunlu tablo: solda logo, ortada açıklama ve altında tarih, en sağda indirim oranı ya da indirimli fiyat (1 Ocak'ta bitenler hariç).
// Kullanım: PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright node tools/ozel/ocak_2027_01_tablo.mjs <çıktı-klasörü>
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const cikti = process.argv[2]
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..")
const MIME = { svg: "svg+xml", png: "png", webp: "webp" }
const L = f =>
  `data:image/${MIME[f.split(".").pop()]};base64,` +
  fs.readFileSync(path.join(KOK, "tools/ozel/logolar", f)).toString("base64")
const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${s === "latin" ? "U+0000-00FF,U+2000-206F,U+2190-21FF,U+2248" : "U+0100-02FF"}}`
  })
  .join("")

// [logo ya da "=Ad", açıklama, tarih, büyük değer, küçük birim]
const YILBASI = [
  ["otowatt.svg", "Tüm DC istasyonlarda", "3 Ocak'a kadar", "10,99", "DC · TL/kWh"],
  ["asplus.svg", "DC 11,82 · AC 8,07 TL", "3 Ocak'a kadar", "%15", "indirim"],
  ["ovolt.svg", "400 TL+ şarja, Ovolt27 kodu", "3 Ocak'a kadar", "50 TL", "VoltPuan"],
  ["=Oncharge", "Florentia Village · AC 8 TL", "2 Ocak son gün", "11,00", "DC · TL/kWh"],
  ["enyakit.png", "850 kWh paket 9.990 TL", "15 Ocak'a kadar", "≈11,75", "TL/kWh"],
]
const AG = [
  ["astor.webp", "ASTOR · yeni yıl DC fiyatı", "Bitiş tarihi yok", "12,49", "DC · TL/kWh"],
  ["shellrecharge.png", "Gece 22.00–04.59, DC şarj", "Seçili istasyonlarda", "%20", "en fazla"],
  ["otopriz.svg", "Tüm DC istasyonlarda", "Her ayın son günü", "%30", "indirim"],
  ["otopriz.svg", "Doğum günü ayında 1 şarj", "Süresiz", "%20", "indirim"],
  ["otopriz.svg", "Seçtiğin 2 DC istasyonda", "Süresiz", "%10", "indirim"],
  ["voltrun.svg", "Seçtiğin 2 istasyon · DC %5", "Süresiz", "%15", "AC indirimi"],
  ["aksa.svg", "Bursa Biçen Plaza, DC şarj", "21 Ocak'a kadar", "%15", "indirim"],
  ["solarsarj.png", "Mastercard Ticari Kart'a", "31 Ocak'a kadar", "%10", "indirim"],
  ["enyakit.png", "TKPAY kartla ödemede", "Süresiz", "%5", "iade"],
  ["enyakit.png", "Her 200 kWh şarja", "30 Nisan'a kadar", "15", "Starbucks yıldızı"],
]
const BANKA = [
  ["on.png", "Tüm şarj istasyonlarında", "31 Ocak'a kadar · en çok 500 TL", "%20", "iade"],
  ["ziraat.png", "Anlaşmalı 19 şarj ağında", "31 Ocak'a kadar · en çok 750 TL", "%20", "Jest Lira"],
  ["=Ziraat Katılım", "Anlaşmalı istasyonlarda", "7 Ocak'a kadar · en çok 750 TL", "%20", "Bankkart Lira"],
  ["=İş Bankası", "TROY kartla 400 TL+ şarja", "4 Ocak'a kadar · en çok 500 TL", "%20", "MaxiPuan"],
  ["garanti.svg", "Shell Recharge'da 600 TL+", "31 Ocak'a kadar · en çok 500 TL", "%50", "bonus"],
  ["garanti.svg", "Ovolt'ta 350 TL+ şarja", "31 Ocak'a kadar · en çok 750 TL", "75 TL", "bonus"],
  ["halkbank.svg", "Paraf ile 450 TL+ şarja", "31 Ocak'a kadar · en çok 450 TL", "75 TL", "ParafPara"],
  ["halkbank.svg", "Paraf Doğal kartla", "Süresiz · ayda en çok 300 TL", "%10", "indirim"],
  ["kuveytturk.svg", "Tek seferde 300 TL+ şarja", "31 Ocak'a kadar · en çok 750 TL", "%10", "indirim"],
  ["=TokenFlex", "WAT'ta her şarjda", "31 Ocak'a kadar", "%5", "indirim"],
]
const OZEL = [
  ["=Charge Square", "Zeplin'de her pazar · DC 9 TL", "31 Ocak'a kadar", "%25", "indirim"],
  ["wat.svg", "KoçAilem koduyla tüm şarjlar", "Süresiz", "%12", "indirim"],
  ["zes.svg", "Anadolu Sigorta kaskolulara", "31 Mart'a kadar", "%10", "indirim"],
  ["voltrun.svg", "4 Hankook EV lastiği alana", "31 Ocak'a kadar", "3.000 TL", "şarj kuponu"],
  ["opet.svg", "Opet Mobil'den şarj, ayda 1", "31 Ocak'a kadar", "200 TL", "market puanı"],
]
const AGAC = b => `<svg viewBox="0 0 40 48" width="${b * 0.84}" height="${b}" style="flex:none"><rect x="17" y="38" width="6" height="8" rx="1.5" fill="#8A5A2B"/><path d="M20 5 31 19H26L34 29H28L37 40H3L12 29H6L14 19H9Z" fill="#15803D"/><path d="M20 0l1.8 3.7 4 .6-2.9 2.8.7 4L20 9.2l-3.6 1.9.7-4L14.200 4.300l4-.6Z" fill="#FFC400"/><circle cx="16" cy="20" r="2" fill="#EF4444"/><circle cx="23" cy="25" r="2" fill="#FFD400"/><circle cx="14" cy="33" r="2.200" fill="#FFD400"/><circle cx="25" cy="34" r="2.200" fill="#EF4444"/></svg>`
const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;background:#fff}
.s{width:1080px;padding:0 24px;background:radial-gradient(760px 420px at 50% 0,rgba(255,212,0,.2),transparent 70%),#fff}
.bas{display:flex;align-items:center;justify-content:space-between}
h1{font-size:50px;font-weight:800;letter-spacing:-2px;line-height:1.1}h1 span{background:#FFD400;border-radius:14px;padding:0 12px 4px}
.wk{display:flex;align-items:center;gap:4px;font-size:29px;font-weight:800}.wk b{color:#E5A800}
.iki{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.ara{display:flex;align-items:center;gap:8px;height:36px;font-size:22px;font-weight:800;letter-spacing:-.4px}
.ara.y{color:#B4161F}
.tb{border:2px solid #DFE5EE;border-radius:16px;overflow:hidden;background:#fff}
.tb.y{border-color:#E9A3A7}.tb.y .r:nth-child(n){background:#FFF7F6}
.r{display:flex;align-items:center;gap:10px;padding-left:10px;border-top:1.5px solid #E8EDF4}.r:first-child{border-top:0}
.r:nth-child(even){background:#F8FAFC}
.lg{flex:none;width:96px;display:flex;align-items:center;justify-content:center;text-align:center}
.lg img{max-width:96px;object-fit:contain}.lg i{font-style:normal;font-weight:800;font-size:19px;line-height:1.05;letter-spacing:-.5px}
.t{flex:1;min-width:0}.t b{display:block;font-weight:700;letter-spacing:-.45px;line-height:1.14;white-space:nowrap}
.t span{display:block;font-weight:600;color:#5B6880;margin-top:4px;line-height:1.1;white-space:nowrap}.t span.yk{color:#C2410C;font-weight:700}
.d{flex:none;width:124px;align-self:stretch;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#FFF3B8;text-align:center}
.d b{font-weight:800;letter-spacing:-1px;line-height:1.02;white-space:nowrap}.d span{font-weight:700;color:#54430A;line-height:1.1;margin-top:2px;white-space:nowrap}
.alt{color:#5B6880;font-weight:600;font-size:16.5px;line-height:1.35;text-align:center}`
const sayfa = (H, o) => {
  const r = ([l, a, t, v, u]) => `<div class="r" style="height:${o.r}px"><div class="lg">${l[0] === "=" ? `<i>${l.slice(1)}</i>` : `<img src="${L(l)}" style="max-height:${o.lg}px">`}</div><div class="t"><b style="font-size:${o.a}px">${a}</b><span class="${/^[2-7] Ocak/.test(t) ? "yk" : ""}" style="font-size:${o.t}px">${t}</span></div><div class="d"><b style="font-size:${v.length > 6 ? o.v - 5 : o.v}px">${v}</b><span style="font-size:${u.length > 13 ? 13.5 : o.u}px">${u}</span></div></div>`
  const blok = (ad, liste, y) => `<div class="ara${y ? " y" : ""}">${y ? AGAC(32) : ""}${ad}</div><div class="tb${y ? " y" : ""}">${liste.map(r).join("")}</div>`
  return `<div class="s" style="height:${H}px;padding-top:${o.ust}px">
<div class="bas"><h1>Güncel <span>şarj kampanyaları</span></h1><div class="wk"><svg viewBox="0 0 24 24" width="32" height="32"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div></div>
<div class="iki" style="margin-top:${o.m}px"><div>${blok("Yılbaşı kampanyaları", YILBASI, true)}<div style="height:${o.b}px"></div>${blok("Şarj ağları", AG)}</div><div>${blok("Banka kartları", BANKA)}<div style="height:${o.b}px"></div>${blok("Uygulama ve özel fırsatlar", OZEL)}</div></div>
<div class="alt" style="margin-top:${o.m}px">2 Ocak 2027 · Koşulları ve fiyatı şarjdan önce resmi uygulamadan kontrol et<br>Kaynak: kurumların resmi kanalları · Reklam veya iş birliği değildir · wattkac.com</div></div>`
}
const b = await chromium.launch()
for (const [H, ad, o] of [
  [1350, "post", { ust: 22, m: 10, b: 6, r: 73, lg: 42, a: 19, t: 16.5, v: 31, u: 15 }],
  [1920, "hikaye", { ust: 215, m: 20, b: 12, r: 86, lg: 48, a: 19.5, t: 16.5, v: 33, u: 16 }],
]) {
  const p = await b.newPage({ viewport: { width: 1080, height: H } })
  await p.setContent(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${sayfa(H, o)}</body></html>`, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  console.log(ad, JSON.stringify(await p.evaluate(() => ({
    alt: Math.round(document.querySelector(".alt").getBoundingClientRect().bottom),
    satir: document.querySelectorAll(".r").length,
    tasan: [...document.querySelectorAll(".r")].filter(r => { const t = r.querySelector(".t"), d = r.querySelector(".d"); return t.scrollWidth > t.clientWidth + 1 || t.offsetHeight > r.clientHeight - 6 || [...d.children].some(c => c.offsetWidth > d.clientWidth - 4) }).map(r => r.innerText.replace(/\n/g, " ")),
  }))))
  fs.mkdirSync(path.join(cikti, "tablo"), { recursive: true })
  await p.screenshot({ path: path.join(cikti, `tablo/${ad}.jpg`), type: "jpeg", quality: 94 })
}
await b.close()
