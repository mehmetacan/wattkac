// 23 Aralık 2026: Oncharge Florentia Village yeni yıl fiyatı (15 Ara – 2 Oca) + Lumicle Tak-Başlat DC %10 (31 Aralık'a kadar).
// Aksa Biçen betiğinin kalıbıyla → oncharge/ ve lumicle/ altında post.jpg + hikaye.jpg. Logo dosyası olmadığı için kurum adı yazıldı (logo uydurulmadı).
// Kullanım: node tools/ozel/aralik_2026_12_oncharge_lumicle.mjs <çıktı-klasörü>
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
.ad{font-size:104px;font-weight:800;letter-spacing:-3px;color:#0F1B3D}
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
    ad: "oncharge",
    logo: `<span class="ad">Oncharge</span>`,
    chip: "İstanbul Florentia Village · yeni yıl indirimi",
    buyuk: `<span style="white-space:nowrap">DC 11,00 TL/kWh</span>`,
    alt2: `AC 8,00 TL/kWh · <span class="vur">15 Aralık – 2 Ocak</span>`,
    kutu: [
      ["DC 13,50 → 11,00", "TL/kWh, genel fiyata göre"],
      ["AC 9,99 → 8,00", "TL/kWh, genel fiyata göre"],
      ["Kod gerekmez", "QR ya da Oncharge kartla başlat"],
    ],
    katil: `İndirimli fiyat yalnızca <b>Florentia Village</b> istasyonunda geçerli; diğer Oncharge istasyonlarında genel fiyat uygulanır. Başlatma ücreti yok, fiyatlara <b>KDV dahil</b>.`,
    kaynak: "oncharge.com.tr Fiyatlar ve Kampanyalar sayfaları (23 Aralık 2026).",
  },
  {
    ad: "lumicle",
    logo: `<span class="ad">Lumicle</span>`,
    chip: "Tüm Lumicle DC istasyonları · Tak-Başlat",
    buyuk: `<span style="white-space:nowrap">DC'de %10 indirim</span>`,
    alt2: `<span class="vur">31 Aralık'a kadar</span>`,
    kutu: [
      ["Tak-Başlat", "ekstra adım yok: tak ve başlasın"],
      ["≈12,14 TL", "DC liste 13,49 TL/kWh'ye %10"],
      ["Yalnızca DC", "Tak-Başlat'la başlatılan şarjda"],
    ],
    katil: `İndirim yalnızca <b>Tak-Başlat</b> özelliğiyle başlatılan DC şarjlarda geçerli: uygulamaya tekrar girmeden aracını tak, şarjın başlasın.`,
    kaynak: "lumicle.com.tr Kampanyalar sayfası (23 Aralık 2026). ≈12,14 TL/kWh, WattKaç'ta kayıtlı DC liste fiyatına (13,49) %10 uygulanarak hesaplandı; güncel fiyat uygulamada görünür.",
  },
]

const post = g => `<div class="s" style="width:1080px;height:1350px;padding:100px 64px 0">${WK}
  <div class="lc" style="margin-top:40px;width:880px;height:270px">${g.logo}</div>
  <div style="margin-top:42px"><span class="chip" style="font-size:27px;padding:9px 26px">${g.chip}</span></div>
  <div class="big" style="font-size:112px;margin-top:28px">${g.buyuk}</div>
  <div class="alt2" style="font-size:46px;margin-top:20px">${g.alt2}</div>
  <div style="margin-top:48px">${kutular(g.kutu)}</div>
  <div class="katil" style="margin-top:38px">${g.katil}</div>
  <div class="alt">Kaynak: ${g.kaynak} <b>Reklam veya iş birliği değildir.</b> @wattkac</div></div>`
const hikaye = g => `<div class="s" style="width:1080px;height:1920px;padding:250px 64px 0">${WK}
  <div class="lc" style="margin-top:56px;width:900px;height:290px">${g.logo}</div>
  <div style="margin-top:50px"><span class="chip" style="font-size:30px;padding:10px 30px">${g.chip}</span></div>
  <div class="big" style="font-size:112px;margin-top:28px">${g.buyuk}</div>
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
