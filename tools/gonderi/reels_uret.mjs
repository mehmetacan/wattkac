// WattKaç Reels video üreticisi v2 — açık tema, 1080×1920, 30 fps H.264 + ElevenLabs TTS + müzik ducking.
// Sahne tipleri: "acilis", "sohbet" (canlı telefon/asistan UI), "kart", "kapanis".
// Kullanım:
//   node tools/gonderi/reels_uret.mjs <girdi.json> --taslak   (media/<grup>/ içine kontrol kareleri + taslak.mp4)
//   node tools/gonderi/reels_uret.mjs <girdi.json>            (docs/reels/<dosya> + queue/<grup>.json)
import { createRequire } from "node:module"
import { execFileSync, spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const BURA = path.dirname(new URL(import.meta.url).pathname)
const KOK = path.resolve(BURA, "../..")
const REKLAM_NOTU =
  "ℹ️ Reklam veya işbirliği değildir. Kampanyaları bağımsız olarak, kurumların resmi kaynaklarından derliyoruz."

const girdiYol = process.argv[2]
const taslak = process.argv.includes("--taslak")
if (!girdiYol) {
  console.error("Kullanım: node tools/gonderi/reels_uret.mjs <girdi.json> [--taslak]")
  process.exit(1)
}

const veri = JSON.parse(fs.readFileSync(girdiYol, "utf8"))
const hatalar = []
if (!veri.grup || !/^[a-z0-9-]+$/.test(veri.grup)) hatalar.push("grup küçük harf, rakam ve tire olmalı")
if (!veri.dosya || !/^[a-z0-9_-]+\.mp4$/.test(veri.dosya)) hatalar.push("dosya ör. 2026-12-29_ornek.mp4 olmalı")
if (!Array.isArray(veri.sahneler) || veri.sahneler.length < 2 || veri.sahneler.length > 6) {
  hatalar.push("sahneler 2–6 öğe arasında olmalı")
}
if (!Array.isArray(veri.kaynaklar) || !veri.kaynaklar.some(k => k.tur === "resmi")) {
  hatalar.push("kaynaklar içinde en az bir tur:'resmi' kayıt olmalı")
}
if (!taslak) {
  if (!veri.zaman) hatalar.push("zaman eksik")
  if (!veri.kuyruk_basligi) hatalar.push("kuyruk_basligi eksik")
  if (!veri.aciklama) hatalar.push("aciklama eksik")
  if (!Array.isArray(veri.hashtagler) || veri.hashtagler.length < 4) hatalar.push("en az 4 hashtag gerekli")
  const kuyrukDosya = path.join(KOK, "queue", `${veri.grup}.json`)
  if (fs.existsSync(kuyrukDosya)) {
    const mevcut = JSON.parse(fs.readFileSync(kuyrukDosya, "utf8"))
    if (mevcut.some(o => o.durum && o.durum !== "bekliyor")) {
      hatalar.push(`queue/${veri.grup}.json içinde durumu 'bekliyor' olmayan öğe var; değiştirilemez`)
    }
  }
}
if (hatalar.length) {
  console.error("DURDU:\n- " + hatalar.join("\n- "))
  process.exit(1)
}

const esc = s =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

const logoDataUri = f => {
  if (!f) return null
  const p = path.join(KOK, "tools/ozel/logolar", f)
  if (!fs.existsSync(p)) throw new Error(`Logo bulunamadı: tools/ozel/logolar/${f}`)
  const ext = path.extname(f).toLowerCase()
  const mime =
    ext === ".svg" ? "image/svg+xml" : ext === ".webp" ? "image/webp" : ext === ".jpg" ? "image/jpeg" : "image/png"
  return `data:${mime};base64,${fs.readFileSync(p).toString("base64")}`
}

// Konuşma metnini 4-5 kelimelik dinamik altyazı parçalarına böl
const altyaziBol = metin => {
  const kelimeler = String(metin || "").trim().split(/\s+/).filter(Boolean)
  if (!kelimeler.length) return []
  const parcalar = []
  let cur = []
  for (const w of kelimeler) {
    cur.push(w)
    const bitis = /[.!?…,:;]$/.test(w)
    if (cur.length >= 4 || (cur.length >= 2 && bitis)) {
      parcalar.push(cur.join(" "))
      cur = []
    }
  }
  if (cur.length) parcalar.push(cur.join(" "))
  return parcalar
}

const gecici = fs.mkdtempSync(path.join(os.tmpdir(), "wattkac-reels-"))
const sessizMp4 = path.join(gecici, "sessiz.mp4")

// 1. Önce ses / TTS üret ve gerçek sahne sürelerini al
const ttsJson = execFileSync("python3", [path.join(BURA, "reels_tts.py"), path.resolve(girdiYol), gecici], {
  encoding: "utf8",
}).trim()
const ttsSonuc = JSON.parse(ttsJson.split("\n").pop())
const sesWav = ttsSonuc.wav
const sahneler = veri.sahneler
const zamanlar = [0]
for (const d of ttsSonuc.sureler) zamanlar.push(Number((zamanlar[zamanlar.length - 1] + Number(d)).toFixed(2)))
const TOPLAM_SURE = Number(ttsSonuc.toplam)

const FONT = ["latin-ext", "latin"]
  .map(s => {
    const b = fs.readFileSync(path.join(KOK, `site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`)).toString("base64")
    return `@font-face{font-family:PJS;src:url(data:font/woff2;base64,${b}) format('woff2');font-weight:200 800;unicode-range:${
      s === "latin" ? "U+0000-00FF,U+2000-206F,U+2190-21FF" : "U+0100-02FF"
    }}`
  })
  .join("")

const testYazYol = path.join(KOK, "tools/ozel/video/test_yaz.mjs")
const ARABA = fs.existsSync(testYazYol)
  ? (fs.readFileSync(testYazYol, "utf8").match(/<svg id="car"[\s\S]*?<\/svg>/) || [""])[0]
  : ""

const sahneMeta = sahneler.map(s => ({
  tip: s.tip,
  altyazi: altyaziBol(s.altyazi || s.konusma || ""),
  soru: s.soru || "",
}))

const sahneHtml = sahneler
  .map((s, idx) => {
    if (s.tip === "acilis") {
      return `<div class="k" id="s${idx}">
        <div class="marka">⚡ Watt<span>Kaç</span></div>
        <div class="hero">
          ${s.rozet ? `<div class="rozet">${esc(s.rozet)}</div>` : ""}
          ${s.chip ? `<div><span class="chip">${esc(s.chip)}</span></div>` : ""}
          <h1 style="margin-top:28px">${esc(s.baslik).replace(/\n/g, "<br>")}${
        s.vurgu ? `<br><span class="v">${esc(s.vurgu)}</span>` : ""
      }</h1>
          ${s.alt ? `<p class="s hero-alt">${esc(s.alt)}</p>` : ""}
        </div>
      </div>`
    }
    if (s.tip === "sohbet") {
      const sonucSatirlar = (s.sonuc_satirlar || [])
        .map(
          ([ad, deger]) =>
            `<div class="p-row"><span>${esc(ad)}</span><b>${esc(deger)}</b></div>`
        )
        .join("")
      return `<div class="k" id="s${idx}">
        <div class="marka">⚡ Watt<span>Kaç</span></div>
        <div class="tel">
          <div class="tel-notch"></div>
          <div class="tel-ust">
            <span>9:41</span>
            <span class="tel-baslik">✨ WattKaç Asistan</span>
            <span>🔋 %${esc(s.pil || "18")}</span>
          </div>
          <div class="tel-govde">
            <div class="mic-bar" id="mic${idx}">
              <span class="mic-dot"></span>
              <span>🎙️ Dinliyor...</span>
              <span class="bars"><i></i><i></i><i></i><i></i><i></i></span>
            </div>
            <div class="balon-u" id="bu${idx}">
              <span id="bt${idx}"></span><span class="imlec" id="im${idx}">|</span>
            </div>
            <div class="dusun" id="du${idx}"><span>✨ Asistan hesaplıyor</span><i></i><i></i><i></i></div>
            <div class="balon-a" id="ba${idx}">
              <div class="ba-ust">${esc(s.cevap_baslik || "Rota hazır ⚡")}</div>
              ${s.cevap_ozet ? `<div class="ba-ozet">${esc(s.cevap_ozet)}</div>` : ""}
              ${sonucSatirlar}
              ${s.buton ? `<div class="ba-btn">${esc(s.buton)}</div>` : ""}
            </div>
          </div>
        </div>
      </div>`
    }
    if (s.tip === "kapanis") {
      return `<div class="k" id="s${idx}">
        <div class="marka">⚡ Watt<span>Kaç</span></div>
        <div class="hero" style="top:410px">
          <h1>${esc(s.baslik).replace(/\n/g, "<br>")}${
        s.vurgu ? `<br><span class="v">${esc(s.vurgu)}</span>` : ""
      }</h1>
          ${s.chip ? `<p style="margin-top:40px"><span class="chip">${esc(s.chip)}</span></p>` : ""}
          ${s.alt ? `<p class="s hero-alt" style="margin-top:30px">${esc(s.alt)}</p>` : ""}
          ${
            s.kaynak
              ? `<p class="dip" style="margin-top:30px">Kaynak: ${esc(s.kaynak)} · Reklam veya işbirliği değildir.</p>`
              : ""
          }
        </div>
      </div>`
    }
    // tip === "kart"
    const renk = s.renk || "#0E7490"
    const logoUri = logoDataUri(s.logo)
    const logoH = s.logo_yukseklik || 110
    const buyukLen = String(s.buyuk || "").length
    const buyukSize = buyukLen > 12 ? 112 : buyukLen > 8 ? 142 : 196
    const satirlar = (s.satirlar || [])
      .map(
        ([ad, eski, yeni]) =>
          `<div class="f"><span>${esc(ad)}</span><span>${eski ? `<s>${esc(eski)}</s>` : ""}<b>${esc(yeni)}</b></span></div>`
      )
      .join("")
    return `<div class="k" id="s${idx}">
      <div class="marka">⚡ Watt<span>Kaç</span></div>
      <div class="kart" style="--r:${esc(renk)}">
        ${
          logoUri
            ? `<div class="logo-kutu"><img src="${logoUri}" style="max-height:${logoH}px;max-width:680px;object-fit:contain"></div>`
            : `<div class="kurum-ad">${esc(s.ad || "")}</div>`
        }
        ${s.chip ? `<div style="margin-top:14px"><span class="chip-sm">${esc(s.chip)}</span></div>` : ""}
        <div class="y" style="font-size:${buyukSize}px">${esc(s.buyuk || "")}</div>
        ${s.alt_baslik ? `<div class="i">${esc(s.alt_baslik)}</div>` : ""}
        ${s.aciklama ? `<div class="s">${esc(s.aciklama).replace(/\n/g, "<br>")}</div>` : ""}
        ${satirlar}
        ${s.dipnot ? `<div class="s" style="font-size:29px;margin-top:18px">${esc(s.dipnot)}</div>` : ""}
      </div>
    </div>`
  })
  .join("\n")

const HTML = `<!doctype html><meta charset="utf-8"><style>${FONT}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;font-family:PJS,sans-serif;color:#0F1B3D;
  background:linear-gradient(180deg,#FFFDF2 0%,#F3F7FE 78%,#E2EAF6 78%)}
.bg-grid{position:absolute;inset:0;background-image:radial-gradient(rgba(15,27,61,.06) 2px,transparent 2px);background-size:48px 48px;opacity:.55}
.orb{position:absolute;border-radius:50%;filter:blur(70px);pointer-events:none}
.orb1{width:620px;height:620px;background:rgba(255,212,0,.32);top:-140px;left:230px}
.orb2{width:480px;height:480px;background:rgba(14,116,144,.16);bottom:280px;right:-100px}
.prog-wrap{position:absolute;top:44px;left:56px;right:56px;height:10px;background:rgba(15,27,61,.12);border-radius:99px;overflow:hidden;z-index:20}
.prog-bar{height:100%;width:0%;background:linear-gradient(90deg,#FFD400,#F07C22,#0E7490);border-radius:99px}
.marka{position:absolute;top:92px;width:1080px;text-align:center;font-size:44px;font-weight:800;letter-spacing:-1px;color:#0F1B3D;z-index:10}
.marka span{color:#E5A800}
.k{position:absolute;left:0;top:0;width:1080px;height:1920px;text-align:center}
.hero{position:absolute;top:430px;width:1080px;padding:0 60px}
.rozet{display:inline-block;font-size:88px;margin-bottom:14px}
h1{font-size:102px;font-weight:800;letter-spacing:-3.5px;line-height:1.12}
.v{display:inline-block;background:#FFCC14;border-radius:26px;padding:6px 40px 16px;margin-top:16px;box-shadow:0 14px 36px rgba(255,204,20,.38)}
.hero-alt{font-size:46px;color:#0F1B3D;font-weight:700;margin-top:34px}
.chip{display:inline-block;background:#0F1B3D;color:#FFD84A;border-radius:99px;font-size:38px;font-weight:800;padding:14px 38px}
.chip-sm{display:inline-block;background:#0F1B3D;color:#FFD84A;border-radius:99px;font-size:30px;font-weight:700;padding:10px 28px}
.kart{position:absolute;left:64px;width:952px;top:210px;background:#fff;border-radius:48px;box-shadow:0 26px 70px rgba(15,27,61,.13);border-top:16px solid var(--r);padding:44px 44px 40px}
.logo-kutu{display:flex;align-items:center;justify-content:center;min-height:110px}
.kurum-ad{font-size:68px;font-weight:800;letter-spacing:-2px;color:#0F1B3D}
.y{font-weight:800;letter-spacing:-5px;line-height:1.05;color:var(--r);margin-top:16px}
.i{font-size:48px;font-weight:800;letter-spacing:-1.5px;line-height:1.2;margin-top:10px}
.s{font-size:36px;font-weight:600;color:#475569;line-height:1.38;margin-top:14px}
.f{display:flex;align-items:center;justify-content:space-between;background:#F8FAFC;border:2px solid #E3E8F0;border-radius:22px;padding:0 30px;height:90px;margin-top:14px;font-size:36px;font-weight:800}
.f s{color:#64748B;font-weight:600;font-size:32px;margin-right:16px}
.f b{color:#0E7490;font-size:42px;letter-spacing:-1px}
.dip{font-size:25px;font-weight:600;color:#64748B;line-height:1.4}

/* Canlı Telefon / Asistan UI */
.tel{position:absolute;left:100px;width:880px;top:185px;background:#0F1B3D;border-radius:64px;padding:18px;box-shadow:0 34px 90px rgba(15,27,61,.26);text-align:left}
.tel-notch{width:200px;height:26px;background:#0F1B3D;border-radius:0 0 20px 20px;position:absolute;top:14px;left:50%;transform:translateX(-50%);z-index:5}
.tel-ust{background:#F8FAFC;border-radius:48px 48px 0 0;padding:40px 36px 20px;display:flex;align-items:center;justify-content:space-between;font-size:28px;font-weight:800;color:#0F1B3D;border-bottom:2px solid #E3E8F0}
.tel-baslik{color:#0E7490;font-size:32px}
.tel-govde{background:#F1F5F9;border-radius:0 0 48px 48px;padding:28px 28px 34px;min-height:920px;display:flex;flex-direction:column;gap:20px}
.mic-bar{display:flex;align-items:center;gap:14px;background:#0F1B3D;color:#FFD400;padding:14px 26px;border-radius:99px;font-size:28px;font-weight:800;align-self:center}
.mic-dot{width:16px;height:16px;border-radius:50%;background:#EF4444}
.bars{display:flex;align-items:center;gap:6px;height:28px;margin-left:8px}
.bars i{display:block;width:6px;height:14px;background:#FFD400;border-radius:4px}
.balon-u{align-self:flex-end;max-width:88%;background:#0F1B3D;color:#fff;font-size:34px;font-weight:700;line-height:1.35;padding:24px 30px;border-radius:30px 30px 8px 30px;box-shadow:0 10px 28px rgba(15,27,61,.16)}
.imlec{color:#FFD400;margin-left:4px}
.dusun{align-self:flex-start;display:flex;align-items:center;gap:10px;background:#fff;color:#475569;font-size:28px;font-weight:700;padding:16px 24px;border-radius:24px;border:2px solid #E3E8F0}
.dusun i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#0E7490}
.balon-a{background:#fff;border-radius:32px;padding:26px 28px;border:3px solid #0E7490;box-shadow:0 16px 40px rgba(14,116,144,.14)}
.ba-ust{font-size:36px;font-weight:800;color:#0E7490}
.ba-ozet{font-size:29px;font-weight:600;color:#334155;margin-top:6px;margin-bottom:14px}
.p-row{display:flex;justify-content:space-between;align-items:center;background:#F8FAFC;border:2px solid #E2E8F0;border-radius:18px;padding:14px 20px;margin-top:10px;font-size:29px;font-weight:700;color:#0F1B3D}
.p-row b{color:#0E7490;font-weight:800}
.ba-btn{margin-top:16px;background:#FFD400;color:#0F1B3D;text-align:center;font-size:30px;font-weight:800;padding:16px;border-radius:20px}

/* Kinetik Altyazı (Reels safe-zone) */
.altyazi-wrap{position:absolute;left:56px;right:56px;bottom:420px;text-align:center;z-index:30;pointer-events:none}
.altyazi-hap{display:inline-block;background:rgba(15,27,61,.92);color:#fff;font-size:44px;font-weight:800;line-height:1.25;padding:16px 34px;border-radius:24px;box-shadow:0 14px 36px rgba(15,27,61,.26);border:3px solid #FFD400}
</style><body>
<div class="bg-grid"></div>
<div class="orb orb1" id="o1"></div>
<div class="orb orb2" id="o2"></div>
<div class="prog-wrap"><div class="prog-bar" id="pb"></div></div>
${sahneHtml}
<div class="altyazi-wrap" id="aw" style="display:none"><span class="altyazi-hap" id="at"></span></div>
${ARABA}
<script>
const $=i=>document.getElementById(i)
const kis=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const yay=x=>{x=kis(x);const c=1.70158;return 1+(c+1)*(x-1)**3+c*(x-1)**2}
const yum=x=>{x=kis(x);return x*x*(3-2*x)}
const T=${JSON.stringify(zamanlar)}
const TOPLAM=${TOPLAM_SURE}
const META=${JSON.stringify(sahneMeta)}
const N=META.length

window.kare=t=>{
  $('pb').style.width=(kis(t/TOPLAM)*100).toFixed(2)+'%'
  $('o1').style.transform='translate('+Math.sin(t*1.1)*45+'px,'+Math.cos(t*0.9)*25+'px)'
  $('o2').style.transform='translate('+Math.cos(t*0.8)*35+'px,'+Math.sin(t*1.2)*30+'px)'

  let s=N-1;while(s>0&&t<T[s])s--
  const u=t-T[s],dur=Math.max(0.1,T[s+1]-T[s]),m=META[s]
  for(let i=0;i<N;i++){$('s'+i).style.display=i===s?'':'none'}
  const el=$('s'+s)
  const g=s?yay(u/0.35):1

  if(m.tip==='acilis'){
    el.style.transform='scale('+(1+0.04*yum(u/dur))+')'
  }else if(m.tip==='kapanis'){
    el.style.transform='scale('+(0.92+0.08*g)+')'
  }else if(m.tip==='sohbet'){
    el.style.transform='translateY('+(1-g)*90+'px) scale('+(0.95+0.05*g)+')'
    // Canlı mikrofon dalgası
    const bars=[...$('mic'+s).querySelectorAll('.bars i')]
    const soruSure=Math.min(dur*0.42,2.1)
    const yazBitti=u>soruSure
    $('mic'+s).style.opacity=yazBitti?0.45:1
    bars.forEach((b,bi)=>{
      const h=yazBitti?8:(10+Math.abs(Math.sin(t*14+bi*1.3))*22)
      b.style.height=h.toFixed(1)+'px'
    })
    // Daktilo kullanıcı mesajı
    const chars=Math.max(1,Math.floor(kis(u/soruSure)*m.soru.length))
    $('bt'+s).textContent=m.soru.slice(0,chars)
    $('im'+s).style.opacity=(!yazBitti&&Math.floor(t*8)%2===0)?1:0
    // Düşünme noktaları -> Cevap kartı
    const cevapT=soruSure+0.45
    const dusunGor=u>soruSure&&u<cevapT
    $('du'+s).style.display=dusunGor?'flex':'none'
    const cevapQ=kis((u-cevapT)/0.38)
    $('ba'+s).style.opacity=yum(cevapQ)
    $('ba'+s).style.transform='translateY('+(1-yay(cevapQ))*45+'px) scale('+(0.94+0.06*yay(cevapQ))+')'
  }else{
    el.style.transform='translateX('+(1-g)*(s%2?380:-380)+'px)'
    const rows=[...el.querySelectorAll('.f')]
    rows.forEach((r,i)=>{
      const q=(u-0.45-i*0.24)/0.28
      r.style.opacity=yum(q)
      r.style.transform='translateY('+(1-yay(q))*28+'px)'
    })
  }

  // Kinetik altyazı
  if(m.altyazi.length){
    const idx=Math.min(m.altyazi.length-1,Math.floor(kis(u/dur)*m.altyazi.length))
    const parcaSure=dur/m.altyazi.length
    const pU=u-idx*parcaSure
    const pop=yay(pU/0.18)
    $('aw').style.display=''
    $('aw').style.bottom=m.tip==='sohbet'?'340px':'475px'
    $('at').textContent=m.altyazi[idx]
    $('at').style.transform='scale('+(0.88+0.12*pop)+')'
  }else{
    $('aw').style.display='none'
  }

  // Maskot araba
  const car=$('car')
  if(car){
    const y=m.tip==='sohbet'?1725:m.tip==='kart'?1680:1615
    const sc=m.tip==='sohbet'?0.48:m.tip==='kart'?0.56:0.72
    const zip=m.tip==='kapanis'?Math.abs(Math.sin(t*5.5))*14:Math.sin(t*3.2)*4
    car.style.display=''
    $('cg').setAttribute('transform','translate(540 '+(y-zip)+') scale('+sc+')')
    const gx=m.tip==='acilis'?0:Math.sin(t*2.4)*9
    $('bb').setAttribute('transform','translate('+gx+' -19)')
    const kir=(t%2.4)>2.28?0.1:1
    $('goz').setAttribute('transform','translate(0 '+2*(1-kir)+') scale(1 '+kir+')')
    $('agiz').setAttribute('d',m.tip==='acilis'?'M-20 58A20 20 0 1 0 20 58A20 20 0 1 0-20 58':'M-44 44Q0 92 44 44')
  }
}
</script>`

const taslakKlasor = path.join(KOK, "media", veri.grup)
fs.mkdirSync(taslakKlasor, { recursive: true })
const hedefMp4 = taslak ? path.join(taslakKlasor, "taslak.mp4") : path.join(KOK, "docs/reels", veri.dosya)
fs.mkdirSync(path.dirname(hedefMp4), { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
await page.setContent(HTML)
await page.evaluate(() => Promise.all([document.fonts.load("800 90px PJS", "Aığş"), document.fonts.ready]))

const cek = () => page.screenshot({ type: "jpeg", quality: 92 })

if (taslak) {
  for (let i = 0; i < sahneler.length; i++) {
    // Sohbet sahnesinde cevabın görünmesi için %78 anından kontrol karesi al
    const oran = sahneler[i].tip === "sohbet" ? 0.78 : 0.55
    const t = Number((zamanlar[i] + (zamanlar[i + 1] - zamanlar[i]) * oran).toFixed(2))
    await page.evaluate(ts => window.kare(ts), t)
    fs.writeFileSync(path.join(taslakKlasor, `sahne_${i + 1}.jpg`), await cek())
  }
}

const fps = 30
const toplamKare = Math.round(TOPLAM_SURE * fps)
const ff = spawn(
  "ffmpeg",
  [
    "-v", "error", "-y",
    "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(fps), "-i", "-",
    "-c:v", "libx264", "-crf", "18", "-preset", "veryfast",
    "-vf", "scale=out_range=tv,format=yuv420p", "-movflags", "+faststart",
    sessizMp4,
  ],
  { stdio: ["pipe", "inherit", "inherit"] }
)

for (let i = 0; i < toplamKare; i++) {
  await page.evaluate(ts => window.kare(ts), i / fps)
  if (!ff.stdin.write(await cek())) await new Promise(r => ff.stdin.once("drain", r))
}
ff.stdin.end()
const ffCode = await new Promise(r => ff.on("close", r))
await browser.close()
if (ffCode !== 0) {
  console.error(`ffmpeg video kodlama hatası (kod ${ffCode})`)
  process.exit(1)
}

execFileSync("ffmpeg", [
  "-v", "error", "-y",
  "-i", sessizMp4,
  "-i", sesWav,
  "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
  hedefMp4,
])
fs.rmSync(gecici, { recursive: true, force: true })

const sesModu = ttsSonuc.tts_kullanildi ? "ElevenLabs TTS + müzik" : "yalnızca müzik (ELEVENLABS_API_KEY yok)"
if (taslak) {
  console.log(`Taslak Reels: media/${veri.grup}/taslak.mp4 (${TOPLAM_SURE} sn, ${sesModu})`)
  console.log(`Kontrol kareleri: media/${veri.grup}/sahne_1.jpg .. sahne_${sahneler.length}.jpg`)
  console.log("Kuyruğa yazılmadı. Kontrol karelerini aç, sorun yoksa --taslak olmadan çalıştır.")
  process.exit(0)
}

fs.rmSync(taslakKlasor, { recursive: true, force: true })

// Video Cloudflare deposuna taşınır (MEDYA_KEY gerekir); yüklenemezse docs/reels'te kalır
const videoYolu = execFileSync(process.platform === "win32" ? "python" : "python3", [path.join(KOK, "tools/medya_yukle.py"), "--tasi", `docs/reels/${veri.dosya}`], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"],
}).trim()

const hashtagSatir = veri.hashtagler.map(h => (h.startsWith("#") ? h : `#${h}`)).join(" ")
const tamAciklama = `${veri.aciklama.trim()}\n\n${REKLAM_NOTU}\n\n${hashtagSatir}`
const kuyrukOgesi = [
  {
    grup: veri.grup,
    tur: "reels",
    kaynaklar: veri.kaynaklar,
    durum: "bekliyor",
    deneme: 0,
    ig_media_id: null,
    hata: null,
    id: `${veri.grup.replace(/-/g, "_")}_reels`,
    tip: "reels",
    zaman: veri.zaman,
    baslik: veri.kuyruk_basligi,
    gorseller: [videoYolu],
    kapak_ms: veri.kapak_ms ?? 900,
    aciklama: tamAciklama,
  },
]
fs.writeFileSync(path.join(KOK, "queue", `${veri.grup}.json`), JSON.stringify(kuyrukOgesi, null, 1) + "\n", "utf8")
console.log(`Reels hazır: ${videoYolu} (${TOPLAM_SURE} sn, ${sesModu})`)
console.log(`Kuyruk: queue/${veri.grup}.json (durum: bekliyor)`)
