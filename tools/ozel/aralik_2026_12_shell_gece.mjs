// Shell Recharge Aralık gece tarifesi (22:00–04:59): kapak + fiyat basamakları, istasyon listesi sayfaları, hikâye
// Kullanım: node tools/ozel/aralik_2026_12_shell_gece.mjs <çıktı-klasörü>
// İstasyonlar ve fiyatlar data/saatli_tarife.json → shell'den okunur.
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
  .map(
    s =>
      `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")}) format('woff2');font-weight:200 800}`,
  )
  .join("")
const KIRMIZI = "#DD1D21",
  SARI = "#FBCE07",
  GECE = "#1E3A8A"
const tl = v => v.toFixed(2).replace(".", ",")

const shell = JSON.parse(fs.readFileSync(path.join(KOK, "data/saatli_tarife.json"), "utf8")).shell
const IST = shell.istasyonlar.map(i => ({
  il: i.il,
  ilce: i.ilce,
  ad: i.ad.replace(/^Shell\s+/i, ""),
  gece: i.saatli.dc[0].v,
  gun: i.saatli.dc[1].v,
}))
const BAS = [...new Map(IST.map(i => [i.gece, i.gun])).entries()].toSorted((a, b) => a[0] - b[0]) // [gece, gündüz]
const ILLER = new Set(IST.map(i => i.il)).size

const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D}
.s{position:relative;background:#F4F6FA;display:flex;flex-direction:column;align-items:center;text-align:center;overflow:hidden}
.s:before{content:"";position:absolute;width:1000px;height:1000px;border-radius:50%;background:radial-gradient(circle,rgba(251,206,7,.22),rgba(251,206,7,0) 65%);top:-420px;left:40px}
.wk{position:absolute;top:40px;right:48px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:26px}.wk b{color:#E5A800}
.marka{display:flex;align-items:center;gap:22px;position:relative}.marka img{display:block}.marka b{font-weight:800;letter-spacing:-1.5px;line-height:.95;text-align:left}.marka b span{display:block;color:${KIRMIZI}}
.saat{display:inline-flex;align-items:center;gap:14px;background:${GECE};color:#fff;font-weight:800;border-radius:999px;position:relative}
h1{font-weight:800;letter-spacing:-2px;line-height:1.05;position:relative}h1 span{display:inline-block;background:${SARI};border-radius:18px;padding:0 20px 10px;margin-top:10px;transform:rotate(-1.5deg)}
.alt1{font-weight:700;color:#5B6680;position:relative}
.tb{width:100%;background:#fff;border-radius:28px;border:3px solid #E6EAF2;box-shadow:0 10px 30px rgba(15,27,61,.06);position:relative}
.bas{display:grid;grid-template-columns:repeat(5,1fr)}
.bh{display:flex;flex-direction:column;align-items:center;justify-content:center;border-left:2px solid #EEF1F6;border-top:2px solid #EEF1F6}
.bh:nth-child(5n+1){border-left:0}.bh:nth-child(-n+5){border-top:0}
.eski{color:#8792A8;font-weight:700}.eski s{text-decoration-thickness:3px;text-decoration-color:${KIRMIZI}}
.yeni{font-weight:800;letter-spacing:-1px;color:${GECE}}
.bonus{display:flex;align-items:center;justify-content:center;gap:18px;background:#FFF7D6;border:3px solid ${SARI};border-radius:24px;font-weight:800;position:relative}
.not{color:#8792A8;font-weight:600;line-height:1.4;position:relative}
.kol{column-count:3;column-fill:balance;column-gap:26px;text-align:left;width:100%}
.grp{}
.fy{display:inline-block;background:${GECE};color:#fff;font-weight:800;border-radius:10px;padding:3px 12px}
.fy small{color:#C7D2FE;font-weight:700;margin-left:6px}
.ist{display:flex;justify-content:space-between;align-items:baseline;gap:8px;line-height:1.2;break-inside:avoid;border-bottom:1px dashed #D9DEE8;padding-bottom:3px}
.ia b{font-weight:700}.ia span{color:#8792A8;font-weight:600;font-size:.82em;margin-left:5px}
.if{white-space:nowrap;flex:none}.if b{font-weight:800;color:${GECE};background:#E8EDFB;border-radius:7px;padding:1px 7px}.if s{color:#8792A8;font-weight:600;font-size:.8em;margin-left:5px;text-decoration-color:${KIRMIZI}}
.il{font-weight:800;color:${KIRMIZI};letter-spacing:1px;margin:0 0 5px;break-after:avoid}.il small{color:#8792A8;font-weight:600;letter-spacing:0}
.lej{color:#5B6680;font-weight:600;position:relative}.lej b{color:#fff;background:${GECE};border-radius:7px;padding:1px 8px}.lej s{text-decoration-color:${KIRMIZI}}`
const wk = `<div class="wk"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#E5A800"/></svg><span>Watt<b>Kaç</b></span></div>`
const marka = (lg, yazi) =>
  `<div class="marka"><img src="${L("shell.png")}" style="width:${lg}px;height:${lg}px"><b style="font-size:${yazi}px">Shell<span>Recharge</span></b></div>`
const ay = `<svg viewBox="0 0 24 24" width="34" height="34"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="${SARI}"/></svg>`

/** Kapaktaki fiyat basamağı: [gece, gündüz] */
const basamak = ([g, d]) =>
  `<div class="bh" style="padding:16px 6px"><div class="eski" style="font-size:21px"><s>${tl(d)}</s></div><div class="yeni" style="font-size:38px">${tl(g)}</div></div>`

function kapak() {
  return `<div class="s" style="width:1080px;height:1350px;padding:150px 56px 0">${wk}
    ${marka(150, 74)}
    <div class="saat" style="font-size:40px;padding:12px 34px;margin-top:34px">${ay} 22:00 – 04:59</div>
    <h1 style="font-size:84px;margin-top:24px">Gece şarjında<br><span>%20'ye varan indirim</span></h1>
    <div class="alt1" style="font-size:26px;margin:22px 0 28px">Aralık boyunca ${ILLER} ilde ${IST.length} istasyonda DC · TL/kWh</div>
    <div class="tb"><div class="bas">${BAS.map(basamak).join("")}</div></div>
    <div class="bonus" style="width:100%;margin-top:26px;padding:20px 26px;font-size:28px"><span>+ Garanti BBVA kartıyla 500 TL+ şarjda <b style="color:${KIRMIZI}">%50 bonus</b> (750 TL'ye kadar)</span></div>
    <div class="not" style="font-size:19px;margin-top:24px">Üstü çizili: gündüz fiyatı (05:00–21:59) · İl il istasyon fiyatları sonraki sayfalarda 👉<br>Kaynak: Shell Recharge uygulaması · Şarjdan önce uygulamadan kontrol edin · Reklam veya iş birliği değildir</div></div>`
}

// İstasyon listesi: il il (alfabetik), her istasyonun karşısında gece fiyatı ve üstü çizili gündüz fiyatı; 3 sütun, sayfalara bölünür
function listeSayfalari(boyut) {
  const iller = [...new Set(IST.map(i => i.il))].toSorted((a, b) => a.localeCompare(b, "tr"))
  const gruplar = iller.map(il => ({
    il,
    ist: IST.filter(i => i.il === il).toSorted((a, b) => a.gece - b.gece || a.ad.localeCompare(b.ad, "tr")),
  }))
  const satir = i =>
    `<div class="ist" style="font-size:${boyut.f}px;margin:0 0 ${boyut.ara}px"><div class="ia"><b>${i.ad}</b>${i.ilce && i.ilce !== "Merkez" ? `<span>${i.ilce}</span>` : ""}</div><div class="if"><b>${tl(i.gece)}</b><s>${tl(i.gun)}</s></div></div>`
  const blok = (gr, parca, devam) =>
    `<div class="grp" style="margin-bottom:${boyut.gb}px"><div class="il" style="font-size:${boyut.f + 3}px">${gr.il.toLocaleUpperCase("tr")}${devam ? " <small>(devam)</small>" : ""}</div>${parca.map(satir).join("")}</div>`
  const sayfalar = []
  let cur = [],
    kalan = boyut.satir
  for (const gr of gruplar) {
    let rest = gr.ist,
      devam = false
    while (rest.length) {
      if (kalan < 3) {
        sayfalar.push(cur)
        cur = []
        kalan = boyut.satir
      }
      const n = Math.min(rest.length, kalan - 1.5)
      cur.push(blok(gr, rest.slice(0, n), devam))
      kalan -= n + 1.5
      rest = rest.slice(n)
      devam = true
    }
  }
  if (cur.length) sayfalar.push(cur)
  return sayfalar.map(
    (bl, k) => `<div class="s" style="width:1080px;height:1350px;padding:64px 44px 0">${wk}
    ${marka(64, 31)}
    <div class="alt1" style="font-size:22px;margin:12px 0 8px">Gece tarifesi il il · ${k + 1}/${sayfalar.length}</div>
    <div class="lej" style="font-size:19px;margin-bottom:18px"><b>Gece</b> 22:00–04:59 &nbsp;·&nbsp; <s>gündüz</s> 05:00–21:59 &nbsp;·&nbsp; DC, TL/kWh</div>
    <div class="kol" style="height:${boyut.h}px">${bl.join("")}</div>
    <div class="not" style="font-size:17px;position:absolute;bottom:30px;left:0;right:0">Shell: listeye istasyon eklenebilir ya da çıkarılabilir, şarjdan önce uygulamadan kontrol edin · Haritada istasyon bazında: wattkac.com</div></div>`,
  )
}

function hikaye() {
  const en = BAS[0],
    sehir = [...new Set(IST.filter(i => i.gece === en[0]).map(i => i.il))].join(", ")
  return `<div class="s" style="width:1080px;height:1920px;padding:260px 64px 0">${wk}
    ${marka(170, 84)}
    <div class="saat" style="font-size:46px;padding:14px 40px;margin-top:44px">${ay} 22:00 – 04:59</div>
    <h1 style="font-size:100px;margin-top:30px">Gece şarjı<br><span>%20'ye varan ucuz</span></h1>
    <div class="tb" style="margin-top:56px;padding:40px 36px;border-top:12px solid ${GECE}">
      <div style="font-weight:800;letter-spacing:3px;color:${GECE};font-size:28px">GECE DC FİYATI</div>
      <div style="font-weight:800;letter-spacing:-5px;line-height:.95;font-size:200px;margin-top:8px">${tl(en[0])}</div>
      <div style="font-weight:800;font-size:36px;margin-top:6px">TL/kWh'den başlayan</div>
      <div class="eski" style="font-size:28px;margin-top:12px">Gece ${tl(en[0])}–${tl(BAS[BAS.length - 1][0])} · gündüz <s>${tl(en[1])}–${tl(BAS[BAS.length - 1][1])}</s></div>
      <div class="alt1" style="font-size:27px;margin-top:20px">En ucuz ${tl(en[0])}: ${sehir}</div>
    </div>
    <div class="bonus" style="width:100%;margin-top:34px;padding:26px 30px;font-size:31px"><span>+ Garanti BBVA ile 500 TL+ şarjda <b style="color:${KIRMIZI}">%50 bonus</b></span></div>
    <div class="not" style="font-size:23px;margin-top:34px">Aralık boyunca ${ILLER} ilde ${IST.length} istasyon · İstasyon listesi gönderide<br>Kaynak: Shell Recharge uygulaması · Reklam veya iş birliği değildir · wattkac.com</div></div>`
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
  const t = await p.evaluate(() => {
    // Sütunlu sayfada yatay taşma, diğerlerinde son notun alt kenarı denetlenir
    const k = document.querySelector(".kol")
    if (!k) return [...document.querySelectorAll(".not")].pop().getBoundingClientRect().bottom
    return k.scrollWidth > k.clientWidth + 2 ? 9999 : 0
  })
  if (t > H - 30) console.log("UYARI taşma", dosya, t)
  await p.screenshot({ path: dosya, type: "jpeg", quality: 93 })
  await p.close()
}
await cek(1080, 1350, kapak(), path.join(cikti, "shell/post1.jpg"))
const ls = listeSayfalari({ f: 17, ara: 3, gb: 12, satir: 99, h: 1110 })
for (let i = 0; i < ls.length; i++) await cek(1080, 1350, ls[i], path.join(cikti, `shell/post${i + 2}.jpg`))
await cek(1080, 1920, hikaye(), path.join(cikti, "shell/hikaye.jpg"))
await b.close()
console.log("bitti", ls.length + 1, "sayfa")
